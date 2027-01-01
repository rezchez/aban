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
