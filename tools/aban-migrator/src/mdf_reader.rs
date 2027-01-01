//! Pure-Rust uncompressed SQL Server backup (.bak / MTF) & MDF 8KB data-page reader.
//!
//! Reads SQL Server 2005–2022 uncompressed `TAPE` backups directly from bytes with
//! **zero SQL Server installation, zero Docker, and zero ODBC drivers required**.

use crate::model::normalize_persian;
use anyhow::{bail, Result};
use chrono::{Duration, NaiveDate};
use encoding_rs::WINDOWS_1256;
use rust_decimal::Decimal;
use std::collections::HashMap;

const PAGE_SIZE: usize = 8192;

#[derive(Debug, Clone)]
pub struct ColDef {
    pub colid: i32,
    pub name: String,
    pub xtype: u8,
    pub length: i16,
    #[allow(dead_code)]
    pub prec: u8,
    pub scale: u8,
}

impl ColDef {
    pub fn is_variable(&self) -> bool {
        matches!(self.xtype, 165 | 167 | 231 | 34 | 35 | 99 | 241)
    }

    pub fn fixed_byte_len(&self) -> usize {
        match self.xtype {
            48 => 1,                        // tinyint
            52 => 2,                        // smallint
            56 => 4,                        // int
            58 => 4,                        // smalldatetime
            59 => 4,                        // real
            60 => 8,                        // money
            61 => 8,                        // datetime
            62 => 8,                        // float
            104 => 0,                       // bit (packed separately, 8 per byte)
            106 | 108 => self.length.max(0) as usize, // decimal/numeric
            122 => 4,                       // smallmoney
            127 => 8,                       // bigint
            36 => 16,                       // uniqueidentifier
            40 => 3,                        // date
            41 => 5,                        // time (default)
            42 => 8,                        // datetime2 (default)
            43 => 10,                       // datetimeoffset (default)
            173 | 175 | 239 => self.length.max(0) as usize, // binary/char/nchar
            _ => self.length.max(0) as usize,
        }
    }
}

#[derive(Debug, Clone)]
pub enum SqlVal {
    Null,
    Text(String),
    Int(i64),
    Float(f64),
    Decimal(Decimal),
    Bool(bool),
    Date(String),
}

impl SqlVal {
    pub fn as_string(&self) -> Option<String> {
        match self {
            SqlVal::Null => None,
            SqlVal::Text(s) => {
                let n = normalize_persian(s);
                if n.is_empty() { None } else { Some(n) }
            }
            SqlVal::Int(v) => Some(v.to_string()),
            SqlVal::Float(v) => {
                if v.fract() == 0.0 && v.abs() < 1e15 {
                    Some(format!("{:.0}", v))
                } else {
                    Some(format!("{v}"))
                }
            }
            SqlVal::Decimal(d) => Some(d.normalize().to_string()),
            SqlVal::Bool(b) => Some(if *b { "1" } else { "0" }.to_string()),
            SqlVal::Date(d) => Some(d.clone()),
        }
    }

    pub fn as_decimal(&self) -> Decimal {
        match self {
            SqlVal::Decimal(d) => *d,
            SqlVal::Int(v) => Decimal::from(*v),
            SqlVal::Float(v) => Decimal::from_f64_retain(*v).map(|d| d.round_dp(2)).unwrap_or(Decimal::ZERO),
            SqlVal::Text(s) => s.replace(',', "").trim().parse::<Decimal>().unwrap_or(Decimal::ZERO),
            _ => Decimal::ZERO,
        }
    }
}

#[derive(Debug, Clone)]
pub struct ParsedRow {
    cols: HashMap<String, SqlVal>,
}

impl ParsedRow {
    pub fn get_str(&self, candidates: &[&str]) -> Option<String> {
        for c in candidates {
            if let Some(v) = self.cols.get(&c.to_lowercase()) {
                if let Some(s) = v.as_string() {
                    return Some(s);
                }
            }
        }
        None
    }

    pub fn get_decimal(&self, candidates: &[&str]) -> Decimal {
        for c in candidates {
            if let Some(v) = self.cols.get(&c.to_lowercase()) {
                let d = v.as_decimal();
                if d != Decimal::ZERO {
                    return d;
                }
            }
        }
        Decimal::ZERO
    }

    pub fn get_bool(&self, candidates: &[&str]) -> bool {
        for c in candidates {
            if let Some(v) = self.cols.get(&c.to_lowercase()) {
                return match v {
                    SqlVal::Bool(b) => *b,
                    SqlVal::Int(n) => *n != 0,
                    SqlVal::Text(s) => s == "1" || s.eq_ignore_ascii_case("true"),
                    _ => false,
                };
            }
        }
        false
    }
}

#[derive(Debug)]
pub struct MdfDatabase {
    pub tables: HashMap<String, Vec<ParsedRow>>,
    pub table_counts: HashMap<String, usize>,
}

impl MdfDatabase {
    pub fn rows(&self, table: &str) -> &[ParsedRow] {
        self.tables
            .get(&table.to_lowercase())
            .map(|v| v.as_slice())
            .unwrap_or(&[])
    }
}

fn find_bytes(haystack: &[u8], needle: &[u8], from: usize) -> Option<usize> {
    if from >= haystack.len() || needle.is_empty() || needle.len() > haystack.len() - from {
        return None;
    }
    haystack[from..]
        .windows(needle.len())
        .position(|w| w == needle)
        .map(|p| p + from)
}

fn decode_row_raw<'a>(page: &'a [u8], slot_off: usize) -> Option<(&'a [u8], usize, &'a [u8], Vec<Option<&'a [u8]>>)> {
    if slot_off < 96 || slot_off + 4 > PAGE_SIZE {
        return None;
    }
    let status_a = page[slot_off];
    // Record type bits 1..=3: 0 = primary data record
    if ((status_a >> 1) & 0x07) != 0 {
        return None;
    }
    let has_null_bitmap = (status_a & 0x10) != 0;
    let has_var_cols = (status_a & 0x20) != 0;

    let fixed_end = u16::from_le_bytes([page[slot_off + 2], page[slot_off + 3]]) as usize;
    if fixed_end < 4 || slot_off + fixed_end + 2 > PAGE_SIZE {
        return None;
    }
    let mut pos = slot_off + fixed_end;
    let ncols = u16::from_le_bytes([page[pos], page[pos + 1]]) as usize;
    pos += 2;
    let null_bytes = if has_null_bitmap { (ncols + 7) / 8 } else { 0 };
    if pos + null_bytes > PAGE_SIZE {
        return None;
    }
    let null_bm = &page[pos..pos + null_bytes];
    pos += null_bytes;

    let mut vcols = Vec::new();
    if has_var_cols && pos + 2 <= PAGE_SIZE {
        let nvar = u16::from_le_bytes([page[pos], page[pos + 1]]) as usize;
        pos += 2;
        if nvar < 512 && pos + nvar * 2 <= PAGE_SIZE {
            let mut ends = Vec::with_capacity(nvar);
            for i in 0..nvar {
                ends.push(u16::from_le_bytes([page[pos + i * 2], page[pos + i * 2 + 1]]));
            }
            let mut cur = pos + nvar * 2;
            for e in ends {
                if (e & 0x8000) != 0 {
                    // Complex/LOB/row-overflow pointer
                    vcols.push(None);
                    cur = slot_off + (e & 0x7FFF) as usize;
                } else {
                    let real_end = slot_off + e as usize;
                    if cur <= real_end && real_end <= PAGE_SIZE {
                        vcols.push(Some(&page[cur..real_end]));
                    } else {
                        vcols.push(Some(&[]));
                    }
                    cur = real_end;
                }
            }
        }
    }

    Some((&page[slot_off + 4..slot_off + fixed_end], ncols, null_bm, vcols))
}

fn decode_utf16le(bytes: &[u8]) -> String {
    let u16s: Vec<u16> = bytes
        .chunks_exact(2)
        .map(|c| u16::from_le_bytes([c[0], c[1]]))
        .collect();
    String::from_utf16_lossy(&u16s).trim_end_matches('\0').to_string()
}

fn decode_cp1256(bytes: &[u8]) -> String {
    let (cow, _, _) = WINDOWS_1256.decode(bytes);
    cow.trim_end_matches('\0').to_string()
}

fn decode_sql_decimal(bytes: &[u8], scale: u8) -> Decimal {
    if bytes.is_empty() {
        return Decimal::ZERO;
    }
    let positive = bytes[0] == 1;
    let mut mag: i128 = 0;
    for (i, &b) in bytes[1..].iter().enumerate() {
        if i >= 16 {
            break;
        }
        mag |= (b as i128) << (8 * i);
    }
    let signed = if positive { mag } else { -mag };
    Decimal::try_from_i128_with_scale(signed, scale as u32).unwrap_or(Decimal::ZERO)
}

fn decode_sql_datetime(bytes: &[u8]) -> Option<String> {
    if bytes.len() < 8 {
        return None;
    }
    let days = i32::from_le_bytes([bytes[4], bytes[5], bytes[6], bytes[7]]);
    if !(-40_000..=100_000).contains(&days) {
        return None;
    }
    let base = NaiveDate::from_ymd_opt(1900, 1, 1)?;
    let d = base + Duration::days(days as i64);
    Some(d.format("%Y-%m-%d").to_string())
}

fn decode_sql_smalldatetime(bytes: &[u8]) -> Option<String> {
    if bytes.len() < 4 {
        return None;
    }
    let days = u16::from_le_bytes([bytes[2], bytes[3]]);
    let base = NaiveDate::from_ymd_opt(1900, 1, 1)?;
    let d = base + Duration::days(days as i64);
    Some(d.format("%Y-%m-%d").to_string())
}

fn decode_fixed_val(col: &ColDef, slice: &[u8]) -> SqlVal {
    match col.xtype {
        48 if !slice.is_empty() => SqlVal::Int(slice[0] as i64),
        52 if slice.len() >= 2 => SqlVal::Int(i16::from_le_bytes([slice[0], slice[1]]) as i64),
        56 if slice.len() >= 4 => {
            SqlVal::Int(i32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]) as i64)
        }
        127 if slice.len() >= 8 => SqlVal::Int(i64::from_le_bytes(slice[0..8].try_into().unwrap())),
        59 if slice.len() >= 4 => {
            let v = f32::from_le_bytes(slice[0..4].try_into().unwrap()) as f64;
            if v.is_finite() { SqlVal::Float(v) } else { SqlVal::Null }
        }
        62 if slice.len() >= 8 => {
            let v = f64::from_le_bytes(slice[0..8].try_into().unwrap());
            if v.is_finite() { SqlVal::Float(v) } else { SqlVal::Null }
        }
        60 if slice.len() >= 8 => {
            // SQL Server money = 64-bit signed scaled by 10000
            let hi = i32::from_le_bytes(slice[0..4].try_into().unwrap()) as i64;
            let lo = u32::from_le_bytes(slice[4..8].try_into().unwrap()) as i64;
            let raw = (hi << 32) | lo;
            SqlVal::Decimal(Decimal::from_i128_with_scale(raw as i128, 4))
        }
        122 if slice.len() >= 4 => {
            let raw = i32::from_le_bytes(slice[0..4].try_into().unwrap());
            SqlVal::Decimal(Decimal::from_i128_with_scale(raw as i128, 4))
        }
        106 | 108 => SqlVal::Decimal(decode_sql_decimal(slice, col.scale)),
        61 => decode_sql_datetime(slice).map(SqlVal::Date).unwrap_or(SqlVal::Null),
        58 => decode_sql_smalldatetime(slice).map(SqlVal::Date).unwrap_or(SqlVal::Null),
        175 => SqlVal::Text(decode_cp1256(slice).trim().to_string()),
        239 => SqlVal::Text(decode_utf16le(slice).trim().to_string()),
        _ => SqlVal::Null,
    }
}

fn is_col_null(null_bm: &[u8], col_idx: usize) -> bool {
    let byte_idx = col_idx / 8;
    let bit_idx = col_idx % 8;
    if byte_idx >= null_bm.len() {
        return false;
    }
    (null_bm[byte_idx] & (1 << bit_idx)) != 0
}

fn decode_table_row(cols: &[ColDef], fix: &[u8], null_bm: &[u8], vcols: &[Option<&[u8]>]) -> ParsedRow {
    let mut map = HashMap::with_capacity(cols.len());
    let mut fpos: usize = 0;
    let mut vidx: usize = 0;
    let mut bit_byte_offset: Option<usize> = None;
    let mut bit_pos: u8 = 0;

    for (i, col) in cols.iter().enumerate() {
        let null = is_col_null(null_bm, i);
        if col.is_variable() {
            let val = if null || vidx >= vcols.len() {
                SqlVal::Null
            } else if let Some(bytes) = vcols[vidx] {
                match col.xtype {
                    231 => SqlVal::Text(decode_utf16le(bytes)),
                    167 => SqlVal::Text(decode_cp1256(bytes)),
                    _ => SqlVal::Null,
                }
            } else {
                SqlVal::Null
            };
            vidx += 1;
            map.insert(col.name.to_lowercase(), val);
        } else if col.xtype == 104 {
            // bit column: packed 8 bits per byte
            let b_off = match bit_byte_offset {
                Some(off) if bit_pos < 8 => off,
                _ => {
                    let off = fpos;
                    fpos += 1;
                    bit_byte_offset = Some(off);
                    bit_pos = 0;
                    off
                }
            };
            let val = if null || b_off >= fix.len() {
                SqlVal::Null
            } else {
                SqlVal::Bool((fix[b_off] & (1 << bit_pos)) != 0)
            };
            bit_pos += 1;
            map.insert(col.name.to_lowercase(), val);
        } else {
            let blen = col.fixed_byte_len();
            let val = if !null && fpos + blen <= fix.len() {
                decode_fixed_val(col, &fix[fpos..fpos + blen])
            } else {
                SqlVal::Null
            };
            fpos += blen;
            map.insert(col.name.to_lowercase(), val);
        }
    }

    ParsedRow { cols: map }
}

#[derive(Debug, Clone)]
struct PhysCol {
    name: String,
    xtype: u8,
    length: i16,
    scale: u8,
    /// Signed 16-bit SQL Server leaf offset:
    ///   > 0  => fixed column byte offset from record start (so `fix[off - 4..]`)
    ///   < 0  => variable column 1-based negative index (so `var[(-off) - 1]`)
    leaf_offset: i16,
    /// 1-based column bit in the null bitmap (`(nullbit - 1)`).
    null_bit: usize,
    /// For `bit` (xtype=104) columns, bit position 0..=7 inside the byte at `leaf_offset`.
    bit_pos: u8,
}

fn decode_table_row_phys(cols: &[PhysCol], fix: &[u8], null_bm: &[u8], vcols: &[Option<&[u8]>]) -> ParsedRow {
    let mut map = HashMap::with_capacity(cols.len());

    for col in cols {
        let null = if col.null_bit > 0 {
            is_col_null(null_bm, col.null_bit - 1)
        } else {
            false
        };

        let val = if col.leaf_offset < 0 {
            let vidx = ((-col.leaf_offset) - 1) as usize;
            if null || vidx >= vcols.len() {
                SqlVal::Null
            } else if let Some(bytes) = vcols[vidx] {
                match col.xtype {
                    231 => SqlVal::Text(decode_utf16le(bytes)),
                    167 => SqlVal::Text(decode_cp1256(bytes)),
                    _ => SqlVal::Null,
                }
            } else {
                SqlVal::Null
            }
        } else if col.leaf_offset >= 4 {
            let fpos = (col.leaf_offset - 4) as usize;
            if col.xtype == 104 {
                if null || fpos >= fix.len() {
                    SqlVal::Null
                } else {
                    SqlVal::Bool((fix[fpos] & (1 << col.bit_pos)) != 0)
                }
            } else {
                let blen = ColDef {
                    colid: 0,
                    name: String::new(),
                    xtype: col.xtype,
                    length: col.length,
                    prec: 0,
                    scale: col.scale,
                }
                .fixed_byte_len();
                if !null && fpos + blen <= fix.len() {
                    let dummy = ColDef {
                        colid: 0,
                        name: String::new(),
                        xtype: col.xtype,
                        length: col.length,
                        prec: 0,
                        scale: col.scale,
                    };
                    decode_fixed_val(&dummy, &fix[fpos..fpos + blen])
                } else {
                    SqlVal::Null
                }
            }
        } else {
            SqlVal::Null
        };

        map.insert(col.name.to_lowercase(), val);
    }

    ParsedRow { cols: map }
}

/// Parse an uncompressed SQL Server `.bak` payload entirely in memory without SQL Server.
pub fn parse_bak_payload(payload: &[u8]) -> Result<MdfDatabase> {
    if !payload.starts_with(b"TAPE") {
        bail!("هدر استاندارد Microsoft SQL Server (TAPE) در فایل یافت نشد.");
    }

    let mqda_start = find_bytes(payload, b"MQDA", 0)
        .ok_or_else(|| anyhow::anyhow!("بخش داده‌های SQL Server (MQDA) در فایل .bak یافت نشد. ممکن است فایل فشرده (Compressed Backup) باشد."))?;
    let mdf_start = mqda_start + 0x18;
    if mdf_start + PAGE_SIZE > payload.len() {
        bail!("فایل بکاپ ناقص یا کوتاه‌تر از یک صفحه دیتابیس است.");
    }

    let mqda_end = find_bytes(payload, b"MQDA", mdf_start).unwrap_or(payload.len());
    let num_pages = (mqda_end - mdf_start) / PAGE_SIZE;

    // Pass 1: collect system catalog tables and group data pages by (m_objId, m_indexId).
    let mut objs: HashMap<i32, (String, String)> = HashMap::new();
    let mut rowsets: HashMap<u64, (i32, i32)> = HashMap::new();
    let mut allocs: HashMap<(u32, u16), u64> = HashMap::new();
    let mut cols_by_obj: HashMap<i32, Vec<ColDef>> = HashMap::new();
    // rsid -> (rscolid -> (leaf_offset, null_bit, status))
    let mut rscols_by_rs: HashMap<u64, HashMap<i32, (i16, usize, u32)>> = HashMap::new();
    let mut pages_by_au: HashMap<(u32, u16), Vec<&[u8]>> = HashMap::new();

    for k in 0..num_pages {
        let p = &payload[mdf_start + k * PAGE_SIZE..mdf_start + (k + 1) * PAGE_SIZE];
        if p[0] != 0x01 || p[1] != 1 {
            continue;
        }
        let idx_id = u16::from_le_bytes([p[6], p[7]]);
        let slot_cnt = u16::from_le_bytes([p[22], p[23]]) as usize;
        let obj_id = u32::from_le_bytes([p[24], p[25], p[26], p[27]]);

        pages_by_au.entry((obj_id, idx_id)).or_default().push(p);

        let is_sys = matches!((obj_id, idx_id), (3, 0) | (34, 1) | (5, 0) | (7, 0) | (41, 1));
        if !is_sys {
            continue;
        }

        for s in 0..slot_cnt {
            let slot_pos = PAGE_SIZE - 2 * (s + 1);
            if slot_pos + 2 > PAGE_SIZE {
                break;
            }
            let soff = u16::from_le_bytes([p[slot_pos], p[slot_pos + 1]]) as usize;
            let Some((fix, _nc, _nbm, vc)) = decode_row_raw(p, soff) else {
                continue;
            };

            match (obj_id, idx_id) {
                (3, 0) if fix.len() >= 48 => {
                    let rsid = u64::from_le_bytes(fix[0..8].try_into().unwrap());
                    let rscolid = i32::from_le_bytes(fix[8..12].try_into().unwrap());
                    let status = u32::from_le_bytes(fix[36..40].try_into().unwrap());
                    let leaf_offset = i16::from_le_bytes([fix[40], fix[41]]);
                    let null_bit = i32::from_le_bytes(fix[44..48].try_into().unwrap()).max(0) as usize;
                    rscols_by_rs
                        .entry(rsid)
                        .or_default()
                        .insert(rscolid, (leaf_offset, null_bit, status));
                }
                (34, 1) if fix.len() >= 15 && !vc.is_empty() => {
                    let id = i32::from_le_bytes(fix[0..4].try_into().unwrap());
                    let name = vc[0].map(decode_utf16le).unwrap_or_default();
                    let otype = String::from_utf8_lossy(&fix[13..15]).trim().to_string();
                    objs.insert(id, (name, otype));
                }
                (5, 0) if fix.len() >= 17 => {
                    let rsid = u64::from_le_bytes(fix[0..8].try_into().unwrap());
                    let idmaj = i32::from_le_bytes(fix[9..13].try_into().unwrap());
                    let idmin = i32::from_le_bytes(fix[13..17].try_into().unwrap());
                    rowsets.insert(rsid, (idmaj, idmin));
                }
                (7, 0) if fix.len() >= 17 && fix[8] == 1 => {
                    let auid = u64::from_le_bytes(fix[0..8].try_into().unwrap());
                    let ownerid = u64::from_le_bytes(fix[9..17].try_into().unwrap());
                    let p_obj = ((auid >> 16) & 0xFFFF_FFFF) as u32;
                    let p_idx = ((auid >> 48) & 0xFFFF) as u16;
                    allocs.insert((p_obj, p_idx), ownerid);
                }
                (41, 1) if fix.len() >= 24 && !vc.is_empty() => {
                    let c_oid = i32::from_le_bytes(fix[0..4].try_into().unwrap());
                    let colid = i32::from_le_bytes(fix[6..10].try_into().unwrap());
                    let xtype = fix[10];
                    let length = i16::from_le_bytes([fix[15], fix[16]]);
                    let prec = fix[17];
                    let scale = fix[18];
                    let name = vc[0].map(decode_utf16le).unwrap_or_default();
                    cols_by_obj.entry(c_oid).or_default().push(ColDef {
                        colid,
                        name,
                        xtype,
                        length,
                        prec,
                        scale,
                    });
                }
                _ => {}
            }
        }
    }

    if objs.is_empty() || allocs.is_empty() {
        bail!("جداول سیستمی دیتابیس (sysschobjs / sysallocunits) قابل خواندن نبودند. احتمالاً بکاپ فشرده یا با رمزنگاری TDE ذخیره شده است.");
    }

    // Pass 2: decode rows for every non-empty user table using exact sysrscols offsets when available.
    let mut tables: HashMap<String, Vec<ParsedRow>> = HashMap::new();
    let mut table_counts: HashMap<String, usize> = HashMap::new();

    for ((p_obj, p_idx), ownerid) in &allocs {
        let Some(&(idmaj, idmin)) = rowsets.get(ownerid) else {
            continue;
        };
        if !matches!(idmin, 0 | 1) {
            continue;
        }
        let Some((tname, otype)) = objs.get(&idmaj) else {
            continue;
        };
        if otype != "U" {
            continue;
        }
        let Some(pages) = pages_by_au.get(&(*p_obj, *p_idx)) else {
            continue;
        };
        let Some(cols_raw) = cols_by_obj.get(&idmaj) else {
            continue;
        };
        let mut cols = cols_raw.clone();
        cols.sort_by_key(|c| c.colid);

        // Build exact physical column descriptors from sysrscols if present.
        let phys_cols: Option<Vec<PhysCol>> = rscols_by_rs.get(ownerid).map(|rs_map| {
            let mut bit_counts: HashMap<i16, u8> = HashMap::new();
            let mut out = Vec::with_capacity(cols.len());
            for c in &cols {
                if let Some(&(leaf_off, null_bit, _status)) = rs_map.get(&c.colid) {
                    let bit_pos = if c.xtype == 104 && leaf_off >= 4 {
                        let e = bit_counts.entry(leaf_off).or_insert(0);
                        let bp = *e;
                        *e = (*e).saturating_add(1);
                        bp
                    } else {
                        0
                    };
                    out.push(PhysCol {
                        name: c.name.clone(),
                        xtype: c.xtype,
                        length: c.length,
                        scale: c.scale,
                        leaf_offset: leaf_off,
                        null_bit,
                        bit_pos,
                    });
                }
            }
            out
        });

        let use_phys = phys_cols
            .as_ref()
            .is_some_and(|v| v.len() == cols.len() && v.iter().all(|p| p.leaf_offset != 0));

        let key = tname.to_lowercase();
        let entry = tables.entry(key.clone()).or_default();
        for p in pages {
            let slot_cnt = u16::from_le_bytes([p[22], p[23]]) as usize;
            for s in 0..slot_cnt {
                let slot_pos = PAGE_SIZE - 2 * (s + 1);
                if slot_pos + 2 > PAGE_SIZE {
                    break;
                }
                let soff = u16::from_le_bytes([p[slot_pos], p[slot_pos + 1]]) as usize;
                let Some((fix, _nc, nbm, vc)) = decode_row_raw(p, soff) else {
                    continue;
                };
                if use_phys {
                    entry.push(decode_table_row_phys(phys_cols.as_ref().unwrap(), fix, nbm, &vc));
                } else {
                    entry.push(decode_table_row(&cols, fix, nbm, &vc));
                }
            }
        }
        if !entry.is_empty() {
            table_counts.insert(tname.clone(), entry.len());
        }
    }

    Ok(MdfDatabase {
        tables,
        table_counts,
    })
}
