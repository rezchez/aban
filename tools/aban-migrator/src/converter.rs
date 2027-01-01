use crate::abn_writer::AbnBundle;
use crate::inspector::{extract_payload, extract_to_temp_bak};
use crate::mdf_reader::parse_bak_payload;
use crate::model::{
    normalize_persian, BackupPreview, BackupSoftware, ConversionResult, ConversionStats,
    ProgressUpdate, SqlConfig,
};
use anyhow::{bail, Context, Result};
use chrono::{Datelike, NaiveDate, Utc};
use rust_decimal::Decimal;
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::path::Path;
use tiberius::{AuthMethod, Client, Config, EncryptionLevel, Row};
use tokio::net::TcpStream;
use tokio_util::compat::{Compat, TokioAsyncWriteCompatExt};

type SqlClient = Client<Compat<TcpStream>>;

async fn connect_mssql(cfg: &SqlConfig, database: &str) -> Result<SqlClient> {
    let mut tcfg = Config::new();
    tcfg.host(&cfg.host);
    tcfg.port(cfg.port);
    tcfg.database(database);
    tcfg.authentication(AuthMethod::sql_server(&cfg.username, &cfg.password));
    if cfg.trust_cert {
        tcfg.trust_cert();
    }
    tcfg.encryption(EncryptionLevel::NotSupported);

    let addr = tcfg.get_addr();
    let tcp = tokio::time::timeout(std::time::Duration::from_secs(10), TcpStream::connect(&addr))
        .await
        .with_context(|| format!("زمان اتصال به SQL Server ({addr}) به پایان رسید."))?
        .with_context(|| {
            format!(
                "اتصال به SQL Server ({addr}) برقرار نشد. مطمئن شوید سرویس SQL Server روشن است."
            )
        })?;
    tcp.set_nodelay(true)?;

    let client = Client::connect(tcfg, tcp.compat_write())
        .await
        .context("احراز هویت با SQL Server ناموفق بود. نام کاربری و رمز عبور را بررسی کنید.")?;
    Ok(client)
}

pub fn test_connection_blocking(cfg: &SqlConfig) -> Result<String> {
    let rt = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()?;
    rt.block_on(async {
        let mut client = connect_mssql(cfg, "master").await?;
        let stream = client.query("SELECT @@VERSION AS v", &[]).await?;
        let row = stream.into_row().await?;
        let ver = row
            .and_then(|r| r.get::<&str, _>("v").map(|s| s.to_string()))
            .unwrap_or_else(|| "SQL Server".to_string());
        let short = ver.lines().next().unwrap_or(&ver).trim().to_string();
        Ok(short)
    })
}

fn sql_escape_literal(s: &str) -> String {
    s.replace('\'', "''")
}

fn row_val_to_string(row: &Row, col_name: &str) -> Option<String> {
    let idx = row
        .columns()
        .iter()
        .position(|c| c.name().eq_ignore_ascii_case(col_name))?;

    if let Ok(Some(v)) = row.try_get::<&str, _>(idx) {
        let n = normalize_persian(v);
        return if n.is_empty() { None } else { Some(n) };
    }
    if let Ok(Some(v)) = row.try_get::<i64, _>(idx) {
        return Some(v.to_string());
    }
    if let Ok(Some(v)) = row.try_get::<i32, _>(idx) {
        return Some(v.to_string());
    }
    if let Ok(Some(v)) = row.try_get::<i16, _>(idx) {
        return Some(v.to_string());
    }
    if let Ok(Some(v)) = row.try_get::<u8, _>(idx) {
        return Some(v.to_string());
    }
    if let Ok(Some(v)) = row.try_get::<Decimal, _>(idx) {
        return Some(v.normalize().to_string());
    }
    if let Ok(Some(v)) = row.try_get::<f64, _>(idx) {
        return Some(format!("{v}"));
    }
    if let Ok(Some(v)) = row.try_get::<bool, _>(idx) {
        return Some(if v { "1" } else { "0" }.to_string());
    }
    None
}

fn first_string(row: &Row, candidates: &[&str]) -> Option<String> {
    for c in candidates {
        if let Some(v) = row_val_to_string(row, c) {
            return Some(v);
        }
    }
    None
}

fn first_decimal(row: &Row, candidates: &[&str]) -> Decimal {
    for col in candidates {
        if let Some(idx) = row
            .columns()
            .iter()
            .position(|c| c.name().eq_ignore_ascii_case(col))
        {
            if let Ok(Some(d)) = row.try_get::<Decimal, _>(idx) {
                return d;
            }
            if let Ok(Some(v)) = row.try_get::<i64, _>(idx) {
                return Decimal::from(v);
            }
            if let Ok(Some(v)) = row.try_get::<i32, _>(idx) {
                return Decimal::from(v);
            }
            if let Ok(Some(v)) = row.try_get::<f64, _>(idx) {
                if let Some(d) = Decimal::from_f64_retain(v) {
                    return d.round_dp(2);
                }
            }
            if let Ok(Some(s)) = row.try_get::<&str, _>(idx) {
                let cleaned = s.replace(',', "").trim().to_string();
                if let Ok(d) = cleaned.parse::<Decimal>() {
                    return d;
                }
            }
        }
    }
    Decimal::ZERO
}

async fn table_exists(client: &mut SqlClient, table: &str) -> bool {
    let q = format!(
        "SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE LOWER(TABLE_NAME) = LOWER('{}')",
        sql_escape_literal(table)
    );
    match client.query(q, &[]).await {
        Ok(s) => s.into_row().await.ok().flatten().is_some(),
        Err(_) => false,
    }
}

async fn resolve_default_data_dir(client: &mut SqlClient) -> String {
    let q = "SELECT CAST(SERVERPROPERTY('InstanceDefaultDataPath') AS NVARCHAR(400)) AS p";
    if let Ok(s) = client.query(q, &[]).await {
        if let Ok(Some(r)) = s.into_row().await {
            if let Some(p) = r.get::<&str, _>("p") {
                let trimmed = p.trim();
                if !trimmed.is_empty() {
                    return trimmed.to_string();
                }
            }
        }
    }
    "/var/opt/mssql/data/".to_string()
}

fn join_server_path(dir: &str, filename: &str) -> String {
    let sep = if dir.contains('\\') { '\\' } else { '/' };
    let trimmed = dir.trim_end_matches(['/', '\\']);
    format!("{trimmed}{sep}{filename}")
}

/// Convert a Jalali date string like `1405/01/15` or `14050115` to an approximate Gregorian `YYYY-MM-DD`,
/// or pass through ISO Gregorian dates. Falls back cleanly to current fiscal year start.
fn normalize_doc_date(raw: Option<&str>) -> String {
    if let Some(s) = raw {
        let digits_only: String = s.chars().filter(|c| c.is_ascii_digit()).collect();
        if digits_only.len() == 8 {
            if let (Ok(y), Ok(m), Ok(d)) = (
                digits_only[0..4].parse::<i32>(),
                digits_only[4..6].parse::<u32>(),
                digits_only[6..8].parse::<u32>(),
            ) {
                if (1900..=2100).contains(&y) && (1..=12).contains(&m) && (1..=31).contains(&d) {
                    return format!("{y:04}-{m:02}-{d:02}");
                }
                if (1300..=1500).contains(&y) && (1..=12).contains(&m) && (1..=31).contains(&d) {
                    let (gy, gm, gd) = jalali_to_gregorian(y, m as i32, d as i32);
                    return format!("{gy:04}-{gm:02}-{gd:02}");
                }
            }
        }
        if s.len() >= 10 && s.chars().nth(4) == Some('-') {
            return s[..10].to_string();
        }
    }
    let now = Utc::now().naive_utc().date();
    format!("{:04}-{:02}-{:02}", now.year(), now.month(), now.day())
}

/// Exact Jalali-to-Gregorian conversion (Kazimierz M. Borkowski / JDF algorithm).
fn jalali_to_gregorian(jy: i32, jm: i32, jd: i32) -> (i32, i32, i32) {
    let mut gy: i32;
    let mut jy_adj = jy;
    if jy_adj > 979 {
        gy = 1600;
        jy_adj -= 979;
    } else {
        gy = 621;
    }
    let mut days = 365 * jy_adj
        + (jy_adj / 33) * 8
        + ((jy_adj % 33) + 3) / 4
        + 78
        + jd
        + if jm < 7 {
            (jm - 1) * 31
        } else {
            (jm - 7) * 30 + 186
        };
    gy += 400 * (days / 146097);
    days %= 146097;
    if days > 36524 {
        days -= 1;
        gy += 100 * (days / 36524);
        days %= 36524;
        if days >= 365 {
            days += 1;
        }
    }
    gy += 4 * (days / 1461);
    days %= 1461;
    if days > 365 {
        gy += (days - 1) / 365;
        days = (days - 1) % 365;
    }
    let mut gd = days + 1;
    let leap = (gy % 4 == 0 && gy % 100 != 0) || (gy % 400 == 0);
    let sal_a = [
        0,
        31,
        if leap { 29 } else { 28 },
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
    ];
    let mut gm = 1;
    while gm <= 12 && gd > sal_a[gm as usize] {
        gd -= sal_a[gm as usize];
        gm += 1;
    }
    (gy, gm, gd)
}

/// Exact Gregorian-to-Jalali conversion (Kazimierz M. Borkowski / JDF algorithm).
fn gregorian_to_jalali(gy: i32, gm: i32, gd: i32) -> (i32, i32, i32) {
    let g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let gy2 = if gm > 2 { gy + 1 } else { gy };
    let mut days = 355666
        + (365 * gy)
        + ((gy2 + 3) / 4)
        - ((gy2 + 99) / 100)
        + ((gy2 + 399) / 400)
        + gd
        + g_d_m[(gm - 1) as usize];
    let mut jy = -1595 + (33 * (days / 12053));
    days %= 12053;
    jy += 4 * (days / 1461);
    days %= 1461;
    if days > 365 {
        jy += (days - 1) / 365;
        days = (days - 1) % 365;
    }
    let (jm, jd) = if days < 186 {
        (1 + days / 31, 1 + (days % 31))
    } else {
        (7 + (days - 186) / 30, 1 + ((days - 186) % 30))
    };
    (jy, jm, jd)
}

/// Exact Gregorian ISO start/end dates for a Jalali (solar) fiscal year.
fn solar_year_bounds(jy: i32) -> (String, String) {
    let (sy, sm, sd) = jalali_to_gregorian(jy, 1, 1);
    let (ny, nm, nd) = jalali_to_gregorian(jy + 1, 1, 1);
    let end_date = NaiveDate::from_ymd_opt(ny, nm as u32, nd as u32)
        .and_then(|d| d.pred_opt())
        .map(|d| d.format("%Y-%m-%d").to_string())
        .unwrap_or_else(|| format!("{ny:04}-03-20"));
    (format!("{sy:04}-{sm:02}-{sd:02}"), end_date)
}

fn parse_iso_date(s: &str) -> Option<(i32, i32, i32)> {
    let date_part = s.get(..10)?;
    let d = NaiveDate::parse_from_str(date_part, "%Y-%m-%d").ok()?;
    Some((d.year(), d.month() as i32, d.day() as i32))
}

fn infer_account_type(code: &str, name: &str) -> &'static str {
    let lower = name.to_lowercase();
    if lower.contains("درآمد") || lower.contains("فروش") || code.starts_with('4') {
        "REVENUE"
    } else if lower.contains("هزینه") || lower.contains("بهای تمام") || code.starts_with('5') || code.starts_with('6') {
        "EXPENSE"
    } else if lower.contains("سرمایه") || lower.contains("سود و زیان") || lower.contains("سهام") || code.starts_with('3') {
        "EQUITY"
    } else if lower.contains("بستانکار") || lower.contains("پرداختنی") || lower.contains("وام") || code.starts_with('2') {
        "LIABILITY"
    } else {
        "ASSET"
    }
}

fn add_default_business_and_fy(bundle: &mut AbnBundle, name: &str, stats: &mut ConversionStats) -> Result<()> {
    let now_dt = Utc::now().naive_utc();
    let now = now_dt.format("%Y-%m-%dT%H:%M:%S").to_string();
    bundle.push_row(
        "businesses",
        &json!({
            "id": 1,
            "name": name,
            "business_type": "COMPANY",
            "business_field": "TRADING",
            "owner_id": 1,
            "default_currency_id": 1,
            "created_at": now,
            "updated_at": now,
        }),
    )?;
    let (jy, _, _) = gregorian_to_jalali(now_dt.year(), now_dt.month() as i32, now_dt.day() as i32);
    let (start_date, end_date) = solar_year_bounds(jy);
    bundle.push_row(
        "fiscal_years",
        &json!({
            "id": 1,
            "business_id": 1,
            "title": format!("سال مالی {jy}"),
            "start_date": start_date,
            "end_date": end_date,
            "is_last": true,
            "inventory_valuation_method": "FIFO",
            "created_at": now,
            "updated_at": now,
        }),
    )?;
    stats.fiscal_years = 1;
    Ok(())
}

/// Rebuild `fiscal_years` from every distinct Jalali (solar) year present in `documents`
/// and reassign each document's `fiscal_year_id` to its exact matching fiscal year.
/// Falls back to keeping the default fiscal year when there are no documents.
fn finalize_fiscal_years_from_documents(
    bundle: &mut AbnBundle,
    stats: &mut ConversionStats,
) -> Result<()> {
    let mut doc_years: Vec<Option<i32>> = Vec::new();
    let mut unique_years: std::collections::BTreeSet<i32> = std::collections::BTreeSet::new();

    if let Some(docs) = bundle.tables.get("documents") {
        doc_years.reserve(docs.len());
        for doc in docs {
            let jy = doc
                .get("document_date")
                .and_then(|v| v.as_str())
                .and_then(parse_iso_date)
                .map(|(gy, gm, gd)| gregorian_to_jalali(gy, gm, gd).0);
            if let Some(y) = jy {
                unique_years.insert(y);
            }
            doc_years.push(jy);
        }
    }

    if unique_years.is_empty() {
        return Ok(());
    }

    let now = Utc::now().naive_utc().format("%Y-%m-%dT%H:%M:%S").to_string();
    let sorted_years: Vec<i32> = unique_years.into_iter().collect();
    let last_year = *sorted_years.last().unwrap();
    let mut year_to_fy_id: HashMap<i32, i64> = HashMap::new();
    let mut fy_rows: Vec<Value> = Vec::with_capacity(sorted_years.len());

    for (idx, jy) in sorted_years.iter().enumerate() {
        let fy_id = (idx + 1) as i64;
        year_to_fy_id.insert(*jy, fy_id);
        let (start_date, end_date) = solar_year_bounds(*jy);
        fy_rows.push(json!({
            "id": fy_id,
            "business_id": 1,
            "title": format!("سال مالی {jy}"),
            "start_date": start_date,
            "end_date": end_date,
            "is_last": *jy == last_year,
            "inventory_valuation_method": "FIFO",
            "created_at": now,
            "updated_at": now,
        }));
    }

    let default_fy_id = *year_to_fy_id.get(&last_year).unwrap_or(&1);
    if let Some(docs) = bundle.tables.get_mut("documents") {
        for (doc, jy_opt) in docs.iter_mut().zip(doc_years.into_iter()) {
            let fy_id = jy_opt
                .and_then(|y| year_to_fy_id.get(&y).copied())
                .unwrap_or(default_fy_id);
            if let Some(obj) = doc.as_object_mut() {
                obj.insert("fiscal_year_id".to_string(), json!(fy_id));
            }
        }
    }

    stats.fiscal_years = fy_rows.len();
    bundle.tables.insert("fiscal_years".to_string(), fy_rows);
    Ok(())
}

async fn extract_hamoon(
    client: &mut SqlClient,
    bundle: &mut AbnBundle,
    db_display: &str,
    stats: &mut ConversionStats,
    on_progress: &(dyn Fn(ProgressUpdate) + Send + Sync),
) -> Result<()> {
    let now = Utc::now().naive_utc().format("%Y-%m-%dT%H:%M:%S").to_string();
    add_default_business_and_fy(bundle, db_display, stats)?;

    // 1. Accounts (AccCodeBase / AccCodeIndex)
    on_progress(ProgressUpdate {
        percent: 45,
        message: "در حال استخراج سرفصل‌های حسابداری هامون...".to_string(),
    });
    let mut acc_code_to_id: HashMap<String, i64> = HashMap::new();
    let mut seen_acc_codes: HashSet<String> = HashSet::new();
    let mut next_acc_id: i64 = 1;

    for tbl in ["AccCodeBase", "AccCodeIndex"] {
        if !table_exists(client, tbl).await {
            continue;
        }
        let rows = client
            .query(format!("SELECT * FROM [{tbl}]"), &[])
            .await?
            .into_first_result()
            .await?;
        for row in rows {
            let Some(code) = first_string(&row, &["Code", "AccCode", "IdCode", "KolCode", "MoeinCode"]) else {
                continue;
            };
            if !seen_acc_codes.insert(code.clone()) {
                continue;
            }
            let name = first_string(&row, &["Name", "AccName", "Title", "Desc", "Sharh"])
                .unwrap_or_else(|| format!("حساب {code}"));
            let id = next_acc_id;
            next_acc_id += 1;
            acc_code_to_id.insert(code.clone(), id);
            bundle.push_row(
                "accounts",
                &json!({
                    "id": id,
                    "business_id": 1,
                    "code": code,
                    "name": name,
                    "account_type": infer_account_type(&code, &name),
                    "parent_id": Value::Null,
                    "created_at": now,
                    "updated_at": now,
                }),
            )?;
        }
    }
    stats.accounts = bundle.row_count("accounts");

    // 2. Persons (Custtomer)
    on_progress(ProgressUpdate {
        percent: 55,
        message: "در حال استخراج اشخاص و مشتریان هامون...".to_string(),
    });
    let mut cust_code_to_id: HashMap<String, i64> = HashMap::new();
    let mut seen_person_codes: HashSet<i64> = HashSet::new();
    let mut next_person_id: i64 = 1;

    if table_exists(client, "Custtomer").await {
        let rows = client
            .query("SELECT * FROM [Custtomer]", &[])
            .await?
            .into_first_result()
            .await?;
        for row in rows {
            let raw_code = first_string(&row, &["CustCode", "Code", "ID"]);
            let alias = first_string(&row, &["CustName", "Name", "FullName"])
                .unwrap_or_else(|| format!("شخص {}", raw_code.as_deref().unwrap_or("")));
            let numeric_code = raw_code
                .as_deref()
                .and_then(|s| s.parse::<i64>().ok())
                .filter(|c| seen_person_codes.insert(*c));
            let id = next_person_id;
            next_person_id += 1;
            if let Some(rc) = raw_code {
                cust_code_to_id.insert(rc, id);
            }
            bundle.push_row(
                "persons",
                &json!({
                    "id": id,
                    "business_id": 1,
                    "code": numeric_code,
                    "alias_name": alias,
                    "person_types": "[\"مشتری\"]",
                    "legal_entity_type": "natural",
                    "national_id": first_string(&row, &["KarNo", "MelliCode", "NationalCode"]),
                    "phone": first_string(&row, &["Tell", "Tel", "Phone"]),
                    "mobile": first_string(&row, &["Mobile", "Mob", "Cell"]),
                    "address": first_string(&row, &["Address", "Addr"]),
                    "postal_code": first_string(&row, &["PostCode", "PostalCode"]),
                    "created_at": now,
                    "updated_at": now,
                }),
            )?;
        }
    }
    stats.persons = bundle.row_count("persons");

    // 3. Bank accounts (BankData)
    on_progress(ProgressUpdate {
        percent: 62,
        message: "در حال استخراج اطلاعات بانک‌ها...".to_string(),
    });
    if table_exists(client, "BankData").await {
        let rows = client
            .query("SELECT * FROM [BankData]", &[])
            .await?
            .into_first_result()
            .await?;
        let mut next_bank_id: i64 = 1;
        for row in rows {
            let name = first_string(&row, &["BankName", "Name", "Title"])
                .unwrap_or_else(|| format!("حساب بانکی {next_bank_id}"));
            let code = first_string(&row, &["BankCode", "Code"])
                .unwrap_or_else(|| format!("BNK-{next_bank_id}"));
            bundle.push_row(
                "bank_accounts",
                &json!({
                    "id": next_bank_id,
                    "business_id": 1,
                    "code": code,
                    "name": name,
                    "branch": first_string(&row, &["Branch", "Shobe"]),
                    "account_number": first_string(&row, &["AcountNo", "AccountNo", "HesabNo"]),
                    "sheba_number": first_string(&row, &["Shaba", "Sheba", "IBAN"]),
                    "card_number": first_string(&row, &["CardNo", "KartNo"]),
                    "currency_id": 1,
                    "is_active": true,
                    "is_default": next_bank_id == 1,
                    "created_at": now,
                    "updated_at": now,
                }),
            )?;
            next_bank_id += 1;
        }
    }
    stats.bank_accounts = bundle.row_count("bank_accounts");

    // 4. Warehouses / Store
    on_progress(ProgressUpdate {
        percent: 68,
        message: "در حال استخراج انبارها...".to_string(),
    });
    if table_exists(client, "Store").await {
        let rows = client
            .query("SELECT * FROM [Store]", &[])
            .await?
            .into_first_result()
            .await?;
        let mut next_wh_id: i64 = 1;
        let mut seen_wh_codes = HashSet::new();
        for row in rows {
            let code = first_string(&row, &["StoreCode", "Code", "ID"])
                .unwrap_or_else(|| format!("WH-{next_wh_id}"));
            if !seen_wh_codes.insert(code.clone()) {
                continue;
            }
            let name = first_string(&row, &["StoreName", "Name", "Title"])
                .unwrap_or_else(|| format!("انبار {code}"));
            bundle.push_row(
                "warehouses",
                &json!({
                    "id": next_wh_id,
                    "business_id": 1,
                    "code": code,
                    "name": name,
                    "is_default": next_wh_id == 1,
                    "created_at": now,
                    "updated_at": now,
                }),
            )?;
            next_wh_id += 1;
        }
    }
    stats.warehouses = bundle.row_count("warehouses");

    // 5. Journal documents & lines (SanadHeader + SanadDeital)
    on_progress(ProgressUpdate {
        percent: 76,
        message: "در حال استخراج اسناد حسابداری هامون...".to_string(),
    });
    let mut sanad_to_doc_id: HashMap<String, i64> = HashMap::new();
    let mut next_doc_id: i64 = 1;
    let mut seen_doc_codes: HashSet<String> = HashSet::new();

    if table_exists(client, "SanadHeader").await {
        let rows = client
            .query("SELECT * FROM [SanadHeader]", &[])
            .await?
            .into_first_result()
            .await?;
        for row in rows {
            let raw_no = first_string(&row, &["SanadNo", "Code", "ID"])
                .unwrap_or_else(|| next_doc_id.to_string());
            let doc_code = if seen_doc_codes.insert(raw_no.clone()) {
                raw_no.clone()
            } else {
                let alt = format!("{raw_no}-{next_doc_id}");
                seen_doc_codes.insert(alt.clone());
                alt
            };
            let date_str = normalize_doc_date(
                first_string(&row, &["SanadDate", "Date"]).as_deref(),
            );
            let desc = first_string(&row, &["EDesc", "Desc", "Sharh", "Description"]);
            let doc_id = next_doc_id;
            next_doc_id += 1;
            sanad_to_doc_id.insert(raw_no, doc_id);
            bundle.push_row(
                "documents",
                &json!({
                    "id": doc_id,
                    "code": doc_code,
                    "business_id": 1,
                    "fiscal_year_id": 1,
                    "currency_id": 1,
                    "created_by_user_id": 1,
                    "registered_at": format!("{date_str}T00:00:00+00:00"),
                    "document_date": date_str,
                    "document_type": "MANUAL",
                    "is_proforma": false,
                    "description": desc,
                    "created_at": format!("{now}+00:00"),
                    "updated_at": format!("{now}+00:00"),
                }),
            )?;
        }
    }

    if table_exists(client, "SanadDeital").await {
        let rows = client
            .query("SELECT * FROM [SanadDeital]", &[])
            .await?
            .into_first_result()
            .await?;
        let mut next_line_id: i64 = 1;
        let mut doc_totals: BTreeMap<i64, (Decimal, Decimal)> = BTreeMap::new();
        for row in rows {
            let sanad_no = first_string(&row, &["SanadNo"]).unwrap_or_default();
            let Some(&doc_id) = sanad_to_doc_id.get(&sanad_no) else {
                continue;
            };
            let debit = first_decimal(&row, &["Debit", "Bed", "Debt"]);
            let credit = first_decimal(&row, &["Credit", "Bes", "Cred"]);
            let entry = doc_totals.entry(doc_id).or_insert((Decimal::ZERO, Decimal::ZERO));
            entry.0 += debit;
            entry.1 += credit;

            let acc_id = first_string(&row, &["Code", "AccCode"])
                .and_then(|c| acc_code_to_id.get(&c).copied());
            let person_id = first_string(&row, &["CustCode"])
                .and_then(|c| cust_code_to_id.get(&c).copied());
            let d1 = first_string(&row, &["EDesc1", "Desc", "Sharh"]).unwrap_or_default();
            let d2 = first_string(&row, &["Edesc2", "EDesc2"]).unwrap_or_default();
            let desc = format!("{d1} {d2}").trim().to_string();

            bundle.push_row(
                "document_lines",
                &json!({
                    "id": next_line_id,
                    "document_id": doc_id,
                    "account_id": acc_id,
                    "person_id": person_id,
                    "quantity": "0",
                    "debit": debit.round_dp(2).to_string(),
                    "credit": credit.round_dp(2).to_string(),
                    "description": if desc.is_empty() { Value::Null } else { Value::String(desc) },
                    "created_at": now,
                    "updated_at": now,
                }),
            )?;
            next_line_id += 1;
        }
        let unbalanced = doc_totals
            .values()
            .filter(|(d, c)| (*d - *c).abs() > Decimal::new(1, 2))
            .count();
        if unbalanced > 0 {
            stats.warnings.push(format!(
                "{unbalanced} سند حسابداری در مبدأ تراز نیستند؛ لطفاً پس از بازیابی در آبان بررسی شوند."
            ));
        }
    }
    stats.documents = bundle.row_count("documents");
    stats.document_lines = bundle.row_count("document_lines");
    Ok(())
}

async fn extract_holoo(
    client: &mut SqlClient,
    bundle: &mut AbnBundle,
    db_display: &str,
    stats: &mut ConversionStats,
    on_progress: &(dyn Fn(ProgressUpdate) + Send + Sync),
) -> Result<()> {
    let now = Utc::now().naive_utc().format("%Y-%m-%dT%H:%M:%S").to_string();

    let mut biz_name = db_display.to_string();
    if table_exists(client, "CompName").await {
        if let Ok(rows) = client
            .query("SELECT TOP 1 * FROM [CompName]", &[])
            .await?
            .into_first_result()
            .await
        {
            if let Some(r) = rows.first() {
                if let Some(n) = first_string(r, &["Name", "CompName", "C_Name", "Title"]) {
                    biz_name = n;
                }
            }
        }
    }
    add_default_business_and_fy(bundle, &biz_name, stats)?;

    // 1. Accounts (ACOUND_C)
    on_progress(ProgressUpdate {
        percent: 45,
        message: "در حال استخراج سرفصل‌های حسابداری هلو...".to_string(),
    });
    let mut seen_acc = HashSet::new();
    let mut next_acc_id: i64 = 1;
    if table_exists(client, "ACOUND_C").await {
        let rows = client
            .query("SELECT * FROM [ACOUND_C]", &[])
            .await?
            .into_first_result()
            .await?;
        for row in rows {
            let Some(code) = first_string(&row, &["Col_Code", "C_Code", "Code", "Sarfasl"]) else {
                continue;
            };
            if !seen_acc.insert(code.clone()) {
                continue;
            }
            let name = first_string(&row, &["Name", "Col_Name", "C_Name", "Title"])
                .unwrap_or_else(|| format!("حساب {code}"));
            bundle.push_row(
                "accounts",
                &json!({
                    "id": next_acc_id,
                    "business_id": 1,
                    "code": code,
                    "name": name,
                    "account_type": infer_account_type(&code, &name),
                    "parent_id": Value::Null,
                    "created_at": now,
                    "updated_at": now,
                }),
            )?;
            next_acc_id += 1;
        }
    }
    stats.accounts = bundle.row_count("accounts");

    // 2. Bank accounts (ACOUND_N)
    on_progress(ProgressUpdate {
        percent: 58,
        message: "در حال استخراج حساب‌های بانکی هلو...".to_string(),
    });
    if table_exists(client, "ACOUND_N").await {
        let rows = client
            .query("SELECT * FROM [ACOUND_N]", &[])
            .await?
            .into_first_result()
            .await?;
        let mut next_bank_id: i64 = 1;
        for row in rows {
            let name = first_string(&row, &["Bank", "Name", "C_Name"])
                .unwrap_or_else(|| format!("حساب بانکی {next_bank_id}"));
            let code = first_string(&row, &["C_Code", "Code", "Acc_Code"])
                .unwrap_or_else(|| format!("BNK-{next_bank_id}"));
            bundle.push_row(
                "bank_accounts",
                &json!({
                    "id": next_bank_id,
                    "business_id": 1,
                    "code": code,
                    "name": name,
                    "branch": first_string(&row, &["Shobe", "Branch"]),
                    "account_number": first_string(&row, &["N_Hesab", "AccountNo", "Hesab"]),
                    "sheba_number": first_string(&row, &["Shaba", "Sheba"]),
                    "card_number": first_string(&row, &["Kart", "CardNo"]),
                    "currency_id": 1,
                    "is_active": true,
                    "is_default": next_bank_id == 1,
                    "created_at": now,
                    "updated_at": now,
                }),
            )?;
            next_bank_id += 1;
        }
    }
    stats.bank_accounts = bundle.row_count("bank_accounts");

    // 3. Persons (CUSTOMER)
    on_progress(ProgressUpdate {
        percent: 70,
        message: "در حال استخراج اشخاص و مشتریان هلو...".to_string(),
    });
    if table_exists(client, "CUSTOMER").await {
        let rows = client
            .query("SELECT * FROM [CUSTOMER]", &[])
            .await?
            .into_first_result()
            .await?;
        let mut next_person_id: i64 = 1;
        let mut seen_codes = HashSet::new();
        for row in rows {
            let raw_code = first_string(&row, &["C_Code", "Code", "ID"]);
            let numeric_code = raw_code
                .as_deref()
                .and_then(|s| s.parse::<i64>().ok())
                .filter(|c| seen_codes.insert(*c));
            let alias = first_string(&row, &["C_Name", "Name", "CustName"])
                .unwrap_or_else(|| format!("شخص {next_person_id}"));
            bundle.push_row(
                "persons",
                &json!({
                    "id": next_person_id,
                    "business_id": 1,
                    "code": numeric_code,
                    "alias_name": alias,
                    "person_types": "[\"مشتری\"]",
                    "legal_entity_type": "natural",
                    "national_id": first_string(&row, &["NationalCode", "CodeMeli", "C_CodeMeli"]),
                    "economic_id": first_string(&row, &["EcoCode", "EconomicCode"]),
                    "phone": first_string(&row, &["C_Tel", "Tel", "Phone"]),
                    "mobile": first_string(&row, &["C_Mobile", "Mobile"]),
                    "address": first_string(&row, &["C_Address", "Address"]),
                    "postal_code": first_string(&row, &["C_PostCode", "PostCode"]),
                    "created_at": now,
                    "updated_at": now,
                }),
            )?;
            next_person_id += 1;
        }
    }
    stats.persons = bundle.row_count("persons");

    // 4. Products (ARTICLE)
    on_progress(ProgressUpdate {
        percent: 82,
        message: "در حال استخراج کالاها و خدمات هلو...".to_string(),
    });
    if table_exists(client, "ARTICLE").await {
        let rows = client
            .query("SELECT * FROM [ARTICLE]", &[])
            .await?
            .into_first_result()
            .await?;
        let mut next_prod_id: i64 = 1;
        let mut seen_codes = HashSet::new();
        for row in rows {
            let code = first_string(&row, &["A_Code", "Code"])
                .unwrap_or_else(|| format!("ART-{next_prod_id}"));
            if !seen_codes.insert(code.clone()) {
                continue;
            }
            let name = first_string(&row, &["A_Name", "Name"])
                .unwrap_or_else(|| format!("کالا {code}"));
            let sell_price = first_decimal(&row, &["Sel_Price", "Price", "SalePrice"]);
            let buy_price = first_decimal(&row, &["Buy_Price", "PurchasePrice"]);
            bundle.push_row(
                "products",
                &json!({
                    "id": next_prod_id,
                    "business_id": 1,
                    "item_type": "کالا",
                    "code": code,
                    "name": name,
                    "main_unit": first_string(&row, &["Vahed", "Unit"]),
                    "base_sales_price": sell_price.round_dp(2).to_string(),
                    "base_purchase_price": buy_price.round_dp(2).to_string(),
                    "track_inventory": true,
                    "is_sales_taxable": false,
                    "is_purchase_taxable": false,
                    "inventory_mode": "bulk",
                    "track_serial": false,
                    "track_barcode": false,
                    "auto_update_base_from_fx": false,
                    "created_at": now,
                    "updated_at": now,
                }),
            )?;
            next_prod_id += 1;
        }
    }
    stats.products = bundle.row_count("products");
    Ok(())
}

pub fn convert_backup_blocking(
    preview: &BackupPreview,
    output_path: &Path,
    sql_cfg: &SqlConfig,
    on_progress: impl Fn(ProgressUpdate) + Send + Sync,
) -> Result<ConversionResult> {
    if !preview.software.is_supported_for_convert() {
        bail!(
            "تبدیل خودکار برای نرم‌افزار «{}» هنوز پشتیبانی نمی‌شود.",
            preview.software.display_fa()
        );
    }

    let rt = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()?;

    rt.block_on(async {
        on_progress(ProgressUpdate {
            percent: 5,
            message: "در حال استخراج فایل .bak موقت...".to_string(),
        });

        let temp_dir = if !sql_cfg.server_backup_dir.trim().is_empty() {
            std::path::PathBuf::from(sql_cfg.server_backup_dir.trim())
        } else {
            std::env::temp_dir().join("aban-migrator")
        };
        let (local_bak_path, _inner) = extract_to_temp_bak(&preview.source_path, &temp_dir)?;
        let local_bak_str = local_bak_path.to_string_lossy().to_string();

        on_progress(ProgressUpdate {
            percent: 12,
            message: "در حال اتصال به SQL Server...".to_string(),
        });
        let mut master = connect_mssql(sql_cfg, "master").await?;

        let temp_db = format!("aban_mig_{}", &uuid::Uuid::new_v4().simple().to_string()[..12]);
        let bak_literal = sql_escape_literal(&local_bak_str);

        on_progress(ProgressUpdate {
            percent: 20,
            message: "در حال خواندن ساختار فایل‌ها از بکاپ...".to_string(),
        });
        let filelist = master
            .query(format!("RESTORE FILELISTONLY FROM DISK = N'{bak_literal}'"), &[])
            .await
            .context("دستور RESTORE FILELISTONLY ناموفق بود. دسترسی SQL Server به مسیر فایل بکاپ را بررسی کنید.")?
            .into_first_result()
            .await?;

        let data_dir = resolve_default_data_dir(&mut master).await;
        let mut moves = Vec::new();
        for (i, row) in filelist.iter().enumerate() {
            let logical = row.get::<&str, _>("LogicalName").unwrap_or("").trim();
            let ftype = row.get::<&str, _>("Type").unwrap_or("D").trim();
            if logical.is_empty() {
                continue;
            }
            let ext = if ftype.eq_ignore_ascii_case("L") { "ldf" } else { "mdf" };
            let target_file = join_server_path(&data_dir, &format!("{temp_db}_{i}.{ext}"));
            moves.push(format!(
                "MOVE N'{}' TO N'{}'",
                sql_escape_literal(logical),
                sql_escape_literal(&target_file)
            ));
        }

        if moves.is_empty() {
            let _ = std::fs::remove_file(&local_bak_path);
            bail!("هیچ فایل منطقی (.mdf/.ldf) در هدر بکاپ یافت نشد.");
        }

        on_progress(ProgressUpdate {
            percent: 32,
            message: "در حال بازیابی موقت دیتابیس در SQL Server...".to_string(),
        });
        let restore_sql = format!(
            "RESTORE DATABASE [{temp_db}] FROM DISK = N'{bak_literal}' WITH {}, REPLACE, RECOVERY",
            moves.join(", ")
        );
        if let Err(e) = master.execute(restore_sql, &[]).await {
            let _ = std::fs::remove_file(&local_bak_path);
            return Err(e).context("خطا هنگام بازیابی موقت دیتابیس (RESTORE DATABASE).");
        }

        // Always drop the temp DB and remove temp .bak even if extraction fails.
        let mut bundle = AbnBundle::new(
            preview.software.slug(),
            preview.database_name.as_deref().unwrap_or(&preview.inner_filename),
        );
        let mut stats = ConversionStats::default();

        let extract_res = async {
            let mut db_client = connect_mssql(sql_cfg, &temp_db).await?;
            let db_display = preview
                .database_name
                .clone()
                .unwrap_or_else(|| preview.inner_filename.clone());
            match preview.software {
                BackupSoftware::Hamoon => {
                    extract_hamoon(&mut db_client, &mut bundle, &db_display, &mut stats, &on_progress).await
                }
                BackupSoftware::Holoo => {
                    extract_holoo(&mut db_client, &mut bundle, &db_display, &mut stats, &on_progress).await
                }
                _ => unreachable!(),
            }
        }
        .await;

        on_progress(ProgressUpdate {
            percent: 90,
            message: "در حال پاکسازی دیتابیس موقت...".to_string(),
        });
        let drop_sql = format!(
            "IF DB_ID(N'{temp_db}') IS NOT NULL BEGIN ALTER DATABASE [{temp_db}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{temp_db}]; END"
        );
        let _ = master.execute(drop_sql, &[]).await;
        let _ = std::fs::remove_file(&local_bak_path);

        extract_res?;

        finalize_fiscal_years_from_documents(&mut bundle, &mut stats)?;

        on_progress(ProgressUpdate {
            percent: 95,
            message: "در حال ساخت و اعتبارسنجی نهایی فایل .abn...".to_string(),
        });
        let output_size = bundle.write_and_verify(output_path)?;

        on_progress(ProgressUpdate {
            percent: 100,
            message: "فایل .abn با موفقیت ساخته و تأیید شد.".to_string(),
        });

        Ok(ConversionResult {
            output_path: output_path.to_path_buf(),
            output_size,
            software: preview.software,
            database_name: preview
                .database_name
                .clone()
                .unwrap_or_else(|| preview.inner_filename.clone()),
            stats,
        })
    })
}

/// Pure-Rust zero-SQL-Server conversion directly from an uncompressed `.bak` / `.zip` archive.
pub fn convert_direct_blocking(
    preview: &BackupPreview,
    output_path: &Path,
    on_progress: impl Fn(ProgressUpdate) + Send + Sync,
) -> Result<ConversionResult> {
    if !preview.software.is_supported_for_convert() {
        bail!(
            "تبدیل خودکار برای نرم‌افزار «{}» هنوز پشتیبانی نمی‌شود.",
            preview.software.display_fa()
        );
    }

    on_progress(ProgressUpdate {
        percent: 10,
        message: "در حال خواندن فایل بکاپ بدون نیاز به SQL Server...".to_string(),
    });
    let (payload, _inner) = extract_payload(&preview.source_path)?;

    on_progress(ProgressUpdate {
        percent: 25,
        message: "در حال تحلیل صفحات باینری دیتابیس (MDF)...".to_string(),
    });
    let mdf = parse_bak_payload(&payload)?;

    let db_display = preview
        .database_name
        .clone()
        .unwrap_or_else(|| preview.inner_filename.clone());
    let mut bundle = AbnBundle::new(preview.software.slug(), &db_display);
    let mut stats = ConversionStats::default();
    let now = Utc::now().naive_utc().format("%Y-%m-%dT%H:%M:%S").to_string();

    add_default_business_and_fy(&mut bundle, &db_display, &mut stats)?;

    match preview.software {
        BackupSoftware::Hamoon => {
            on_progress(ProgressUpdate {
                percent: 42,
                message: "در حال استخراج سرفصل‌های حسابداری هامون...".to_string(),
            });
            let mut acc_code_to_id: HashMap<String, i64> = HashMap::new();
            let mut seen_acc_codes: HashSet<String> = HashSet::new();
            let mut next_acc_id: i64 = 1;

            for tbl in ["AccCodeBase", "AccCodeIndex", "AccCodeHazene", "AccCodeEatabar"] {
                for row in mdf.rows(tbl) {
                    let Some(code) = row.get_str(&["AccCode", "IndexCode", "HazeneCode", "EatabarCode", "Code"]) else {
                        continue;
                    };
                    if !seen_acc_codes.insert(code.clone()) {
                        continue;
                    }
                    let name = row
                        .get_str(&["AccName", "Name", "Title"])
                        .unwrap_or_else(|| format!("حساب {code}"));
                    let id = next_acc_id;
                    next_acc_id += 1;
                    acc_code_to_id.insert(code.clone(), id);
                    bundle.push_row(
                        "accounts",
                        &json!({
                            "id": id,
                            "business_id": 1,
                            "code": code,
                            "name": name,
                            "account_type": infer_account_type(&code, &name),
                            "parent_id": Value::Null,
                            "created_at": now,
                            "updated_at": now,
                        }),
                    )?;
                }
            }
            stats.accounts = bundle.row_count("accounts");

            on_progress(ProgressUpdate {
                percent: 55,
                message: "در حال استخراج اشخاص و بانک‌های هامون...".to_string(),
            });
            let mut cust_code_to_id: HashMap<String, i64> = HashMap::new();
            let mut seen_person_codes: HashSet<i64> = HashSet::new();
            let mut next_person_id: i64 = 1;
            for row in mdf.rows("Custtomer") {
                let raw_code = row.get_str(&["CustCode", "Code", "ID"]);
                let alias = row
                    .get_str(&["CustName", "Name", "FullName"])
                    .unwrap_or_else(|| format!("شخص {}", raw_code.as_deref().unwrap_or("")));
                let numeric_code = raw_code
                    .as_deref()
                    .and_then(|s| s.parse::<i64>().ok())
                    .filter(|c| seen_person_codes.insert(*c));
                let id = next_person_id;
                next_person_id += 1;
                if let Some(rc) = raw_code {
                    cust_code_to_id.insert(rc, id);
                }
                bundle.push_row(
                    "persons",
                    &json!({
                        "id": id,
                        "business_id": 1,
                        "code": numeric_code,
                        "alias_name": alias,
                        "person_types": "[\"مشتری\"]",
                        "legal_entity_type": "natural",
                        "national_id": row.get_str(&["KarNo", "MelliCode", "NationalCode"]),
                        "phone": row.get_str(&["Tell", "Tel", "Phone"]),
                        "mobile": row.get_str(&["Mobile", "Mob"]),
                        "address": row.get_str(&["Address", "Addr"]),
                        "postal_code": row.get_str(&["PostCode", "PostalCode"]),
                        "created_at": now,
                        "updated_at": now,
                    }),
                )?;
            }
            stats.persons = bundle.row_count("persons");

            let mut next_bank_id: i64 = 1;
            for tbl in ["bankinfo", "BankData"] {
                for row in mdf.rows(tbl) {
                    let name = row
                        .get_str(&["BankSection", "BankName", "AcountName", "Name"])
                        .unwrap_or_else(|| format!("حساب بانکی {next_bank_id}"));
                    let code = row
                        .get_str(&["BankNo", "BankCode", "Code"])
                        .unwrap_or_else(|| format!("BNK-{next_bank_id}"));
                    bundle.push_row(
                        "bank_accounts",
                        &json!({
                            "id": next_bank_id,
                            "business_id": 1,
                            "code": code,
                            "name": name,
                            "branch": row.get_str(&["BankSection", "Branch"]),
                            "account_number": row.get_str(&["AcountNo", "AccountNo"]),
                            "owner_name": row.get_str(&["AcountName"]),
                            "currency_id": 1,
                            "is_active": true,
                            "is_default": next_bank_id == 1,
                            "created_at": now,
                            "updated_at": now,
                        }),
                    )?;
                    next_bank_id += 1;
                }
            }
            stats.bank_accounts = bundle.row_count("bank_accounts");

            on_progress(ProgressUpdate {
                percent: 70,
                message: "در حال استخراج اسناد حسابداری هامون...".to_string(),
            });
            let mut sanad_to_doc_id: HashMap<String, i64> = HashMap::new();
            let mut seen_doc_codes: HashSet<String> = HashSet::new();
            let mut next_doc_id: i64 = 1;

            for row in mdf.rows("SanadHeader") {
                let raw_no = row
                    .get_str(&["SanadNo", "Code"])
                    .unwrap_or_else(|| next_doc_id.to_string());
                let doc_code = if seen_doc_codes.insert(raw_no.clone()) {
                    raw_no.clone()
                } else {
                    let alt = format!("{raw_no}-{next_doc_id}");
                    seen_doc_codes.insert(alt.clone());
                    alt
                };
                let date_str = normalize_doc_date(row.get_str(&["SanadDate", "Date"]).as_deref());
                let desc = row.get_str(&["shar", "sharRoz", "RoozBook", "EDesc"]);
                let doc_id = next_doc_id;
                next_doc_id += 1;
                sanad_to_doc_id.entry(raw_no).or_insert(doc_id);
                bundle.push_row(
                    "documents",
                    &json!({
                        "id": doc_id,
                        "code": doc_code,
                        "business_id": 1,
                        "fiscal_year_id": 1,
                        "currency_id": 1,
                        "created_by_user_id": 1,
                        "registered_at": format!("{date_str}T00:00:00+00:00"),
                        "document_date": date_str,
                        "document_type": "MANUAL",
                        "is_proforma": false,
                        "description": desc,
                        "created_at": format!("{now}+00:00"),
                        "updated_at": format!("{now}+00:00"),
                    }),
                )?;
            }

            let detail_rows = mdf.rows("SanadDeital");
            let total_details = detail_rows.len().max(1);
            let mut next_line_id: i64 = 1;
            let mut doc_totals: BTreeMap<i64, (Decimal, Decimal)> = BTreeMap::new();

            for (idx, row) in detail_rows.iter().enumerate() {
                if idx % 200 == 0 {
                    let pct = 70 + ((idx * 18) / total_details) as u8;
                    on_progress(ProgressUpdate {
                        percent: pct.min(88),
                        message: format!("در حال پردازش ردیف‌های اسناد ({idx} از {total_details})..."),
                    });
                }
                let sanad_no = row.get_str(&["SanadNo"]).unwrap_or_default();
                let Some(&doc_id) = sanad_to_doc_id.get(&sanad_no) else {
                    continue;
                };
                let debit = row.get_decimal(&["Debit", "Bed"]);
                let credit = row.get_decimal(&["Credit", "Bes"]);
                let entry = doc_totals.entry(doc_id).or_insert((Decimal::ZERO, Decimal::ZERO));
                entry.0 += debit;
                entry.1 += credit;

                let full_code = row.get_str(&["AccCode", "Code"]).unwrap_or_default();
                let acc_id = acc_code_to_id.get(&full_code).copied().or_else(|| {
                    if full_code.len() >= 10 {
                        acc_code_to_id.get(&full_code[..10]).copied()
                    } else {
                        None
                    }
                });
                let person_id = row
                    .get_str(&["CustCode"])
                    .and_then(|c| cust_code_to_id.get(&c).copied());
                let d0 = row.get_str(&["Discription"]).unwrap_or_default();
                let d1 = row.get_str(&["EDesc1"]).unwrap_or_default();
                let d2 = row.get_str(&["Edesc2", "EDesc2"]).unwrap_or_default();
                let desc = format!("{d0} {d1} {d2}").trim().to_string();

                bundle.push_row(
                    "document_lines",
                    &json!({
                        "id": next_line_id,
                        "document_id": doc_id,
                        "account_id": acc_id,
                        "person_id": person_id,
                        "quantity": "0",
                        "debit": debit.round_dp(2).to_string(),
                        "credit": credit.round_dp(2).to_string(),
                        "description": if desc.is_empty() { Value::Null } else { Value::String(desc) },
                        "created_at": now,
                        "updated_at": now,
                    }),
                )?;
                next_line_id += 1;
            }
            let unbalanced = doc_totals
                .values()
                .filter(|(d, c)| (*d - *c).abs() > Decimal::new(1, 2))
                .count();
            if unbalanced > 0 {
                stats.warnings.push(format!(
                    "{unbalanced} سند حسابداری در مبدأ تراز نیستند؛ لطفاً پس از بازیابی در آبان بررسی شوند."
                ));
            }
            stats.documents = bundle.row_count("documents");
            stats.document_lines = bundle.row_count("document_lines");
        }
        BackupSoftware::Holoo => {
            on_progress(ProgressUpdate {
                percent: 42,
                message: "در حال استخراج سرفصل‌های حسابداری هلو (SARFASL)...".to_string(),
            });
            let mut sarfasl_to_id: HashMap<String, i64> = HashMap::new();
            let mut seen_acc: HashSet<String> = HashSet::new();
            let mut next_acc_id: i64 = 1;

            for tbl in ["SARFASL", "ACOUND_C"] {
                for row in mdf.rows(tbl) {
                    if row.get_bool(&["Delete"]) {
                        continue;
                    }
                    let Some(code) = row.get_str(&["Sarfasl_Code", "Col_Code", "C_Code", "Code"]) else {
                        continue;
                    };
                    if !seen_acc.insert(code.clone()) {
                        continue;
                    }
                    let name = row
                        .get_str(&["Sarfasl_Name", "Name", "Col_Name", "Title"])
                        .unwrap_or_else(|| format!("حساب {code}"));
                    let id = next_acc_id;
                    next_acc_id += 1;
                    sarfasl_to_id.insert(code.clone(), id);
                    bundle.push_row(
                        "accounts",
                        &json!({
                            "id": id,
                            "business_id": 1,
                            "code": code,
                            "name": name,
                            "account_type": infer_account_type(&code, &name),
                            "parent_id": Value::Null,
                            "created_at": now,
                            "updated_at": now,
                        }),
                    )?;
                }
            }
            stats.accounts = bundle.row_count("accounts");

            on_progress(ProgressUpdate {
                percent: 52,
                message: "در حال استخراج اشخاص، بانک‌ها و کالاهای هلو...".to_string(),
            });
            let mut next_bank_id: i64 = 1;
            for row in mdf.rows("ACOUND_N") {
                let name = row
                    .get_str(&["MyNameAcound", "TaitleBank", "Bank", "Name"])
                    .unwrap_or_else(|| format!("حساب بانکی {next_bank_id}"));
                let code = row
                    .get_str(&["Id", "C_Code", "Code"])
                    .unwrap_or_else(|| format!("BNK-{next_bank_id}"));
                bundle.push_row(
                    "bank_accounts",
                    &json!({
                        "id": next_bank_id,
                        "business_id": 1,
                        "code": code,
                        "name": name,
                        "branch": row.get_str(&["Branch_Name", "Shobe"]),
                        "account_number": row.get_str(&["Account_N", "N_Hesab"]),
                        "sheba_number": row.get_str(&["Sheba_Num", "Shaba"]),
                        "card_number": row.get_str(&["Kart_Num", "Kart"]),
                        "currency_id": 1,
                        "is_active": true,
                        "is_default": next_bank_id == 1,
                        "created_at": now,
                        "updated_at": now,
                    }),
                )?;
                next_bank_id += 1;
            }
            stats.bank_accounts = bundle.row_count("bank_accounts");

            let mut next_wh_id: i64 = 1;
            let mut seen_wh = HashSet::new();
            for row in mdf.rows("TYPE_ANB") {
                let code = row
                    .get_str(&["Type_Anbar_C"])
                    .unwrap_or_else(|| format!("WH-{next_wh_id}"));
                if !seen_wh.insert(code.clone()) {
                    continue;
                }
                let name = row
                    .get_str(&["Type_Anbar_N"])
                    .unwrap_or_else(|| format!("انبار {code}"));
                bundle.push_row(
                    "warehouses",
                    &json!({
                        "id": next_wh_id,
                        "business_id": 1,
                        "code": code,
                        "name": name,
                        "is_default": next_wh_id == 1,
                        "created_at": now,
                        "updated_at": now,
                    }),
                )?;
                next_wh_id += 1;
            }
            stats.warehouses = bundle.row_count("warehouses");

            let mut next_person_id: i64 = 1;
            let mut seen_pc = HashSet::new();
            for row in mdf.rows("CUSTOMER") {
                if row.get_bool(&["Delete"]) {
                    continue;
                }
                let raw_code = row.get_str(&["C_Code", "Code"]);
                let numeric_code = raw_code
                    .as_deref()
                    .and_then(|s| s.parse::<i64>().ok())
                    .filter(|c| seen_pc.insert(*c));
                let alias = row
                    .get_str(&["C_Name", "C_AliasName", "CoName", "Name"])
                    .unwrap_or_else(|| format!("شخص {next_person_id}"));
                bundle.push_row(
                    "persons",
                    &json!({
                        "id": next_person_id,
                        "business_id": 1,
                        "code": numeric_code,
                        "alias_name": alias,
                        "person_types": "[\"مشتری\"]",
                        "legal_entity_type": "natural",
                        "national_id": row.get_str(&["National_Code", "NationalCode"]),
                        "economic_id": row.get_str(&["Economic_Code", "EcoCode"]),
                        "phone": row.get_str(&["C_Tel", "Tel"]),
                        "mobile": row.get_str(&["C_Mobile", "Mobile"]),
                        "address": row.get_str(&["C_Address", "Address"]),
                        "created_at": now,
                        "updated_at": now,
                    }),
                )?;
                next_person_id += 1;
            }
            stats.persons = bundle.row_count("persons");

            let mut next_prod_id: i64 = 1;
            let mut seen_art = HashSet::new();
            for row in mdf.rows("ARTICLE") {
                if row.get_bool(&["Delete"]) {
                    continue;
                }
                let code = row
                    .get_str(&["A_Code", "Code"])
                    .unwrap_or_else(|| format!("ART-{next_prod_id}"));
                if !seen_art.insert(code.clone()) {
                    continue;
                }
                let name = row
                    .get_str(&["A_Name", "Name"])
                    .unwrap_or_else(|| format!("کالا {code}"));
                bundle.push_row(
                    "products",
                    &json!({
                        "id": next_prod_id,
                        "business_id": 1,
                        "item_type": "کالا",
                        "code": code,
                        "name": name,
                        "base_sales_price": row.get_decimal(&["Sel_Price", "Price"]).round_dp(2).to_string(),
                        "base_purchase_price": row.get_decimal(&["Buy_Price"]).round_dp(2).to_string(),
                        "track_inventory": true,
                        "is_sales_taxable": row.get_bool(&["Include_Tax"]),
                        "is_purchase_taxable": false,
                        "inventory_mode": "bulk",
                        "track_serial": false,
                        "track_barcode": false,
                        "auto_update_base_from_fx": false,
                        "created_at": now,
                        "updated_at": now,
                    }),
                )?;
                next_prod_id += 1;
            }
            stats.products = bundle.row_count("products");

            on_progress(ProgressUpdate {
                percent: 66,
                message: "در حال استخراج اسناد حسابداری هلو (SANAD / SND_LIST)...".to_string(),
            });
            let mut sanad_to_doc_id: HashMap<String, i64> = HashMap::new();
            let mut seen_dc = HashSet::new();
            let mut next_doc_id: i64 = 1;
            for row in mdf.rows("SANAD") {
                if row.get_bool(&["Delete"]) {
                    continue;
                }
                let raw_no = row
                    .get_str(&["Sanad_Code"])
                    .unwrap_or_else(|| next_doc_id.to_string());
                let doc_code = if seen_dc.insert(raw_no.clone()) {
                    raw_no.clone()
                } else {
                    let alt = format!("{raw_no}-{next_doc_id}");
                    seen_dc.insert(alt.clone());
                    alt
                };
                let date_str = normalize_doc_date(row.get_str(&["Sanad_Date"]).as_deref());
                let desc = row.get_str(&["Comment"]);
                let doc_id = next_doc_id;
                next_doc_id += 1;
                sanad_to_doc_id.entry(raw_no).or_insert(doc_id);
                bundle.push_row(
                    "documents",
                    &json!({
                        "id": doc_id,
                        "code": doc_code,
                        "business_id": 1,
                        "fiscal_year_id": 1,
                        "currency_id": 1,
                        "created_by_user_id": 1,
                        "registered_at": format!("{date_str}T00:00:00+00:00"),
                        "document_date": date_str,
                        "document_type": "MANUAL",
                        "is_proforma": false,
                        "description": desc,
                        "created_at": format!("{now}+00:00"),
                        "updated_at": format!("{now}+00:00"),
                    }),
                )?;
            }

            let snd_rows = mdf.rows("SND_LIST");
            let total_snd = snd_rows.len().max(1);
            let mut next_line_id: i64 = 1;
            let mut doc_totals: BTreeMap<i64, (Decimal, Decimal)> = BTreeMap::new();

            for (idx, row) in snd_rows.iter().enumerate() {
                if idx % 300 == 0 {
                    let pct = 66 + ((idx * 24) / total_snd) as u8;
                    on_progress(ProgressUpdate {
                        percent: pct.min(90),
                        message: format!("در حال پردازش ردیف‌های اسناد هلو ({idx} از {total_snd})..."),
                    });
                }
                let sanad_no = row.get_str(&["Sanad_Code"]).unwrap_or_default();
                let Some(&doc_id) = sanad_to_doc_id.get(&sanad_no) else {
                    continue;
                };
                let debit = row.get_decimal(&["Bed"]);
                let credit = row.get_decimal(&["Bes"]);
                let entry = doc_totals.entry(doc_id).or_insert((Decimal::ZERO, Decimal::ZERO));
                entry.0 += debit;
                entry.1 += credit;

                let col = row.get_str(&["Col_Code"]).unwrap_or_default();
                let moien = row.get_str(&["Moien_Code"]).unwrap_or_default();
                let tafz = row.get_str(&["Tafzili_Code"]).unwrap_or_default();
                let full_code = format!("{col}{moien}{tafz}");
                let acc_id = sarfasl_to_id
                    .get(&full_code)
                    .or_else(|| sarfasl_to_id.get(&format!("{col}{moien}")))
                    .or_else(|| sarfasl_to_id.get(&col))
                    .copied();

                bundle.push_row(
                    "document_lines",
                    &json!({
                        "id": next_line_id,
                        "document_id": doc_id,
                        "account_id": acc_id,
                        "person_id": Value::Null,
                        "quantity": "0",
                        "debit": debit.round_dp(2).to_string(),
                        "credit": credit.round_dp(2).to_string(),
                        "description": row.get_str(&["Comment_Line"]),
                        "created_at": now,
                        "updated_at": now,
                    }),
                )?;
                next_line_id += 1;
            }
            let unbalanced = doc_totals
                .values()
                .filter(|(d, c)| (*d - *c).abs() > Decimal::new(1, 2))
                .count();
            if unbalanced > 0 {
                stats.warnings.push(format!(
                    "{unbalanced} سند حسابداری در مبدأ تراز نیستند؛ لطفاً پس از بازیابی در آبان بررسی شوند."
                ));
            }
            stats.documents = bundle.row_count("documents");
            stats.document_lines = bundle.row_count("document_lines");
        }
        _ => unreachable!(),
    }

    finalize_fiscal_years_from_documents(&mut bundle, &mut stats)?;

    on_progress(ProgressUpdate {
        percent: 94,
        message: "در حال ساخت و اعتبارسنجی نهایی فایل .abn...".to_string(),
    });
    let output_size = bundle.write_and_verify(output_path)?;

    on_progress(ProgressUpdate {
        percent: 100,
        message: "فایل .abn با موفقیت و بدون نیاز به SQL Server ساخته شد!".to_string(),
    });

    Ok(ConversionResult {
        output_path: output_path.to_path_buf(),
        output_size,
        software: preview.software,
        database_name: db_display,
        stats,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn jalali_to_gregorian_known_dates() {
        // 1405/01/01 == 2026-03-21
        assert_eq!(jalali_to_gregorian(1405, 1, 1), (2026, 3, 21));
        // 1405/10/09 == 2026-12-30
        assert_eq!(jalali_to_gregorian(1405, 10, 9), (2026, 12, 30));
        // 1403/01/01 == 2024-03-20 (leap cycle check)
        assert_eq!(jalali_to_gregorian(1403, 1, 1), (2024, 3, 20));
    }

    #[test]
    fn gregorian_to_jalali_round_trips_40_years() {
        assert_eq!(gregorian_to_jalali(2026, 3, 21), (1405, 1, 1));
        assert_eq!(gregorian_to_jalali(2026, 12, 30), (1405, 10, 9));
        assert_eq!(gregorian_to_jalali(2022, 7, 23), (1401, 5, 1));
        assert_eq!(gregorian_to_jalali(2023, 8, 5), (1402, 5, 14));
        let mut d = NaiveDate::from_ymd_opt(2000, 1, 1).unwrap();
        let end = NaiveDate::from_ymd_opt(2040, 12, 31).unwrap();
        while d <= end {
            let (jy, jm, jd) = gregorian_to_jalali(d.year(), d.month() as i32, d.day() as i32);
            let (gy, gm, gd) = jalali_to_gregorian(jy, jm, jd);
            assert_eq!((gy, gm, gd), (d.year(), d.month() as i32, d.day() as i32));
            d = d.succ_opt().unwrap();
        }
    }

    #[test]
    fn solar_year_bounds_are_exact() {
        assert_eq!(solar_year_bounds(1401), ("2022-03-21".into(), "2023-03-20".into()));
        assert_eq!(solar_year_bounds(1402), ("2023-03-21".into(), "2024-03-19".into()));
        assert_eq!(solar_year_bounds(1403), ("2024-03-20".into(), "2025-03-20".into()));
        assert_eq!(solar_year_bounds(1405), ("2026-03-21".into(), "2027-03-20".into()));
    }

    #[test]
    fn builds_multiple_fiscal_years_from_documents() {
        let mut bundle = AbnBundle::new("holoo", "TestDB");
        let mut stats = ConversionStats::default();
        add_default_business_and_fy(&mut bundle, "TestDB", &mut stats).unwrap();
        bundle
            .push_row("documents", &json!({"id": 1, "document_date": "2022-07-23", "fiscal_year_id": 1}))
            .unwrap();
        bundle
            .push_row("documents", &json!({"id": 2, "document_date": "2023-08-05", "fiscal_year_id": 1}))
            .unwrap();
        bundle
            .push_row("documents", &json!({"id": 3, "document_date": "2024-03-20", "fiscal_year_id": 1}))
            .unwrap();
        finalize_fiscal_years_from_documents(&mut bundle, &mut stats).unwrap();
        assert_eq!(stats.fiscal_years, 3);
        let fys = bundle.tables.get("fiscal_years").unwrap();
        assert_eq!(fys[0]["title"], "سال مالی 1401");
        assert_eq!(fys[0]["is_last"], false);
        assert_eq!(fys[1]["title"], "سال مالی 1402");
        assert_eq!(fys[1]["is_last"], false);
        assert_eq!(fys[2]["title"], "سال مالی 1403");
        assert_eq!(fys[2]["is_last"], true);
        let docs = bundle.tables.get("documents").unwrap();
        assert_eq!(docs[0]["fiscal_year_id"], 1);
        assert_eq!(docs[1]["fiscal_year_id"], 2);
        assert_eq!(docs[2]["fiscal_year_id"], 3);
    }

    #[test]
    fn normalizes_doc_dates_correctly() {
        assert_eq!(normalize_doc_date(Some("1405/01/01")), "2026-03-21");
        assert_eq!(normalize_doc_date(Some("14051009")), "2026-12-30");
        assert_eq!(normalize_doc_date(Some("2026-05-10")), "2026-05-10");
    }

    #[test]
    fn infers_account_types() {
        assert_eq!(infer_account_type("101", "صندوق"), "ASSET");
        assert_eq!(infer_account_type("201", "حساب‌های پرداختنی"), "LIABILITY");
        assert_eq!(infer_account_type("301", "سرمایه"), "EQUITY");
        assert_eq!(infer_account_type("401", "فروش"), "REVENUE");
        assert_eq!(infer_account_type("501", "هزینه اجاره"), "EXPENSE");
    }
}

