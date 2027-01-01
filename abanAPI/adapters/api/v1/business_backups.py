from __future__ import annotations

import io
import json
import os
import tempfile
import zipfile
from datetime import datetime, date
from decimal import Decimal
from typing import Any, Dict, List, Optional

from psycopg2.extras import Json

from fastapi import APIRouter, Depends, Request, UploadFile, File, Form, Body, BackgroundTasks
from fastapi.responses import Response, StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import inspect, text
from pydantic import BaseModel, Field

from adapters.db.session import get_db
from app.core.auth_dependency import get_current_user, AuthContext
from app.core.permissions import require_business_access_dep, require_business_backup_restore_dep
from app.services.business_backup_access import assert_backup_file_belongs_to_business
from app.core.responses import success_response, ApiError
from app.services.file_storage_service import FileStorageService
from app.services.business_service import create_business
from adapters.api.v1.schemas import BusinessCreateRequest, BusinessType, BusinessField
import logging
from app.services.job_manager import JobManager
from adapters.api.v1.business_ftp_backup import assert_can_use_ftp_on_backup, upload_saved_backup_to_ftp
from app.services.business_ftp_service import load_decrypted_params
from app.services.business_backup_financial_policy import (
    build_backup_metadata,
    compute_backup_checksum,
    finalize_financial_state_after_restore,
    guard_new_business_import,
    is_backup_excluded_table,
    register_backup_import,
    validate_backup_owner,
)
from app.services.business_backup_schema_compat import (
    analyze_schema_diff,
    backup_columns_for_table,
    build_table_restore_plan,
    build_table_schemas_snapshot,
    iter_jsonl_rows,
    load_table_column_meta,
    log_restore_plan_warnings,
    validate_row_for_insert,
)

logger = logging.getLogger(__name__)


def _merge_backup_ftp_metadata(db: Session, file_id: str, ftp_info: dict[str, Any]) -> None:
	from adapters.db.models.file_storage import FileStorage
	from sqlalchemy.orm.attributes import flag_modified

	fs = db.query(FileStorage).filter(FileStorage.id == file_id).first()
	if not fs:
		return
	dev = dict(fs.developer_data or {})
	dev["ftp_uploaded"] = True
	dev["ftp_remote_path"] = ftp_info.get("remote_path")
	dev["ftp_remote_filename"] = ftp_info.get("remote_filename")
	dev["ftp_transport"] = ftp_info.get("transport")
	fs.developer_data = dev
	flag_modified(fs, "developer_data")
	db.add(fs)
	db.commit()

router = APIRouter(prefix="/businesses/{business_id}/backups", tags=["پشتیبان‌گیری"])


class RestoreBackupRequest(BaseModel):
    backup_id: str | None = Field(default=None, description="شناسه بکاپ برای بازیابی")
    mode: str = Field(default="new_business", description="حالت بازیابی: replace یا new_business")
    fiscal_year_id: int | None = Field(default=None, description="شناسه سال مالی برای ادغام")
    skip_existing: bool = Field(default=True, description="رد کردن رکوردهای تکراری")


class CreateBackupBody(BaseModel):
    upload_to_ftp: bool = Field(default=False, description="پس از ذخیره داخلی، ارسال کپی به سرور FTP")


def _normalize_business_type(value: Any) -> BusinessType:
    """
    تبدیل business_type از بکاپ به BusinessType enum.
    پشتیبانی از enum name (مثل 'SHOP') و مقدار فارسی (مثل 'مغازه').
    """
    if value is None:
        return BusinessType.COMPANY
    
    value_str = str(value).strip()
    
    # اگر مقدار فارسی است، مستقیماً استفاده می‌کنیم
    persian_values = {
        "شرکت": BusinessType.COMPANY,
        "مغازه": BusinessType.SHOP,
        "فروشگاه": BusinessType.STORE,
        "اتحادیه": BusinessType.UNION,
        "باشگاه": BusinessType.CLUB,
        "موسسه": BusinessType.INSTITUTE,
        "شخصی": BusinessType.INDIVIDUAL,
    }
    if value_str in persian_values:
        return persian_values[value_str]
    
    # اگر enum name است (مثل 'SHOP', 'COMPANY')
    enum_name_to_type = {
        "COMPANY": BusinessType.COMPANY,
        "SHOP": BusinessType.SHOP,
        "STORE": BusinessType.STORE,
        "UNION": BusinessType.UNION,
        "CLUB": BusinessType.CLUB,
        "INSTITUTE": BusinessType.INSTITUTE,
        "INDIVIDUAL": BusinessType.INDIVIDUAL,
    }
    if value_str.upper() in enum_name_to_type:
        return enum_name_to_type[value_str.upper()]
    
    # تلاش برای پیدا کردن در enum
    try:
        return BusinessType(value_str)
    except ValueError:
        # اگر پیدا نشد، پیش‌فرض شرکت
        return BusinessType.COMPANY


def _normalize_business_field(value: Any) -> BusinessField:
    """
    تبدیل business_field از بکاپ به BusinessField enum.
    پشتیبانی از enum name (مثل 'MANUFACTURING', 'COMMERCIAL', 'TRADING') و مقدار فارسی (مثل 'تولیدی').
    """
    if value is None:
        return BusinessField.OTHER
    
    value_str = str(value).strip()
    
    # اگر مقدار فارسی است، مستقیماً استفاده می‌کنیم
    persian_values = {
        "تولیدی": BusinessField.MANUFACTURING,
        "بازرگانی": BusinessField.COMMERCIAL,  # در schemas.py این COMMERCIAL است نه TRADING
        "خدماتی": BusinessField.SERVICE,
        "سایر": BusinessField.OTHER,
    }
    if value_str in persian_values:
        return persian_values[value_str]
    
    # اگر enum name است (مثل 'MANUFACTURING', 'COMMERCIAL', 'TRADING')
    # توجه: در schemas.py این COMMERCIAL است، اما در db/models ممکن است TRADING باشد
    enum_name_to_field = {
        "MANUFACTURING": BusinessField.MANUFACTURING,
        "COMMERCIAL": BusinessField.COMMERCIAL,  # نام صحیح در schemas.py
        "TRADING": BusinessField.COMMERCIAL,  # تبدیل TRADING به COMMERCIAL (برای سازگاری)
        "SERVICE": BusinessField.SERVICE,
        "OTHER": BusinessField.OTHER,
    }
    if value_str.upper() in enum_name_to_field:
        return enum_name_to_field[value_str.upper()]
    
    # تلاش برای پیدا کردن در enum
    try:
        return BusinessField(value_str)
    except ValueError:
        # اگر پیدا نشد، پیش‌فرض سایر
        return BusinessField.OTHER


def _json_default(o: Any):
    if isinstance(o, (datetime, date)):
        return o.isoformat()
    if isinstance(o, Decimal):
        return str(o)
    return str(o)


def _read_first_business_row_from_zip(zf: zipfile.ZipFile) -> Dict[str, Any] | None:
    """اولین ردیف businesses.jsonl برای اعتبارسنجی مالک بکاپ‌های قدیمی."""
    try:
        with zf.open("tables/businesses.jsonl", "r") as f:
            for raw in f:
                if not raw:
                    continue
                return json.loads(raw.decode("utf-8"))
    except KeyError:
        return None
    return None


def _resolve_pg_enum_label(conn, enum_type_name: str, candidates: List[str]) -> Optional[str]:
    """Resolve an enum label that actually exists in PostgreSQL pg_enum."""
    conn.execute(text("SAVEPOINT sp_aban_enum_lookup"))
    try:
        existing = {
            r[0]
            for r in conn.execute(
                text(
                    "SELECT e.enumlabel FROM pg_enum e "
                    "JOIN pg_type t ON t.oid = e.enumtypid "
                    "WHERE t.typname = :tname"
                ),
                {"tname": enum_type_name},
            ).all()
        }
        conn.execute(text("RELEASE SAVEPOINT sp_aban_enum_lookup"))
        if not existing:
            return candidates[0] if candidates else None
        for cand in candidates:
            if cand in existing:
                return cand
    except Exception:
        conn.execute(text("ROLLBACK TO SAVEPOINT sp_aban_enum_lookup"))
    return candidates[0] if candidates else None


def _update_business_row_from_backup(
    conn,
    tables_info: Dict[str, Dict[str, Any]],
    row: Dict[str, Any],
    target_business_id: int,
) -> None:
    """Safely update target business row from backup JSON without overwriting omitted NOT NULL cols or failing on Persian enum values."""
    excluded = {"id", "created_at", "updated_at", "owner_id"}
    params: Dict[str, Any] = {"id": target_business_id}
    cols: List[str] = []

    for c in tables_info["businesses"]["columns"]:
        if c in excluded or c not in row:
            continue
        val = row.get(c)
        if c == "business_type":
            if val is None:
                continue
            bt = _normalize_business_type(val)
            val = _resolve_pg_enum_label(conn, "businesstype", [bt.name, bt.value, "COMPANY"])
        elif c == "business_field":
            if val is None:
                continue
            bf = _normalize_business_field(val)
            cands = [bf.name, bf.value]
            if bf.name == "COMMERCIAL":
                cands.insert(0, "TRADING")
            elif bf.name == "TRADING":
                cands.append("COMMERCIAL")
            val = _resolve_pg_enum_label(conn, "businessfield", cands)
        elif c == "name":
            if val is None or (isinstance(val, str) and not val.strip()):
                continue
        elif c == "default_currency_id":
            if val is None:
                continue
            exists = conn.execute(
                text("SELECT 1 FROM currencies WHERE id = :cid LIMIT 1"),
                {"cid": val},
            ).first()
            if not exists:
                continue
        params[c] = val
        cols.append(c)

    if not cols:
        return
    assignments = ", ".join([f"{c} = :{c}" for c in cols])
    conn.execute(text(f"UPDATE businesses SET {assignments} WHERE id = :id"), params)


def _resolve_valid_currency_id(conn, target_business_id: int, preferred_id: Any) -> int:
    """Resolve a currency_id that exists in currencies table."""
    if preferred_id is not None:
        try:
            cid = int(preferred_id)
            if conn.execute(
                text("SELECT 1 FROM currencies WHERE id = :cid LIMIT 1"),
                {"cid": cid},
            ).first():
                return cid
        except (TypeError, ValueError):
            pass
    row = conn.execute(
        text("SELECT default_currency_id FROM businesses WHERE id = :bid LIMIT 1"),
        {"bid": target_business_id},
    ).first()
    if row and row[0] is not None:
        try:
            cid = int(row[0])
            if conn.execute(
                text("SELECT 1 FROM currencies WHERE id = :cid LIMIT 1"),
                {"cid": cid},
            ).first():
                return cid
        except (TypeError, ValueError):
            pass
    fallback = conn.execute(
        text("SELECT id FROM currencies ORDER BY id ASC LIMIT 1")
    ).scalar()
    if fallback is not None:
        return int(fallback)
    raise ApiError("NO_CURRENCY", "هیچ ارزی در سیستم ثبت نشده است.")


def _resolve_valid_user_id(conn, target_business_id: int, preferred_id: Any) -> int:
    """Resolve a user_id that exists in users table."""
    if preferred_id is not None:
        try:
            uid = int(preferred_id)
            if conn.execute(
                text("SELECT 1 FROM users WHERE id = :uid LIMIT 1"),
                {"uid": uid},
            ).first():
                return uid
        except (TypeError, ValueError):
            pass
    row = conn.execute(
        text("SELECT owner_id FROM businesses WHERE id = :bid LIMIT 1"),
        {"bid": target_business_id},
    ).first()
    if row and row[0] is not None:
        return int(row[0])
    fallback = conn.execute(
        text("SELECT id FROM users ORDER BY id ASC LIMIT 1")
    ).scalar()
    if fallback is not None:
        return int(fallback)
    raise ApiError("NO_USER", "کاربر معتبری برای ثبت اسناد یافت نشد.")


def _restore_migrated_abn_bundle(
    conn,
    zf: zipfile.ZipFile,
    *,
    metadata: Dict[str, Any],
    tables_info: Dict[str, Dict[str, Any]],
    schema_inspector,
    target_business_id: int,
    acting_user_id: int,
    json_cols_cache: Dict[str, set[str]],
    column_meta_cache: Dict[str, Dict[str, Any]],
    fiscal_year_id: Optional[int] = None,
    skip_existing: bool = False,
) -> Dict[str, Dict[str, int]]:
    """
    Restore an .abn archive produced by aban-migrator with full PK/FK remapping.

    - Assigns fresh PostgreSQL primary keys (never collides with or mutates other businesses).
    - Remaps fiscal_year_id, account_id, person_id, product_id, bank_account_id, document_id.
    - Restores document_lines (which has no business_id column and is skipped by _discover_scoped_tables).
    - Resolves valid currency_id and created_by_user_id foreign keys.
    """
    table_stats: Dict[str, Dict[str, int]] = {}
    default_currency_id = _resolve_valid_currency_id(conn, target_business_id, None)
    valid_user_id = _resolve_valid_user_id(conn, target_business_id, acting_user_id)
    currency_cache: Dict[int, int] = {}

    def _map_currency(raw_cid: Any) -> int:
        if raw_cid is None:
            return default_currency_id
        try:
            key = int(raw_cid)
        except (TypeError, ValueError):
            return default_currency_id
        if key not in currency_cache:
            currency_cache[key] = _resolve_valid_currency_id(conn, target_business_id, key)
        return currency_cache[key]

    def _prepare_table(table: str, omit_pk: bool = True):
        if table in tables_info:
            col_list = tables_info[table]["columns"]
        else:
            try:
                cols = schema_inspector.get_columns(table)
            except Exception:
                return None, None
            col_list = [c["name"] for c in cols]
        if not col_list:
            return None, None
        preview_rows = iter_jsonl_rows(zf, table)
        backup_cols = backup_columns_for_table(table, metadata, preview_rows)
        if table not in column_meta_cache:
            column_meta_cache[table] = load_table_column_meta(schema_inspector, table, conn)
        pk_omit = ["id"] if omit_pk and "id" in col_list else []
        plan = build_table_restore_plan(
            table, col_list, backup_cols, pk_omit, column_meta_cache[table]
        )
        log_restore_plan_warnings(plan)
        return plan, plan.insert_columns

    def _read_table_rows(table: str) -> List[Dict[str, Any]]:
        try:
            with zf.open(f"tables/{table}.jsonl", "r") as f:
                return [json.loads(raw.decode("utf-8")) for raw in f if raw and raw.strip()]
        except KeyError:
            return []

    def _make_insert_sql(table: str, insert_col_list: List[str], returning_id: bool = False):
        placeholders = ", ".join([f":{c}" for c in insert_col_list])
        columns_sql = ", ".join([f'"{c}"' for c in insert_col_list])
        suffix = " RETURNING id" if returning_id else ""
        return text(f'INSERT INTO "{table}" ({columns_sql}) VALUES ({placeholders}){suffix}')

    def _has_table_entry(table: str) -> bool:
        try:
            zf.getinfo(f"tables/{table}.jsonl")
            return True
        except KeyError:
            return False

    def _make_unique_code(raw_code: Any, seen: set[str], fallback_seed: Any) -> Optional[str]:
        if raw_code is None:
            return None
        base = str(raw_code).strip()
        if not base:
            return None
        if base not in seen:
            seen.add(base)
            return base
        cand = f"{base}-{fallback_seed}"
        suffix = 2
        while cand in seen:
            cand = f"{base}-{fallback_seed}-{suffix}"
            suffix += 1
        seen.add(cand)
        logger.warning("Migrated .abn duplicate code %r renamed to %r", base, cand)
        return cand

    fy_id_map: Dict[int, int] = {}
    default_fy_id: Optional[int] = None
    account_id_map: Dict[int, int] = {}
    person_id_map: Dict[int, int] = {}
    product_id_map: Dict[int, int] = {}
    bank_id_map: Dict[int, int] = {}
    doc_id_map: Dict[int, int] = {}

    handled_tables = {"businesses"}

    # 1. fiscal_years
    if _has_table_entry("fiscal_years"):
        handled_tables.add("fiscal_years")
        plan, insert_cols = _prepare_table("fiscal_years")
        if plan and insert_cols:
            existing_fy_by_title: Dict[str, int] = {}
            existing_fy_by_dates: Dict[tuple[str, str], int] = {}
            if skip_existing:
                for row in conn.execute(
                    text("SELECT id, title, start_date, end_date FROM fiscal_years WHERE business_id = :bid"),
                    {"bid": target_business_id},
                ).mappings():
                    rid = int(row["id"])
                    if row.get("title"):
                        existing_fy_by_title[str(row["title"]).strip()] = rid
                    sd = str(row.get("start_date") or "").strip()[:10]
                    ed = str(row.get("end_date") or "").strip()[:10]
                    if sd and ed:
                        existing_fy_by_dates[(sd, ed)] = rid
            sql = _make_insert_sql("fiscal_years", insert_cols, returning_id=True)
            inserted = 0
            skipped = 0
            for rec in _read_table_rows("fiscal_years"):
                old_id = rec.get("id")
                if fiscal_year_id is not None and old_id is not None:
                    try:
                        if int(old_id) != int(fiscal_year_id):
                            skipped += 1
                            continue
                    except (TypeError, ValueError):
                        pass
                title_key = str(rec.get("title") or "").strip()
                sd_key = str(rec.get("start_date") or "").strip()[:10]
                ed_key = str(rec.get("end_date") or "").strip()[:10]
                existing_id = None
                if skip_existing:
                    existing_id = existing_fy_by_dates.get((sd_key, ed_key)) if (sd_key and ed_key) else None
                    if existing_id is None and title_key:
                        existing_id = existing_fy_by_title.get(title_key)
                if existing_id is not None:
                    if old_id is not None:
                        fy_id_map[int(old_id)] = existing_id
                    if default_fy_id is None:
                        default_fy_id = existing_id
                    skipped += 1
                    continue
                rec["business_id"] = target_business_id
                rec.pop("id", None)
                rec = plan.enrich_row(rec)
                params = _build_insert_params_for_restore(
                    schema_inspector, "fiscal_years", insert_cols, rec, json_cols_cache
                )
                new_id = int(conn.execute(sql, params).scalar_one())
                if old_id is not None:
                    fy_id_map[int(old_id)] = new_id
                if title_key:
                    existing_fy_by_title[title_key] = new_id
                if sd_key and ed_key:
                    existing_fy_by_dates[(sd_key, ed_key)] = new_id
                if default_fy_id is None:
                    default_fy_id = new_id
                inserted += 1
            table_stats["fiscal_years"] = {"inserted": inserted, "skipped": skipped}

    def _load_existing_code_map(table: str) -> Dict[str, int]:
        if not skip_existing:
            return {}
        out: Dict[str, int] = {}
        try:
            for row in conn.execute(
                text(f'SELECT id, code FROM "{table}" WHERE business_id = :bid AND code IS NOT NULL'),
                {"bid": target_business_id},
            ).mappings():
                c = str(row["code"]).strip()
                if c:
                    out[c] = int(row["id"])
        except Exception:
            pass
        return out

    # 2. accounts (two-pass so parent_id is remapped cleanly)
    if _has_table_entry("accounts"):
        handled_tables.add("accounts")
        plan, insert_cols = _prepare_table("accounts")
        if plan and insert_cols:
            existing_acc_by_code = _load_existing_code_map("accounts")
            sql = _make_insert_sql("accounts", insert_cols, returning_id=True)
            pending_parents: List[tuple[int, int]] = []
            seen_account_codes: set[str] = set(existing_acc_by_code.keys())
            inserted = 0
            skipped = 0
            for idx, rec in enumerate(_read_table_rows("accounts"), start=1):
                old_id = rec.get("id")
                old_parent = rec.get("parent_id")
                raw_code = str(rec.get("code") or "").strip()
                if skip_existing and raw_code and raw_code in existing_acc_by_code:
                    if old_id is not None:
                        account_id_map[int(old_id)] = existing_acc_by_code[raw_code]
                    skipped += 1
                    continue
                rec["business_id"] = target_business_id
                rec["parent_id"] = None
                if "code" in rec:
                    rec["code"] = _make_unique_code(rec.get("code"), seen_account_codes, old_id or idx)
                rec.pop("id", None)
                rec = plan.enrich_row(rec)
                params = _build_insert_params_for_restore(
                    schema_inspector, "accounts", insert_cols, rec, json_cols_cache
                )
                new_id = int(conn.execute(sql, params).scalar_one())
                if old_id is not None:
                    account_id_map[int(old_id)] = new_id
                if rec.get("code"):
                    existing_acc_by_code[str(rec["code"]).strip()] = new_id
                if old_parent is not None:
                    try:
                        pending_parents.append((new_id, int(old_parent)))
                    except (TypeError, ValueError):
                        pass
                inserted += 1
            for new_id, old_parent in pending_parents:
                mapped_parent = account_id_map.get(old_parent)
                if mapped_parent is not None and mapped_parent != new_id:
                    conn.execute(
                        text("UPDATE accounts SET parent_id = :pid WHERE id = :nid"),
                        {"pid": mapped_parent, "nid": new_id},
                    )
            table_stats["accounts"] = {"inserted": inserted, "skipped": skipped}

    # 3. bank_accounts
    if _has_table_entry("bank_accounts"):
        handled_tables.add("bank_accounts")
        plan, insert_cols = _prepare_table("bank_accounts")
        if plan and insert_cols:
            existing_bank_by_code = _load_existing_code_map("bank_accounts")
            sql = _make_insert_sql("bank_accounts", insert_cols, returning_id=True)
            seen_bank_codes: set[str] = set(existing_bank_by_code.keys())
            inserted = 0
            skipped = 0
            for idx, rec in enumerate(_read_table_rows("bank_accounts"), start=1):
                old_id = rec.get("id")
                raw_code = str(rec.get("code") or "").strip()
                if skip_existing and raw_code and raw_code in existing_bank_by_code:
                    if old_id is not None:
                        bank_id_map[int(old_id)] = existing_bank_by_code[raw_code]
                    skipped += 1
                    continue
                rec["business_id"] = target_business_id
                rec["currency_id"] = _map_currency(rec.get("currency_id"))
                if "code" in rec and rec.get("code") is not None:
                    rec["code"] = _make_unique_code(rec.get("code"), seen_bank_codes, old_id or idx)
                rec.pop("id", None)
                rec = plan.enrich_row(rec)
                params = _build_insert_params_for_restore(
                    schema_inspector, "bank_accounts", insert_cols, rec, json_cols_cache
                )
                new_id = int(conn.execute(sql, params).scalar_one())
                if old_id is not None:
                    bank_id_map[int(old_id)] = new_id
                if rec.get("code"):
                    existing_bank_by_code[str(rec["code"]).strip()] = new_id
                inserted += 1
            table_stats["bank_accounts"] = {"inserted": inserted, "skipped": skipped}

    # 4. persons
    if _has_table_entry("persons"):
        handled_tables.add("persons")
        plan, insert_cols = _prepare_table("persons")
        if plan and insert_cols:
            existing_person_by_code = _load_existing_code_map("persons")
            sql = _make_insert_sql("persons", insert_cols, returning_id=True)
            seen_person_codes: set[str] = set(existing_person_by_code.keys())
            inserted = 0
            skipped = 0
            for idx, rec in enumerate(_read_table_rows("persons"), start=1):
                old_id = rec.get("id")
                raw_code = str(rec.get("code") or "").strip()
                if skip_existing and raw_code and raw_code in existing_person_by_code:
                    if old_id is not None:
                        person_id_map[int(old_id)] = existing_person_by_code[raw_code]
                    skipped += 1
                    continue
                rec["business_id"] = target_business_id
                if "code" in rec and rec.get("code") is not None:
                    rec["code"] = _make_unique_code(rec.get("code"), seen_person_codes, old_id or idx)
                if isinstance(rec.get("person_types"), (list, dict)):
                    rec["person_types"] = json.dumps(rec["person_types"], ensure_ascii=False)
                rec.pop("id", None)
                rec = plan.enrich_row(rec)
                params = _build_insert_params_for_restore(
                    schema_inspector, "persons", insert_cols, rec, json_cols_cache
                )
                new_id = int(conn.execute(sql, params).scalar_one())
                if old_id is not None:
                    person_id_map[int(old_id)] = new_id
                if rec.get("code"):
                    existing_person_by_code[str(rec["code"]).strip()] = new_id
                inserted += 1
            table_stats["persons"] = {"inserted": inserted, "skipped": skipped}

    # 5. products
    if _has_table_entry("products"):
        handled_tables.add("products")
        plan, insert_cols = _prepare_table("products")
        if plan and insert_cols:
            existing_product_by_code = _load_existing_code_map("products")
            sql = _make_insert_sql("products", insert_cols, returning_id=True)
            seen_product_codes: set[str] = set(existing_product_by_code.keys())
            inserted = 0
            skipped = 0
            for idx, rec in enumerate(_read_table_rows("products"), start=1):
                old_id = rec.get("id")
                raw_code = str(rec.get("code") or "").strip()
                if skip_existing and raw_code and raw_code in existing_product_by_code:
                    if old_id is not None:
                        product_id_map[int(old_id)] = existing_product_by_code[raw_code]
                    skipped += 1
                    continue
                rec["business_id"] = target_business_id
                if "code" in rec:
                    rec["code"] = _make_unique_code(rec.get("code"), seen_product_codes, old_id or idx)
                if "currency_id" in rec and rec["currency_id"] is not None:
                    rec["currency_id"] = _map_currency(rec.get("currency_id"))
                rec.pop("id", None)
                rec = plan.enrich_row(rec)
                params = _build_insert_params_for_restore(
                    schema_inspector, "products", insert_cols, rec, json_cols_cache
                )
                new_id = int(conn.execute(sql, params).scalar_one())
                if old_id is not None:
                    product_id_map[int(old_id)] = new_id
                if rec.get("code"):
                    existing_product_by_code[str(rec["code"]).strip()] = new_id
                inserted += 1
            table_stats["products"] = {"inserted": inserted, "skipped": skipped}

    # 6. documents
    if _has_table_entry("documents"):
        handled_tables.add("documents")
        plan, insert_cols = _prepare_table("documents")
        if plan and insert_cols:
            if default_fy_id is None:
                existing_fy = conn.execute(
                    text("SELECT id FROM fiscal_years WHERE business_id = :bid ORDER BY is_last DESC, id DESC LIMIT 1"),
                    {"bid": target_business_id},
                ).scalar()
                if existing_fy is not None:
                    default_fy_id = int(existing_fy)
            existing_doc_keys: set[tuple[int, str]] = set()
            if skip_existing:
                for row in conn.execute(
                    text("SELECT fiscal_year_id, code FROM documents WHERE business_id = :bid AND code IS NOT NULL"),
                    {"bid": target_business_id},
                ).mappings():
                    if row.get("fiscal_year_id") is not None and row.get("code") is not None:
                        existing_doc_keys.add((int(row["fiscal_year_id"]), str(row["code"]).strip()))
            sql = _make_insert_sql("documents", insert_cols, returning_id=True)
            seen_doc_codes_by_fy: Dict[int, set[str]] = {}
            for fy_k, code_k in existing_doc_keys:
                seen_doc_codes_by_fy.setdefault(fy_k, set()).add(code_k)
            inserted = 0
            skipped = 0
            for idx, rec in enumerate(_read_table_rows("documents"), start=1):
                old_id = rec.get("id")
                old_fy = rec.get("fiscal_year_id")
                if fiscal_year_id is not None and old_fy is not None:
                    try:
                        if int(old_fy) != int(fiscal_year_id):
                            skipped += 1
                            continue
                    except (TypeError, ValueError):
                        pass
                mapped_fy = fy_id_map.get(int(old_fy)) if old_fy is not None else default_fy_id
                if mapped_fy is None:
                    mapped_fy = default_fy_id
                if mapped_fy is None:
                    skipped += 1
                    continue
                raw_code = str(rec.get("code") or "").strip()
                if skip_existing and raw_code and (mapped_fy, raw_code) in existing_doc_keys:
                    # Do NOT map old_id so its document_lines are skipped too.
                    skipped += 1
                    continue
                rec["business_id"] = target_business_id
                rec["fiscal_year_id"] = mapped_fy
                raw_dtype = rec.get("document_type")
                rec["document_type"] = str(raw_dtype).strip().lower() if raw_dtype and str(raw_dtype).strip() else "manual"
                if "code" in rec:
                    fy_seen = seen_doc_codes_by_fy.setdefault(mapped_fy, set())
                    rec["code"] = _make_unique_code(rec.get("code"), fy_seen, old_id or idx)
                rec["currency_id"] = _map_currency(rec.get("currency_id"))
                rec["created_by_user_id"] = valid_user_id
                rec.pop("id", None)
                rec = plan.enrich_row(rec)
                params = _build_insert_params_for_restore(
                    schema_inspector, "documents", insert_cols, rec, json_cols_cache
                )
                new_id = int(conn.execute(sql, params).scalar_one())
                if old_id is not None:
                    doc_id_map[int(old_id)] = new_id
                if rec.get("code"):
                    existing_doc_keys.add((mapped_fy, str(rec["code"]).strip()))
                inserted += 1
            table_stats["documents"] = {"inserted": inserted, "skipped": skipped}

    # 7. document_lines (batch insert; no business_id column!)
    if _has_table_entry("document_lines"):
        handled_tables.add("document_lines")
        plan, insert_cols = _prepare_table("document_lines")
        if plan and insert_cols:
            sql = _make_insert_sql("document_lines", insert_cols, returning_id=False)
            batch: List[Dict[str, Any]] = []
            inserted = 0
            skipped = 0
            for rec in _read_table_rows("document_lines"):
                old_doc = rec.get("document_id")
                mapped_doc = doc_id_map.get(int(old_doc)) if old_doc is not None else None
                if mapped_doc is None:
                    skipped += 1
                    continue
                rec["document_id"] = mapped_doc
                if rec.get("account_id") is not None:
                    rec["account_id"] = account_id_map.get(int(rec["account_id"]))
                if rec.get("person_id") is not None:
                    rec["person_id"] = person_id_map.get(int(rec["person_id"]))
                if rec.get("product_id") is not None:
                    rec["product_id"] = product_id_map.get(int(rec["product_id"]))
                if rec.get("bank_account_id") is not None:
                    rec["bank_account_id"] = bank_id_map.get(int(rec["bank_account_id"]))
                rec.pop("id", None)
                rec = plan.enrich_row(rec)
                params = _build_insert_params_for_restore(
                    schema_inspector, "document_lines", insert_cols, rec, json_cols_cache
                )
                batch.append(params)
                if len(batch) >= 500:
                    conn.execute(sql, batch)
                    inserted += len(batch)
                    batch.clear()
            if batch:
                conn.execute(sql, batch)
                inserted += len(batch)
            table_stats["document_lines"] = {"inserted": inserted, "skipped": skipped}

    # 8. Any remaining scoped tables present in the archive
    for table_name in sorted(tables_info.keys()):
        if table_name in handled_tables or is_backup_excluded_table(table_name):
            continue
        if not _has_table_entry(table_name):
            continue
        table_stats[table_name] = _insert_table_from_backup_zip(
            conn,
            zf,
            table=table_name,
            metadata=metadata,
            tables_info=tables_info,
            schema_inspector=schema_inspector,
            new_business_id=target_business_id,
            mode="new_business",
            json_cols_cache=json_cols_cache,
            column_meta_cache=column_meta_cache,
        )

    logger.info(
        "Migrated .abn restore completed for business_id=%s stats=%s",
        target_business_id,
        table_stats,
    )
    return table_stats



def _try_set_session_replication_role_replica(conn) -> bool:
    """
    تلاش برای SET session_replication_role=replica (غیرفعال موقت بررسی FK در PG).

    اگر کاربر دیتابیس مجوز ندارد، خطا تراکنش را abort می‌کند؛ با SAVEPOINT + ROLLBACK TO SAVEPOINT
    تراکنش را سالم نگه می‌داریم تا بازیابی ادامه یابد (با FK فعال).
    """
    conn.execute(text("SAVEPOINT sp_aban_replica_role"))
    try:
        conn.execute(text("SET session_replication_role = 'replica'"))
        conn.execute(text("RELEASE SAVEPOINT sp_aban_replica_role"))
        return True
    except Exception as e:
        conn.execute(text("ROLLBACK TO SAVEPOINT sp_aban_replica_role"))
        logger.warning(
            "SET session_replication_role=replica denied or failed; continuing with FK checks enabled: %s",
            e,
        )
        return False


def _reset_session_replication_role(conn, had_replica: bool) -> None:
    """بازگرداندن نقش سشن به origin فقط اگر قبلاً replica ست شده بود."""
    if not had_replica:
        return
    try:
        conn.execute(text("SET session_replication_role = 'origin'"))
    except Exception as e:
        logger.warning("SET session_replication_role=origin failed: %s", e)


def _sort_tables_for_insert_by_fks(engine, table_names: List[str]) -> List[str]:
    """
    ترتیب INSERT طوری که جداول ارجاع‌شده توسط FK قبل از جدول وابسته درج شوند.
    وقتی session_replication_role=replica مجاز نیست، این ترتیب برای عبور از FK ضروری است.
    """
    inspector = inspect(engine)
    names = list(dict.fromkeys(table_names))
    tset = set(names)
    deps: Dict[str, set[str]] = {t: set() for t in names}
    for t in names:
        try:
            for fk in inspector.get_foreign_keys(t):
                ref = fk["referred_table"]
                if ref in tset and ref != t:
                    deps[t].add(ref)
        except Exception:
            continue
    done: set[str] = set()
    out: List[str] = []
    pending = set(names)
    while pending:
        layer = sorted(x for x in pending if deps[x] <= done)
        if not layer:
            logger.warning(
                "Could not fully order tables by FKs (cycle or metadata); appending rest alphabetically: %s",
                sorted(pending)[:30],
            )
            out.extend(sorted(pending))
            break
        for t in layer:
            out.append(t)
            done.add(t)
            pending.remove(t)
    return out


def _build_insert_params_for_restore(
    schema_inspector,
    table: str,
    insert_col_list: List[str],
    rec: Dict[str, Any],
    json_cols_cache: Dict[str, set[str]],
) -> Dict[str, Any]:
    """
    مقادیر ستون‌های JSON/SQLAlchemy.JSON را برای raw SQL + psycopg2 به Json() می‌پیچد
    تا خطای «can't adapt type 'dict'» در bulk insert رخ ندهد.
    """
    if table not in json_cols_cache:
        json_col_names: set[str] = set()
        try:
            for col in schema_inspector.get_columns(table):
                typ = col.get("type")
                tn = type(typ).__name__ if typ is not None else ""
                ts = str(typ) if typ is not None else ""
                if "JSON" in tn or "JSON" in ts.upper():
                    json_col_names.add(col["name"])
        except Exception:
            pass
        json_cols_cache[table] = json_col_names

    jc = json_cols_cache[table]
    params: Dict[str, Any] = {}
    for c in insert_col_list:
        v = rec.get(c)
        if v is None:
            params[c] = None
        elif c in jc and isinstance(v, (dict, list)):
            params[c] = Json(v)
        else:
            params[c] = v
    return params


def _insert_table_from_backup_zip(
    conn,
    zf: zipfile.ZipFile,
    *,
    table: str,
    metadata: Dict[str, Any],
    tables_info: Dict[str, Dict[str, Any]],
    schema_inspector,
    new_business_id: int,
    mode: str,
    json_cols_cache: Dict[str, set[str]],
    column_meta_cache: Dict[str, Dict[str, Any]],
) -> Dict[str, int]:
    """درج ردیف‌های یک جدول از jsonl با سازگاری مبتنی بر اسکیمای DB."""
    col_list = tables_info[table]["columns"]
    pk_omit = (
        _pk_columns_to_omit_for_new_business(schema_inspector, table)
        if mode == "new_business"
        else []
    )
    preview_rows = iter_jsonl_rows(zf, table)
    backup_cols = backup_columns_for_table(table, metadata, preview_rows)
    if table not in column_meta_cache:
        column_meta_cache[table] = load_table_column_meta(schema_inspector, table, conn)
    table_meta = column_meta_cache[table]
    restore_plan = build_table_restore_plan(
        table, col_list, backup_cols, pk_omit, table_meta
    )
    log_restore_plan_warnings(restore_plan)
    insert_col_list = restore_plan.insert_columns
    if not insert_col_list:
        return {"inserted": 0, "skipped": 0}

    placeholders = ", ".join([f":{c}" for c in insert_col_list])
    columns_sql = ", ".join([f'"{c}"' for c in insert_col_list])
    if mode in ("new_business", "merge"):
        insert_sql = text(
            f'INSERT INTO "{table}" ({columns_sql}) VALUES ({placeholders}) ON CONFLICT DO NOTHING'
        )
    else:
        insert_sql = text(f'INSERT INTO "{table}" ({columns_sql}) VALUES ({placeholders})')

    inserted_count = 0
    skipped_count = 0
    validation_logged = False
    batch: List[Dict[str, Any]] = []
    with zf.open(f"tables/{table}.jsonl", "r") as f:
        for raw in f:
            if not raw:
                continue
            rec = json.loads(raw.decode("utf-8"))
            if "business_id" in rec:
                rec["business_id"] = new_business_id
            for _pkc in pk_omit:
                if _pkc in rec:
                    del rec[_pkc]
            rec = restore_plan.enrich_row(rec)
            if not validation_logged:
                row_issues = validate_row_for_insert(table, rec, restore_plan)
                for issue in row_issues[:5]:
                    logger.warning("backup_restore validation: %s", issue)
                validation_logged = True
            params = _build_insert_params_for_restore(
                schema_inspector,
                table,
                insert_col_list,
                rec,
                json_cols_cache,
            )
            batch.append(params)
            if len(batch) >= 500:
                res = conn.execute(insert_sql, batch)
                rc = res.rowcount if (res and res.rowcount is not None and res.rowcount >= 0) else len(batch)
                inserted_count += rc
                skipped_count += max(0, len(batch) - rc)
                batch.clear()

    if batch:
        res = conn.execute(insert_sql, batch)
        rc = res.rowcount if (res and res.rowcount is not None and res.rowcount >= 0) else len(batch)
        inserted_count += rc
        skipped_count += max(0, len(batch) - rc)

    return {"inserted": inserted_count, "skipped": skipped_count}


def _pk_columns_to_omit_for_new_business(inspector, table: str) -> List[str]:
    """
    در حالت new_business فقط ستون‌های PK خودکار (serial/identity) را از INSERT حذف می‌کنیم تا
    دیتابیس مقدار جدید بدهد. PK از نوع رشته/UUID (مثل file_storage.id) باید از بکاپ حفظ شود.
    برای PK مرکب فعلاً چیزی حذف نمی‌شود (نیاز به نگاشت شناسه‌ها).
    """
    try:
        pk_cols = inspector.get_pk_constraint(table).get("constrained_columns") or []
    except Exception:
        return []
    if len(pk_cols) != 1:
        return []
    pk_name = pk_cols[0]
    for c in inspector.get_columns(table):
        if c["name"] != pk_name:
            continue
        typ = c.get("type")
        tn = type(typ).__name__ if typ is not None else ""
        ts = str(typ).upper()
        if "VARCHAR" in ts or "CHAR" in ts or "TEXT" in ts or "CITEXT" in ts:
            return []
        if "UUID" in tn.upper():
            return []
        if c.get("autoincrement"):
            return [pk_name]
        # Integer بدون autoincrement: احتمال PK غیرخودکار — مقدار بکاپ را نگه دار
        return []
    return []


def _discover_scoped_tables(db: Session) -> Dict[str, Dict[str, Any]]:
    """
    جداول مرتبط با دامنه کسب‌وکار را به‌صورت پویا کشف می‌کند.
    راهکار پایه: هر جدول دارای ستون business_id + خود جدول businesses.
    این پیاده‌سازی قابل توسعه است تا مسیرهای غیرمستقیم FK را نیز پوشش دهد.
    """
    engine = db.get_bind()
    inspector = inspect(engine)
    tables_info: Dict[str, Dict[str, Any]] = {}
    for table_name in inspector.get_table_names():
        try:
            cols = inspector.get_columns(table_name)
        except Exception:
            continue
        col_names = {c["name"] for c in cols}
        if "business_id" in col_names or table_name == "businesses":
            pk_cols = inspector.get_pk_constraint(table_name).get("constrained_columns") or []
            tables_info[table_name] = {
                "columns": [c["name"] for c in cols],
                "pk": pk_cols,
            }
    return tables_info


def _dump_business_data(db: Session, business_id: int) -> Dict[str, Any]:
    """
    داده‌های tenant-scoped را به‌صورت پویا با شرط business_id استخراج می‌کند.
    جداول مالی/اعتباری (کیف پول، اشتراک AI، …) در بکاپ قرار نمی‌گیرند.
    خروجی: { metadata, tables: {table: [rows...] } }
    """
    from adapters.db.models.business import Business

    tables = _discover_scoped_tables(db)
    data_out: Dict[str, List[Dict[str, Any]]] = {}
    owner_id: int | None = None
    biz = db.get(Business, int(business_id))
    if biz is not None:
        owner_id = getattr(biz, "owner_id", None)

    for table_name, meta in tables.items():
        if is_backup_excluded_table(table_name):
            continue
        if table_name == "businesses":
            stmt = text(f"SELECT * FROM {table_name} WHERE id = :bid")
            rows = [dict(r._mapping) for r in db.execute(stmt, {"bid": business_id}).all()]
        else:
            stmt = text(f"SELECT * FROM {table_name} WHERE business_id = :bid")
            try:
                rows = [dict(r._mapping) for r in db.execute(stmt, {"bid": business_id}).all()]
            except Exception:
                rows = []
        data_out[table_name] = rows

    table_schemas = build_table_schemas_snapshot(tables, data_out)
    metadata = build_backup_metadata(
        business_id=int(business_id),
        table_names=data_out.keys(),
        owner_id=owner_id,
        table_schemas=table_schemas,
    )
    return {"metadata": metadata, "tables": data_out}


@router.get("", dependencies=[Depends(require_business_access_dep)])
async def list_backups(
    request: Request,
    business_id: int,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    """
    فهرست بکاپ‌های ثبت‌شده برای این کسب‌وکار.
    توجه: از developer_data برای فیلتر بر اساس business_id استفاده می‌کنیم.
    """
    from adapters.db.models.file_storage import FileStorage
    q = (
        db.query(FileStorage)
        .filter(
            FileStorage.module_context == "business_backup",
            FileStorage.deleted_at.is_(None),
        )
        .order_by(FileStorage.created_at.desc())
    )
    items = []
    # فیلتر JSON (سازگار با MySQL JSON)
    for f in q.all():
        dev = f.developer_data or {}
        bid_val = dev.get("business_id")
        same_business = False
        if isinstance(bid_val, int):
            same_business = (bid_val == business_id)
        else:
            try:
                same_business = (int(str(bid_val)) == int(business_id))
            except Exception:
                same_business = False
        if same_business:
            items.append(
                {
                    "id": str(f.id),
                    "filename": f.original_name,
                    "size": f.file_size,
                    "created_at": f.created_at.isoformat() if f.created_at else None,
                    "checksum": f.checksum,
                    "mime_type": f.mime_type,
                    "ftp_uploaded": bool(dev.get("ftp_uploaded")),
                    "ftp_remote_filename": dev.get("ftp_remote_filename"),
                    "ftp_transport": dev.get("ftp_transport"),
                }
            )
    return success_response({"items": items}, request=request)


def _perform_backup(db: Session, ctx: AuthContext, business_id: int, job_id: str | None = None) -> Dict[str, Any]:
    """اجرای هم‌زمان بکاپ (برای استفاده در background task نیز)"""
    jm = JobManager.instance()
    try:
        if job_id:
            jm.start(job_id, "Starting backup")
            jm.update(job_id, 10, "Collecting data")
        snapshot = _dump_business_data(db, business_id)
        if job_id:
            jm.update(job_id, 50, "Packaging archive")

        buf = io.BytesIO()
        with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("metadata.json", json.dumps(snapshot["metadata"], ensure_ascii=False, indent=2, default=_json_default))
            for table_name, rows in snapshot["tables"].items():
                out = io.StringIO()
                for row in rows:
                    out.write(json.dumps(row, ensure_ascii=False, default=_json_default))
                    out.write("\n")
                zf.writestr(f"tables/{table_name}.jsonl", out.getvalue().encode("utf-8"))

        if job_id:
            jm.update(job_id, 70, "Saving file")
        buf.seek(0)
        filename = f"business_{business_id}_backup_{datetime.utcnow().strftime('%Y%m%dT%H%M%SZ')}.abn"
        # اینجا فقط خروجی ساخت ZIP را برمی‌گردانیم.
        result = {
            "zip_bytes": buf.getvalue(),
            "metadata": snapshot["metadata"],
            "filename": filename,
        }
        if job_id:
            jm.update(job_id, 90, "Finalizing")
        return result
    except Exception as e:
        if job_id:
            # استخراج error message به صورت مناسب
            error_msg = None
            error_code = None
            error_details = None
            
            # بررسی ApiError یا HTTPException
            from fastapi import HTTPException
            if isinstance(e, (ApiError, HTTPException)):
                if hasattr(e, 'detail') and isinstance(e.detail, dict):
                    error_info = e.detail.get("error", {})
                    if isinstance(error_info, dict):
                        error_code = error_info.get("code")
                        error_msg = error_info.get("message")
                        error_details = error_info.get("details")
                elif isinstance(e.detail, str):
                    error_msg = e.detail
            
            # اگر error message پیدا نشد، از str(e) استفاده کن
            if not error_msg:
                error_msg = str(e) if e else "Unknown error"
                if not error_msg or error_msg.strip() == "":
                    error_msg = f"Backup failed: {type(e).__name__}"
            
            # ساخت error message مناسب برای frontend
            if error_code:
                final_error = f"{error_code}: {error_msg}"
                if error_details:
                    final_error += f" | Details: {error_details}"
            else:
                final_error = error_msg
            
            jm.fail(job_id, final_error, "Backup failed")
        raise


def run_workflow_business_backup(
    db: Session,
    business_id: int,
    user_id: Optional[int],
    upload_to_ftp: bool = False,
) -> Dict[str, Any]:
    """
    بکاپ کامل کسب‌وکار برای اجرای ورک‌فلو (هم‌زمان، بدون JobManager).
    در صورت نبود user_id از مالک کسب‌وکار استفاده می‌شود.
    """
    from adapters.db.models.business import Business
    from adapters.db.models.user import User
    from app.core.auth_dependency import AuthContext
    from adapters.db.session import get_db_session
    from app.services.async_isolated import run_coroutine_isolated

    uid: Optional[int] = user_id
    if uid is None:
        b = db.get(Business, int(business_id))
        if b and getattr(b, "owner_id", None):
            uid = int(b.owner_id)
    if not uid:
        return {"success": False, "error": "NO_USER_FOR_BACKUP", "message": "user_id یا مالک کسب‌وکار یافت نشد"}

    user = db.get(User, int(uid))
    if not user:
        return {"success": False, "error": "USER_NOT_FOUND", "message": "کاربر یافت نشد"}

    ctx = AuthContext(user, api_key_id=0, db=db, business_id=int(business_id))

    if upload_to_ftp:
        try:
            assert_can_use_ftp_on_backup(db, ctx, business_id)
        except ApiError as e:
            return {
                "success": False,
                "error": "FTP_FORBIDDEN",
                "message": getattr(e, "detail", None) or str(e),
            }
        if not load_decrypted_params(db, business_id):
            return {
                "success": False,
                "error": "FTP_NOT_CONFIGURED",
                "message": "تنظیمات FTP برای این کسب‌وکار کامل نیست",
            }

    try:
        data = _perform_backup(db, ctx, business_id, job_id=None)
    except Exception as e:
        logger.exception("run_workflow_business_backup _perform_backup failed")
        return {"success": False, "error": "BACKUP_FAILED", "message": str(e)}
    # آپلود async است؛ ورک‌فلو از داخل درخواست async اجرا می‌شود و در همان ترد حلقهٔ asyncio فعال است.
    # anyio.run / asyncio.run در آن حالت خطا می‌دهند؛ session هم باید در همان ترد آپلود ساخته شود.
    bid = int(business_id)
    schema_ver = data["metadata"]["schema_version"]
    fname = data["filename"]
    zip_bytes = data["zip_bytes"]

    async def _upload_async():
        with get_db_session() as thread_db:
            user = thread_db.get(User, int(uid))
            if not user:
                raise RuntimeError("USER_NOT_FOUND")
            tctx = AuthContext(user, api_key_id=0, db=thread_db, business_id=bid)
            faux = UploadFile(filename=fname, file=io.BytesIO(zip_bytes))
            storage = FileStorageService(thread_db)
            return await storage.upload_file(
                faux,
                user_id=tctx.get_user_id(),
                module_context="business_backup",
                developer_data={
                    "business_id": bid,
                    "schema_version": schema_ver,
                    "source": "workflow_action",
                },
                is_temporary=False,
                expires_in_days=3650,
                business_id=bid,
                check_storage_limit=True,
            )

    try:
        saved = run_coroutine_isolated(lambda: _upload_async())
    except Exception as e:
        logger.exception("run_workflow_business_backup upload failed")
        return {"success": False, "error": "UPLOAD_FAILED", "message": str(e)}

    out: Dict[str, Any] = {
        "success": True,
        "file_id": (saved or {}).get("file_id"),
        "filename": data["filename"],
        "metadata": data["metadata"],
    }
    if upload_to_ftp:
        tmp_path: str | None = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".abn", delete=False) as tf:
                tf.write(data["zip_bytes"])
                tmp_path = tf.name
            ftp_info = upload_saved_backup_to_ftp(
                db, business_id, data["filename"], data=None, file_path=tmp_path
            )
        finally:
            if tmp_path and os.path.isfile(tmp_path):
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass
        if not ftp_info:
            return {
                "success": False,
                "error": "FTP_UPLOAD_FAILED",
                "message": "آپلود FTP انجام نشد",
                "file_id": out.get("file_id"),
            }
        out["ftp"] = ftp_info
        fid = (saved or {}).get("file_id")
        if fid:
            _merge_backup_ftp_metadata(db, str(fid), ftp_info)
    return out


@router.post("", dependencies=[Depends(require_business_access_dep)])
async def create_backup(
    request: Request,
    business_id: int,
    async_mode: bool = True,
    background: BackgroundTasks = None,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
    body: CreateBackupBody | None = Body(None),
):
    """
    ایجاد بکاپ پویا. به‌صورت پیش‌فرض غیرهمزمان اجرا می‌شود و job_id برمی‌گرداند.
    """
    upload_to_ftp = bool(body.upload_to_ftp) if body else False
    if upload_to_ftp:
        assert_can_use_ftp_on_backup(db, ctx, business_id)
        if not load_decrypted_params(db, business_id):
            raise ApiError("FTP_NOT_CONFIGURED", "ابتدا تنظیمات FTP را در بخش تنظیمات ذخیره کنید", http_status=400)

    if async_mode:
        jm = JobManager.instance()
        job_id = jm.create("Backup queued")
        logger.info(f"[BACKUP] Created backup job {job_id} for business_id: {business_id}")
        do_ftp = upload_to_ftp

        def task():
            # استفاده از get_db_session برای background task
            from adapters.db.session import get_db_session
            with get_db_session() as db:
                # اجرای بکاپ و ذخیره فایل
                try:
                    data = _perform_backup(db, ctx, business_id, job_id=job_id)
                    jm.update(job_id, 92, "Uploading file")
                    faux_upload = UploadFile(filename=data["filename"], file=io.BytesIO(data["zip_bytes"]))
                    storage = FileStorageService(db)
                    import anyio
                    async def _upload():
                        saved = await storage.upload_file(
                            faux_upload,
                            user_id=ctx.get_user_id(),
                            module_context="business_backup",
                            developer_data={
                                "business_id": business_id,
                                "schema_version": data["metadata"]["schema_version"],
                            },
                            is_temporary=False,
                            expires_in_days=3650,
                            business_id=business_id,
                            check_storage_limit=True,
                        )
                        return saved
                    saved = anyio.run(_upload)
                    result_payload: Dict[str, Any] = {"file": saved, "metadata": data["metadata"]}
                    if do_ftp:
                        jm.update(job_id, 94, "Uploading to FTP")
                        tmp_path: str | None = None
                        try:
                            with tempfile.NamedTemporaryFile(suffix=".abn", delete=False) as tf:
                                tf.write(data["zip_bytes"])
                                tmp_path = tf.name
                            ftp_info = upload_saved_backup_to_ftp(
                                db, business_id, data["filename"], data=None, file_path=tmp_path
                            )
                        finally:
                            if tmp_path and os.path.isfile(tmp_path):
                                try:
                                    os.unlink(tmp_path)
                                except OSError:
                                    pass
                        if not ftp_info:
                            raise ApiError("FTP_NOT_CONFIGURED", "تنظیمات FTP در دسترس نبود", http_status=400)
                        result_payload["ftp"] = ftp_info
                        fid = (saved or {}).get("file_id")
                        if fid:
                            _merge_backup_ftp_metadata(db, str(fid), ftp_info)
                    jm.succeed(job_id, result_payload, "Backup completed")
                except Exception as e:
                    # استخراج error message به صورت مناسب
                    error_msg = None
                    error_code = None
                    error_details = None
                    
                    # بررسی ApiError یا HTTPException
                    from fastapi import HTTPException
                    if isinstance(e, (ApiError, HTTPException)):
                        if hasattr(e, 'detail') and isinstance(e.detail, dict):
                            error_info = e.detail.get("error", {})
                            if isinstance(error_info, dict):
                                error_code = error_info.get("code")
                                error_msg = error_info.get("message")
                                error_details = error_info.get("details")
                        elif isinstance(e.detail, str):
                            error_msg = e.detail
                    
                    # اگر error message پیدا نشد، از str(e) استفاده کن
                    if not error_msg:
                        error_msg = str(e) if e else "Unknown error"
                        if not error_msg or error_msg.strip() == "":
                            error_msg = f"Backup failed: {type(e).__name__}"
                    
                    # ساخت error message مناسب برای frontend
                    if error_code:
                        final_error = f"{error_code}: {error_msg}"
                        if error_details:
                            final_error += f" | Details: {error_details}"
                    else:
                        final_error = error_msg
                    
                    jm.fail(job_id, final_error, "Backup failed")

        background.add_task(task)
        return success_response({"job_id": job_id}, request=request, message="Backup started")
    else:
        # مسیر هم‌زمان قدیمی
        data = _perform_backup(db, ctx, business_id)
        faux_upload = UploadFile(filename=data["filename"], file=io.BytesIO(data["zip_bytes"]))
        storage = FileStorageService(db)
        saved = await storage.upload_file(
            faux_upload,
            user_id=ctx.get_user_id(),
            module_context="business_backup",
            developer_data={
                "business_id": business_id,
                "schema_version": data["metadata"]["schema_version"],
            },
            is_temporary=False,
            expires_in_days=3650,
            business_id=business_id,
            check_storage_limit=True,
        )
        out: Dict[str, Any] = {"file": saved, "metadata": data["metadata"]}
        if upload_to_ftp:
            tmp_path: str | None = None
            try:
                with tempfile.NamedTemporaryFile(suffix=".abn", delete=False) as tf:
                    tf.write(data["zip_bytes"])
                    tmp_path = tf.name
                ftp_info = upload_saved_backup_to_ftp(
                    db, business_id, data["filename"], data=None, file_path=tmp_path
                )
            finally:
                if tmp_path and os.path.isfile(tmp_path):
                    try:
                        os.unlink(tmp_path)
                    except OSError:
                        pass
            if not ftp_info:
                raise ApiError("FTP_NOT_CONFIGURED", "تنظیمات FTP در دسترس نبود", http_status=400)
            out["ftp"] = ftp_info
            fid = (saved or {}).get("file_id")
            if fid:
                _merge_backup_ftp_metadata(db, str(fid), ftp_info)
        return success_response(out, request=request, message="Backup created")


@router.post("/direct-download", dependencies=[Depends(require_business_access_dep)])
async def direct_download_backup(
    request: Request,
    business_id: int,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    """
    تولید بکاپ (.abn) و ارسال مستقیم به کاربر بدون نیاز به ذخیره در FileStorage سرور.
    """
    data = _perform_backup(db, ctx, business_id, job_id=None)
    filename = data["filename"]
    zip_bytes = data["zip_bytes"]
    return Response(
        content=zip_bytes,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Backup-Filename": filename,
            "Content-Length": str(len(zip_bytes)),
        },
    )


@router.get("/{backup_id}/download", dependencies=[Depends(require_business_access_dep)])
async def download_backup(
    request: Request,
    business_id: int,
    backup_id: str,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    """
    دانلود فایل بکاپ.
    """
    from uuid import UUID
    assert_backup_file_belongs_to_business(db, backup_id, business_id)
    storage = FileStorageService(db)
    try:
        file_data = await storage.download_file(UUID(backup_id))
    except Exception as e:
        raise ApiError("FILE_NOT_FOUND", f"Backup not found: {e}", http_status=404)

    content = file_data["content"]
    return Response(
        content=content,
        media_type=file_data["mime_type"] or "application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="{file_data["filename"]}"',
            "Content-Length": str(len(content)),
        },
    )


@router.delete("/{backup_id}", dependencies=[Depends(require_business_access_dep)])
async def delete_backup(
    request: Request,
    business_id: int,
    backup_id: str,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    """
    حذف نرم فایل بکاپ.
    """
    from uuid import UUID
    import os
    from adapters.db.models.file_storage import FileStorage
    # ابتدا فایل را بدون فیلتر deleted پیدا می‌کنیم تا ایدمپوتنت باشد
    file = db.query(FileStorage).filter(FileStorage.id == str(UUID(backup_id))).first()
    if not file:
        raise ApiError("FILE_NOT_FOUND", "Backup not found", http_status=404)
    # اعتبارسنجی اینکه این فایل بکاپ همین کسب‌وکار است
    dev = file.developer_data or {}
    bid_val = dev.get("business_id")
    same_business = False
    if isinstance(bid_val, int):
        same_business = (bid_val == business_id)
    else:
        try:
            same_business = (int(str(bid_val)) == int(business_id))
        except Exception:
            same_business = False
    if file.module_context != "business_backup" or not same_business:
        # برای جلوگیری از حذف فایل‌های سایر کسب‌وکارها
        raise ApiError("FILE_NOT_FOUND", "Backup not found", http_status=404)
    # لاگ برای بررسی وضعیت فایل روی دیسک قبل از حذف
    try:
        logger = logging.getLogger(__name__)
        logger.info(
            "backup_delete_request",
            extra={
                "backup_id": backup_id,
                "business_id": business_id,
                "path": file.file_path,
                "storage_type": file.storage_type,
                "exists_before": os.path.exists(file.file_path),
                "deleted_at": str(file.deleted_at) if file.deleted_at else None,
            },
        )
    except Exception:
        pass
    # تلاش برای حذف فیزیکی حتی اگر قبلاً soft-delete شده باشد
    storage = FileStorageService(db)
    try:
        await storage._delete_file_from_storage(file.file_path, file.storage_type)  # type: ignore[attr-defined]
    except Exception:
        pass
    # اگر قبلاً soft-delete نشده، انجام ده؛ در غیر این صورت نتیجه موفق ایدمپوتنت برگردان
    if file.deleted_at is None:
        ok = await storage.delete_file(UUID(backup_id))
        if not ok:
            return success_response({"deleted": True}, request=request)
    return success_response({"deleted": True}, request=request)


@router.post("/preview", dependencies=[Depends(require_business_backup_restore_dep)])
async def preview_backup(
    request: Request,
    business_id: int,
    file: UploadFile | None = File(default=None),
    backup_id: str | None = None,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    """پیش‌نمایش نام کسب‌وکار، سال‌های مالی و تعداد رکوردهای فایل بکاپ قبل از بازیابی/ادغام."""
    import io
    import json
    import zipfile

    current_biz = db.get(Business, int(business_id))
    current_business_name = getattr(current_biz, "name", "") if current_biz else ""

    zip_bytes: bytes | None = None
    if file is not None:
        zip_bytes = await file.read()
    elif backup_id:
        assert_backup_file_belongs_to_business(db, backup_id, business_id)
        fobj = db.get(FileStorage, backup_id)
        if not fobj:
            raise ApiError("NOT_FOUND", "فایل بکاپ یافت نشد.", http_status=404)
        zip_bytes = _read_backup_bytes_from_storage(fobj)
    else:
        raise ApiError("INVALID_INPUT", "file or backup_id is required")

    try:
        with zipfile.ZipFile(io.BytesIO(zip_bytes), mode="r") as zf:
            try:
                metadata = json.loads(zf.read("metadata.json").decode("utf-8"))
            except KeyError:
                raise ApiError("INVALID_BACKUP", "metadata.json not found in backup")

            biz_row = _read_first_business_row_from_zip(zf)
            backup_business_name = str(biz_row.get("name") or "").strip() if isinstance(biz_row, dict) else ""

            fiscal_years: list[dict[str, Any]] = []
            existing_fy_by_key: dict[tuple[str, str], int] = {}
            existing_fy_by_title: dict[str, int] = {}
            try:
                fy_rows = db.execute(
                    text("SELECT id, title, start_date, end_date FROM fiscal_years WHERE business_id = :bid"),
                    {"bid": int(business_id)},
                ).mappings().all()
                for r in fy_rows:
                    fid = int(r["id"])
                    t = str(r.get("title") or "").strip()
                    sd = str(r.get("start_date") or "").strip()[:10]
                    ed = str(r.get("end_date") or "").strip()[:10]
                    if t:
                        existing_fy_by_title[t] = fid
                    if sd and ed:
                        existing_fy_by_key[(sd, ed)] = fid
            except Exception:
                pass

            backup_fy_to_existing: dict[int, int] = {}
            try:
                with zf.open("tables/fiscal_years.jsonl", "r") as fp:
                    for raw in fp:
                        if not raw or not raw.strip():
                            continue
                        row = json.loads(raw.decode("utf-8"))
                        if isinstance(row, dict):
                            old_id = row.get("id")
                            title = str(row.get("title") or f"سال مالی {old_id}").strip()
                            sd = str(row.get("start_date") or "").strip()[:10]
                            ed = str(row.get("end_date") or "").strip()[:10]
                            matched_id = None
                            if sd and ed and (sd, ed) in existing_fy_by_key:
                                matched_id = existing_fy_by_key[(sd, ed)]
                            elif title and title in existing_fy_by_title:
                                matched_id = existing_fy_by_title[title]
                            if matched_id is not None and old_id is not None:
                                try:
                                    backup_fy_to_existing[int(old_id)] = matched_id
                                except (TypeError, ValueError):
                                    pass
                            fiscal_years.append({
                                "id": old_id,
                                "title": title,
                                "start_date": row.get("start_date"),
                                "end_date": row.get("end_date"),
                                "exists": matched_id is not None,
                                "matched_id": matched_id,
                            })
            except KeyError:
                pass

            counts: dict[str, int] = {}
            comparison: dict[str, dict[str, Any]] = {}
            MAX_SAMPLE_ITEMS = 50

            # Preload existing keys for comparison
            existing_accounts: set[str] = set()
            existing_persons_by_code: set[str] = set()
            existing_persons_by_name: set[str] = set()
            existing_products_by_code: set[str] = set()
            existing_products_by_name: set[str] = set()
            existing_bank_accounts_by_code: set[str] = set()
            existing_bank_accounts: set[str] = set()
            existing_docs: set[tuple[int, str]] = set()

            def _safe_query(sql: str) -> list[Any]:
                db.execute(text("SAVEPOINT sp_backup_preview_cmp"))
                try:
                    rows = db.execute(text(sql), {"bid": int(business_id)}).mappings().all()
                    db.execute(text("RELEASE SAVEPOINT sp_backup_preview_cmp"))
                    return rows
                except Exception:
                    db.execute(text("ROLLBACK TO SAVEPOINT sp_backup_preview_cmp"))
                    return []

            for r in _safe_query("SELECT code FROM accounts WHERE business_id = :bid AND code IS NOT NULL"):
                existing_accounts.add(str(r["code"]).strip())

            for r in _safe_query("SELECT code, first_name, last_name FROM persons WHERE business_id = :bid"):
                if r.get("code") is not None and str(r.get("code")).strip():
                    existing_persons_by_code.add(str(r["code"]).strip())
                full_name = f"{str(r.get('first_name') or '').strip()} {str(r.get('last_name') or '').strip()}".strip()
                if full_name:
                    existing_persons_by_name.add(full_name)

            for r in _safe_query("SELECT code, name FROM products WHERE business_id = :bid"):
                if r.get("code"):
                    existing_products_by_code.add(str(r["code"]).strip())
                if r.get("name"):
                    existing_products_by_name.add(str(r["name"]).strip())

            for r in _safe_query("SELECT code, account_number, name FROM bank_accounts WHERE business_id = :bid"):
                b_code = str(r.get("code") or "").strip()
                acc_no = str(r.get("account_number") or "").strip()
                b_name = str(r.get("name") or "").strip()
                if b_code:
                    existing_bank_accounts_by_code.add(b_code)
                if acc_no:
                    existing_bank_accounts.add(acc_no)
                if b_name:
                    existing_bank_accounts.add(b_name)

            for r in _safe_query("SELECT fiscal_year_id, code FROM documents WHERE business_id = :bid AND code IS NOT NULL"):
                if r.get("fiscal_year_id") is not None and r.get("code") is not None:
                    existing_docs.add((int(r["fiscal_year_id"]), str(r["code"]).strip()))

            for tbl in ("accounts", "persons", "products", "bank_accounts", "documents", "document_lines"):
                total = 0
                existing_count = 0
                existing_items: list[str] = []
                try:
                    with zf.open(f"tables/{tbl}.jsonl", "r") as fp:
                        for raw in fp:
                            if not raw or not raw.strip():
                                continue
                            total += 1
                            if tbl == "document_lines":
                                continue
                            row = json.loads(raw.decode("utf-8"))
                            if not isinstance(row, dict):
                                continue
                            is_dup = False
                            label = ""
                            if tbl == "accounts":
                                code = str(row.get("code") or "").strip()
                                name = str(row.get("name") or row.get("title") or "").strip()
                                is_dup = bool(code and code in existing_accounts)
                                label = f"{code} - {name}" if name else code
                            elif tbl == "persons":
                                code = str(row.get("code") or "").strip()
                                first_n = str(row.get("first_name") or "").strip()
                                last_n = str(row.get("last_name") or "").strip()
                                name = str(row.get("name") or row.get("full_name") or f"{first_n} {last_n}").strip()
                                is_dup = bool(
                                    (code and code in existing_persons_by_code)
                                    or (not code and name and name in existing_persons_by_name)
                                )
                                label = f"{code} - {name}" if code and name else (name or code)
                            elif tbl == "products":
                                code = str(row.get("code") or "").strip()
                                name = str(row.get("name") or row.get("title") or "").strip()
                                is_dup = bool(
                                    (code and code in existing_products_by_code)
                                    or (not code and name and name in existing_products_by_name)
                                )
                                label = f"{code} - {name}" if code and name else (name or code)
                            elif tbl == "bank_accounts":
                                b_code = str(row.get("code") or "").strip()
                                acc_no = str(row.get("account_number") or "").strip()
                                b_name = str(row.get("name") or row.get("title") or "").strip()
                                is_dup = bool(
                                    (b_code and b_code in existing_bank_accounts_by_code)
                                    or (acc_no and acc_no in existing_bank_accounts)
                                    or (b_name and b_name in existing_bank_accounts)
                                )
                                label = f"{b_name} ({acc_no})" if b_name and acc_no else (b_name or acc_no or b_code)
                            elif tbl == "documents":
                                old_fy = row.get("fiscal_year_id")
                                code = str(row.get("code") or "").strip()
                                mapped_fy = None
                                if old_fy is not None:
                                    try:
                                        mapped_fy = backup_fy_to_existing.get(int(old_fy))
                                    except (TypeError, ValueError):
                                        mapped_fy = None
                                if mapped_fy is not None and code and (mapped_fy, code) in existing_docs:
                                    is_dup = True
                                desc = str(row.get("description") or "").strip()
                                label = f"سند {code}" + (f" - {desc[:40]}" if desc else "")
                            if is_dup:
                                existing_count += 1
                                if len(existing_items) < MAX_SAMPLE_ITEMS and label:
                                    existing_items.append(label)
                except KeyError:
                    pass
                counts[tbl] = total
                comparison[tbl] = {
                    "total": total,
                    "existing_count": existing_count,
                    "new_count": max(0, total - existing_count),
                    "existing_items": existing_items,
                    "existing_items_truncated": existing_count > MAX_SAMPLE_ITEMS,
                }

            return success_response(
                {
                    "current_business_name": current_business_name,
                    "backup_business_name": backup_business_name,
                    "migrated_from": metadata.get("migrated_from"),
                    "schema_version": metadata.get("schema_version"),
                    "fiscal_years": fiscal_years,
                    "counts": counts,
                    "comparison": comparison,
                },
                request=request,
            )
    except ApiError:
        raise
    except Exception as exc:
        raise ApiError("INVALID_BACKUP", f"خطا در خواندن فایل بکاپ: {exc}")


@router.post("/restore", dependencies=[Depends(require_business_backup_restore_dep)])
async def restore_backup(
    request: Request,
    business_id: int,
    file: UploadFile | None = File(default=None),
    async_mode: bool = True,
    background: BackgroundTasks = None,
    db: Session = Depends(get_db),
    ctx: AuthContext = Depends(get_current_user),
):
    """
    بازیابی داده‌ها از بکاپ.
    - mode == "replace": جایگزینی داده‌های مرتبط با business_id جاری
    - mode == "new_business": ایجاد کسب‌وکار جدید از بکاپ (ترتیب INSERT بر اساس FK)

    می‌تواند به صورت JSON (با backup_id) یا form-data (با file) فراخوانی شود.
    """
    logger = logging.getLogger(__name__)
    
    # پردازش درخواست: می‌تواند JSON یا form-data باشد
    backup_id: str | None = None
    mode: str = "new_business"
    business_name_choice: str = "keep"
    fiscal_year_id: int | None = None
    skip_existing: bool = True
    
    # بررسی نوع محتوا
    content_type = request.headers.get("content-type", "").lower()
    
    if "application/json" in content_type:
        # درخواست JSON - پارس کردن از body
        try:
            body_data = await request.json()
            body = RestoreBackupRequest(**body_data)
            backup_id = body.backup_id
            mode = body.mode
            business_name_choice = body.business_name_choice or "keep"
            fiscal_year_id = body.fiscal_year_id
            skip_existing = body.skip_existing
        except Exception as e:
            raise ApiError("INVALID_INPUT", f"Invalid JSON body: {str(e)}")
    elif "multipart/form-data" in content_type:
        # درخواست form-data
        form_data = await request.form()
        backup_id_str = form_data.get("backup_id")
        if backup_id_str:
            backup_id = str(backup_id_str)
        mode_str = form_data.get("mode")
        if mode_str:
            mode = str(mode_str)
        bnc_str = form_data.get("business_name_choice")
        if bnc_str:
            business_name_choice = str(bnc_str)
        fy_str = form_data.get("fiscal_year_id")
        if fy_str and str(fy_str).strip():
            try:
                fiscal_year_id = int(str(fy_str).strip())
            except ValueError:
                pass
        se_str = form_data.get("skip_existing")
        if se_str is not None:
            skip_existing = str(se_str).lower() not in ("false", "0", "no")
    else:
        # تلاش برای پارس کردن به عنوان JSON
        try:
            body_data = await request.json()
            body = RestoreBackupRequest(**body_data)
            backup_id = body.backup_id
            mode = body.mode
            business_name_choice = body.business_name_choice or "keep"
            fiscal_year_id = body.fiscal_year_id
            skip_existing = body.skip_existing
        except Exception:
            # اگر JSON نبود، از form-data استفاده می‌کنیم
            try:
                form_data = await request.form()
                backup_id_str = form_data.get("backup_id")
                if backup_id_str:
                    backup_id = str(backup_id_str)
                mode_str = form_data.get("mode")
                if mode_str:
                    mode = str(mode_str)
                bnc_str = form_data.get("business_name_choice")
                if bnc_str:
                    business_name_choice = str(bnc_str)
                fy_str = form_data.get("fiscal_year_id")
                if fy_str and str(fy_str).strip():
                    try:
                        fiscal_year_id = int(str(fy_str).strip())
                    except ValueError:
                        pass
                se_str = form_data.get("skip_existing")
                if se_str is not None:
                    skip_existing = str(se_str).lower() not in ("false", "0", "no")
            except Exception:
                pass
    
    if not (backup_id or file):
        raise ApiError("INVALID_INPUT", "backup_id or file is required")
    if mode not in ("replace", "merge", "new_business"):
        raise ApiError("INVALID_INPUT", "mode must be one of: replace, merge, new_business")

    if backup_id:
        assert_backup_file_belongs_to_business(db, backup_id, business_id)

    # محدودسازی نرخ ساده (هر کاربر هر 60 ثانیه یکبار)
    _rate_limiter_key = ("restore", ctx.get_user_id())
    if not hasattr(restore_backup, "_last_calls"):
        restore_backup._last_calls = {}  # type: ignore[attr-defined]
    last_calls = restore_backup._last_calls  # type: ignore[attr-defined]
    from time import time
    now = time()
    if _rate_limiter_key in last_calls and (now - last_calls[_rate_limiter_key]) < 60:
        raise ApiError("RATE_LIMIT", "Too many restore attempts. Please wait.", http_status=429)
    last_calls[_rate_limiter_key] = now

    if async_mode:
        jm = JobManager.instance()
        job_id = jm.create("Restore queued")
        logger.info(f"[RESTORE] Created restore job {job_id} for business_id: {business_id}, mode: {mode}")

        # خواندن محتوای فایل قبل از شروع background task
        # تا از بسته شدن فایل جلوگیری کنیم
        file_bytes: bytes | None = None
        if file:
            try:
                from app.services.system_settings_service import get_max_file_size_mb
                from app.services.file_storage_service import read_upload_bounded
                max_bytes = get_max_file_size_mb(db) * 1024 * 1024
                file_bytes = await read_upload_bounded(file, max_bytes)
            except Exception as e:
                logger.error(f"Error reading file: {e}")
                raise ApiError("FILE_READ_ERROR", f"Failed to read uploaded file: {str(e)}")

        async def _load_zip() -> bytes:
            if backup_id:
                from uuid import UUID
                storage = FileStorageService(db)
                file_data = await storage.download_file(UUID(backup_id))
                return file_data["content"]
            elif file_bytes:
                return file_bytes
            else:
                raise ApiError("NO_FILE_DATA", "No file data available")

        def task():
            # استفاده از get_db_session برای background task
            from adapters.db.session import get_db_session
            with get_db_session() as db:
                try:
                    jm.start(job_id, "Starting restore")
                    jm.update(job_id, 10, "Loading backup")
                    import anyio
                    zip_bytes = anyio.run(_load_zip)
                    buf = io.BytesIO(zip_bytes)
                    with zipfile.ZipFile(buf, mode="r") as zf:
                        try:
                            metadata = json.loads(zf.read("metadata.json").decode("utf-8"))
                        except KeyError:
                            raise ApiError("INVALID_BACKUP", "metadata.json not found in backup")

                        snapshot_business_id = metadata.get("business_id")
                        backup_business_row = _read_first_business_row_from_zip(zf)
                        is_superadmin = bool(ctx.is_superadmin())
                        validate_backup_owner(
                            metadata,
                            ctx.get_user_id(),
                            db=db,
                            backup_business_row=backup_business_row,
                            is_superadmin=is_superadmin,
                        )
                        backup_checksum = compute_backup_checksum(zip_bytes)
                        guard_new_business_import(
                            db,
                            user_id=ctx.get_user_id(),
                            backup_checksum=backup_checksum,
                            import_mode=mode,
                            is_superadmin=is_superadmin,
                        )
                        if mode == "replace" and int(business_id) != int(snapshot_business_id):
                            if is_superadmin:
                                logger.warning(
                                    "Superadmin business mismatch bypassed on replace restore: target_business_id=%s snapshot_business_id=%s user_id=%s",
                                    business_id,
                                    snapshot_business_id,
                                    ctx.get_user_id(),
                                )
                            else:
                                raise ApiError("BUSINESS_MISMATCH", "Backup belongs to a different business")
                        
                        # برای mode new_business، باید یک کسب‌وکار جدید ایجاد کنیم
                        new_business_id = business_id
                        if mode == "new_business":
                            jm.update(job_id, 20, "Creating new business")
                            # خواندن اطلاعات کسب‌وکار از بکاپ
                            try:
                                business_rows = []
                                with zf.open("tables/businesses.jsonl", "r") as f:
                                    for raw in f:
                                        if not raw:
                                            continue
                                        business_rows.append(json.loads(raw.decode("utf-8")))
                                
                                if not business_rows:
                                    raise ApiError("INVALID_BACKUP", "No business data found in backup")
                                
                                # استفاده از اولین ردیف کسب‌وکار (معمولاً فقط یکی وجود دارد)
                                original_business = business_rows[0]
                                
                                # ایجاد کسب‌وکار جدید با اطلاعات بکاپ
                                # تبدیل به BusinessCreateRequest
                                business_create_data = BusinessCreateRequest(
                                    name=f"{original_business.get('name', 'کسب‌وکار جدید')} (بازیابی شده)",
                                    business_type=_normalize_business_type(original_business.get('business_type')),
                                    business_field=_normalize_business_field(original_business.get('business_field')),
                                    address=original_business.get('address'),
                                    phone=original_business.get('phone'),
                                    mobile=original_business.get('mobile'),
                                    national_id=original_business.get('national_id'),
                                    registration_number=original_business.get('registration_number'),
                                    economic_id=original_business.get('economic_id'),
                                    country=original_business.get('country'),
                                    province=original_business.get('province'),
                                    city=original_business.get('city'),
                                    postal_code=original_business.get('postal_code'),
                                    default_currency_id=original_business.get('default_currency_id'),
                                    default_credit_limit=float(original_business.get('default_credit_limit')) if original_business.get('default_credit_limit') else None,
                                    check_credit_enabled_by_default=bool(original_business.get('check_credit_enabled_by_default', False)),
                                )
                                
                                # ایجاد کسب‌وکار جدید (بدون commit؛ کل بازیابی یک تراکنش واحد است)
                                new_business = create_business(
                                    db,
                                    business_create_data,
                                    ctx.get_user_id(),
                                    defer_commit=True,
                                )
                                new_business_id = new_business['id']
                                jm.update(job_id, 30, f"New business created (ID: {new_business_id})")
                            except KeyError:
                                raise ApiError("INVALID_BACKUP", "businesses.jsonl not found in backup")
                            except Exception as e:
                                raise ApiError("BUSINESS_CREATION_FAILED", f"Failed to create new business: {str(e)}")

                        tables_info = _discover_scoped_tables(db)
                        target_tables = [
                            t
                            for t in tables_info.keys()
                            if t != "businesses" and not is_backup_excluded_table(t)
                        ]
                        target_tables = _sort_tables_for_insert_by_fks(db.get_bind(), target_tables)

                        conn = db.connection()
                        replica_role_ok = _try_set_session_replication_role_replica(conn)
                        schema_inspector = inspect(db.get_bind())
                        json_cols_cache: Dict[str, set[str]] = {}

                        is_migrated_abn = isinstance(metadata.get("migrated_from"), dict)

                        try:
                            # فقط برای بکاپ‌های غیرایمپورت‌شده (legacy non-abn) در حالت replace داده‌های قبلی پاک می‌شوند.
                            # برای فایل‌های .abn (is_migrated_abn) هیچ‌گاه داده‌ای یا سال مالی حذف نمی‌شود و ادغام انجام می‌شود.
                            if mode == "replace" and not is_migrated_abn:
                                jm.update(job_id, 40, "Cleaning current data")
                                delete_order = target_tables
                                for table in delete_order:
                                    cols = tables_info[table]["columns"]
                                    if "business_id" in cols:
                                        conn.execute(text(f"DELETE FROM {table} WHERE business_id = :bid"), {"bid": new_business_id})
                            elif mode == "replace" and is_migrated_abn:
                                jm.update(job_id, 40, "Preparing safe merge (preserving fiscal years)")
                            else:
                                jm.update(job_id, 40, "Preparing to restore data")

                            # Update business row if present (فقط برای mode replace)
                            if mode == "replace":
                                jm.update(job_id, 55, "Updating business info")
                                if "businesses" in tables_info:
                                    try:
                                        rows = []
                                        with zf.open("tables/businesses.jsonl", "r") as f:
                                            for raw in f:
                                                if not raw:
                                                    continue
                                                rows.append(json.loads(raw.decode("utf-8")))
                                        row = (
                                            next((r for r in rows if int(r.get("id")) == int(snapshot_business_id)), None)
                                            if snapshot_business_id is not None
                                            else (rows[0] if rows else None)
                                        )
                                        if row:
                                            _update_business_row_from_backup(
                                                conn, tables_info, row, new_business_id
                                            )
                                    except KeyError:
                                        pass
                            else:
                                jm.update(job_id, 55, "Preparing business data")

                            # Insert data for other tables
                            jm.update(job_id, 70, "Restoring data")
                            column_meta_cache: Dict[str, Dict[str, Any]] = {}
                            if is_migrated_abn:
                                _restore_migrated_abn_bundle(
                                    conn,
                                    zf,
                                    metadata=metadata,
                                    tables_info=tables_info,
                                    schema_inspector=schema_inspector,
                                    target_business_id=new_business_id,
                                    acting_user_id=ctx.get_user_id(),
                                    json_cols_cache=json_cols_cache,
                                    column_meta_cache=column_meta_cache,
                                    fiscal_year_id=fiscal_year_id,
                                    skip_existing=(mode == "merge" or skip_existing),
                                )
                            else:
                                for _t in target_tables:
                                    if _t not in column_meta_cache:
                                        column_meta_cache[_t] = load_table_column_meta(
                                            schema_inspector, _t, conn
                                        )
                                analyze_schema_diff(
                                    metadata, tables_info, target_tables, column_meta_cache
                                )

                                for table in target_tables:
                                    try:
                                        zf.getinfo(f"tables/{table}.jsonl")
                                    except KeyError:
                                        continue
                                    try:
                                        _insert_table_from_backup_zip(
                                            conn,
                                            zf,
                                            table=table,
                                            metadata=metadata,
                                            tables_info=tables_info,
                                            schema_inspector=schema_inspector,
                                            new_business_id=new_business_id,
                                            mode=mode,
                                            json_cols_cache=json_cols_cache,
                                            column_meta_cache=column_meta_cache,
                                        )
                                    except Exception as e:
                                        logger.error("Error restoring table %s: %s", table, e)
                                        raise

                            _reset_session_replication_role(conn, replica_role_ok)

                            jm.update(job_id, 85, "Resetting financial state")
                            finalize_financial_state_after_restore(db, new_business_id)
                            if mode == "new_business":
                                register_backup_import(
                                    db,
                                    user_id=ctx.get_user_id(),
                                    backup_checksum=backup_checksum,
                                    import_mode=mode,
                                    source_business_id=int(snapshot_business_id) if snapshot_business_id else None,
                                    target_business_id=new_business_id,
                                )
                                from app.services.business_service import ensure_business_default_document_policies

                                ensure_business_default_document_policies(
                                    db,
                                    new_business_id,
                                    user_id=ctx.get_user_id(),
                                    commit=True,
                                )
                        except Exception as e:
                            db.rollback()
                            _reset_session_replication_role(conn, replica_role_ok)
                            raise

                    result_data = {"restored": True, "mode": mode, "business_id": new_business_id}
                    if mode == "new_business":
                        result_data["new_business_id"] = new_business_id
                    jm.succeed(job_id, result_data, "Restore completed")
                except Exception as e:
                    # استخراج error message به صورت مناسب
                    error_msg = None
                    error_code = None
                    error_details = None
                    
                    # بررسی ApiError یا HTTPException
                    from fastapi import HTTPException
                    if isinstance(e, (ApiError, HTTPException)):
                        if hasattr(e, 'detail') and isinstance(e.detail, dict):
                            error_info = e.detail.get("error", {})
                            if isinstance(error_info, dict):
                                error_code = error_info.get("code")
                                error_msg = error_info.get("message")
                                error_details = error_info.get("details")
                        elif isinstance(e.detail, str):
                            error_msg = e.detail
                    
                    # اگر error message پیدا نشد، از str(e) استفاده کن
                    if not error_msg:
                        error_msg = str(e) if e else "Unknown error"
                        if not error_msg or error_msg.strip() == "":
                            error_msg = f"Restore failed: {type(e).__name__}"
                    
                    # ساخت error message مناسب برای frontend
                    if error_code:
                        final_error = f"{error_code}: {error_msg}"
                        if error_details:
                            final_error += f" | Details: {error_details}"
                    else:
                        final_error = error_msg
                    
                    jm.fail(job_id, final_error, "Restore failed")
                    raise

        background.add_task(task)
        return success_response({"job_id": job_id}, request=request, message="Restore started")
    else:
        # مسیر هم‌زمان قبلی (همان منطق، بدون job)
        # برای اختصار، از مسیر async استفاده کنید؛ این شاخه برای سازگاری باقی می‌ماند
        raise ApiError("SYNC_DISABLED", "Use async_mode=true for restore")




def restore_backup_zip_bytes(
    db: Session,
    zip_bytes: bytes,
    target_business_id: int,
    user_id: int,
    mode: str = "merge",
    jm: Any = None,
    job_id: Optional[str] = None,
) -> dict[str, Any]:
    """Restore business tables from zip bytes into target_business_id directly."""
    import io
    import json
    import zipfile
    from sqlalchemy import inspect, text

    buf = io.BytesIO(zip_bytes)
    with zipfile.ZipFile(buf, mode="r") as zf:
        try:
            metadata = json.loads(zf.read("metadata.json").decode("utf-8"))
        except KeyError:
            raise ApiError("INVALID_BACKUP", "metadata.json not found in backup")

        snapshot_business_id = metadata.get("business_id")
        tables_info = _discover_scoped_tables(db)
        target_tables = [
            t
            for t in tables_info.keys()
            if t != "businesses" and not is_backup_excluded_table(t)
        ]
        target_tables = _sort_tables_for_insert_by_fks(db.get_bind(), target_tables)

        conn = db.connection()
        replica_role_ok = _try_set_session_replication_role_replica(conn)
        schema_inspector = inspect(db.get_bind())
        json_cols_cache: dict[str, set[str]] = {}

        is_migrated_abn = isinstance(metadata.get("migrated_from"), dict)

        try:
            if mode == "replace":
                if jm and job_id:
                    jm.update(job_id, 50, "پاکسازی داده‌های قبلی کسب‌وکار")
                if is_migrated_abn:
                    conn.execute(
                        text(
                            "DELETE FROM document_lines "
                            "WHERE document_id IN (SELECT id FROM documents WHERE business_id = :bid)"
                        ),
                        {"bid": target_business_id},
                    )
                delete_order = list(reversed(target_tables)) if is_migrated_abn else target_tables
                for table in delete_order:
                    cols = tables_info[table]["columns"]
                    if "business_id" in cols:
                        conn.execute(text(f'DELETE FROM "{table}" WHERE business_id = :bid'), {"bid": target_business_id})
            elif mode == "merge":
                if jm and job_id:
                    jm.update(job_id, 50, "آماده‌سازی برای ادغام داده‌ها بدون حذف اطلاعات قبلی")

            # Check and resolve any ID conflicts with other businesses in the same database
            # (not needed for migrated .abn bundles, which assign fresh PKs via _restore_migrated_abn_bundle)
            if not is_migrated_abn:
                for table in target_tables:
                    if table not in tables_info or "id" not in tables_info[table]["columns"] or "business_id" not in tables_info[table]["columns"]:
                        continue
                    try:
                        zf.getinfo(f"tables/{table}.jsonl")
                    except KeyError:
                        continue
                    b_ids = []
                    with zf.open(f"tables/{table}.jsonl", "r") as fp:
                        for line in fp:
                            try:
                                r = json.loads(line)
                                if "id" in r and r["id"] is not None:
                                    b_ids.append(int(r["id"]))
                            except Exception:
                                pass
                    if not b_ids:
                        continue
                    conflicts = conn.execute(
                        text(f'SELECT id FROM "{table}" WHERE id = ANY(:ids) AND business_id != :bid'),
                        {"ids": b_ids, "bid": target_business_id}
                    ).scalars().all()
                    if conflicts:
                        logger.warning("Resolving %d conflicting IDs in table %s with other businesses", len(conflicts), table)
                        max_id = conn.execute(text(f'SELECT COALESCE(MAX(id), 0) FROM "{table}"')).scalar() or 0
                        base_id = max(max_id, max(b_ids)) + 10000
                        for c_idx, old_id in enumerate(conflicts):
                            new_id = base_id + c_idx + 1
                            if table == "documents":
                                conn.execute(text("UPDATE document_lines SET document_id = :nid WHERE document_id = :oid"), {"nid": new_id, "oid": old_id})
                                conn.execute(text("UPDATE invoice_item_lines SET document_id = :nid WHERE document_id = :oid"), {"nid": new_id, "oid": old_id})
                                conn.execute(text("UPDATE checks SET last_action_document_id = :nid WHERE last_action_document_id = :oid"), {"nid": new_id, "oid": old_id})
                                conn.execute(text("UPDATE goods_expense_income_documents SET accounting_document_id = :nid WHERE accounting_document_id = :oid"), {"nid": new_id, "oid": old_id})
                            conn.execute(text(f'UPDATE "{table}" SET id = :nid WHERE id = :oid'), {"nid": new_id, "oid": old_id})

            if jm and job_id:
                jm.update(job_id, 65, "در حال به‌روزرسانی اطلاعات کسب‌وکار")
            if "businesses" in tables_info:
                try:
                    rows = []
                    with zf.open("tables/businesses.jsonl", "r") as f:
                        for raw in f:
                            if not raw:
                                continue
                            rows.append(json.loads(raw.decode("utf-8")))
                    row = (
                        next((r for r in rows if int(r.get("id")) == int(snapshot_business_id)), None)
                        if snapshot_business_id is not None
                        else (rows[0] if rows else None)
                    )
                    if row:
                        _update_business_row_from_backup(
                            conn, tables_info, row, target_business_id
                        )
                except KeyError:
                    pass

            if jm and job_id:
                jm.update(job_id, 75, "در حال درج اطلاعات جداول و اسناد حسابداری")
            column_meta_cache: dict[str, dict[str, Any]] = {}
            if is_migrated_abn:
                table_stats = _restore_migrated_abn_bundle(
                    conn,
                    zf,
                    metadata=metadata,
                    tables_info=tables_info,
                    schema_inspector=schema_inspector,
                    target_business_id=target_business_id,
                    acting_user_id=user_id,
                    json_cols_cache=json_cols_cache,
                    column_meta_cache=column_meta_cache,
                )
            else:
                for _t in target_tables:
                    if _t not in column_meta_cache:
                        column_meta_cache[_t] = load_table_column_meta(schema_inspector, _t, conn)
                analyze_schema_diff(metadata, tables_info, target_tables, column_meta_cache)

                table_stats = {}
                for table in target_tables:
                    try:
                        zf.getinfo(f"tables/{table}.jsonl")
                    except KeyError:
                        continue
                    try:
                        res_counts = _insert_table_from_backup_zip(
                            conn,
                            zf,
                            table=table,
                            metadata=metadata,
                            tables_info=tables_info,
                            schema_inspector=schema_inspector,
                            new_business_id=target_business_id,
                            mode=mode,
                            json_cols_cache=json_cols_cache,
                            column_meta_cache=column_meta_cache,
                        )
                        if res_counts:
                            table_stats[table] = res_counts
                    except Exception as e:
                        logger.error("Error restoring table %s: %s", table, e)
                        raise

            _reset_session_replication_role(conn, replica_role_ok)
            if jm and job_id:
                jm.update(job_id, 92, "نهایی‌سازی وضعیت مالی")
            finalize_financial_state_after_restore(db, target_business_id)
            for table in target_tables:
                try:
                    conn.execute(text(f'SELECT setval(pg_get_serial_sequence(\'"{table}"\', \'id\'), COALESCE(MAX(id), 1)) FROM "{table}" WHERE pg_get_serial_sequence(\'"{table}"\', \'id\') IS NOT NULL'))
                except Exception:
                    pass
            db.commit()
            stats = {
                "persons_imported": table_stats.get("persons", {}).get("inserted", 0),
                "persons_skipped": table_stats.get("persons", {}).get("skipped", 0),
                "products_imported": table_stats.get("products", {}).get("inserted", 0),
                "products_skipped": table_stats.get("products", {}).get("skipped", 0),
                "documents_imported": table_stats.get("documents", {}).get("inserted", 0),
                "documents_skipped": table_stats.get("documents", {}).get("skipped", 0),
                "bank_accounts_imported": table_stats.get("bank_accounts", {}).get("inserted", 0),
                "bank_accounts_skipped": table_stats.get("bank_accounts", {}).get("skipped", 0),
                "warehouses_imported": table_stats.get("warehouses", {}).get("inserted", 0),
                "warehouses_skipped": table_stats.get("warehouses", {}).get("skipped", 0),
                "table_stats": table_stats,
            }
            return {"restored": True, "business_id": target_business_id, "mode": mode, "stats": stats}
        except Exception:
            db.rollback()
            _reset_session_replication_role(conn, replica_role_ok)
            raise


@router.post("/external/hamoon/preview", dependencies=[Depends(require_business_backup_restore_dep)])
async def preview_hamoon_external_backup(
    business_id: int,
    file: UploadFile = File(...),
):
    from app.services.external_import import preview_hamoon_backup

    content = await file.read()
    preview = preview_hamoon_backup(content, file.filename or "hamoon.bak")
    return preview.to_dict()


@router.post("/external/hamoon/import", dependencies=[Depends(require_business_backup_restore_dep)])
async def import_hamoon_external_backup(
    business_id: int,
    file: UploadFile = File(...),
    mode: str = Form("new_business"),
):
    from app.services.external_import import is_sql_server_configured, preview_hamoon_backup

    content = await file.read()
    preview = preview_hamoon_backup(content, file.filename or "hamoon.bak")
    if not is_sql_server_configured():
        raise ApiError(
            code="HAMOON_MSSQL_NOT_CONFIGURED",
            message=(
                "فایل بکاپ هامون معتبر است "
                f"(دیتابیس: {preview.database_name or 'نامشخص'}، {len(preview.detected_tables)} جدول شناسایی شد)، "
                "اما برای استخراج ردیف‌ها و درج دقیق اسناد در آبان، متغیر محیطی HAMOON_MSSQL_CONN_STR "
                "(اتصال به SQL Server) باید روی سرور تنظیم شود."
            ),
            http_status=503,
        )
    raise ApiError(
        code="HAMOON_IMPORT_NOT_YET_IMPLEMENTED",
        message="اتصال SQL Server شناسایی شد؛ مرحله درج ردیف‌ها از SQL Server در حال تکمیل است.",
        http_status=501,
    )


@router.post("/external/holoo/preview", dependencies=[Depends(require_business_backup_restore_dep)])
async def preview_holoo_external_backup(
    business_id: int,
    file: UploadFile = File(...),
):
    from app.services.external_import import preview_holoo_backup

    content = await file.read()
    preview = preview_holoo_backup(content, file.filename or "AutoHoloo1.zip")
    return preview.to_dict()


@router.post("/external/holoo/import", dependencies=[Depends(require_business_backup_restore_dep)])
async def import_holoo_external_backup(
    business_id: int,
    file: UploadFile = File(...),
    mode: str = Form("new_business"),
):
    from app.services.external_import import is_holoo_sql_server_configured, preview_holoo_backup

    content = await file.read()
    preview = preview_holoo_backup(content, file.filename or "AutoHoloo1.zip")
    if not is_holoo_sql_server_configured():
        raise ApiError(
            code="HOLOO_MSSQL_NOT_CONFIGURED",
            message=(
                "فایل بکاپ هلو معتبر است "
                f"(دیتابیس: {preview.database_name or 'نامشخص'}، {len(preview.detected_tables)} جدول کلیدی از {preview.total_tables_found} جدول شناسایی شد)، "
                "اما برای استخراج ردیف‌ها و درج دقیق اسناد در آبان، متغیر محیطی HOLOO_MSSQL_CONN_STR "
                "یا HAMOON_MSSQL_CONN_STR (اتصال به SQL Server) باید روی سرور تنظیم شود."
            ),
            http_status=503,
        )
    raise ApiError(
        code="HOLOO_IMPORT_NOT_YET_IMPLEMENTED",
        message="اتصال SQL Server شناسایی شد؛ مرحله درج ردیف‌های هلو از SQL Server در حال تکمیل است.",
        http_status=501,
    )


