"""خروجی و اعتبارسنجی دفتر کل الکترونیکی مطابق قالب سازمان امور مالیاتی."""
from __future__ import annotations

import csv
import io
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional, Tuple

from fastapi.responses import Response
from openpyxl import Workbook
from sqlalchemy.orm import Session

from adapters.db.models.business import Business
from adapters.db.models.currency import Currency
from adapters.db.models.document import Document
from app.core.datetime_utils import export_filename_timestamp
from app.core.responses import ApiError
from app.services.general_ledger_service import get_general_ledger_report
from app.services.journal_ledger_electronic_export_service import (
    CSV_ROW_THRESHOLD,
    RIAL_CURRENCY_CODES,
    _amount_cell_value,
    _resolve_export_format,
    _slugify,
    format_jalali_date_for_electronic_books,
)

# عناوین دقیق ستون‌ها مطابق قالب رسمی دفتر کل سازمان امور مالیاتی
ELECTRONIC_GENERAL_LEDGER_HEADERS: Tuple[str, ...] = (
    "کد حساب کل",
    "عنوان حساب کل",
    "کد حساب معین",
    "عنوان حساب معین",
    "کد حساب تفصیلی",
    "عنوان حساب تفصیلی",
    "گردش بدهکار (ریال)",
    "گردش بستانکار (ریال)",
    "تاریخ گردش",
)

ElectronicGLMode = Literal["detailed", "daily_aggregated"]


def _resolve_business_base_currency(db: Session, business_id: int) -> Optional[Currency]:
    try:
        biz = db.query(Business).filter(Business.id == business_id).first()
        if biz is not None and getattr(biz, "default_currency_id", None):
            return db.query(Currency).filter(Currency.id == int(biz.default_currency_id)).first()
    except Exception:
        return None
    return None


def _is_rial_currency(cur: Optional[Currency]) -> bool:
    if cur is None:
        return False
    code = (cur.code or "").strip().upper()
    return code in RIAL_CURRENCY_CODES


def _split_item_to_electronic_rows(item: Dict[str, Any]) -> Tuple[List[List[Any]], bool]:
    """
    تبدیل یک آیتم به سطر(های) یک‌طرفه مطابق قاعده سامانه دفاتر تجاری الکترونیکی.
    اگر یک سطر همزمان بدهکار و بستانکار مثبت داشته باشد، به دو سطر مجزا شکسته می‌شود.
    """
    debit_value = _amount_cell_value(item.get("debit_amount", item.get("debit")))
    credit_value = _amount_cell_value(item.get("credit_amount", item.get("credit")))

    if debit_value is None and credit_value is None:
        return [], False

    base_cols = [
        item.get("general_account_code") or "",
        item.get("general_account_name") or "",
        item.get("subsidiary_account_code") or "",
        item.get("subsidiary_account_name") or "",
        item.get("detail_account_code") or "",
        item.get("detail_account_name") or "",
    ]
    jalali_date = format_jalali_date_for_electronic_books(item.get("document_date"))

    if debit_value is not None and credit_value is not None:
        return (
            [
                [*base_cols, debit_value, None, jalali_date],
                [*base_cols, None, credit_value, jalali_date],
            ],
            True,
        )

    return [[*base_cols, debit_value, credit_value, jalali_date]], False


def item_to_electronic_general_ledger_row(item: Dict[str, Any]) -> List[Any]:
    """سازگاری با تست‌ها و فراخوانی‌های قدیمی: برگرداندن اولین سطر."""
    rows, _ = _split_item_to_electronic_rows(item)
    return rows[0] if rows else []


def build_electronic_general_ledger_rows(
    items: List[Dict[str, Any]],
    *,
    mode: str = "detailed",
) -> List[List[Any]]:
    """
    ساخت ردیف‌های خروجی دفتر کل الکترونیکی.
    - detailed: ریز سطر به سطر (تک‌طرفه)
    - daily_aggregated: تجمیع روزانه به ازای (تاریخ شمسی، کل، معین، تفصیلی) با تفکیک بد/بس
    """
    norm_mode = "daily_aggregated" if mode == "daily_aggregated" else "detailed"

    if norm_mode == "detailed":
        rows: List[List[Any]] = []
        for item in items:
            split_rows, _ = _split_item_to_electronic_rows(item)
            rows.extend(split_rows)
        return rows

    # تجمیع روزانه به ازای کد/عنوان کل، معین، تفصیلی و تاریخ شمسی
    buckets: Dict[Tuple[str, str, str, str, str, str, str], Dict[str, int]] = {}
    order: List[Tuple[str, str, str, str, str, str, str]] = []

    for item in items:
        g_code = str(item.get("general_account_code") or "")
        g_name = str(item.get("general_account_name") or "")
        s_code = str(item.get("subsidiary_account_code") or "")
        s_name = str(item.get("subsidiary_account_name") or "")
        d_code = str(item.get("detail_account_code") or "")
        d_name = str(item.get("detail_account_name") or "")
        jdate = format_jalali_date_for_electronic_books(item.get("document_date"))
        key = (jdate, g_code, g_name, s_code, s_name, d_code, d_name)

        debit_val = _amount_cell_value(item.get("debit_amount", item.get("debit"))) or 0
        credit_val = _amount_cell_value(item.get("credit_amount", item.get("credit"))) or 0
        if debit_val == 0 and credit_val == 0:
            continue

        if key not in buckets:
            buckets[key] = {"debit": 0, "credit": 0}
            order.append(key)
        buckets[key]["debit"] += debit_val
        buckets[key]["credit"] += credit_val

    rows = []
    for key in sorted(order, key=lambda k: (k[0], k[1], k[3], k[5])):
        jdate, g_code, g_name, s_code, s_name, d_code, d_name = key
        deb = buckets[key]["debit"]
        cred = buckets[key]["credit"]
        base_cols = [g_code, g_name, s_code, s_name, d_code, d_name]
        if deb > 0:
            rows.append([*base_cols, deb, None, jdate])
        if cred > 0:
            rows.append([*base_cols, None, cred, jdate])
    return rows


def build_electronic_general_ledger_excel_bytes(rows: List[List[Any]]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Sheet1"
    try:
        ws.sheet_view.rightToLeft = True
    except Exception:
        pass

    for col_idx, header in enumerate(ELECTRONIC_GENERAL_LEDGER_HEADERS, 1):
        ws.cell(row=1, column=col_idx, value=header)

    for row_idx, row in enumerate(rows, 2):
        for col_idx, value in enumerate(row, 1):
            cell = ws.cell(row=row_idx, column=col_idx, value=value)
            if col_idx in (7, 8) and isinstance(value, int):
                cell.number_format = "0"
            elif col_idx == 9 and value:
                cell.number_format = "@"

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer.getvalue()


def build_electronic_general_ledger_csv_bytes(rows: List[List[Any]]) -> bytes:
    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\n")
    writer.writerow(ELECTRONIC_GENERAL_LEDGER_HEADERS)
    for row in rows:
        csv_row: List[Any] = []
        for idx, value in enumerate(row):
            if idx in (6, 7):
                csv_row.append("" if value is None else int(value))
            else:
                csv_row.append("" if value is None else value)
        writer.writerow(csv_row)
    return output.getvalue().encode("utf-8-sig")


def _resolve_currency_strategy(
    db: Session,
    business_id: int,
    currency_id: Optional[int],
) -> Tuple[Optional[int], bool, Optional[str]]:
    """
    تعیین استراتژی ریالی‌سازی برای دفتر کل الکترونیکی:
    - اگر ارز پایه کسب‌وکار ریال باشد: currency_id=None ارسال می‌کنیم تا تمام اسناد
      (شامل اسناد ارزی USD/EUR) از طریق debit_base/credit_base به ریال تبدیل شوند و حذف نگردند!
    - اگر ارز پایه غیرریال باشد: فقط در صورت انتخاب صریح ارز ریال ادامه می‌دهد و هشدار می‌دهد.
    """
    base_cur = _resolve_business_base_currency(db, business_id)
    if _is_rial_currency(base_cur):
        return None, True, None

    if currency_id is None:
        raise ApiError(
            "CURRENCY_REQUIRED",
            "ارز پایه این کسب‌وکار ریال نیست. برای خروجی دفتر کل الکترونیکی باید ارز ریال (IRR) انتخاب شود.",
            http_status=400,
        )
    selected = db.query(Currency).filter(Currency.id == int(currency_id)).first()
    if selected is None:
        raise ApiError("CURRENCY_NOT_FOUND", "ارز انتخاب‌شده یافت نشد", http_status=404)
    if not _is_rial_currency(selected):
        raise ApiError(
            "NON_RIAL_CURRENCY",
            "دفتر الکترونیکی باید بر اساس مبالغ ریالی باشد. لطفاً ارز ریال (IRR) را انتخاب کنید.",
            http_status=400,
        )
    return int(currency_id), False, (
        "ارز پایه کسب‌وکار ریال نیست؛ فقط اسنادی که با ارز ریال ثبت شده‌اند در این خروجی قرار می‌گیرند."
    )


def validate_electronic_general_ledger(
    db: Session,
    *,
    business_id: int,
    fiscal_year_id: Optional[int],
    currency_id: Optional[int],
    date_from: Optional[str],
    date_to: Optional[str],
    document_type: Optional[str] = None,
    include_proforma: bool = False,
    mode: str = "detailed",
    preview_limit: int = 50,
) -> Dict[str, Any]:
    """بررسی و پیش‌نمایش آماده‌بودن دفتر کل الکترونیکی پیش از دانلود."""
    warnings: List[str] = []
    errors: List[str] = []

    if document_type:
        errors.append("در دفتر کل الکترونیکی قانونی، فیلتر کردن بر اساس نوع سند مجاز نیست.")
    if include_proforma:
        warnings.append("اسناد پیش‌نویس (موقت) در این پیش‌نمایش لحاظ شده‌اند؛ برای ارسال رسمی باید تیک پیش‌نویس خاموش باشد.")

    effective_currency_id: Optional[int] = None
    used_base_conversion = True
    try:
        effective_currency_id, used_base_conversion, cur_warning = _resolve_currency_strategy(
            db, business_id, currency_id
        )
        if cur_warning:
            warnings.append(cur_warning)
    except ApiError as exc:
        errors.append(exc.message)
        return {
            "ready_to_export": False,
            "mode": "daily_aggregated" if mode == "daily_aggregated" else "detailed",
            "balance_valid": False,
            "balance_diff": 0.0,
            "total_debit": 0.0,
            "total_credit": 0.0,
            "row_count": 0,
            "both_debit_credit_count": 0,
            "missing_general_account_count": 0,
            "non_rial_doc_count": 0,
            "recommended_format": "xlsx",
            "used_base_conversion": False,
            "warnings": warnings,
            "errors": errors,
            "preview_rows": [],
        }

    result = get_general_ledger_report(
        db=db,
        business_id=business_id,
        all_accounts=True,
        fiscal_year_id=fiscal_year_id,
        currency_id=effective_currency_id,
        date_from=date_from,
        date_to=date_to,
        document_type=None,
        include_proforma=include_proforma,
        separate_opening_entry=False,
        include_opening_entry=True,
        include_closing_entry=True,
        disable_pagination=True,
        disable_group_pagination=True,
    )

    items = result.get("items") or []
    summary = result.get("summary") or {}
    balance_valid = summary.get("balance_valid") is not False
    balance_diff = float(summary.get("balance_diff") or 0.0)
    if not balance_valid:
        errors.append(
            f"دفتر کل تراز نیست (اختلاف: {int(round(abs(balance_diff))):,} ریال). پیش از ارسال باید مغایرت برطرف شود."
        )

    both_debit_credit_count = 0
    missing_general_account_count = 0
    non_rial_doc_ids = set()

    for it in items:
        d = Decimal(str(it.get("debit") or 0))
        c = Decimal(str(it.get("credit") or 0))
        if d > 0 and c > 0:
            both_debit_credit_count += 1
        if not (it.get("general_account_code") or "").strip():
            missing_general_account_count += 1
        cur_code = str(it.get("document_currency_code") or "").upper()
        if cur_code and cur_code not in RIAL_CURRENCY_CODES:
            non_rial_doc_ids.add(it.get("document_id"))

    if both_debit_credit_count > 0:
        warnings.append(
            f"{both_debit_credit_count} سطر همزمان بدهکار و بستانکار داشتند و در خروجی قانونی به‌طور خودکار به دو سطر یک‌طرفه تفکیک می‌شوند."
        )
    if missing_general_account_count > 0:
        warnings.append(
            f"{missing_general_account_count} سطر فاقد کد حساب کل هستند؛ بررسی کدینگ حساب‌ها پیش از بارگذاری توصیه می‌شود."
        )
    if non_rial_doc_ids and used_base_conversion:
        warnings.append(
            f"{len(non_rial_doc_ids)} سند غیرریالی شناسایی شد و با مبلغ معادل ریالی پایه در دفتر لحاظ گردید."
        )

    rows = build_electronic_general_ledger_rows(items, mode=mode)
    if not rows:
        warnings.append("در بازه انتخاب‌شده سطری برای خروجی دفتر کل الکترونیکی یافت نشد.")

    recommended_format = "csv" if len(rows) > CSV_ROW_THRESHOLD else "xlsx"

    return {
        "ready_to_export": len(errors) == 0 and len(rows) > 0,
        "mode": "daily_aggregated" if mode == "daily_aggregated" else "detailed",
        "balance_valid": balance_valid,
        "balance_diff": balance_diff,
        "total_debit": float(summary.get("total_debit") or 0.0),
        "total_credit": float(summary.get("total_credit") or 0.0),
        "row_count": len(rows),
        "both_debit_credit_count": both_debit_credit_count,
        "missing_general_account_count": missing_general_account_count,
        "non_rial_doc_count": len(non_rial_doc_ids),
        "recommended_format": recommended_format,
        "used_base_conversion": used_base_conversion,
        "warnings": warnings,
        "errors": errors,
        "preview_rows": [
            {
                "general_account_code": r[0],
                "general_account_name": r[1],
                "subsidiary_account_code": r[2],
                "subsidiary_account_name": r[3],
                "detail_account_code": r[4],
                "detail_account_name": r[5],
                "debit": r[6],
                "credit": r[7],
                "date": r[8],
            }
            for r in rows[: max(1, min(200, preview_limit))]
        ],
    }


def export_electronic_general_ledger_books(
    db: Session,
    *,
    business_id: int,
    fiscal_year_id: Optional[int],
    currency_id: Optional[int],
    date_from: Optional[str],
    date_to: Optional[str],
    document_type: Optional[str],
    include_proforma: bool,
    export_format: str = "auto",
    mode: str = "detailed",
) -> Response:
    """
    خروجی دفتر کل الکترونیکی برای تمام حساب‌های کسب‌وکار در بازه انتخاب‌شده.
    فیلتر حساب و نوع سند در دفتر قانونی مجاز نیست؛ اسناد ارزی در کسب‌وکار ریالی
    با معادل ریالی پایه لحاظ می‌شوند.
    """
    if document_type:
        raise ApiError(
            "FILTER_NOT_ALLOWED",
            "در خروجی دفتر کل الکترونیکی قانونی، اعمال فیلتر نوع سند مجاز نیست.",
            http_status=400,
        )

    effective_currency_id, _used_base, _cur_warn = _resolve_currency_strategy(
        db, business_id, currency_id
    )

    result = get_general_ledger_report(
        db=db,
        business_id=business_id,
        all_accounts=True,
        fiscal_year_id=fiscal_year_id,
        currency_id=effective_currency_id,
        date_from=date_from,
        date_to=date_to,
        document_type=None,
        include_proforma=include_proforma,
        separate_opening_entry=False,
        include_opening_entry=True,
        include_closing_entry=True,
        disable_pagination=True,
        disable_group_pagination=True,
    )

    summary = result.get("summary") or {}
    if summary.get("balance_valid") is False:
        raise ApiError(
            "UNBALANCED_LEDGER",
            "دفتر کل تراز نیست؛ قبل از ارسال دفتر الکترونیکی، مغایرت‌ها را برطرف کنید.",
            http_status=400,
        )

    items = result.get("items") or []
    rows = build_electronic_general_ledger_rows(items, mode=mode)
    if not rows:
        raise ApiError(
            "NO_DATA",
            "در بازه انتخاب‌شده سطری برای خروجی دفتر کل الکترونیکی یافت نشد",
            http_status=404,
        )

    resolved_format = _resolve_export_format(export_format, len(rows))

    biz_name = ""
    try:
        business = db.query(Business).filter(Business.id == business_id).first()
        if business is not None:
            biz_name = business.name or ""
    except Exception:
        biz_name = ""

    norm_mode = "daily_aggregated" if mode == "daily_aggregated" else "detailed"
    base = "electronic_general_ledger"
    if norm_mode == "daily_aggregated":
        base += "_daily"
    if biz_name:
        base += f"_{_slugify(biz_name)}"
    timestamp = export_filename_timestamp(business_id)

    if resolved_format == "csv":
        content = build_electronic_general_ledger_csv_bytes(rows)
        filename = f"{base}_{timestamp}.csv"
        media_type = "text/csv; charset=utf-8"
    else:
        content = build_electronic_general_ledger_excel_bytes(rows)
        filename = f"{base}_{timestamp}.xlsx"
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Content-Length": str(len(content)),
            "Access-Control-Expose-Headers": "Content-Disposition, X-Export-Format, X-Export-Row-Count, X-Export-Mode",
            "X-Export-Format": resolved_format,
            "X-Export-Row-Count": str(len(rows)),
            "X-Export-Mode": norm_mode,
        },
    )
