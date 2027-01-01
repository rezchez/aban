use crate::model::{BackupPreview, BackupSoftware, DetectedTable};
use anyhow::{bail, Context, Result};
use regex::Regex;
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use zip::ZipArchive;

const HAMOON_TABLES: &[(&str, &str)] = &[
    ("AccCodeBase", "سرفصل‌های حسابداری (کل/معین)"),
    ("AccCodeIndex", "سرفصل‌های تفصیلی"),
    ("AccCodeHazene", "مراکز هزینه"),
    ("AccCodeEatabar", "حساب‌های اعتباری"),
    ("AccCodeTaavon", "حساب‌های تعاونی"),
    ("AccCodeTafahm", "حساب‌های تفاهم"),
    ("Custtomer", "اشخاص و مشتریان"),
    ("cust2", "اطلاعات تکمیلی اشخاص"),
    ("CustType", "گروه‌بندی اشخاص"),
    ("Personal", "پرسنل"),
    ("SanadHeader", "سربرگ اسناد حسابداری"),
    ("SanadDeital", "ردیف‌های اسناد حسابداری"),
    ("BankData", "بانک‌ها و حساب‌های بانکی"),
    ("BankDatasend", "تراکنش‌های ارسالی بانک"),
    ("PaySend", "پرداخت‌ها و چک‌ها"),
    ("FroshHeader", "فاکتورهای فروش"),
    ("Store", "انبارها و موجودی"),
    ("Trans", "گردش‌های مالی و انبار"),
    ("Vam", "وام‌ها"),
    ("CustVam", "وام‌های اشخاص"),
];

const HOLOO_TABLES: &[(&str, &str)] = &[
    ("SARFASL", "سرفصل‌های حسابداری (کل/معین/تفصیلی)"),
    ("SANAD", "سربرگ اسناد حسابداری"),
    ("SND_LIST", "ردیف‌های اسناد حسابداری"),
    ("Cash", "صندوق‌ها و تنخواه‌ها"),
    ("TYPE_ANB", "انبارها"),
    ("FACTURE", "فاکتورهای خرید و فروش"),
    ("FACTART", "اقلام فاکتورها"),
    ("MONEY", "ارزها"),
    ("ACOUND_C", "سرفصل‌های حسابداری (کل/معین)"),
    ("ACOUND_N", "حساب‌های بانکی و تفصیلی"),
    ("CUSTOMER", "اشخاص و مشتریان"),
    ("CUSTOTH", "سایر اطلاعات اشخاص"),
    ("CustomerSarfasl", "اتصال اشخاص به سرفصل"),
    ("ARTICLE", "کالاها و خدمات"),
    ("ArticleSarfasl", "اتصال کالاها به سرفصل"),
    ("ANBAGARD", "انبارگردانی"),
    ("ANB_SER", "سریال‌های انبار"),
    ("AB_CATCH", "موجودی و گردش انبار"),
    ("ARZ_LIST", "ارزها"),
    ("BILD", "اسناد و تولید"),
    ("BILDAVAL", "موجودی اولیه"),
    ("CHK_AVAL", "چک‌های اول دوره"),
    ("Check", "چک‌ها"),
    ("DAFTARCH", "دفترچه چک"),
    ("DastehCH", "دسته‌چک‌ها"),
    ("CITY", "شهرها"),
    ("Address", "آدرس‌ها"),
    ("CompName", "اطلاعات شرکت / کسب‌وکار"),
];

const SEPIDAR_HINTS: &[&str] = &[
    "VoucherItem",
    "Voucher",
    "AccountDL",
    "Party",
    "ItemStockSummary",
    "SGB",
    "ACC.Account",
];

/// Extract the inner SQL Server backup payload (.bak or extensionless AutoHoloo*) from a file or zip.
pub fn extract_payload(path: &Path) -> Result<(Vec<u8>, String)> {
    let raw = fs::read(path)
        .with_context(|| format!("خواندن فایل «{}» ناموفق بود.", path.display()))?;
    let name = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("backup.bak")
        .to_string();

    if name.to_lowercase().ends_with(".zip") || raw.starts_with(b"PK\x03\x04") {
        let cursor = Cursor::new(raw);
        let mut archive = ZipArchive::new(cursor)
            .context("فایل فشرده (.zip) نامعتبر یا خراب است.")?;

        let mut best_idx: Option<usize> = None;
        let mut best_size: u64 = 0;
        let mut best_bak_idx: Option<usize> = None;
        let mut best_bak_size: u64 = 0;

        for i in 0..archive.len() {
            let file = archive.by_index(i)?;
            if file.is_dir() {
                continue;
            }
            let sz = file.size();
            let entry_name = file.name().to_lowercase();
            if entry_name.ends_with(".bak") && sz >= best_bak_size {
                best_bak_idx = Some(i);
                best_bak_size = sz;
            }
            if sz >= best_size {
                best_idx = Some(i);
                best_size = sz;
            }
        }

        let chosen = best_bak_idx.or(best_idx).context("فایل فشرده خالی است.")?;
        let mut entry = archive.by_index(chosen)?;
        let inner_name = Path::new(entry.name())
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("backup.bak")
            .to_string();
        let mut out = Vec::with_capacity(entry.size() as usize);
        entry.read_to_end(&mut out)?;
        return Ok((out, inner_name));
    }

    Ok((raw, name))
}

/// Extract payload to a real temporary `.bak` file on disk for SQL Server RESTORE.
pub fn extract_to_temp_bak(path: &Path, target_dir: &Path) -> Result<(PathBuf, String)> {
    fs::create_dir_all(target_dir)?;
    let (bytes, inner_name) = extract_payload(path)?;
    let out_name = if inner_name.to_lowercase().ends_with(".bak") {
        inner_name.clone()
    } else {
        format!("{inner_name}.bak")
    };
    let safe_name: String = out_name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') { c } else { '_' })
        .collect();
    let target = target_dir.join(format!("{}_{}", uuid::Uuid::new_v4().simple(), safe_name));
    let mut f = File::create(&target)?;
    std::io::Write::write_all(&mut f, &bytes)?;
    Ok((target, inner_name))
}

fn extract_utf16_ascii_strings(data: &[u8], min_len: usize) -> Vec<String> {
    let mut result = Vec::new();
    let mut cur = Vec::<u8>::new();
    let mut i = 0;
    while i + 1 < data.len() {
        let lo = data[i];
        let hi = data[i + 1];
        if hi == 0 && (0x20..=0x7E).contains(&lo) {
            cur.push(lo);
        } else {
            if cur.len() >= min_len {
                if let Ok(s) = String::from_utf8(std::mem::take(&mut cur)) {
                    result.push(s);
                }
            } else {
                cur.clear();
            }
        }
        i += 2;
    }
    if cur.len() >= min_len {
        if let Ok(s) = String::from_utf8(cur) {
            result.push(s);
        }
    }
    result
}

fn extract_pk_tables(data: &[u8]) -> HashSet<String> {
    let needle = b"P\x00K\x00_\x00";
    let mut set = HashSet::new();
    let mut i = 0;
    while i + needle.len() + 2 < data.len() {
        if &data[i..i + needle.len()] == needle {
            let mut j = i + needle.len();
            let mut chars = Vec::<u8>::new();
            while j + 1 < data.len() && chars.len() < 80 {
                let lo = data[j];
                let hi = data[j + 1];
                if hi == 0 && (lo.is_ascii_alphanumeric() || lo == b'_') {
                    chars.push(lo);
                    j += 2;
                } else {
                    break;
                }
            }
            if !chars.is_empty() {
                if let Ok(s) = String::from_utf8(chars) {
                    let trimmed = s.trim_end_matches('0').to_string();
                    if !trimmed.is_empty() {
                        set.insert(trimmed);
                    }
                }
            }
            i = j;
        } else {
            i += 1;
        }
    }
    set
}

fn match_tables(pks: &HashSet<String>, mapping: &[(&str, &str)]) -> Vec<DetectedTable> {
    let pks_lower: HashSet<String> = pks.iter().map(|s| s.to_lowercase()).collect();
    mapping
        .iter()
        .filter(|(name, _)| pks_lower.contains(&name.to_lowercase()))
        .map(|(name, label)| DetectedTable {
            table: (*name).to_string(),
            target: (*label).to_string(),
        })
        .collect()
}

pub fn inspect_backup(path: &Path) -> Result<BackupPreview> {
    if !path.exists() {
        bail!("فایل انتخاب‌شده وجود ندارد.");
    }
    let source_filename = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("backup")
        .to_string();

    let (payload, inner_filename) = extract_payload(path)?;
    if payload.len() < 512 {
        bail!("حجم فایل بکاپ نامعتبر یا کمتر از ۵۱۲ بایت است.");
    }

    let is_mtf_sql_backup = payload.starts_with(b"TAPE");
    let strings = extract_utf16_ascii_strings(&payload, 4);

    let mdf_re = Regex::new(r"(?i)([A-Za-z]:\\[^\r\n\x00]+?\.mdf)").unwrap();
    let ldf_re = Regex::new(r"(?i)([A-Za-z]:\\[^\r\n\x00]+?\.ldf)").unwrap();
    let ver_re = Regex::new(r"(MSSQL\d+[_\.]\d+)").unwrap();

    let mut mdf_path: Option<String> = None;
    let mut ldf_path: Option<String> = None;
    let mut db_name: Option<String> = None;
    let mut sql_version_hint: Option<String> = None;

    for s in &strings {
        let lower = s.to_lowercase();
        if mdf_path.is_none() && lower.contains(".mdf") && !lower.contains("model.mdf") {
            if let Some(m) = mdf_re.find(s) {
                let p = m.as_str().trim().to_string();
                let base = p.replace('\\', "/");
                if let Some(fname) = base.split('/').next_back() {
                    let stem = fname
                        .strip_suffix(".mdf")
                        .or_else(|| fname.strip_suffix(".MDF"))
                        .unwrap_or(fname);
                    db_name = Some(stem.to_string());
                }
                mdf_path = Some(p);
            }
        }
        if ldf_path.is_none() && lower.contains(".ldf") && !lower.contains("modellog.ldf") {
            if let Some(m) = ldf_re.find(s) {
                ldf_path = Some(m.as_str().trim().to_string());
            }
        }
        if sql_version_hint.is_none() && s.contains("MSSQL") {
            if let Some(cap) = ver_re.captures(s) {
                sql_version_hint = Some(cap[1].to_string());
            }
        }
    }

    let pks = extract_pk_tables(&payload);
    let hamoon_hits = match_tables(&pks, HAMOON_TABLES);
    let holoo_hits = match_tables(&pks, HOLOO_TABLES);
    let pks_lower: HashSet<String> = pks.iter().map(|s| s.to_lowercase()).collect();
    let sepidar_hits = SEPIDAR_HINTS
        .iter()
        .filter(|h| pks_lower.contains(&h.to_lowercase()))
        .count();

    let (software, detected_tables) = if !hamoon_hits.is_empty() && hamoon_hits.len() >= holoo_hits.len() {
        (BackupSoftware::Hamoon, hamoon_hits)
    } else if !holoo_hits.is_empty() {
        (BackupSoftware::Holoo, holoo_hits)
    } else if sepidar_hits >= 2 {
        (BackupSoftware::Sepidar, Vec::new())
    } else {
        (BackupSoftware::Unknown, Vec::new())
    };

    let mut warnings = Vec::new();
    if !is_mtf_sql_backup {
        warnings.push("هدر استاندارد Microsoft SQL Server (TAPE) در ابتدای فایل مشاهده نشد.".to_string());
    }
    match software {
        BackupSoftware::Sepidar => {
            warnings.push("پشتیبانی تبدیل خودکار سپیدار در نسخه بعدی اضافه خواهد شد.".to_string());
        }
        BackupSoftware::Unknown => {
            warnings.push("نوع نرم‌افزار مبدأ به‌طور خودکار شناسایی نشد؛ لطفاً از صحت فایل بکاپ مطمئن شوید.".to_string());
        }
        BackupSoftware::Hamoon | BackupSoftware::Holoo => {}
    }

    // Try pure-Rust MDF page scan to get exact non-empty table row counts with zero SQL Server.
    let real_table_counts: Vec<(String, usize)> = if is_mtf_sql_backup {
        match crate::mdf_reader::parse_bak_payload(&payload) {
            Ok(db) => {
                let mut pairs: Vec<(String, usize)> = db.table_counts.into_iter().collect();
                pairs.sort_by(|a, b| b.1.cmp(&a.1));
                pairs
            }
            Err(_) => Vec::new(),
        }
    } else {
        Vec::new()
    };

    Ok(BackupPreview {
        software,
        source_path: path.to_path_buf(),
        source_filename,
        inner_filename,
        file_size: payload.len() as u64,
        is_mtf_sql_backup,
        database_name: db_name,
        sql_server_version_hint: sql_version_hint,
        mdf_path,
        ldf_path,
        detected_tables,
        total_tables_found: pks.len(),
        real_table_counts,
        warnings,
    })
}
