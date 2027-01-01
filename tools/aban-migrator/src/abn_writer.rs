use anyhow::{Context, Result};
use chrono::Utc;
use serde::Serialize;
use serde_json::json;
use std::collections::BTreeMap;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

/// Exact schema version required by `abanAPI/app/services/business_backup_financial_policy.py`.
pub const ABAN_BACKUP_SCHEMA_VERSION: &str = "v1.2";

#[derive(Debug, Default)]
pub struct AbnBundle {
    pub business_id: i64,
    pub source_software: String,
    pub source_database: String,
    pub tables: BTreeMap<String, Vec<serde_json::Value>>,
}

impl AbnBundle {
    pub fn new(source_software: impl Into<String>, source_database: impl Into<String>) -> Self {
        Self {
            business_id: 1,
            source_software: source_software.into(),
            source_database: source_database.into(),
            tables: BTreeMap::new(),
        }
    }

    pub fn push_row<T: Serialize>(&mut self, table: &str, row: &T) -> Result<()> {
        let val = serde_json::to_value(row)?;
        self.tables.entry(table.to_string()).or_default().push(val);
        Ok(())
    }

    pub fn row_count(&self, table: &str) -> usize {
        self.tables.get(table).map(|v| v.len()).unwrap_or(0)
    }

    /// Write the bundle atomically to `output_path` and verify archive readability + JSONL validity.
    pub fn write_and_verify(&self, output_path: &Path) -> Result<u64> {
        if let Some(parent) = output_path.parent() {
            if !parent.as_os_str().is_empty() {
                fs::create_dir_all(parent)?;
            }
        }
        let tmp_path = output_path.with_extension("abn.tmp");

        {
            let file = File::create(&tmp_path)
                .with_context(|| format!("ایجاد فایل موقت «{}» ناموفق بود.", tmp_path.display()))?;
            let mut zip = ZipWriter::new(file);
            let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

            let table_names: Vec<String> = self.tables.keys().cloned().collect();
            let mut table_schemas: BTreeMap<String, Vec<String>> = BTreeMap::new();
            for (tname, rows) in &self.tables {
                let mut cols = std::collections::BTreeSet::new();
                for r in rows.iter().take(200) {
                    if let Some(obj) = r.as_object() {
                        for k in obj.keys() {
                            cols.insert(k.clone());
                        }
                    }
                }
                table_schemas.insert(tname.clone(), cols.into_iter().collect());
            }

            let metadata = json!({
                "schema_version": ABAN_BACKUP_SCHEMA_VERSION,
                "created_at": Utc::now().naive_utc().format("%Y-%m-%dT%H:%M:%S%.6f").to_string(),
                "business_id": self.business_id,
                "tables": table_names,
                "financial_data_excluded": true,
                "excluded_tables": [],
                "table_schemas": table_schemas,
                "migrated_from": {
                    "software": self.source_software,
                    "database": self.source_database,
                    "tool": format!("aban-migrator {}", env!("CARGO_PKG_VERSION")),
                }
            });

            zip.start_file("metadata.json", options)?;
            zip.write_all(serde_json::to_string_pretty(&metadata)?.as_bytes())?;

            for (table_name, rows) in &self.tables {
                zip.start_file(format!("tables/{table_name}.jsonl"), options)?;
                for row in rows {
                    let line = serde_json::to_string(row)?;
                    zip.write_all(line.as_bytes())?;
                    zip.write_all(b"\n")?;
                }
            }

            zip.finish()?;
        }

        // Verify the archive before replacing the final destination file.
        verify_abn_file(&tmp_path)?;

        if output_path.exists() {
            let _ = fs::remove_file(output_path);
        }
        fs::rename(&tmp_path, output_path)?;
        let size = fs::metadata(output_path)?.len();
        Ok(size)
    }
}

/// Strictly verify that an `.abn` file is a valid ZIP containing valid `metadata.json` and JSONL tables.
pub fn verify_abn_file(path: &Path) -> Result<()> {
    let f = File::open(path)?;
    let mut zf = ZipArchive::new(f).context("فایل خروجی .abn یک آرشیو ZIP معتبر نیست.")?;

    let meta_str = {
        let mut entry = zf
            .by_name("metadata.json")
            .context("فایل metadata.json در خروجی .abn یافت نشد.")?;
        let mut s = String::new();
        entry.read_to_string(&mut s)?;
        s
    };

    let meta: serde_json::Value =
        serde_json::from_str(&meta_str).context("محتوای metadata.json نامعتبر است.")?;
    let ver = meta.get("schema_version").and_then(|v| v.as_str()).unwrap_or("");
    if ver != ABAN_BACKUP_SCHEMA_VERSION {
        anyhow::bail!("نسخه اسکیمای metadata.json نامعتبر است: {ver}");
    }

    let tables = meta
        .get("tables")
        .and_then(|v| v.as_array())
        .context("فهرست tables در metadata.json یافت نشد.")?;

    for t in tables {
        if let Some(tname) = t.as_str() {
            let mut entry = zf
                .by_name(&format!("tables/{tname}.jsonl"))
                .with_context(|| format!("جدول tables/{tname}.jsonl در آرشیو یافت نشد."))?;
            let mut content = String::new();
            entry.read_to_string(&mut content)?;
            for (idx, line) in content.lines().enumerate() {
                if line.trim().is_empty() {
                    continue;
                }
                let _: serde_json::Value = serde_json::from_str(line).with_context(|| {
                    format!("خطای JSON در جدول {tname} سطر {}", idx + 1)
                })?;
            }
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn writes_and_verifies_valid_abn_archive() {
        let mut bundle = AbnBundle::new("hamoon", "HAcount194_1405");
        bundle
            .push_row(
                "businesses",
                &json!({"id": 1, "name": "شرکت تست", "business_type": "شرکت"}),
            )
            .unwrap();
        bundle
            .push_row(
                "accounts",
                &json!({"id": 1, "business_id": 1, "code": "101", "name": "صندوق", "account_type": "ASSET"}),
            )
            .unwrap();
        let out = std::env::temp_dir().join(format!("test_aban_{}.abn", uuid::Uuid::new_v4().simple()));
        let sz = bundle.write_and_verify(&out).unwrap();
        assert!(sz > 100);
        verify_abn_file(&out).unwrap();
        let _ = fs::remove_file(&out);
    }
}

