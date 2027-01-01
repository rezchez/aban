from __future__ import annotations

import io
import os
import re
import zipfile
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple

from app.core.responses import ApiError

# Core Hamoon SQL Server tables observed in HAcount*.bak backups and their target Aban entities.
HAMOON_TABLE_MAPPINGS: Dict[str, str] = {
    "AccCodeBase": "سرفصل‌های حسابداری (کل/معین)",
    "AccCodeIndex": "سرفصل‌های تفصیلی",
    "AccCodeHazene": "مراکز هزینه",
    "AccCodeEatabar": "حساب‌های اعتباری",
    "AccCodeTaavon": "حساب‌های تعاونی",
    "AccCodeTafahm": "حساب‌های تفاهم",
    "Custtomer": "اشخاص و مشتریان",
    "cust2": "اطلاعات تکمیلی اشخاص",
    "CustType": "گروه‌بندی اشخاص",
    "Personal": "پرسنل",
    "SanadHeader": "سربرگ اسناد حسابداری",
    "SanadDeital": "ردیف‌های اسناد حسابداری",
    "BankData": "بانک‌ها و حساب‌های بانکی",
    "BankDatasend": "تراکنش‌های ارسالی بانک",
    "PaySend": "پرداخت‌ها و چک‌ها",
    "FroshHeader": "فاکتورهای فروش",
    "Store": "انبارها و موجودی",
    "Trans": "گردش‌های مالی و انبار",
    "Vam": "وام‌ها",
    "CustVam": "وام‌های اشخاص",
    "Parameter": "تنظیمات و پارامترها",
}


@dataclass
class HamoonBackupPreview:
    software: str = "hamoon"
    source_filename: str = ""
    bak_filename: str = ""
    file_size: int = 0
    database_name: Optional[str] = None
    sql_server_version_hint: Optional[str] = None
    mdf_path: Optional[str] = None
    ldf_path: Optional[str] = None
    detected_tables: List[Dict[str, str]] = field(default_factory=list)
    sql_server_configured: bool = False
    warnings: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "software": self.software,
            "source_filename": self.source_filename,
            "bak_filename": self.bak_filename,
            "file_size": self.file_size,
            "database_name": self.database_name,
            "sql_server_version_hint": self.sql_server_version_hint,
            "mdf_path": self.mdf_path,
            "ldf_path": self.ldf_path,
            "detected_tables": self.detected_tables,
            "sql_server_configured": self.sql_server_configured,
            "warnings": self.warnings,
        }


def is_sql_server_configured() -> bool:
    """Return True when a SQL Server connection string is configured for .bak restoration."""
    return bool(os.getenv("HAMOON_MSSQL_CONN_STR", "").strip())


def extract_bak_bytes_from_upload(file_bytes: bytes, filename: str) -> Tuple[bytes, str]:
    """Extract a .bak payload directly or from inside a .zip archive safely."""
    safe_name = os.path.basename(filename or "backup.bak")
    lower = safe_name.lower()

    if lower.endswith(".zip"):
        try:
            with zipfile.ZipFile(io.BytesIO(file_bytes), "r") as zf:
                bak_members = [
                    info for info in zf.infolist()
                    if not info.is_dir() and info.filename.lower().endswith(".bak")
                ]
                if not bak_members:
                    raise ApiError(
                        code="HAMOON_BAK_NOT_FOUND",
                        message="در داخل فایل فشرده (.zip) هیچ فایل .bak مربوط به هامون یافت نشد.",
                        status_code=400,
                    )
                chosen = max(bak_members, key=lambda i: i.file_size)
                return zf.read(chosen.filename), os.path.basename(chosen.filename)
        except zipfile.BadZipFile as exc:
            raise ApiError(
                code="HAMOON_INVALID_ZIP",
                message="فایل فشرده (.zip) نامعتبر یا خراب است.",
                status_code=400,
            ) from exc

    if lower.endswith(".bak"):
        return file_bytes, safe_name

    raise ApiError(
        code="HAMOON_UNSUPPORTED_EXTENSION",
        message="فرمت فایل باید .bak یا .zip (حاوی فایل .bak) باشد.",
        status_code=400,
    )


def _extract_utf16_ascii_strings(data: bytes, min_len: int = 4) -> List[str]:
    pattern = rb"(?:[ -~]\x00){" + str(min_len).encode("ascii") + rb",}"
    return [m.group(0).decode("utf-16le", errors="ignore") for m in re.finditer(pattern, data)]


def preview_hamoon_backup(file_bytes: bytes, filename: str) -> HamoonBackupPreview:
    """Inspect a Hamoon SQL Server .bak (or .zip containing .bak) without needing SQL Server."""
    bak_bytes, bak_name = extract_bak_bytes_from_upload(file_bytes, filename)
    if len(bak_bytes) < 512:
        raise ApiError(
            code="HAMOON_INVALID_BAK",
            message="حجم فایل .bak معتبر نیست.",
            status_code=400,
        )

    strings = _extract_utf16_ascii_strings(bak_bytes, min_len=4)

    db_name: Optional[str] = None
    mdf_path: Optional[str] = None
    ldf_path: Optional[str] = None
    sql_version_hint: Optional[str] = None

    for s in strings:
        cleaned = s.strip()
        if not mdf_path and ".mdf" in cleaned.lower() and "model.mdf" not in cleaned.lower():
            m = re.search(r"([A-Za-z]:\\[^\r\n\x00]+?\.mdf)", cleaned, flags=re.IGNORECASE)
            if m:
                mdf_path = m.group(1).strip()
                if not db_name:
                    base = mdf_path.replace("\\", "/").split("/")[-1]
                    db_name = os.path.splitext(base)[0]
        if not ldf_path and ".ldf" in cleaned.lower() and "modellog.ldf" not in cleaned.lower():
            m = re.search(r"([A-Za-z]:\\[^\r\n\x00]+?\.ldf)", cleaned, flags=re.IGNORECASE)
            if m:
                ldf_path = m.group(1).strip()
        if not sql_version_hint and "MSSQL" in cleaned:
            m = re.search(r"(MSSQL\d+[_\.]\d+)", cleaned)
            if m:
                sql_version_hint = m.group(1)

    pk_matches = set(
        m.group(1).decode("utf-16le", errors="ignore").rstrip("0")
        for m in re.finditer(rb"P\x00K\x00_\x00((?:[A-Za-z0-9_]\x00)+)", bak_bytes)
    )

    detected_tables: List[Dict[str, str]] = []
    for table_name, target_label in HAMOON_TABLE_MAPPINGS.items():
        if table_name in pk_matches or any(table_name.lower() == p.lower() for p in pk_matches):
            detected_tables.append({"table": table_name, "target": target_label})

    if not detected_tables:
        # Fallback check for Parameter / SanadHeader in UTF-16 strings
        joined_lower = "\n".join(s.lower() for s in strings[:5000])
        for table_name, target_label in HAMOON_TABLE_MAPPINGS.items():
            if table_name.lower() in joined_lower:
                detected_tables.append({"table": table_name, "target": target_label})

    sql_ready = is_sql_server_configured()
    warnings: List[str] = []
    if not detected_tables:
        warnings.append("ساختار جداول استاندارد هامون در هدر فایل شناسایی نشد؛ لطفاً از صحت فایل بکاپ مطمئن شوید.")
    if not sql_ready:
        warnings.append(
            "برای استخراج کامل ردیف‌ها و ثبت دقیق اسناد در دیتابیس، متغیر محیطی HAMOON_MSSQL_CONN_STR (اتصال به SQL Server) باید روی سرور تنظیم شده باشد."
        )

    return HamoonBackupPreview(
        source_filename=os.path.basename(filename or bak_name),
        bak_filename=bak_name,
        file_size=len(bak_bytes),
        database_name=db_name,
        sql_server_version_hint=sql_version_hint,
        mdf_path=mdf_path,
        ldf_path=ldf_path,
        detected_tables=detected_tables,
        sql_server_configured=sql_ready,
        warnings=warnings,
    )
