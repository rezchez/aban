"""خروجی‌های استاندارد Excel، CSV و PDF گزارش دفتر کل (الهام‌گرفته از سپیدار، راهکاران و هلو)."""
from __future__ import annotations

import csv
import datetime as _dt
import io
import json
from decimal import Decimal
from html import escape
from typing import Any, Dict, List, Optional, Sequence, Tuple

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


def nature_fa(btype: Optional[str]) -> str:
    if btype == "debit":
        return "بد"
    if btype == "credit":
        return "بس"
    if btype == "filtered":
        return "—"
    return "—"


def nature_en(btype: Optional[str]) -> str:
    if btype == "debit":
        return "Dr"
    if btype == "credit":
        return "Cr"
    return "-"


def _nature_label(btype: Optional[str], is_fa: bool) -> str:
    return nature_fa(btype) if is_fa else nature_en(btype)


def _excel_number_format(decimal_places: int) -> str:
    dp = max(0, min(6, int(decimal_places or 0)))
    if dp == 0:
        return "#,##0"
    return "#,##0." + ("0" * dp)


def _format_num_text(val: Any, decimal_places: int = 0, is_fa: bool = True) -> str:
    if val is None or val == "":
        return ""
    try:
        n = float(val)
    except Exception:
        return str(val)
    dp = max(0, min(6, int(decimal_places or 0)))
    if dp == 0 and n.is_integer():
        s = f"{int(n):,}"
    else:
        s = f"{n:,.{dp}f}"
    if is_fa:
        s = s.replace(",", "٬")
    return s


def _normalize_number(val: object) -> object:
    if val is None or val == "":
        return ""
    if isinstance(val, bool):
        return 1 if val else 0
    if isinstance(val, int):
        return val
    if isinstance(val, float):
        return int(val) if val.is_integer() else val
    if isinstance(val, Decimal):
        f = float(val)
        return int(f) if f.is_integer() else f
    if isinstance(val, str):
        s = val.strip().replace(",", "")
        if not s:
            return ""
        try:
            f = float(s)
            return int(f) if f.is_integer() else f
        except Exception:
            return val
    return val


def _apply_selected_indices(
    items: List[Dict[str, Any]],
    selected_only: bool,
    selected_indices: Any,
) -> Tuple[List[Dict[str, Any]], bool]:
    if not selected_only or selected_indices is None:
        return items, False
    indices = None
    if isinstance(selected_indices, str):
        try:
            indices = json.loads(selected_indices)
        except (json.JSONDecodeError, TypeError):
            indices = None
    elif isinstance(selected_indices, list):
        indices = selected_indices
    if isinstance(indices, list):
        filtered = [items[i] for i in indices if isinstance(i, int) and 0 <= i < len(items)]
        return filtered, True
    return items, False


REVIEW_LEVEL_LABELS_FA: Dict[str, str] = {
    "group": "گروه",
    "general": "کل",
    "subsidiary": "معین",
    "detail": "تفصیلی",
    "floating_tafsil": "تفصیلی شناور",
}

REVIEW_LEVEL_LABELS_EN: Dict[str, str] = {
    "group": "Group",
    "general": "General",
    "subsidiary": "Subsidiary",
    "detail": "Detail",
    "floating_tafsil": "Floating Detail",
}


def _resolve_review_level(result: Dict[str, Any]) -> str:
    filters_meta = result.get("filters_meta") or {}
    summary = result.get("summary") or {}
    raw = str(
        filters_meta.get("review_level")
        or summary.get("review_level")
        or result.get("review_level")
        or "general"
    ).strip()
    return raw if raw in REVIEW_LEVEL_LABELS_FA else "general"


def _review_level_label(review_level: str, is_fa: bool) -> str:
    if is_fa:
        return REVIEW_LEVEL_LABELS_FA.get(review_level, "کل")
    return REVIEW_LEVEL_LABELS_EN.get(review_level, "General")


def _resolve_columns(
    export_columns: Any,
    is_fa: bool,
    all_accounts: bool,
    review_level: str = "general",
) -> Tuple[List[str], List[str]]:
    if export_columns:
        keys: List[str] = []
        headers: List[str] = []
        for col in export_columns:
            key = col.get("key")
            label = col.get("label", key)
            if key:
                keys.append(str(key))
                headers.append(str(label))
        if keys:
            return keys, headers

    if all_accounts:
        if review_level == "group":
            cols = [
                ("document_date", "تاریخ" if is_fa else "Date"),
                ("document_code", "شماره سند" if is_fa else "Doc #"),
                ("group_account_code", "کد گروه" if is_fa else "Group Code"),
                ("group_account_name", "حساب گروه" if is_fa else "Group Account"),
                ("general_account_name", "حساب کل" if is_fa else "GL Account"),
                ("description", "شرح" if is_fa else "Description"),
                ("debit", "بدهکار" if is_fa else "Debit"),
                ("credit", "بستانکار" if is_fa else "Credit"),
                ("account_balance_type_fa", "تشخیص" if is_fa else "Dr/Cr"),
                ("account_balance_abs", "مانده حساب" if is_fa else "Account Balance"),
            ]
        elif review_level == "subsidiary":
            cols = [
                ("document_date", "تاریخ" if is_fa else "Date"),
                ("document_code", "شماره سند" if is_fa else "Doc #"),
                ("subsidiary_account_code", "کد معین" if is_fa else "Sub Code"),
                ("subsidiary_account_name", "حساب معین" if is_fa else "Subsidiary"),
                ("general_account_name", "حساب کل" if is_fa else "GL Account"),
                ("floating_tafsil_name", "تفصیلی / طرف حساب" if is_fa else "Detail / Counterpart"),
                ("description", "شرح" if is_fa else "Description"),
                ("debit", "بدهکار" if is_fa else "Debit"),
                ("credit", "بستانکار" if is_fa else "Credit"),
                ("account_balance_type_fa", "تشخیص" if is_fa else "Dr/Cr"),
                ("account_balance_abs", "مانده حساب" if is_fa else "Account Balance"),
            ]
        elif review_level == "detail":
            cols = [
                ("document_date", "تاریخ" if is_fa else "Date"),
                ("document_code", "شماره سند" if is_fa else "Doc #"),
                ("detail_account_code", "کد تفصیلی" if is_fa else "Detail Code"),
                ("detail_account_name", "حساب تفصیلی" if is_fa else "Detail Account"),
                ("subsidiary_account_name", "حساب معین" if is_fa else "Subsidiary"),
                ("floating_tafsil_name", "طرف حساب / شناور" if is_fa else "Counterpart"),
                ("description", "شرح" if is_fa else "Description"),
                ("debit", "بدهکار" if is_fa else "Debit"),
                ("credit", "بستانکار" if is_fa else "Credit"),
                ("account_balance_type_fa", "تشخیص" if is_fa else "Dr/Cr"),
                ("account_balance_abs", "مانده حساب" if is_fa else "Account Balance"),
            ]
        elif review_level == "floating_tafsil":
            cols = [
                ("document_date", "تاریخ" if is_fa else "Date"),
                ("document_code", "شماره سند" if is_fa else "Doc #"),
                ("floating_tafsil_code", "کد تفصیلی شناور" if is_fa else "Float Code"),
                ("floating_tafsil_name", "تفصیلی شناور" if is_fa else "Floating Detail"),
                ("account_code", "کد حساب" if is_fa else "Account Code"),
                ("account_name", "عنوان حساب" if is_fa else "Account"),
                ("description", "شرح" if is_fa else "Description"),
                ("debit", "بدهکار" if is_fa else "Debit"),
                ("credit", "بستانکار" if is_fa else "Credit"),
                ("account_balance_type_fa", "تشخیص" if is_fa else "Dr/Cr"),
                ("account_balance_abs", "مانده حساب" if is_fa else "Account Balance"),
            ]
        else:
            cols = [
                ("document_date", "تاریخ" if is_fa else "Date"),
                ("document_code", "شماره سند" if is_fa else "Doc #"),
                ("general_account_code", "کد کل" if is_fa else "GL Code"),
                ("general_account_name", "حساب کل" if is_fa else "GL Account"),
                ("subsidiary_account_name", "حساب معین" if is_fa else "Subsidiary"),
                ("floating_tafsil_name", "تفصیلی / طرف حساب" if is_fa else "Detail / Counterpart"),
                ("description", "شرح" if is_fa else "Description"),
                ("debit", "بدهکار" if is_fa else "Debit"),
                ("credit", "بستانکار" if is_fa else "Credit"),
                ("account_balance_type_fa", "تشخیص" if is_fa else "Dr/Cr"),
                ("account_balance_abs", "مانده حساب" if is_fa else "Account Balance"),
            ]
    else:
        cols = [
            ("document_date", "تاریخ" if is_fa else "Date"),
            ("document_code", "شماره سند" if is_fa else "Doc #"),
            ("reference_code", "عطف" if is_fa else "Ref"),
            ("subsidiary_account_code", "کد معین" if is_fa else "Sub Code"),
            ("subsidiary_account_name", "حساب معین" if is_fa else "Subsidiary"),
            ("floating_tafsil_name", "تفصیلی / طرف حساب" if is_fa else "Detail / Counterpart"),
            ("description", "شرح" if is_fa else "Description"),
            ("debit", "بدهکار" if is_fa else "Debit"),
            ("credit", "بستانکار" if is_fa else "Credit"),
            ("balance_type_fa", "تشخیص" if is_fa else "Dr/Cr"),
            ("balance_abs", "مانده" if is_fa else "Balance"),
        ]
    return [c[0] for c in cols], [c[1] for c in cols]


def _enrich_item(item: Dict[str, Any], is_fa: bool) -> Dict[str, Any]:
    row = dict(item)
    row["balance_type_fa"] = _nature_label(item.get("balance_type"), is_fa)
    bal = item.get("balance")
    row["balance_abs"] = abs(float(bal)) if bal is not None else None
    row["account_balance_type_fa"] = _nature_label(item.get("account_balance_type"), is_fa)
    abal = item.get("account_balance")
    row["account_balance_abs"] = abs(float(abal)) if abal is not None else None
    if not row.get("floating_tafsil_name"):
        row["floating_tafsil_name"] = row.get("counterpart_name") or row.get("person_name") or ""
    if not row.get("floating_tafsil_code"):
        row["floating_tafsil_code"] = row.get("counterpart_code") or row.get("person_code") or ""
    if not row.get("detail_account_code"):
        row["detail_account_code"] = row.get("subsidiary_account_code") or row.get("account_code") or ""
    if not row.get("detail_account_name"):
        row["detail_account_name"] = row.get("subsidiary_account_name") or row.get("account_name") or ""
    if not row.get("group_account_code"):
        row["group_account_code"] = row.get("general_account_code") or row.get("account_code") or ""
    if not row.get("group_account_name"):
        row["group_account_name"] = row.get("general_account_name") or row.get("account_name") or ""
    if not row.get("reference_code"):
        row["reference_code"] = row.get("document_code") or ""
    return row


def _weighted_col_width_percent(key: str) -> float:
    weights = {
        "document_date": 8.0,
        "document_code": 6.5,
        "reference_code": 5.5,
        "document_type_name": 8.0,
        "group_account_code": 5.5,
        "group_account_name": 10.5,
        "general_account_code": 5.5,
        "general_account_name": 10.5,
        "subsidiary_account_code": 6.0,
        "subsidiary_account_name": 10.0,
        "detail_account_code": 6.5,
        "detail_account_name": 10.5,
        "account_code": 6.0,
        "account_name": 10.5,
        "floating_tafsil_code": 6.0,
        "floating_tafsil_name": 10.0,
        "counterpart_name": 10.0,
        "counterpart_code": 5.5,
        "description": 18.0,
        "debit": 11.5,
        "credit": 11.5,
        "balance": 12.0,
        "balance_abs": 12.0,
        "account_balance": 12.0,
        "account_balance_abs": 12.0,
        "balance_type_fa": 4.2,
        "account_balance_type_fa": 4.2,
    }
    return weights.get(key, 8.0)


def _format_date_for_pdf(value: object, calendar_type: str) -> str:
    if value is None:
        return ""
    if isinstance(value, str) and value.strip().startswith(("13", "14")) and "/" in value:
        return value.strip().split(" ")[0]
    dt_obj: Optional[_dt.datetime] = None
    if isinstance(value, _dt.datetime):
        dt_obj = value
    elif isinstance(value, _dt.date):
        dt_obj = _dt.datetime.combine(value, _dt.datetime.min.time())
    elif isinstance(value, str):
        s = value.strip()
        if not s:
            return ""
        try:
            if "T" in s:
                dt_obj = _dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
            else:
                d = _dt.date.fromisoformat(s.split(" ")[0].split("T")[0])
                dt_obj = _dt.datetime.combine(d, _dt.datetime.min.time())
        except Exception:
            return s
    else:
        return str(value)
    try:
        from app.core.calendar import CalendarConverter

        out = CalendarConverter.format_datetime(dt_obj, calendar_type)
        return out.get("date_only") or (out.get("formatted", "").split(" ")[0]) or dt_obj.strftime("%Y/%m/%d")
    except Exception:
        return dt_obj.strftime("%Y/%m/%d")


def _detail_floating_meta(it: Dict[str, Any], is_fa: bool) -> Tuple[str, str, str]:
    ft_type = str(it.get("floating_tafsil_type") or "").strip()
    ft_code = str(it.get("floating_tafsil_code") or "").strip()
    ft_name = str(
        it.get("floating_tafsil_name")
        or it.get("counterpart_name")
        or it.get("person_name")
        or ""
    ).strip()
    if ft_name:
        return f"ft:{ft_type}:{ft_code}:{ft_name}", ft_code, ft_name
    fb_code = str(
        it.get("detail_account_code")
        or it.get("subsidiary_account_code")
        or it.get("account_code")
        or ""
    ).strip()
    fb_name = str(
        it.get("detail_account_name")
        or it.get("subsidiary_account_name")
        or it.get("account_name")
        or ("بدون طرف حساب" if is_fa else "No Counterpart")
    ).strip()
    return f"acc:{fb_code}:{fb_name}", fb_code, fb_name


def _group_detail_by_floating_tafsil(
    enriched: List[Dict[str, Any]],
    is_fa: bool,
) -> Tuple[List[Dict[str, Any]], Dict[str, List[Dict[str, Any]]], Dict[str, Dict[str, Any]]]:
    grouped_items: Dict[str, List[Dict[str, Any]]] = {}
    meta_info: Dict[str, Tuple[str, str]] = {}
    for it in enriched:
        sk, scode, sname = _detail_floating_meta(it, is_fa)
        grouped_items.setdefault(sk, []).append(it)
        if sk not in meta_info:
            meta_info[sk] = (scode, sname)

    def _split_sort_key(sk: str) -> Tuple[Any, str, str]:
        scode, sname = meta_info.get(sk, ("", ""))
        has_code = 0 if scode else 1
        num_part = int(scode) if scode.isdigit() else scode
        return (has_code, str(num_part).zfill(12) if isinstance(num_part, int) else str(num_part), sname)

    ordered_grouped: Dict[str, List[Dict[str, Any]]] = {}
    account_meta: Dict[str, Dict[str, Any]] = {}
    summary_groups: List[Dict[str, Any]] = []
    for sk in sorted(grouped_items.keys(), key=_split_sort_key):
        g_items = grouped_items[sk]
        ordered_grouped[sk] = g_items
        scode, sname = meta_info[sk]
        g_dr = float(sum((Decimal(str(it.get("debit") or 0)) for it in g_items), Decimal(0)))
        g_cr = float(sum((Decimal(str(it.get("credit") or 0)) for it in g_items), Decimal(0)))
        net = g_dr - g_cr
        row_meta: Dict[str, Any] = {
            "group_key": sk,
            "account_code": scode,
            "account_name": sname,
            "opening_debit": 0.0,
            "opening_credit": 0.0,
            "total_debit": g_dr,
            "total_credit": g_cr,
            "closing_debit": net if net > 0 else 0.0,
            "closing_credit": (-net) if net < 0 else 0.0,
            "abnormal_balance": False,
            "row_count": len(g_items),
        }
        account_meta[sk] = row_meta
        summary_groups.append(row_meta)
    return summary_groups, ordered_grouped, account_meta


def build_general_ledger_excel_bytes(
    result: Dict[str, Any],
    *,
    business_name: str = "",
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    all_accounts: bool = False,
    decimal_places: Optional[int] = None,
    selected_only: bool = False,
    selected_indices: Any = None,
    export_columns: Any = None,
    is_fa: bool = True,
    truncated_warning: Optional[str] = None,
) -> bytes:
    summary = result.get("summary") or {}
    groups = result.get("groups") or []
    raw_items = result.get("items") or []
    items, was_selected = _apply_selected_indices(raw_items, selected_only, selected_indices)

    dp = (
        int(decimal_places)
        if decimal_places is not None
        else int(summary.get("base_currency_decimal_places") or 0)
    )
    num_fmt = _excel_number_format(dp)
    review_level = _resolve_review_level(result)
    review_level_label = _review_level_label(review_level, is_fa)
    keys, headers = _resolve_columns(export_columns, is_fa, all_accounts, review_level=review_level)
    enriched = [_enrich_item(it, is_fa) for it in items]
    is_filtered = bool(summary.get("is_filtered_view"))

    numeric_keys = {"debit", "credit", "balance", "balance_abs", "account_balance", "account_balance_abs"}

    wb = Workbook()
    ws = wb.active
    ws.title = "دفتر کل" if is_fa else "General Ledger"
    try:
        ws.sheet_view.rightToLeft = is_fa
    except Exception:
        pass

    title_font = Font(bold=True, size=13, color="1E293B")
    meta_font = Font(size=9.5, color="475569")
    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="3730A3", end_color="3730A3", fill_type="solid")
    sub_fill = PatternFill(start_color="EEF2FF", end_color="EEF2FF", fill_type="solid")
    zebra_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
    total_fill = PatternFill(start_color="E2E8F0", end_color="E2E8F0", fill_type="solid")
    warn_fill = PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid")
    thin = Side(border_style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    col_count = max(1, len(headers))
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=col_count)
    title_prefix = "گزارش دفتر کل استاندارد" if is_fa else "Standard General Ledger Report"
    title_cell = ws.cell(row=1, column=1, value=f"{title_prefix}{' - ' + business_name if business_name else ''}")
    title_cell.font = title_font
    title_cell.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 26

    # پیش‌محاسبه وضعیت عدم تراز برای نمایش واضح در هدر و سطر جمع کل
    if was_selected:
        tot_debit = float(sum((Decimal(str(it.get("debit") or 0)) for it in items), Decimal(0)))
        tot_credit = float(sum((Decimal(str(it.get("credit") or 0)) for it in items), Decimal(0)))
        cl_val = None
        cl_type = "-"
        tot_label = "جمع سطرهای منتخب" if is_fa else "Total (Selected Rows)"
    else:
        tot_debit = float(summary.get("total_debit") or 0)
        tot_credit = float(summary.get("total_credit") or 0)
        cl_val = None if (is_filtered or all_accounts) else float(summary.get("closing_balance") or 0)
        cl_type = "-" if (is_filtered or all_accounts) else _nature_label(summary.get("closing_balance_type"), is_fa)
        tot_label = (
            "جمع کل نتایج فیلترشده"
            if (is_fa and is_filtered)
            else ("جمع کل گردش دوره" if (is_fa and all_accounts) else ("جمع کل گردش و مانده پایان دوره" if is_fa else "Total & Closing Balance"))
        )
    imbalance_diff = abs(tot_debit - tot_credit) if (not was_selected and not is_filtered and all_accounts) else 0.0
    is_imbalanced = imbalance_diff >= 0.01
    if is_imbalanced:
        imbalance_str = f"{imbalance_diff:,.{dp}f}"
        tot_label = (
            f"{tot_label} (⚠ اختلاف تراز: {imbalance_str})"
            if is_fa
            else f"{tot_label} (⚠ Imbalance: {imbalance_str})"
        )

    # سطر متادیتا (سطح مرور / بازه تاریخ / ارز / هشدارها)
    meta_parts: List[str] = [
        f"{'سطح مرور' if is_fa else 'Review Level'}: {review_level_label}"
    ]
    if date_from:
        meta_parts.append(f"{'از' if is_fa else 'From'}: {date_from}")
    if date_to:
        meta_parts.append(f"{'تا' if is_fa else 'To'}: {date_to}")
    if summary.get("base_currency_symbol"):
        meta_parts.append(f"{'واحد' if is_fa else 'Unit'}: {summary.get('base_currency_symbol')}")
    if was_selected:
        meta_parts.append("فقط سطرهای منتخب" if is_fa else "Selected rows only")
    if is_filtered:
        meta_parts.append("نمای فیلترشده (بدون مانده واقعی)" if is_fa else "Filtered view")
    if is_imbalanced:
        imbalance_str = f"{imbalance_diff:,.{dp}f}"
        meta_parts.append(
            f"⚠ هشدار: عدم تراز بدهکار و بستانکار به مبلغ {imbalance_str}"
            if is_fa
            else f"⚠ Warning: Debit/Credit imbalance of {imbalance_str}"
        )
    if truncated_warning:
        meta_parts.append(truncated_warning)

    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=col_count)
    meta_cell = ws.cell(row=2, column=1, value=" | ".join(meta_parts))
    meta_cell.font = meta_font
    if truncated_warning or is_imbalanced:
        meta_cell.fill = warn_fill
    meta_cell.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 18

    ws.append(headers)
    header_row_idx = 3
    for col_idx in range(1, col_count + 1):
        cell = ws.cell(row=header_row_idx, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.border = border
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws.row_dimensions[header_row_idx].height = 24
    ws.freeze_panes = f"A{header_row_idx + 1}"
    ws.auto_filter.ref = f"A{header_row_idx}:{get_column_letter(col_count)}{header_row_idx}"

    # ردیف مانده ابتدای دوره (فقط در حالت غیرفیلترشده و غیرانتخابی و تک‌حسابی)
    if not was_selected and not is_filtered and not all_accounts:
        op_val = float(summary.get("opening_balance") or 0)
        op_type = _nature_label(summary.get("opening_balance_type"), is_fa)
        op_row: List[Any] = []
        for key in keys:
            if key == "description":
                op_row.append("مانده منقول از قبل (ابتدای دوره)" if is_fa else "Opening Balance")
            elif key in ("balance_type_fa", "account_balance_type_fa"):
                op_row.append(op_type)
            elif key in ("balance_abs", "account_balance_abs"):
                op_row.append(_normalize_number(abs(op_val)))
            elif key in ("balance", "account_balance"):
                op_row.append(_normalize_number(op_val))
            else:
                op_row.append("")
        ws.append(op_row)
        op_r = ws.max_row
        for c in range(1, col_count + 1):
            cell = ws.cell(row=op_r, column=c)
            cell.fill = sub_fill
            cell.border = border
            cell.font = Font(bold=True, color="1E293B")
            if keys[c - 1] in numeric_keys and isinstance(cell.value, (int, float)):
                cell.number_format = num_fmt
                cell.alignment = Alignment(horizontal="left", vertical="center")
            elif keys[c - 1] == "description":
                cell.alignment = Alignment(horizontal="right" if is_fa else "left", vertical="center")
            else:
                cell.alignment = Alignment(horizontal="center", vertical="center")

    first_data_row = ws.max_row + 1
    for idx, item in enumerate(enriched):
        row_values: List[Any] = []
        for key in keys:
            value = item.get(key, "")
            if key in numeric_keys:
                value = _normalize_number(value)
            if isinstance(value, list):
                value = ", ".join(str(v) for v in value)
            elif isinstance(value, dict):
                value = json.dumps(value, ensure_ascii=False)
            row_values.append(value)
        ws.append(row_values)
        cur_r = ws.max_row
        fill = zebra_fill if idx % 2 == 1 else None
        for c in range(1, col_count + 1):
            cell = ws.cell(row=cur_r, column=c)
            cell.border = border
            if fill is not None:
                cell.fill = fill
            if keys[c - 1] in numeric_keys and isinstance(cell.value, (int, float)):
                cell.number_format = num_fmt
                cell.alignment = Alignment(horizontal="left", vertical="center")
            elif keys[c - 1] in (
                "description",
                "group_account_name",
                "general_account_name",
                "subsidiary_account_name",
                "detail_account_name",
                "account_name",
                "floating_tafsil_name",
            ):
                cell.alignment = Alignment(horizontal="right" if is_fa else "left", vertical="center", wrap_text=True)
            else:
                cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

    # ردیف جمع کل
    tot_row: List[Any] = []
    for key in keys:
        if key == "description":
            tot_row.append(tot_label)
        elif key == "debit":
            tot_row.append(_normalize_number(tot_debit))
        elif key == "credit":
            tot_row.append(_normalize_number(tot_credit))
        elif key in ("balance_type_fa", "account_balance_type_fa"):
            tot_row.append(cl_type)
        elif key in ("balance_abs", "account_balance_abs"):
            tot_row.append(_normalize_number(abs(cl_val)) if cl_val is not None else "")
        elif key in ("balance", "account_balance"):
            tot_row.append(_normalize_number(cl_val) if cl_val is not None else "")
        else:
            tot_row.append("")
    ws.append(tot_row)
    tot_r = ws.max_row
    for c in range(1, col_count + 1):
        cell = ws.cell(row=tot_r, column=c)
        cell.fill = warn_fill if is_imbalanced else total_fill
        cell.border = border
        cell.font = Font(bold=True, color="92400E" if is_imbalanced else "0F172A")
        if keys[c - 1] in numeric_keys and isinstance(cell.value, (int, float)):
            cell.number_format = num_fmt
            cell.alignment = Alignment(horizontal="left", vertical="center")
        elif keys[c - 1] == "description":
            cell.alignment = Alignment(horizontal="right" if is_fa else "left", vertical="center")
        else:
            cell.alignment = Alignment(horizontal="center", vertical="center")

    # محاسبه دقیق عرض ستون با درنظر گرفتن فرمت هزارگان (جلوگیری از ###)
    for col_idx in range(1, col_count + 1):
        col_letter = get_column_letter(col_idx)
        key = keys[col_idx - 1]
        max_len = len(str(headers[col_idx - 1]))
        for r in range(header_row_idx + 1, ws.max_row + 1):
            val = ws.cell(row=r, column=col_idx).value
            if val is None or val == "":
                continue
            if key in numeric_keys and isinstance(val, (int, float)):
                formatted = f"{val:,.{dp}f}"
                max_len = max(max_len, len(formatted) + 2)
            else:
                max_len = max(max_len, len(str(val)))
        min_w = 18 if key in numeric_keys else (28 if key == "description" else 12)
        ws.column_dimensions[col_letter].width = min(max(max_len + 3, min_w), 56)

    # شیت دوم: مرور حساب‌ها در سطح مرور انتخاب‌شده (همراه با تفکیک طرف حساب / شناور در سطح تفصیلی)
    has_floating_in_detail = review_level == "detail" and any(
        str(
            it.get("floating_tafsil_name")
            or it.get("counterpart_name")
            or it.get("person_name")
            or ""
        ).strip()
        for it in enriched
    )
    if (all_accounts or has_floating_in_detail) and not was_selected and (groups or has_floating_in_detail):
        if has_floating_in_detail:
            sum_groups_for_excel, _, _ = _group_detail_by_floating_tafsil(enriched, is_fa)
        else:
            sum_groups_for_excel = list(groups)
        sum_sheet_title = (
            f"مرور حساب‌ها ({review_level_label})" if is_fa else f"Review ({review_level_label})"
        )[:31]
        ws_sum = wb.create_sheet(title=sum_sheet_title)
        try:
            ws_sum.sheet_view.rightToLeft = is_fa
        except Exception:
            pass
        sum_headers = (
            [
                f"کد {review_level_label}",
                f"عنوان {review_level_label}",
                "اول دوره بدهکار",
                "اول دوره بستانکار",
                "گردش بدهکار",
                "گردش بستانکار",
                "مانده بدهکار",
                "مانده بستانکار",
                "وضعیت",
                "تعداد گردش",
            ]
            if is_fa
            else [
                f"{review_level_label} Code",
                f"{review_level_label} Account",
                "Open Dr",
                "Open Cr",
                "Period Dr",
                "Period Cr",
                "Close Dr",
                "Close Cr",
                "Status",
                "Lines",
            ]
        )
        ws_sum.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(sum_headers))
        sum_title_cell = ws_sum.cell(
            row=1,
            column=1,
            value=(
                f"خلاصه مرور حساب‌ها — سطح {review_level_label}"
                if is_fa
                else f"Accounts Review Summary — {review_level_label} Level"
            ),
        )
        sum_title_cell.font = title_font
        sum_title_cell.alignment = Alignment(horizontal="center", vertical="center")
        ws_sum.row_dimensions[1].height = 24

        ws_sum.append(sum_headers)
        for c in range(1, len(sum_headers) + 1):
            cell = ws_sum.cell(row=2, column=c)
            cell.font = header_font
            cell.fill = header_fill
            cell.border = border
            cell.alignment = Alignment(horizontal="center", vertical="center")
        ws_sum.row_dimensions[2].height = 22
        ws_sum.freeze_panes = "A3"
        ws_sum.auto_filter.ref = f"A2:{get_column_letter(len(sum_headers))}2"

        first_sum_row = 3
        for idx, grp in enumerate(sum_groups_for_excel):
            status_txt = "خلاف ماهیت" if (is_fa and grp.get("abnormal_balance")) else ("Abnormal" if grp.get("abnormal_balance") else ("عادی" if is_fa else "Normal"))
            ws_sum.append([
                grp.get("account_code") or grp.get("general_account_code") or "",
                grp.get("account_name") or grp.get("general_account_name") or "",
                _normalize_number(grp.get("opening_debit") or 0),
                _normalize_number(grp.get("opening_credit") or 0),
                _normalize_number(grp.get("total_debit") or 0),
                _normalize_number(grp.get("total_credit") or 0),
                _normalize_number(grp.get("closing_debit") or 0),
                _normalize_number(grp.get("closing_credit") or 0),
                status_txt,
                int(grp.get("row_count") or 0),
            ])
            r = ws_sum.max_row
            for c in range(1, len(sum_headers) + 1):
                cell = ws_sum.cell(row=r, column=c)
                cell.border = border
                if idx % 2 == 1:
                    cell.fill = zebra_fill
                if c in (3, 4, 5, 6, 7, 8):
                    cell.number_format = num_fmt
                    cell.alignment = Alignment(horizontal="left", vertical="center")
                elif c == 2:
                    cell.alignment = Alignment(horizontal="right" if is_fa else "left", vertical="center")
                else:
                    cell.alignment = Alignment(horizontal="center", vertical="center")

        last_sum_row = ws_sum.max_row
        if last_sum_row >= first_sum_row:
            sum_tot_row: List[Any] = [
                "",
                "جمع کل" if is_fa else "Total",
                f"=SUM(C{first_sum_row}:C{last_sum_row})",
                f"=SUM(D{first_sum_row}:D{last_sum_row})",
                f"=SUM(E{first_sum_row}:E{last_sum_row})",
                f"=SUM(F{first_sum_row}:F{last_sum_row})",
                f"=SUM(G{first_sum_row}:G{last_sum_row})",
                f"=SUM(H{first_sum_row}:H{last_sum_row})",
                "",
                f"=SUM(J{first_sum_row}:J{last_sum_row})",
            ]
            ws_sum.append(sum_tot_row)
            sum_tot_r = ws_sum.max_row
            for c in range(1, len(sum_headers) + 1):
                cell = ws_sum.cell(row=sum_tot_r, column=c)
                cell.fill = total_fill
                cell.border = border
                cell.font = Font(bold=True, color="0F172A")
                if c in (3, 4, 5, 6, 7, 8):
                    cell.number_format = num_fmt
                    cell.alignment = Alignment(horizontal="left", vertical="center")
                elif c == 10:
                    cell.number_format = "#,##0"
                    cell.alignment = Alignment(horizontal="center", vertical="center")
                elif c == 2:
                    cell.alignment = Alignment(horizontal="right" if is_fa else "left", vertical="center")
                else:
                    cell.alignment = Alignment(horizontal="center", vertical="center")

        # تنظیم خودکار عرض ستون‌های شیت مرور حساب‌ها
        sum_col_totals = {
            3: sum(float(g.get("opening_debit") or 0) for g in sum_groups_for_excel),
            4: sum(float(g.get("opening_credit") or 0) for g in sum_groups_for_excel),
            5: sum(float(g.get("total_debit") or 0) for g in sum_groups_for_excel),
            6: sum(float(g.get("total_credit") or 0) for g in sum_groups_for_excel),
            7: sum(float(g.get("closing_debit") or 0) for g in sum_groups_for_excel),
            8: sum(float(g.get("closing_credit") or 0) for g in sum_groups_for_excel),
        }
        for c_idx in range(1, len(sum_headers) + 1):
            col_letter = get_column_letter(c_idx)
            max_len = len(str(sum_headers[c_idx - 1]))
            for r in range(first_sum_row, max(last_sum_row, first_sum_row) + 1):
                val = ws_sum.cell(row=r, column=c_idx).value
                if val is None or val == "":
                    continue
                if c_idx in (3, 4, 5, 6, 7, 8) and isinstance(val, (int, float)):
                    max_len = max(max_len, len(f"{val:,.{dp}f}") + 2)
                else:
                    max_len = max(max_len, len(str(val)))
            if c_idx in sum_col_totals:
                max_len = max(max_len, len(f"{sum_col_totals[c_idx]:,.{dp}f}") + 2)
            min_w = 18 if c_idx in (3, 4, 5, 6, 7, 8) else (24 if c_idx == 2 else 12)
            ws_sum.column_dimensions[col_letter].width = min(max(max_len + 3, min_w), 52)

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer.getvalue()


def build_general_ledger_csv_bytes(
    result: Dict[str, Any],
    *,
    all_accounts: bool = False,
    decimal_places: Optional[int] = None,
    selected_only: bool = False,
    selected_indices: Any = None,
    export_columns: Any = None,
    is_fa: bool = True,
) -> bytes:
    summary = result.get("summary") or {}
    raw_items = result.get("items") or []
    items, _ = _apply_selected_indices(raw_items, selected_only, selected_indices)
    dp = (
        int(decimal_places)
        if decimal_places is not None
        else int(summary.get("base_currency_decimal_places") or 0)
    )
    review_level = _resolve_review_level(result)
    keys, headers = _resolve_columns(export_columns, is_fa, all_accounts, review_level=review_level)
    numeric_keys = {"debit", "credit", "balance", "balance_abs", "account_balance", "account_balance_abs"}

    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\n")
    writer.writerow(headers)
    for it in items:
        row = _enrich_item(it, is_fa)
        csv_row: List[Any] = []
        for k in keys:
            v = row.get(k, "")
            if k in numeric_keys and v is not None and v != "":
                n = float(v)
                csv_row.append(int(n) if (dp == 0 and n.is_integer()) else round(n, dp))
            else:
                csv_row.append("" if v is None else v)
        writer.writerow(csv_row)
    return output.getvalue().encode("utf-8-sig")


def build_general_ledger_pdf_html_and_css(
    result: Dict[str, Any],
    *,
    business_name: str,
    filters: Sequence[Tuple[str, str]],
    is_fa: bool,
    calendar_type: str,
    now_str: str,
    font_face_css: str,
    preferred_stack: str,
    all_accounts: bool = False,
    selected_only: bool = False,
    selected_indices: Any = None,
    export_columns: Any = None,
    decimal_places: Optional[int] = None,
    paper_orientation: str = "landscape",
    show_signatures: bool = True,
    truncated_warning: Optional[str] = None,
) -> Tuple[str, str]:
    summary = result.get("summary") or {}
    groups = result.get("groups") or []
    raw_items = result.get("items") or []
    items, was_selected = _apply_selected_indices(raw_items, selected_only, selected_indices)

    dp = (
        int(decimal_places)
        if decimal_places is not None
        else int(summary.get("base_currency_decimal_places") or 0)
    )
    is_filtered = bool(summary.get("is_filtered_view"))
    review_level = _resolve_review_level(result)
    review_level_label = _review_level_label(review_level, is_fa)
    html_dir = "rtl" if is_fa else "ltr"
    page_size = "A4 portrait" if paper_orientation == "portrait" else "A4 landscape"

    def esc(v: object) -> str:
        return escape("" if v is None else str(v))

    keys, headers = _resolve_columns(export_columns, is_fa, all_accounts, review_level=review_level)
    numeric_keys = {"debit", "credit", "balance", "balance_abs", "account_balance", "account_balance_abs"}
    text_right_keys = {
        "description",
        "group_account_name",
        "general_account_name",
        "subsidiary_account_name",
        "detail_account_name",
        "account_name",
        "floating_tafsil_name",
        "counterpart_name",
    }

    raw_weights = [_weighted_col_width_percent(k) for k in keys]
    w_sum = sum(raw_weights) or 1.0
    colgroup_html = "".join(f"<col style='width:{(w / w_sum) * 100:.2f}%'>" for w in raw_weights)
    headers_html = "".join(f"<th>{esc(h)}</th>" for h in headers)

    enriched = [_enrich_item(it, is_fa) for it in items]

    def _render_row(item: Dict[str, Any], idx: int) -> str:
        row_cls = "zebra" if idx % 2 == 1 else ""
        tds: List[str] = []
        for k in keys:
            v = item.get(k, "")
            if k == "document_date":
                v = _format_date_for_pdf(v, calendar_type)
                tds.append(f"<td class='ctr nowrap' dir='ltr'>{esc(v)}</td>")
            elif k in numeric_keys:
                txt = _format_num_text(v, dp, is_fa) if v not in (None, "") else "—"
                if k == "debit" and (v or 0) == 0:
                    txt = "—"
                if k == "credit" and (v or 0) == 0:
                    txt = "—"
                color_cls = " debit" if k == "debit" and (v or 0) > 0 else (" credit" if k == "credit" and (v or 0) > 0 else "")
                tds.append(f"<td class='num nowrap{color_cls}' dir='ltr'>{esc(txt)}</td>")
            elif k in text_right_keys:
                tds.append(f"<td class='desc'>{esc(v)}</td>")
            else:
                tds.append(f"<td class='ctr'>{esc(v)}</td>")
        return f"<tr class='{row_cls}'>{''.join(tds)}</tr>"

    def _render_opening_row(op_val: float, op_type: str) -> str:
        tds: List[str] = []
        for k in keys:
            if k == "description":
                tds.append(f"<td class='desc'>{'مانده منقول از قبل (ابتدای دوره)' if is_fa else 'Opening Balance'}</td>")
            elif k in ("balance_type_fa", "account_balance_type_fa"):
                tds.append(f"<td class='ctr'>{esc(op_type)}</td>")
            elif k in ("balance_abs", "account_balance_abs"):
                tds.append(f"<td class='num' dir='ltr'>{esc(_format_num_text(abs(op_val), dp, is_fa))}</td>")
            elif k in ("balance", "account_balance"):
                tds.append(f"<td class='num' dir='ltr'>{esc(_format_num_text(op_val, dp, is_fa))}</td>")
            else:
                tds.append("<td class='ctr'>-</td>")
        return f"<tr class='opening-row'>{''.join(tds)}</tr>"

    def _render_total_row(tot_label: str, tot_debit: float, tot_credit: float, cl_val: Optional[float], cl_type: str) -> str:
        tot_tds: List[str] = []
        for k in keys:
            if k == "description":
                tot_tds.append(f"<td class='desc'>{esc(tot_label)}</td>")
            elif k == "debit":
                tot_tds.append(f"<td class='num nowrap debit' dir='ltr'>{esc(_format_num_text(tot_debit, dp, is_fa))}</td>")
            elif k == "credit":
                tot_tds.append(f"<td class='num nowrap credit' dir='ltr'>{esc(_format_num_text(tot_credit, dp, is_fa))}</td>")
            elif k in ("balance_type_fa", "account_balance_type_fa"):
                tot_tds.append(f"<td class='ctr'>{esc(cl_type)}</td>")
            elif k in ("balance_abs", "account_balance_abs"):
                tot_tds.append(
                    f"<td class='num nowrap' dir='ltr'>{esc(_format_num_text(abs(cl_val), dp, is_fa)) if cl_val is not None else '—'}</td>"
                )
            elif k in ("balance", "account_balance"):
                tot_tds.append(
                    f"<td class='num nowrap' dir='ltr'>{esc(_format_num_text(cl_val, dp, is_fa)) if cl_val is not None else '—'}</td>"
                )
            else:
                tot_tds.append("<td></td>")
        return f"<tfoot><tr class='total-row'>{''.join(tot_tds)}</tr></tfoot>"

    # تشخیص اینکه آیا در سطح تفصیلی، سطرها دارای طرف حساب / تفصیلی شناور هستند یا خیر
    has_floating_in_detail = review_level == "detail" and any(
        str(it.get("floating_tafsil_name") or it.get("counterpart_name") or it.get("person_name") or "").strip()
        for it in enriched
    )
    use_split_tables = (all_accounts or (review_level in ("detail", "floating_tafsil") and (has_floating_in_detail or review_level == "floating_tafsil"))) and not was_selected

    # در حالت تفصیلی با طرف حساب/شناور، هر طرف حساب (مثلاً هر تنخواه) جدول و ردیف خلاصه مستقل دارد
    def _detail_floating_meta(it: Dict[str, Any]) -> Tuple[str, str, str]:
        ft_type = str(it.get("floating_tafsil_type") or "").strip()
        ft_code = str(it.get("floating_tafsil_code") or "").strip()
        ft_name = str(
            it.get("floating_tafsil_name")
            or it.get("counterpart_name")
            or it.get("person_name")
            or ""
        ).strip()
        if ft_name:
            return f"ft:{ft_type}:{ft_code}:{ft_name}", ft_code, ft_name
        fb_code = str(
            it.get("detail_account_code")
            or it.get("subsidiary_account_code")
            or it.get("account_code")
            or ""
        ).strip()
        fb_name = str(
            it.get("detail_account_name")
            or it.get("subsidiary_account_name")
            or it.get("account_name")
            or ("بدون طرف حساب" if is_fa else "No Counterpart")
        ).strip()
        return f"acc:{fb_code}:{fb_name}", fb_code, fb_name

    # جدول خلاصه مرور حساب‌ها
    summary_section_html = ""
    summary_groups_for_table: List[Dict[str, Any]] = []
    grouped_items: Dict[str, List[Dict[str, Any]]] = {}
    account_meta: Dict[str, Dict[str, Any]] = {}

    if use_split_tables:
        if has_floating_in_detail:
            # گروه‌بندی مستقیم بر اساس طرف حساب / تفصیلی شناور
            summary_groups_for_table, grouped_items, account_meta = _group_detail_by_floating_tafsil(
                enriched, is_fa
            )
        else:
            # گروه‌بندی استاندارد بر اساس سطح مرور (گروه / کل / معین / تفصیلی / تفصیلی شناور)
            def _level_code_name(it: Dict[str, Any]) -> Tuple[str, str]:
                if review_level == "group":
                    code = str(it.get("group_account_code") or it.get("general_account_code") or it.get("account_code") or "").strip()
                    name = str(it.get("group_account_name") or it.get("general_account_name") or it.get("account_name") or "").strip()
                elif review_level == "subsidiary":
                    code = str(it.get("subsidiary_account_code") or it.get("account_code") or it.get("general_account_code") or "").strip()
                    name = str(it.get("subsidiary_account_name") or it.get("account_name") or it.get("general_account_name") or "").strip()
                elif review_level == "detail":
                    code = str(it.get("detail_account_code") or it.get("subsidiary_account_code") or it.get("account_code") or "").strip()
                    name = str(it.get("detail_account_name") or it.get("subsidiary_account_name") or it.get("account_name") or "").strip()
                elif review_level == "floating_tafsil":
                    code = str(it.get("floating_tafsil_code") or "").strip()
                    name = str(it.get("floating_tafsil_name") or ("بدون تفصیلی شناور" if is_fa else "No Floating Detail")).strip()
                else:
                    code = str(it.get("general_account_code") or it.get("account_code") or "").strip()
                    name = str(it.get("general_account_name") or it.get("account_name") or "").strip()
                return code, name

            def _acct_key_for_item(it: Dict[str, Any]) -> str:
                explicit = str(it.get("group_key") or "").strip()
                if explicit:
                    return explicit
                code, name = _level_code_name(it)
                return f"{code}||{name}"

            code_to_group_key: Dict[str, str] = {}
            for g in groups:
                gcode = str(g.get("account_code") or g.get("subsidiary_account_code") or g.get("general_account_code") or "").strip()
                gname = str(g.get("account_name") or g.get("subsidiary_account_name") or g.get("general_account_name") or "").strip()
                gk = str(g.get("group_key") or "").strip() or f"{gcode}||{gname}"
                account_meta[gk] = g
                grouped_items.setdefault(gk, [])
                if gcode and gcode not in code_to_group_key:
                    code_to_group_key[gcode] = gk

            for it in enriched:
                ik = _acct_key_for_item(it)
                if ik not in grouped_items:
                    icode, _ = _level_code_name(it)
                    matched = code_to_group_key.get(icode) if icode else None
                    if matched:
                        ik = matched
                    else:
                        grouped_items[ik] = []
                grouped_items[ik].append(it)
            summary_groups_for_table = list(groups)

        if summary_groups_for_table:
            g_rows = []
            for idx, g in enumerate(summary_groups_for_table):
                g_cls = "zebra" if idx % 2 == 1 else ""
                abn_tag = f" <span class='abn'>{'⚠ خلاف ماهیت' if is_fa else '⚠'}</span>" if g.get("abnormal_balance") else ""
                g_rows.append(
                    f"<tr class='{g_cls}'>"
                    f"<td class='ctr nowrap' dir='ltr'>{esc(g.get('account_code') or g.get('general_account_code'))}</td>"
                    f"<td class='desc'>{esc(g.get('account_name') or g.get('general_account_name'))}{abn_tag}</td>"
                    f"<td class='num nowrap' dir='ltr'>{esc(_format_num_text(g.get('opening_debit') or 0, dp, is_fa))}</td>"
                    f"<td class='num nowrap' dir='ltr'>{esc(_format_num_text(g.get('opening_credit') or 0, dp, is_fa))}</td>"
                    f"<td class='num nowrap debit' dir='ltr'>{esc(_format_num_text(g.get('total_debit') or 0, dp, is_fa))}</td>"
                    f"<td class='num nowrap credit' dir='ltr'>{esc(_format_num_text(g.get('total_credit') or 0, dp, is_fa))}</td>"
                    f"<td class='num nowrap' dir='ltr'>{esc(_format_num_text(g.get('closing_debit') or 0, dp, is_fa))}</td>"
                    f"<td class='num nowrap' dir='ltr'>{esc(_format_num_text(g.get('closing_credit') or 0, dp, is_fa))}</td>"
                    f"</tr>"
                )
            sum_label = (
                "طرف حساب / تفصیلی" if (is_fa and has_floating_in_detail) else review_level_label
            )
            detail_sec_label = (
                f"ریز گردش تفکیک‌شده به ازای هر طرف حساب / شناور (سطح {review_level_label})"
                if (is_fa and has_floating_in_detail)
                else (
                    f"ریز گردش حساب‌ها (تفکیک‌شده به ازای هر حساب — سطح {review_level_label})"
                    if is_fa
                    else f"Detailed Ledger Lines (By Account — {review_level_label})"
                )
            )
            summary_section_html = f"""
            <div class="section-title">{f'خلاصه مرور حساب‌ها (سطح {review_level_label})' if is_fa else f'Accounts Summary ({review_level_label})'}</div>
            <table class="report-table" style="margin-bottom: 12px;">
              <colgroup>
                <col style="width:9%"><col style="width:23%">
                <col style="width:11%"><col style="width:11%">
                <col style="width:11%"><col style="width:11%">
                <col style="width:12%"><col style="width:12%">
              </colgroup>
              <thead><tr>
                <th>{f'کد {sum_label}' if is_fa else f'{review_level_label} Code'}</th>
                <th>{f'عنوان {sum_label}' if is_fa else f'{review_level_label} Account'}</th>
                <th>{'اول دوره بد' if is_fa else 'Open Dr'}</th>
                <th>{'اول دوره بس' if is_fa else 'Open Cr'}</th>
                <th>{'گردش بد' if is_fa else 'Period Dr'}</th>
                <th>{'گردش بس' if is_fa else 'Period Cr'}</th>
                <th>{'مانده بد' if is_fa else 'Close Dr'}</th>
                <th>{'مانده بس' if is_fa else 'Close Cr'}</th>
              </tr></thead>
              <tbody>{''.join(g_rows)}</tbody>
            </table>
            <div class="section-title page-break-before">{detail_sec_label}</div>
            """

        account_tables_html: List[str] = []
        for gk, g_items in grouped_items.items():
            meta = account_meta.get(gk) or {}
            if not g_items and not meta:
                continue
            code_part = str(meta.get("account_code") or meta.get("general_account_code") or "").strip()
            name_part = str(meta.get("account_name") or meta.get("general_account_name") or "").strip()
            if (not code_part or not name_part) and g_items:
                if has_floating_in_detail:
                    _, fb_code, fb_name = _detail_floating_meta(g_items[0])
                else:
                    fb_code = str(g_items[0].get("account_code") or "").strip()
                    fb_name = str(g_items[0].get("account_name") or "").strip()
                code_part = code_part or fb_code
                name_part = name_part or fb_name
            if not code_part and not name_part and "||" in gk:
                code_part, name_part = (gk.split("||", 1) + [""])[:2]

            op_dr = float(meta.get("opening_debit") or 0)
            op_cr = float(meta.get("opening_credit") or 0)
            op_val = op_dr - op_cr
            op_type = _nature_label("debit" if op_val > 0 else ("credit" if op_val < 0 else None), is_fa)

            g_tot_dr = float(sum((Decimal(str(it.get("debit") or 0)) for it in g_items), Decimal(0)))
            g_tot_cr = float(sum((Decimal(str(it.get("credit") or 0)) for it in g_items), Decimal(0)))
            g_cl_val = op_val + g_tot_dr - g_tot_cr
            g_cl_type = _nature_label("debit" if g_cl_val > 0 else ("credit" if g_cl_val < 0 else None), is_fa)

            acct_rows_html: List[str] = []
            if not is_filtered and (op_dr != 0 or op_cr != 0):
                acct_rows_html.append(_render_opening_row(op_val, op_type))
            for idx, item in enumerate(g_items):
                acct_rows_html.append(_render_row(item, idx))

            acct_title_parts = []
            if code_part:
                acct_title_parts.append(f"<span class='acct-code' dir='ltr'>{esc(code_part)}</span>")
            if name_part:
                acct_title_parts.append(f"<span class='acct-name'>{esc(name_part)}</span>")
            count_lbl = f"{len(g_items)} {'ردیف' if is_fa else 'rows'}"
            acct_foot = _render_total_row(
                "جمع گردش و مانده حساب" if is_fa else "Account Total & Balance",
                g_tot_dr,
                g_tot_cr,
                g_cl_val if not is_filtered else None,
                g_cl_type if not is_filtered else "-",
            )
            account_tables_html.append(f"""
            <div class="account-section">
              <div class="account-header">
                <div class="account-title">{' — '.join(acct_title_parts)}</div>
                <div class="account-count">{esc(count_lbl)}</div>
              </div>
              <table class="report-table account-table">
                <colgroup>{colgroup_html}</colgroup>
                <thead><tr>{headers_html}</tr></thead>
                <tbody>{''.join(acct_rows_html) or f"<tr><td colspan='{len(keys)}' class='ctr'>{'گردشی ثبت نشده است' if is_fa else 'No movements'}</td></tr>"}</tbody>
                {acct_foot}
              </table>
            </div>
            """)

        grand_tot_dr = float(summary.get("total_debit") or 0)
        grand_tot_cr = float(summary.get("total_credit") or 0)
        grand_foot = _render_total_row(
            "جمع کل گردش دوره" if is_fa else "Grand Total (Period)",
            grand_tot_dr,
            grand_tot_cr,
            None,
            "-",
        )
        detail_section_html = "".join(account_tables_html) + f"""
        <table class="report-table grand-total-table">
          <colgroup>{colgroup_html}</colgroup>
          {grand_foot}
        </table>
        """
    else:
        rows_html: List[str] = []
        if not was_selected and not is_filtered and not all_accounts:
            op_val = float(summary.get("opening_balance") or 0)
            op_type = _nature_label(summary.get("opening_balance_type"), is_fa)
            rows_html.append(_render_opening_row(op_val, op_type))

        for idx, item in enumerate(enriched):
            rows_html.append(_render_row(item, idx))

        if was_selected:
            tot_debit = float(sum((Decimal(str(it.get("debit") or 0)) for it in items), Decimal(0)))
            tot_credit = float(sum((Decimal(str(it.get("credit") or 0)) for it in items), Decimal(0)))
            cl_val: Optional[float] = None
            cl_type = "-"
            tot_label = "جمع سطرهای منتخب" if is_fa else "Total (Selected Rows)"
        else:
            tot_debit = float(summary.get("total_debit") or 0)
            tot_credit = float(summary.get("total_credit") or 0)
            cl_val = None if (is_filtered or all_accounts) else float(summary.get("closing_balance") or 0)
            cl_type = "-" if (is_filtered or all_accounts) else _nature_label(summary.get("closing_balance_type"), is_fa)
            tot_label = (
                "جمع نتایج فیلترشده"
                if (is_fa and is_filtered)
                else ("جمع کل گردش دوره" if (is_fa and all_accounts) else ("جمع کل و مانده پایان دوره" if is_fa else "Total & Closing Balance"))
            )
        foot_html = _render_total_row(tot_label, tot_debit, tot_credit, cl_val, cl_type)
        detail_section_html = f"""
        <table class="report-table">
          <colgroup>{colgroup_html}</colgroup>
          <thead><tr>{headers_html}</tr></thead>
          <tbody>{''.join(rows_html) or f"<tr><td colspan='{len(keys)}' class='ctr'>{'داده‌ای یافت نشد' if is_fa else 'No data found'}</td></tr>"}</tbody>
          {foot_html}
        </table>
        """

    filters_html = ""
    parts = [
        f"<span class='filter-item'><strong>{esc(k)}:</strong> {esc(v)}</span>"
        for k, v in filters
        if v
    ]
    if truncated_warning:
        parts.append(f"<span class='filter-item warn'>{esc(truncated_warning)}</span>")
    if parts:
        filters_html = f"<div class='filters'>{''.join(parts)}</div>"

    signatures_html = ""
    if show_signatures:
        signatures_html = f"""
        <div class="signatures">
          <div>{'تنظیم‌کننده' if is_fa else 'Prepared By'}</div>
          <div>{'حسابدار' if is_fa else 'Accountant'}</div>
          <div>{'مدیر مالی' if is_fa else 'Finance Manager'}</div>
        </div>
        """

    title_text = "گزارش دفتر کل استاندارد" if is_fa else "Standard General Ledger Report"
    label_biz = "نام کسب‌وکار" if is_fa else "Business Name"
    label_date = "تاریخ گزارش" if is_fa else "Report Date"
    page_label_left = "صفحه " if is_fa else "Page "
    page_label_of = " از " if is_fa else " of "

    html = f"""
    <html lang="{'fa' if is_fa else 'en'}" dir="{html_dir}">
      <head>
        <meta charset="utf-8">
        <style id="aban-font-inject">
          {font_face_css}
          html, body, body * {{ font-family: {preferred_stack} !important; }}
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">{esc(title_text)}</div>
            <div class="subtitle">{esc(business_name)}</div>
          </div>
          <div class="meta">
            <div><strong>{esc(label_biz)}:</strong> {esc(business_name)}</div>
            <div><strong>{esc(label_date)}:</strong> {esc(now_str)}</div>
            {f"<div><strong>{'واحد' if is_fa else 'Unit'}:</strong> {esc(summary.get('base_currency_symbol'))}</div>" if summary.get('base_currency_symbol') else ""}
          </div>
        </div>
        {filters_html}
        {summary_section_html}
        {detail_section_html}
        {signatures_html}
      </body>
    </html>
    """

    css = f"""
      {font_face_css}
      html, body, body * {{ font-family: {preferred_stack} !important; }}
      @page {{
        size: {page_size};
        margin: 10mm 10mm 14mm 10mm;
        @bottom-{'left' if is_fa else 'right'} {{
          content: "{page_label_left}" counter(page) "{page_label_of}" counter(pages);
          font-size: 9px;
          color: #64748b;
          font-family: {preferred_stack} !important;
        }}
      }}
      body {{ font-size: 9.5px; color: #0f172a; margin: 0; }}
      .header {{
        display: flex; justify-content: space-between; align-items: flex-start;
        border-bottom: 2px solid #3730a3; padding-bottom: 6px; margin-bottom: 8px; gap: 12px;
      }}
      .title {{ font-size: 15px; font-weight: 700; color: #1e1b4b; }}
      .subtitle {{ font-size: 10px; color: #475569; margin-top: 2px; }}
      .meta {{ font-size: 9.5px; color: #334155; text-align: {'right' if is_fa else 'left'}; line-height: 1.6; }}
      .filters {{ display: flex; flex-wrap: wrap; gap: 4px 8px; margin-bottom: 8px; font-size: 9px; }}
      .filter-item {{ background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 6px; }}
      .filter-item.warn {{ background: #fef3c7; border-color: #f59e0b; color: #92400e; }}
      .section-title {{ font-size: 10.5px; font-weight: 700; color: #1e293b; margin: 6px 0 4px; break-after: avoid; page-break-after: avoid; }}
      .page-break-before {{ break-before: page; page-break-before: always; }}
      .account-section {{ margin: 8px 0 14px; }}
      .account-header {{
        display: flex; justify-content: space-between; align-items: center;
        background: #eef2ff; border: 1px solid #c7d2fe; border-bottom: none;
        padding: 4px 8px; border-radius: 4px 4px 0 0;
        break-after: avoid; page-break-after: avoid;
      }}
      .account-title {{ font-size: 9.5px; font-weight: 700; color: #1e1b4b; }}
      .acct-code {{ font-family: monospace; color: #3730a3; }}
      .account-count {{ font-size: 8px; color: #475569; }}
      .grand-total-table {{ margin-top: 8px; }}
      table.report-table {{ width: 100%; border-collapse: collapse; table-layout: fixed; }}
      thead {{ display: table-header-group; }}
      tfoot {{ display: table-row-group; }}
      tr {{ break-inside: avoid; page-break-inside: avoid; }}
      thead th {{
        background: #3730a3; color: #ffffff; border: 1px solid #312e81;
        padding: 4px 3px; text-align: center; font-weight: 700; font-size: 8.5px; line-height: 1.3;
      }}
      tbody td, tfoot td {{
        border: 1px solid #cbd5e1; padding: 3.5px 4px; vertical-align: middle; font-size: 8.2px;
      }}
      td.ctr {{ text-align: center; }}
      td.desc {{ text-align: {'right' if is_fa else 'left'}; word-wrap: break-word; overflow-wrap: break-word; }}
      td.num {{ text-align: left; font-variant-numeric: tabular-nums; }}
      td.nowrap {{ white-space: nowrap; }}
      td.debit {{ color: #047857; font-weight: 600; }}
      td.credit {{ color: #be123c; font-weight: 600; }}
      tr.zebra td {{ background: #f8fafc; }}
      tr.opening-row td {{ background: #eef2ff; font-weight: 700; color: #1e1b4b; }}
      tr.total-row td {{ background: #e2e8f0; font-weight: 700; color: #0f172a; border-top: 2px solid #475569; }}
      .abn {{ color: #b45309; font-weight: 700; font-size: 7.5px; }}
      .signatures {{
        display: flex; justify-content: space-around; margin-top: 22px; padding-top: 8px;
        font-size: 9.5px; color: #334155; font-weight: 600;
        break-inside: avoid; page-break-inside: avoid;
      }}
      .signatures > div {{
        min-width: 120px; text-align: center; border-top: 1px dashed #64748b; padding-top: 4px;
      }}
    """
    return html, css
