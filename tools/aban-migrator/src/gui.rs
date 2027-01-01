use crate::converter::{
    convert_backup_blocking, convert_direct_blocking, test_connection_blocking,
};
use crate::inspector::inspect_backup;
use crate::model::{
    format_file_size, BackupPreview, ConversionResult, ProgressUpdate, SqlConfig,
};
use crate::rtl::fa;
use eframe::egui::{self, Color32, RichText, Rounding, Stroke, Vec2};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver};
use std::thread;
use std::time::Instant;

const FONT_BYTES: &[u8] = include_bytes!("../assets/DejaVuSans.ttf");
const ICON_BYTES: &[u8] = include_bytes!("../assets/icon.png");

const EMERALD: Color32 = Color32::from_rgb(4, 120, 87);
const EMERALD_LIGHT: Color32 = Color32::from_rgb(236, 253, 245);
const EMERALD_BORDER: Color32 = Color32::from_rgb(167, 243, 208);
const SLATE_900: Color32 = Color32::from_rgb(15, 23, 42);
const SLATE_600: Color32 = Color32::from_rgb(71, 85, 105);
const SLATE_400: Color32 = Color32::from_rgb(148, 163, 184);
const SLATE_200: Color32 = Color32::from_rgb(226, 232, 240);
const BG_COLOR: Color32 = Color32::from_rgb(248, 250, 252);
const ROSE_BG: Color32 = Color32::from_rgb(255, 241, 242);
const ROSE_BORDER: Color32 = Color32::from_rgb(254, 205, 211);
const ROSE_TEXT: Color32 = Color32::from_rgb(159, 18, 57);
const AMBER_BG: Color32 = Color32::from_rgb(255, 251, 235);
const AMBER_BORDER: Color32 = Color32::from_rgb(253, 230, 138);
const AMBER_TEXT: Color32 = Color32::from_rgb(146, 64, 14);

enum WorkerEvent {
    Progress(ProgressUpdate),
    Done(Result<ConversionResult, String>),
    ConnTest(Result<String, String>),
}

pub fn run_gui(initial_file: Option<PathBuf>) -> eframe::Result<()> {
    let icon = load_window_icon();
    let mut viewport = egui::ViewportBuilder::default()
        .with_inner_size([600.0, 680.0])
        .with_min_inner_size([520.0, 560.0])
        .with_title("Aban Migrator — تبدیل بکاپ هامون و هلو");
    if let Some(ic) = icon {
        viewport = viewport.with_icon(ic);
    }

    let options = eframe::NativeOptions {
        viewport,
        ..Default::default()
    };

    eframe::run_native(
        "Aban Migrator",
        options,
        Box::new(move |cc| {
            setup_fonts_and_style(&cc.egui_ctx);
            let mut app = MigratorApp::default();
            if let Some(p) = initial_file {
                app.select_input_file(p);
            }
            Ok(Box::new(app))
        }),
    )
}

fn load_window_icon() -> Option<egui::IconData> {
    let img = image::load_from_memory(ICON_BYTES).ok()?.into_rgba8();
    let (width, height) = img.dimensions();
    Some(egui::IconData {
        rgba: img.into_raw(),
        width,
        height,
    })
}

fn setup_fonts_and_style(ctx: &egui::Context) {
    let mut fonts = egui::FontDefinitions::default();
    fonts.font_data.insert(
        "persian_sans".to_owned(),
        egui::FontData::from_static(FONT_BYTES),
    );
    fonts
        .families
        .entry(egui::FontFamily::Proportional)
        .or_default()
        .insert(0, "persian_sans".to_owned());
    fonts
        .families
        .entry(egui::FontFamily::Monospace)
        .or_default()
        .push("persian_sans".to_owned());
    ctx.set_fonts(fonts);

    let mut style = (*ctx.style()).clone();
    style.visuals = egui::Visuals::light();
    style.visuals.panel_fill = BG_COLOR;
    style.visuals.window_fill = Color32::WHITE;
    style.visuals.widgets.inactive.rounding = Rounding::same(8.0);
    style.visuals.widgets.hovered.rounding = Rounding::same(8.0);
    style.visuals.widgets.active.rounding = Rounding::same(8.0);
    style.spacing.item_spacing = Vec2::new(8.0, 8.0);
    ctx.set_style(style);
}

struct MigratorApp {
    preview: Option<BackupPreview>,
    output_path: Option<PathBuf>,
    sql_cfg: SqlConfig,
    port_text: String,
    use_mssql_override: bool,
    show_sql_settings: bool,

    is_testing_conn: bool,
    conn_status: Option<(bool, String)>,

    is_converting: bool,
    progress_percent: u8,
    progress_message: String,
    started_at: Option<Instant>,

    result: Option<ConversionResult>,
    error_message: Option<String>,
    rx: Option<Receiver<WorkerEvent>>,
}

impl Default for MigratorApp {
    fn default() -> Self {
        Self {
            preview: None,
            output_path: None,
            sql_cfg: SqlConfig::default(),
            port_text: "1433".to_string(),
            use_mssql_override: false,
            show_sql_settings: false,
            is_testing_conn: false,
            conn_status: None,
            is_converting: false,
            progress_percent: 0,
            progress_message: String::new(),
            started_at: None,
            result: None,
            error_message: None,
            rx: None,
        }
    }
}

impl MigratorApp {
    fn select_input_file(&mut self, path: PathBuf) {
        self.error_message = None;
        self.result = None;
        match inspect_backup(&path) {
            Ok(prev) => {
                let default_name = format!(
                    "{}_aban.abn",
                    prev.database_name
                        .as_deref()
                        .unwrap_or(prev.software.slug())
                );
                let out_dir = path
                    .parent()
                    .map(|p| p.to_path_buf())
                    .or_else(dirs::download_dir)
                    .unwrap_or_else(|| PathBuf::from("."));
                self.output_path = Some(out_dir.join(default_name));
                self.preview = Some(prev);
            }
            Err(err) => {
                self.preview = None;
                self.output_path = None;
                self.error_message = Some(format!("{err:#}"));
            }
        }
    }

    fn start_connection_test(&mut self) {
        if self.is_testing_conn || self.is_converting {
            return;
        }
        self.sql_cfg.port = self.port_text.trim().parse::<u16>().unwrap_or(1433);
        let cfg = self.sql_cfg.clone();
        let (tx, rx) = mpsc::channel();
        self.rx = Some(rx);
        self.is_testing_conn = true;
        self.conn_status = None;
        self.error_message = None;

        thread::spawn(move || {
            let res = test_connection_blocking(&cfg).map_err(|e| format!("{e:#}"));
            let _ = tx.send(WorkerEvent::ConnTest(res));
        });
    }

    fn start_conversion(&mut self) {
        if self.is_converting || self.is_testing_conn {
            return;
        }
        let Some(prev) = self.preview.clone() else {
            return;
        };
        let Some(out_path) = self.output_path.clone() else {
            return;
        };
        self.sql_cfg.port = self.port_text.trim().parse::<u16>().unwrap_or(1433);
        let cfg = self.sql_cfg.clone();

        let use_mssql = self.use_mssql_override;
        let (tx, rx) = mpsc::channel();
        self.rx = Some(rx);
        self.is_converting = true;
        self.progress_percent = 0;
        self.progress_message = "در حال آماده‌سازی...".to_string();
        self.started_at = Some(Instant::now());
        self.result = None;
        self.error_message = None;

        thread::spawn(move || {
            let tx_prog = tx.clone();
            let res = if use_mssql {
                convert_backup_blocking(&prev, &out_path, &cfg, move |upd| {
                    let _ = tx_prog.send(WorkerEvent::Progress(upd));
                })
            } else {
                convert_direct_blocking(&prev, &out_path, move |upd| {
                    let _ = tx_prog.send(WorkerEvent::Progress(upd));
                })
            }
            .map_err(|e| format!("{e:#}"));
            let _ = tx.send(WorkerEvent::Done(res));
        });
    }

    fn poll_worker(&mut self) {
        let Some(rx) = self.rx.as_ref() else {
            return;
        };
        let mut finished = false;
        while let Ok(evt) = rx.try_recv() {
            match evt {
                WorkerEvent::Progress(upd) => {
                    self.progress_percent = upd.percent.min(100);
                    self.progress_message = upd.message;
                }
                WorkerEvent::Done(res) => {
                    self.is_converting = false;
                    finished = true;
                    match res {
                        Ok(r) => {
                            self.progress_percent = 100;
                            self.progress_message = "فایل .abn با موفقیت ساخته شد.".to_string();
                            self.result = Some(r);
                        }
                        Err(msg) => {
                            self.error_message = Some(msg);
                        }
                    }
                }
                WorkerEvent::ConnTest(res) => {
                    self.is_testing_conn = false;
                    finished = true;
                    match res {
                        Ok(ver) => {
                            self.conn_status = Some((true, format!("اتصال برقرار شد: {ver}")));
                        }
                        Err(msg) => {
                            self.conn_status = Some((false, msg));
                        }
                    }
                }
            }
        }
        if finished {
            self.rx = None;
        }
    }

    fn eta_text(&self) -> String {
        if !self.is_converting {
            return String::new();
        }
        let Some(started) = self.started_at else {
            return "در حال محاسبه زمان باقی‌مانده...".to_string();
        };
        let p = self.progress_percent as f64;
        if p <= 0.0 {
            return "در حال محاسبه زمان باقی‌مانده...".to_string();
        }
        if p >= 100.0 {
            return "در حال نهایی‌سازی...".to_string();
        }
        let elapsed = started.elapsed().as_secs_f64().max(1.0);
        let remain = ((elapsed * (100.0 - p)) / p).round().max(1.0) as u64;
        if remain < 60 {
            format!("حدود {remain} ثانیه باقی مانده")
        } else {
            let mins = remain / 60;
            let secs = remain % 60;
            if secs == 0 {
                format!("حدود {mins} دقیقه باقی مانده")
            } else {
                format!("حدود {mins} دقیقه و {secs} ثانیه باقی مانده")
            }
        }
    }

    fn open_output_folder(path: &Path) {
        let folder = path.parent().unwrap_or(path);
        let _ = open::that(folder);
    }
}

fn rtl_label(ui: &mut egui::Ui, text: &str, size: f32, color: Color32, bold: bool) {
    let mut rt = RichText::new(fa(text)).size(size).color(color);
    if bold {
        rt = rt.strong();
    }
    ui.with_layout(egui::Layout::top_down(egui::Align::Max), |ui| {
        ui.label(rt);
    });
}

fn card_frame(bg: Color32, border: Color32) -> egui::Frame {
    egui::Frame::none()
        .fill(bg)
        .stroke(Stroke::new(1.0_f32, border))
        .rounding(Rounding::same(12.0))
        .inner_margin(egui::Margin::same(16.0))
}

impl eframe::App for MigratorApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.poll_worker();

        if self.is_converting || self.is_testing_conn {
            ctx.request_repaint_after(std::time::Duration::from_millis(120));
        }

        // Handle drag-and-drop backup files
        let dropped: Vec<PathBuf> = ctx.input(|i| {
            i.raw
                .dropped_files
                .iter()
                .filter_map(|f| f.path.clone())
                .collect()
        });
        if let Some(p) = dropped.into_iter().next() {
            if !self.is_converting {
                self.select_input_file(p);
            }
        }

        egui::CentralPanel::default()
            .frame(egui::Frame::none().fill(BG_COLOR).inner_margin(egui::Margin::same(20.0)))
            .show(ctx, |ui| {
                egui::ScrollArea::vertical().show(ui, |ui| {
                    // Header
                    rtl_label(ui, "مبدل بکاپ آبان (Aban Migrator)", 20.0, SLATE_900, true);
                    ui.add_space(2.0);
                    rtl_label(
                        ui,
                        "تبدیل مستقیم فایل بکاپ هامون و هلو به .abn (بدون نیاز به SQL Server)",
                        12.5,
                        SLATE_600,
                        false,
                    );
                    ui.add_space(16.0);

                    // Step 1: File picker card
                    card_frame(Color32::WHITE, SLATE_200).show(ui, |ui| {
                        rtl_label(ui, "۱. انتخاب فایل بکاپ", 14.0, SLATE_900, true);
                        ui.add_space(8.0);

                        let pick_btn = egui::Button::new(
                            RichText::new(fa("انتخاب فایل بکاپ (.bak / .zip)"))
                                .size(13.5)
                                .color(Color32::WHITE)
                                .strong(),
                        )
                        .fill(EMERALD)
                        .min_size(Vec2::new(ui.available_width(), 44.0))
                        .rounding(Rounding::same(10.0));

                        if ui.add_enabled(!self.is_converting, pick_btn).clicked() {
                            if let Some(file) = rfd::FileDialog::new()
                                .add_filter("Backup Files", &["bak", "zip", "Zip", "ZIP"])
                                .add_filter("All Files", &["*"])
                                .pick_file()
                            {
                                self.select_input_file(file);
                            }
                        }

                        ui.add_space(4.0);
                        rtl_label(
                            ui,
                            "یا فایل را مستقیماً بکشید و در این پنجره رها کنید",
                            11.5,
                            SLATE_400,
                            false,
                        );
                    });

                    // Preview card (pure Rust, zero SQL Server needed)
                    if let Some(prev) = &self.preview {
                        ui.add_space(12.0);
                        card_frame(EMERALD_LIGHT, EMERALD_BORDER).show(ui, |ui| {
                            let header = format!(
                                "نرم‌افزار شناسایی‌شده: {}   |   {}",
                                prev.software.display_fa(),
                                format_file_size(prev.file_size)
                            );
                            rtl_label(ui, &header, 13.5, EMERALD, true);
                            ui.add_space(4.0);
                            if let Some(db) = &prev.database_name {
                                rtl_label(
                                    ui,
                                    &format!("دیتابیس: {db}"),
                                    12.0,
                                    SLATE_900,
                                    false,
                                );
                            }
                            let ver_line = format!(
                                "فایل: {}  |  جداول کلیدی: {} از {}",
                                prev.inner_filename,
                                prev.detected_tables.len(),
                                prev.total_tables_found
                            );
                            rtl_label(ui, &ver_line, 11.5, SLATE_600, false);

                            if !prev.real_table_counts.is_empty() {
                                ui.add_space(4.0);
                                let summary = prev
                                    .real_table_counts
                                    .iter()
                                    .take(6)
                                    .map(|(t, c)| format!("{t}: {c}"))
                                    .collect::<Vec<_>>()
                                    .join("  |  ");
                                rtl_label(
                                    ui,
                                    &format!("رکوردهای آماده استخراج (بدون SQL Server): {summary}"),
                                    11.0,
                                    EMERALD,
                                    false,
                                );
                            }

                            if !prev.warnings.is_empty() {
                                ui.add_space(6.0);
                                card_frame(AMBER_BG, AMBER_BORDER).show(ui, |ui| {
                                    for w in &prev.warnings {
                                        rtl_label(ui, w, 11.5, AMBER_TEXT, false);
                                    }
                                });
                            }
                        });

                        // Output file selector
                        ui.add_space(12.0);
                        card_frame(Color32::WHITE, SLATE_200).show(ui, |ui| {
                            rtl_label(ui, "۲. مسیر ذخیره فایل خروجی (.abn)", 14.0, SLATE_900, true);
                            ui.add_space(6.0);
                            let out_display = self
                                .output_path
                                .as_ref()
                                .map(|p| p.to_string_lossy().to_string())
                                .unwrap_or_default();
                            ui.horizontal(|ui| {
                                if ui
                                    .add_enabled(
                                        !self.is_converting,
                                        egui::Button::new(fa("تغییر مسیر"))
                                            .min_size(Vec2::new(96.0, 32.0)),
                                    )
                                    .clicked()
                                {
                                    let default_name = self
                                        .output_path
                                        .as_ref()
                                        .and_then(|p| p.file_name())
                                        .and_then(|s| s.to_str())
                                        .unwrap_or("backup_aban.abn");
                                    if let Some(save_path) = rfd::FileDialog::new()
                                        .add_filter("Aban Backup", &["abn"])
                                        .set_file_name(default_name)
                                        .save_file()
                                    {
                                        self.output_path = Some(save_path);
                                    }
                                }
                                ui.add(
                                    egui::Label::new(
                                        RichText::new(out_display).size(11.5).color(SLATE_600).monospace(),
                                    )
                                    .truncate(),
                                );
                            });
                        });
                    }

                    // Collapsible SQL Server connection section
                    ui.add_space(12.0);
                    card_frame(Color32::WHITE, SLATE_200).show(ui, |ui| {
                        ui.horizontal(|ui| {
                            let arrow = if self.show_sql_settings { "▼" } else { "◀" };
                            if ui
                                .button(
                                    RichText::new(format!(
                                        "{arrow}  {}",
                                        fa("پیشرفته: اتصال به SQL Server (اختیاری - به‌صورت پیش‌فرض نیازی نیست)")
                                    ))
                                    .size(12.0),
                                )
                                .clicked()
                            {
                                self.show_sql_settings = !self.show_sql_settings;
                            }
                        });

                        if self.show_sql_settings {
                            ui.add_space(6.0);
                            ui.checkbox(
                                &mut self.use_mssql_override,
                                fa("استفاده از SQL Server به‌جای خواندن مستقیم فایل بکاپ"),
                            );
                            ui.add_space(6.0);
                            egui::Grid::new("sql_grid")
                                .num_columns(2)
                                .spacing([12.0, 8.0])
                                .show(ui, |ui| {
                                    ui.add(
                                        egui::TextEdit::singleline(&mut self.sql_cfg.host)
                                            .desired_width(240.0),
                                    );
                                    ui.label(fa("آدرس سرور (Host):"));
                                    ui.end_row();

                                    ui.add(
                                        egui::TextEdit::singleline(&mut self.port_text)
                                            .desired_width(120.0),
                                    );
                                    ui.label(fa("پورت (Port):"));
                                    ui.end_row();

                                    ui.add(
                                        egui::TextEdit::singleline(&mut self.sql_cfg.username)
                                            .desired_width(240.0),
                                    );
                                    ui.label(fa("نام کاربری:"));
                                    ui.end_row();

                                    ui.add(
                                        egui::TextEdit::singleline(&mut self.sql_cfg.password)
                                            .password(true)
                                            .desired_width(240.0),
                                    );
                                    ui.label(fa("رمز عبور:"));
                                    ui.end_row();

                                    ui.add(
                                        egui::TextEdit::singleline(
                                            &mut self.sql_cfg.server_backup_dir,
                                        )
                                        .hint_text("optional Docker mount path")
                                        .desired_width(240.0),
                                    );
                                    ui.label(fa("پوشه موقت مشترک (اختیاری):"));
                                    ui.end_row();
                                });

                            ui.checkbox(
                                &mut self.sql_cfg.trust_cert,
                                fa("اعتماد به گواهی SSL سرور محلی"),
                            );

                            ui.add_space(6.0);
                            if ui
                                .add_enabled(
                                    !self.is_testing_conn && !self.is_converting,
                                    egui::Button::new(fa(if self.is_testing_conn {
                                        "در حال تست اتصال..."
                                    } else {
                                        "تست اتصال"
                                    })),
                                )
                                .clicked()
                            {
                                self.start_connection_test();
                            }

                            if let Some((ok, msg)) = &self.conn_status {
                                ui.add_space(4.0);
                                let col = if *ok { EMERALD } else { ROSE_TEXT };
                                rtl_label(ui, msg, 11.5, col, false);
                            }
                        }
                    });

                    // Action button
                    ui.add_space(14.0);
                    let can_convert = !self.is_converting
                        && self
                            .preview
                            .as_ref()
                            .is_some_and(|p| p.software.is_supported_for_convert())
                        && self.output_path.is_some();

                    let convert_btn = egui::Button::new(
                        RichText::new(fa(if self.is_converting {
                            "در حال تبدیل بکاپ..."
                        } else {
                            "تبدیل و ساخت فایل .abn"
                        }))
                        .size(14.5)
                        .color(Color32::WHITE)
                        .strong(),
                    )
                    .fill(if can_convert { EMERALD } else { SLATE_400 })
                    .min_size(Vec2::new(ui.available_width(), 48.0))
                    .rounding(Rounding::same(10.0));

                    if ui.add_enabled(can_convert, convert_btn).clicked() {
                        self.start_conversion();
                    }

                    // Synced Progress Bar + ETA
                    if self.is_converting || (self.progress_percent == 100 && self.result.is_some()) {
                        ui.add_space(12.0);
                        card_frame(EMERALD_LIGHT, EMERALD_BORDER).show(ui, |ui| {
                            ui.horizontal(|ui| {
                                ui.label(
                                    RichText::new(format!("{}%", self.progress_percent))
                                        .size(14.0)
                                        .color(EMERALD)
                                        .strong()
                                        .monospace(),
                                );
                                ui.with_layout(
                                    egui::Layout::right_to_left(egui::Align::Center),
                                    |ui| {
                                        ui.label(
                                            RichText::new(fa(&self.progress_message))
                                                .size(12.5)
                                                .color(SLATE_900),
                                        );
                                    },
                                );
                            });
                            ui.add_space(6.0);
                            let frac = (self.progress_percent as f32 / 100.0).clamp(0.0, 1.0);
                            let bar = egui::ProgressBar::new(frac)
                                .fill(EMERALD)
                                .desired_height(10.0)
                                .rounding(Rounding::same(5.0));
                            ui.add(bar);

                            if self.is_converting {
                                ui.add_space(4.0);
                                rtl_label(ui, &self.eta_text(), 11.5, EMERALD, false);
                            }
                        });
                    }

                    // Error banner
                    if let Some(err) = &self.error_message {
                        ui.add_space(12.0);
                        card_frame(ROSE_BG, ROSE_BORDER).show(ui, |ui| {
                            rtl_label(ui, "خطا در عملیات", 13.0, ROSE_TEXT, true);
                            ui.add_space(4.0);
                            rtl_label(ui, err, 11.5, ROSE_TEXT, false);
                        });
                    }

                    // Success summary card
                    if let Some(res) = &self.result {
                        ui.add_space(12.0);
                        card_frame(EMERALD_LIGHT, EMERALD_BORDER).show(ui, |ui| {
                            rtl_label(
                                ui,
                                "تبدیل با موفقیت انجام شد!",
                                14.5,
                                EMERALD,
                                true,
                            );
                            ui.add_space(6.0);
                            rtl_label(
                                ui,
                                &format!(
                                    "حجم فایل خروجی: {}",
                                    format_file_size(res.output_size)
                                ),
                                12.0,
                                SLATE_900,
                                false,
                            );
                            rtl_label(
                                ui,
                                &format!(
                                    "سرفصل: {} | اشخاص: {} | کالاها: {} | اسناد: {} | ردیف‌ها: {}",
                                    res.stats.accounts,
                                    res.stats.persons,
                                    res.stats.products,
                                    res.stats.documents,
                                    res.stats.document_lines
                                ),
                                11.5,
                                SLATE_600,
                                false,
                            );

                            if !res.stats.warnings.is_empty() {
                                ui.add_space(6.0);
                                for w in &res.stats.warnings {
                                    rtl_label(ui, w, 11.0, AMBER_TEXT, false);
                                }
                            }

                            ui.add_space(10.0);
                            if ui
                                .add(
                                    egui::Button::new(
                                        RichText::new(fa("باز کردن پوشه خروجی"))
                                            .color(Color32::WHITE)
                                            .size(13.0),
                                    )
                                    .fill(EMERALD)
                                    .min_size(Vec2::new(180.0, 36.0)),
                                )
                                .clicked()
                            {
                                Self::open_output_folder(&res.output_path);
                            }
                        });
                    }
                });
            });
    }
}
