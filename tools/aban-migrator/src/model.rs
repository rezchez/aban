use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BackupSoftware {
    Hamoon,
    Holoo,
    Sepidar,
    Unknown,
}

impl BackupSoftware {
    pub fn display_fa(self) -> &'static str {
        match self {
            BackupSoftware::Hamoon => "هامون",
            BackupSoftware::Holoo => "هلو",
            BackupSoftware::Sepidar => "سپیدار",
            BackupSoftware::Unknown => "ناشناخته",
        }
    }

    pub fn slug(self) -> &'static str {
        match self {
            BackupSoftware::Hamoon => "hamoon",
            BackupSoftware::Holoo => "holoo",
            BackupSoftware::Sepidar => "sepidar",
            BackupSoftware::Unknown => "unknown",
        }
    }

    pub fn is_supported_for_convert(self) -> bool {
        matches!(self, BackupSoftware::Hamoon | BackupSoftware::Holoo)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DetectedTable {
    pub table: String,
    pub target: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackupPreview {
    pub software: BackupSoftware,
    pub source_path: PathBuf,
    pub source_filename: String,
    pub inner_filename: String,
    pub file_size: u64,
    pub is_mtf_sql_backup: bool,
    pub database_name: Option<String>,
    pub sql_server_version_hint: Option<String>,
    pub mdf_path: Option<String>,
    pub ldf_path: Option<String>,
    pub detected_tables: Vec<DetectedTable>,
    pub total_tables_found: usize,
    /// Non-empty user tables and exact row counts parsed directly from MDF pages (zero SQL Server).
    pub real_table_counts: Vec<(String, usize)>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone)]
pub struct SqlConfig {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub password: String,
    pub trust_cert: bool,
    /// Optional server-side path visible to SQL Server for RESTORE FROM DISK
    /// (useful when SQL Server runs inside Docker with a volume mount).
    pub server_backup_dir: String,
}

impl Default for SqlConfig {
    fn default() -> Self {
        Self {
            host: "127.0.0.1".to_string(),
            port: 1433,
            username: "sa".to_string(),
            password: String::new(),
            trust_cert: true,
            server_backup_dir: String::new(),
        }
    }
}

#[derive(Debug, Clone)]
pub struct ProgressUpdate {
    /// Exact percentage 0..=100 synced with actual pipeline step/row progress.
    pub percent: u8,
    pub message: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ConversionStats {
    pub accounts: usize,
    pub persons: usize,
    pub products: usize,
    pub bank_accounts: usize,
    pub warehouses: usize,
    pub fiscal_years: usize,
    pub documents: usize,
    pub document_lines: usize,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConversionResult {
    pub output_path: PathBuf,
    pub output_size: u64,
    pub software: BackupSoftware,
    pub database_name: String,
    pub stats: ConversionStats,
}

pub fn format_file_size(bytes: u64) -> String {
    if bytes < 1024 {
        format!("{bytes} B")
    } else if bytes < 1024 * 1024 {
        format!("{:.1} KB", bytes as f64 / 1024.0)
    } else {
        format!("{:.2} MB", bytes as f64 / (1024.0 * 1024.0))
    }
}

/// Normalize Arabic presentation variants commonly stored by older Iranian SQL Server apps.
pub fn normalize_persian(input: &str) -> String {
    input
        .replace('\u{064A}', "\u{06CC}") // ي -> ی
        .replace('\u{0649}', "\u{06CC}") // ى -> ی
        .replace('\u{0643}', "\u{06A9}") // ك -> ک
        .replace('\u{06C0}', "\u{0647}\u{0654}")
        .trim()
        .to_string()
}

/// Sanitize a string for safe use inside a cross-platform (Windows/Linux) filename.
fn sanitize_filename_component(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut prev_underscore = false;
    for ch in raw.trim().chars() {
        let valid = ch.is_alphanumeric() || matches!(ch, '-' | '_');
        if valid {
            out.push(ch);
            prev_underscore = ch == '_';
        } else if !prev_underscore && !out.is_empty() {
            out.push('_');
            prev_underscore = true;
        }
    }
    out.trim_matches('_').to_string()
}

/// Build a distinct `.abn` output path for a backup preview so exports from different
/// software (e.g. Hamoon vs Holoo) or repeated exports never overwrite the same file.
pub fn build_unique_output_path(preview: &BackupPreview, out_dir: &std::path::Path) -> PathBuf {
    let slug = preview.software.slug();
    let raw_base = preview
        .database_name
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(|s| s.to_string())
        .unwrap_or_else(|| {
            std::path::Path::new(&preview.source_filename)
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or(slug)
                .to_string()
        });

    let sanitized = sanitize_filename_component(&raw_base);
    let stem = if sanitized.is_empty() {
        slug.to_string()
    } else if sanitized.to_lowercase().starts_with(&format!("{slug}_"))
        || sanitized.to_lowercase().starts_with(&format!("{slug}-"))
        || sanitized.eq_ignore_ascii_case(slug)
    {
        sanitized
    } else {
        format!("{slug}_{sanitized}")
    };

    let candidate = out_dir.join(format!("{stem}_aban.abn"));
    if !candidate.exists() {
        return candidate;
    }

    for n in 2..=9999u32 {
        let numbered = out_dir.join(format!("{stem}_{n}_aban.abn"));
        if !numbered.exists() {
            return numbered;
        }
    }

    out_dir.join(format!("{stem}_{}_aban.abn", uuid::Uuid::new_v4().simple()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn sample_preview(software: BackupSoftware, db_name: Option<&str>, src: &str) -> BackupPreview {
        BackupPreview {
            software,
            source_path: PathBuf::from(src),
            source_filename: src.to_string(),
            inner_filename: src.to_string(),
            file_size: 1024,
            is_mtf_sql_backup: true,
            database_name: db_name.map(|s| s.to_string()),
            sql_server_version_hint: None,
            mdf_path: None,
            ldf_path: None,
            detected_tables: Vec::new(),
            total_tables_found: 0,
            real_table_counts: Vec::new(),
            warnings: Vec::new(),
        }
    }

    #[test]
    fn separates_hamoon_and_holoo_with_same_db_name() {
        let dir = std::env::temp_dir().join(format!("aban_mig_test_{}", uuid::Uuid::new_v4().simple()));
        fs::create_dir_all(&dir).unwrap();

        let hamoon = sample_preview(BackupSoftware::Hamoon, Some("Accounting1405"), "a.bak");
        let holoo = sample_preview(BackupSoftware::Holoo, Some("Accounting1405"), "b.bak");

        let p1 = build_unique_output_path(&hamoon, &dir);
        let p2 = build_unique_output_path(&holoo, &dir);

        assert_eq!(p1.file_name().unwrap().to_str().unwrap(), "hamoon_Accounting1405_aban.abn");
        assert_eq!(p2.file_name().unwrap().to_str().unwrap(), "holoo_Accounting1405_aban.abn");
        assert_ne!(p1, p2);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn avoids_overwriting_existing_file() {
        let dir = std::env::temp_dir().join(format!("aban_mig_test_{}", uuid::Uuid::new_v4().simple()));
        fs::create_dir_all(&dir).unwrap();

        let holoo = sample_preview(BackupSoftware::Holoo, Some("Holoo1"), "holoo.bak");
        let p1 = build_unique_output_path(&holoo, &dir);
        fs::write(&p1, b"test").unwrap();

        let p2 = build_unique_output_path(&holoo, &dir);
        assert_eq!(p1.file_name().unwrap().to_str().unwrap(), "holoo_Holoo1_aban.abn");
        assert_eq!(p2.file_name().unwrap().to_str().unwrap(), "holoo_Holoo1_2_aban.abn");

        let _ = fs::remove_dir_all(&dir);
    }
}

