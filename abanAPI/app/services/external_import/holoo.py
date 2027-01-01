from __future__ import annotations

import io
import os
import re
import zipfile
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple

from app.core.responses import ApiError

# Core Holoo SQL Server tables observed in AutoHoloo*.Zip backups and their target Aban entities.
HOLOO_TABLE_MAPPINGS: Dict[str, str] = {
    "ACOUND_C": "سرفصل‌های حسابداری (کل/معین)",
    "ACOUND_N": "حساب‌های بانکی و تفصیلی",
    "CUSTOMER": "اشخاص و مشتریان",
    "CUSTOTH": "سایر اطلاعات اشخاص",
    "CustomerSarfasl": "اتصال اشخاص به سرفصل",
    "ARTICLE": "کالاها و خدمات",
    "ArticleSarfasl": "اتصال کالاها به سرفصل",
    "ANBAGARD": "انبارگردانی",
    "ANB_SER": "سریال‌های انبار",
    "AB_CATCH": "موجودی و گردش انبار",
    "ARZ_LIST": "ارزها",
    "BILD": "اسناد و تولید",
    "BILDAVAL": "موجودی اولیه",
    "CHK_AVAL": "چک‌های اول دوره",
    "Check": "چک‌ها",
    "DAFTARCH": "دفترچه چک",
    "DastehCH": "دسته‌چک‌ها",
    "CITY": "شهرها",
    "Address": "آدرس‌ها",
    "CompName": "اطلاعات شرکت / کسب‌وکار",
}


@dataclass
class HolooBackupPreview:
    software: str = "holoo"
    source_filename: str = ""
    inner_filename: str = ""
    file_size: int = 0
    database_name: Optional[str] = None
    sql_server_version_hint: Optional[str] = None
    mdf_path: Optional[str] = None
    ldf_path: Optional[str] = None
    detected_tables: List[Dict[str, str]] = field(default_factory=list)
    total_tables_found: int = 0
    sql_server_configured: bool = False
    warnings: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "software": self.software,
            "source_filename": self.source_filename,
            "bak_filename": self.inner_filename,
            "file_size": self.file_size,
            "database_name": self.database_name,
            "sql_server_version_hint": self.sql_server_version_hint,
            "mdf_path": self.mdf_path,
            "ldf_path": self.ldf_path,
            "detected_tables": self.detected_tables,
            "total_tables_found": self.total_tables_found,
            "sql_server_configured": self.sql_server_configured,
            "warnings": self.warnings,
        }


def is_holoo_sql_server_configured() -> bool:
    """Return True when a SQL Server connection string is configured for Holoo restoration."""
    return bool(
        os.getenv("HOLOO_MSSQL_CONN_STR", "").strip()
        or os.getenv("HAMOON_MSSQL_CONN_STR", "").strip()
    )


def extract_holoo_backup_bytes(file_bytes: bytes, filename: str) -> Tuple[bytes, str]:
    """Extract the inner SQL Server backup payload from a Holoo .zip/.Zip or raw backup file."""
    safe_name = os.path.basename(filename or "AutoHoloo1")
    lower = safe_name.lower()

    if lower.endswith(".zip"):
        try:
            with zipfile.ZipFile(io.BytesIO(file_bytes), "r") as zf:
                members = [info for info in zf.infolist() if not info.is_dir()]
                if not members:
                    raise ApiError(
                        code="HOLOO_EMPTY_ZIP",
                        message="فایل فشرده هلو خالی است.",
                        http_status=400,
                    )
                chosen = max(members, key=lambda i: i.file_size)
                return zf.read(chosen.filename), os.path.basename(chosen.filename)
        except zipfile.BadZipFile as exc:
            raise ApiError(
                code="HOLOO_INVALID_ZIP",
                message="فایل فشرده (.zip) هلو نامعتبر یا خراب است.",
                http_status=400,
            ) from exc

    return file_bytes, safe_name


def preview_holoo_backup(file_bytes: bytes, filename: str) -> HolooBackupPreview:
    """Inspect a Holoo SQL Server backup (AutoHoloo* inside .Zip/.zip or raw) without SQL Server."""
    payload, inner_name = extract_holoo_backup_bytes(file_bytes, filename)
    if len(payload) < 512:
        raise ApiError(
            code="HOLOO_INVALID_BACKUP",
            message="حجم فایل بکاپ هلو معتبر نیست.",
            http_status=400,
        )

    strings = [
        m.group(0).decode("utf-16le", errors="ignore")
        for m in re.finditer(rb"(?:[ -~]\x00){4,}", payload)
    ]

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
        for m in re.finditer(rb"P\x00K\x00_\x00((?:[A-Za-z0-9_]\x00)+)", payload)
    )

    detected_tables: List[Dict[str, str]] = []
    for table_name, target_label in HOLOO_TABLE_MAPPINGS.items():
        if table_name in pk_matches or any(table_name.lower() == p.lower() for p in pk_matches):
            detected_tables.append({"table": table_name, "target": target_label})

    sql_ready = is_holoo_sql_server_configured()
    warnings: List[str] = []
    if not detected_tables:
        warnings.append("ساختار جداول استاندارد هلو در هدر فایل شناسایی نشد؛ لطفاً از صحت فایل بکاپ مطمئن شوید.")
    if not sql_ready:
        warnings.append(
            "برای استخراج کامل ردیف‌ها و ثبت دقیق اسناد هلو در دیتابیس، متغیر محیطی HOLOO_MSSQL_CONN_STR یا HAMOON_MSSQL_CONN_STR (اتصال به SQL Server) باید روی سرور تنظیم شده باشد."
        )

    return HolooBackupPreview(
        source_filename=os.path.basename(filename or inner_name),
        inner_filename=inner_name,
        file_size=len(payload),
        database_name=db_name or inner_name,
        sql_server_version_hint=sql_version_hint,
        mdf_path=mdf_path,
        ldf_path=ldf_path,
        detected_tables=detected_tables,
        total_tables_found=len(pk_matches),
        sql_server_configured=sql_ready,
        warnings=warnings,
    )
