from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional, Set, Tuple

from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session

from adapters.db.models.account import Account
from adapters.db.models.bank_account import BankAccount
from adapters.db.models.business import Business
from adapters.db.models.cash_register import CashRegister
from adapters.db.models.check import Check
from adapters.db.models.currency import Currency
from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from adapters.db.models.fiscal_year import FiscalYear
from adapters.db.models.floating_tafsil import FloatingTafsil
from adapters.db.models.person import Person
from adapters.db.models.petty_cash import PettyCash
from adapters.db.models.product import Product
from app.services.account_hierarchy import (
    account_sort_key,
    chart_has_group_level,
    collect_descendant_account_ids,
    compute_branch_max_depths,
    natural_sort_key,
    resolve_account_levels,
)

DOCUMENT_TYPE_LABELS_FA: Dict[str, str] = {
    "invoice_sales": "فاکتور فروش",
    "invoice_sales_return": "برگشت از فروش",
    "invoice_purchase": "فاکتور خرید",
    "invoice_purchase_return": "برگشت از خرید",
    "invoice_production": "فاکتور تولید",
    "invoice_direct_consumption": "مصرف مستقیم",
    "invoice_waste": "ضایعات",
    "receipt": "دریافت",
    "payment": "پرداخت",
    "transfer": "انتقال",
    "expense": "هزینه",
    "income": "درآمد",
    "expense_income": "درآمد/هزینه",
    "opening_balance": "تراز افتتاحیه",
    "year_end_closing": "بستن حساب‌ها / اختتامیه",
    "person_balance": "سند تعدیل مانده اشخاص",
    "manual": "سند دستی",
    "manual_document": "سند دستی",
    "check_endorse": "واگذاری چک",
    "check_clear": "وصول چک",
    "check_pay": "پرداخت چک",
    "check_return": "برگشت چک",
    "check_bounce": "برگشت خوردن چک",
    "check_deposit": "واریز به حساب",
    "check_delete": "حذف چک",
}

ALLOWED_SORT_FIELDS = frozenset(
    {
        "document_date",
        "document_code",
        "document_type_name",
        "debit",
        "credit",
        "description",
        "account_code",
        "counterpart_name",
    }
)

REVIEW_LEVELS = frozenset({"group", "general", "subsidiary", "detail", "floating_tafsil"})
BALANCE_SCOPES = frozenset({"with_turnover", "with_balance", "all"})
DETAIL_MODES = frozenset({"full", "summary_with_opening", "summary_without_opening"})
DESCRIPTION_MODES = frozenset({"line", "document", "combined"})


def _parse_iso_date(dt: str | date) -> date:
    if isinstance(dt, date):
        return dt
    if isinstance(dt, str):
        return date.fromisoformat(dt.split("T")[0].split(" ")[0])
    raise ValueError(f"Invalid date format: {dt}")


def _balance_type(amount: Decimal | float) -> str:
    if amount > 0:
        return "debit"
    if amount < 0:
        return "credit"
    return "balanced"


def _split_debit_credit(net_amount: Decimal) -> Tuple[Decimal, Decimal]:
    if net_amount > 0:
        return net_amount, Decimal(0)
    if net_amount < 0:
        return Decimal(0), -net_amount
    return Decimal(0), Decimal(0)


def _normal_balance_for_account_type(account_type: str | None) -> str:
    t = str(account_type or "").strip().lower()
    if any(k in t for k in ("asset", "expense", "cost", "cogs", "دارایی", "هزینه", "بهای تمام")):
        return "debit"
    if any(k in t for k in ("liabil", "equity", "revenue", "income", "capital", "بدهی", "سرمایه", "حقوق", "درآمد", "فروش")):
        return "credit"
    return "any"


def _is_abnormal_balance(amount: Decimal, normal_balance: str) -> bool:
    if amount == 0 or normal_balance == "any":
        return False
    if normal_balance == "debit":
        return amount < 0
    if normal_balance == "credit":
        return amount > 0
    return False


def _get_document_type_name(doc_type: str | None) -> str:
    """تبدیل نوع سند به نام فارسی."""
    if not doc_type:
        return ""
    return DOCUMENT_TYPE_LABELS_FA.get(doc_type, doc_type)


def _parse_optional_decimal(val: Any) -> Optional[Decimal]:
    if val is None or val == "":
        return None
    try:
        return Decimal(str(val).replace(",", "").strip())
    except Exception:
        return None


def _parse_doc_code_bound(val: Any) -> Optional[Tuple[Any, ...]]:
    s = str(val or "").strip()
    if not s:
        return None
    return natural_sort_key(s)


def _empty_result(
    take: int,
    use_base_amounts: bool = True,
    base_currency_meta: Optional[Dict[str, Any]] = None,
    filters_meta: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    bm = base_currency_meta or {}
    return {
        "items": [],
        "groups": [],
        "summary": {
            "review_level": (filters_meta or {}).get("review_level", "general"),
            "opening_balance": 0.0,
            "opening_balance_type": "balanced",
            "opening_debit": 0.0,
            "opening_credit": 0.0,
            "total_debit": 0.0,
            "total_credit": 0.0,
            "net_movement": 0.0,
            "closing_balance": 0.0,
            "closing_balance_type": "balanced",
            "closing_debit": 0.0,
            "closing_credit": 0.0,
            "balance_valid": True,
            "balance_applicable": False,
            "balance_diff": 0.0,
            "is_filtered_view": False,
            "filtered_total_debit": 0.0,
            "filtered_total_credit": 0.0,
            "filtered_net": 0.0,
            "amounts_in_base": use_base_amounts,
            "base_currency_code": bm.get("code") or "",
            "base_currency_symbol": bm.get("symbol") or bm.get("code") or "ریال",
            "base_currency_decimal_places": int(bm.get("decimal_places", 0)),
            "document_count": 0,
            "line_count": 0,
            "account_count": 0,
            "abnormal_group_count": 0,
        },
        "page_summary": {
            "brought_forward_balance": 0.0,
            "brought_forward_balance_type": "balanced",
            "page_debit": 0.0,
            "page_credit": 0.0,
            "carried_forward_balance": 0.0,
            "carried_forward_balance_type": "balanced",
        },
        "pagination": {
            "total": 0,
            "page": 1,
            "per_page": max(1, take),
            "total_pages": 1,
            "has_next": False,
            "has_prev": False,
        },
        "group_pagination": {
            "total": 0,
            "page": 1,
            "per_page": 50,
            "total_pages": 1,
            "has_next": False,
            "has_prev": False,
        },
        "filters_meta": filters_meta or {},
    }


def _build_accounts_map(
    db: Session,
    business_id: int,
) -> Dict[int, Dict[str, Any]]:
    all_accounts = (
        db.query(Account)
        .filter((Account.business_id == None) | (Account.business_id == business_id))  # noqa: E711
        .all()
    )
    return {
        acc.id: {
            "id": acc.id,
            "code": acc.code or "",
            "name": acc.name or "",
            "parent_id": acc.parent_id,
            "account_type": acc.account_type or "",
        }
        for acc in all_accounts
    }


def _resolve_base_currency_meta(
    db: Session,
    business_id: int,
) -> Dict[str, Any]:
    meta: Dict[str, Any] = {
        "id": None,
        "code": "IRR",
        "symbol": "ریال",
        "decimal_places": 0,
    }
    try:
        biz = db.query(Business).filter(Business.id == business_id).first()
        if biz is not None and getattr(biz, "default_currency_id", None):
            cur = db.query(Currency).filter(Currency.id == int(biz.default_currency_id)).first()
            if cur is not None:
                return {
                    "id": int(cur.id),
                    "code": cur.code or "",
                    "symbol": cur.symbol or cur.title or cur.code or "ریال",
                    "decimal_places": int(getattr(cur, "decimal_places", None) or 0),
                }
    except Exception:
        pass
    return meta


def _compose_description(
    line_desc: str,
    doc_desc: str,
    doc_type_name: str,
    description_mode: str,
) -> str:
    ld = (line_desc or "").strip()
    dd = (doc_desc or "").strip()
    if description_mode == "document":
        return dd or ld or doc_type_name
    if description_mode == "combined":
        parts: List[str] = []
        if ld:
            parts.append(ld)
        if dd and dd != ld:
            parts.append(dd)
        if doc_type_name and doc_type_name not in " ".join(parts):
            parts.append(f"({doc_type_name})")
        return " — ".join(parts)
    return ld or dd


def _matches_search(item: Dict[str, Any], needle: str) -> bool:
    if not needle:
        return True
    haystack = " ".join(
        str(item.get(k) or "")
        for k in (
            "document_code",
            "reference_code",
            "document_type_name",
            "description",
            "account_code",
            "account_name",
            "group_account_code",
            "group_account_name",
            "general_account_code",
            "general_account_name",
            "subsidiary_account_code",
            "subsidiary_account_name",
            "detail_account_code",
            "detail_account_name",
            "counterpart_name",
            "counterpart_code",
            "floating_tafsil_name",
            "floating_tafsil_code",
            "tafsil2_code",
            "tafsil2_name",
            "tafsil3_code",
            "tafsil3_name",
            "check_number",
            "person_name",
        )
    ).lower()
    return needle in haystack


def _extract_reference_code(doc: Document, line: DocumentLine) -> str:
    for container in (getattr(line, "extra_info", None), getattr(doc, "extra_info", None)):
        if isinstance(container, dict):
            for key in ("reference_code", "reference", "atf", "journal_number"):
                val = container.get(key)
                if val is not None and str(val).strip():
                    return str(val).strip()
    return str(doc.code or "")


def _resolve_group_key_and_meta(
    review_level: str,
    levels: Dict[str, Any],
    acc_info: Optional[Dict[str, Any]],
    floating_type: str,
    floating_id: Optional[int],
    floating_code: str,
    floating_name: str,
    line_account_id: int,
) -> Tuple[str, Dict[str, Any]]:
    if review_level == "group" and levels.get("group_account_id"):
        aid = int(levels["group_account_id"])
        return f"acc:{aid}", {
            "account_id": aid,
            "account_code": levels.get("group_account_code") or "",
            "account_name": levels.get("group_account_name") or "",
            "account_level": "group",
        }
    if review_level == "subsidiary" and levels.get("subsidiary_account_id"):
        aid = int(levels["subsidiary_account_id"])
        return f"acc:{aid}", {
            "account_id": aid,
            "account_code": levels.get("subsidiary_account_code") or "",
            "account_name": levels.get("subsidiary_account_name") or "",
            "account_level": "subsidiary",
        }
    if review_level == "detail":
        aid = int(levels.get("detail_account_id") or levels.get("subsidiary_account_id") or line_account_id)
        return f"acc:{aid}", {
            "account_id": aid,
            "account_code": (
                levels.get("detail_account_code")
                or levels.get("subsidiary_account_code")
                or (acc_info["code"] if acc_info else "")
            ),
            "account_name": (
                levels.get("detail_account_name")
                or levels.get("subsidiary_account_name")
                or (acc_info["name"] if acc_info else "")
            ),
            "account_level": "detail" if levels.get("detail_account_id") else "subsidiary",
        }
    if review_level == "floating_tafsil":
        if floating_id is not None and floating_type:
            return f"ft:{floating_type}:{floating_id}", {
                "account_id": int(line_account_id),
                "account_code": floating_code or str(floating_id),
                "account_name": floating_name or f"{floating_type} #{floating_id}",
                "account_level": "floating_tafsil",
            }
        return "ft:none:0", {
            "account_id": int(line_account_id),
            "account_code": "",
            "account_name": "بدون تفصیلی شناور",
            "account_level": "floating_tafsil",
        }
    # default: general account
    gen_id = int(levels.get("general_account_id") or line_account_id)
    return f"acc:{gen_id}", {
        "account_id": gen_id,
        "account_code": levels.get("general_account_code") or (acc_info["code"] if acc_info else ""),
        "account_name": levels.get("general_account_name") or (acc_info["name"] if acc_info else ""),
        "account_level": "general",
    }


def _aggregate_items_by_doc_and_group(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """تجمیع سبک هلو: جمع خطوط هم‌سرفصل داخل یک سند در یک سطر."""
    buckets: Dict[Tuple[int, str], Dict[str, Any]] = {}
    order: List[Tuple[int, str]] = []

    for it in items:
        key = (int(it.get("document_id") or 0), str(it.get("_group_key") or ""))
        if key not in buckets:
            clone = dict(it)
            clone["_descs"] = [it["description"]] if it.get("description") else []
            clone["aggregated_line_count"] = 1
            buckets[key] = clone
            order.append(key)
        else:
            b = buckets[key]
            for num_field in ("debit", "credit", "debit_amount", "credit_amount", "native_debit", "native_credit"):
                b[num_field] = float(Decimal(str(b.get(num_field) or 0)) + Decimal(str(it.get(num_field) or 0)))
            b["aggregated_line_count"] = int(b.get("aggregated_line_count") or 1) + 1
            d = (it.get("description") or "").strip()
            if d and d not in b["_descs"] and len(b["_descs"]) < 4:
                b["_descs"].append(d)

    out: List[Dict[str, Any]] = []
    for key in order:
        b = buckets[key]
        descs = b.pop("_descs", [])
        if descs:
            b["description"] = " | ".join(descs)
        out.append(b)
    return out


def _sort_value_for_item(item: Dict[str, Any], sort_by: str) -> Any:
    if sort_by == "document_code":
        return natural_sort_key(item.get("document_code"))
    if sort_by == "account_code":
        return natural_sort_key(item.get("account_code"))
    if sort_by in ("debit", "credit"):
        return Decimal(str(item.get(sort_by) or 0))
    if sort_by == "document_date":
        return str(item.get("document_date") or "")
    return str(item.get(sort_by) or "").strip().lower()


def get_general_ledger_report(
    db: Session,
    business_id: int,
    account_ids: Optional[List[int]] = None,
    all_accounts: bool = False,
    fiscal_year_id: Optional[int] = None,
    currency_id: Optional[int] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    doc_code_from: Optional[str] = None,
    doc_code_to: Optional[str] = None,
    amount_from: Optional[Any] = None,
    amount_to: Optional[Any] = None,
    person_id: Optional[int] = None,
    project_id: Optional[int] = None,
    tafsil2_id: Optional[int] = None,
    tafsil3_id: Optional[int] = None,
    document_type: Optional[str] = None,
    search: Optional[str] = None,
    include_proforma: bool = False,
    include_descendants: bool = True,
    include_opening_entry: bool = True,
    separate_opening_entry: bool = True,
    include_closing_entry: bool = True,
    group_by_general: bool = False,
    include_group_items: Optional[bool] = None,
    review_level: str = "general",
    balance_scope: str = "with_balance",
    detail_mode: str = "full",
    description_mode: str = "line",
    aggregate_by_doc_account: bool = False,
    hide_zero_opening_row: bool = False,
    sort_by: Optional[str] = None,
    sort_desc: bool = False,
    skip: int = 0,
    take: int = 50,
    disable_pagination: bool = False,
    group_page: int = 1,
    group_per_page: int = 50,
    disable_group_pagination: bool = False,
) -> Dict[str, Any]:
    """
    گزارش استاندارد دفتر کل و مرور حساب‌ها (الهام‌گرفته از راهکاران، سپیدار، هلو و حسابفا).

    ویژگی‌های کلیدی:
    - تشخیص دقیق سلسله‌مراتب گروه/کل/معین/تفصیلی در کل نمودار (رفع باگ عمق مختلط)
    - پشتیبانی از تفصیلی شناور سطوح ۲ و ۳ و چک
    - مرتب‌سازی کرونولوژیک و عددی شماره سند
    - جلوگیری از تولید مانده جعلی هنگام فیلتر جستجو، نوع سند، بازه سند و بازه مبلغ
    - کنترل مستقل سند افتتاحیه، اختتامیه و پیش‌نویس
    - حالت تجمیع حساب کل در یک سطر (هلو) و سه حالت ریز گردش + تشخیص خلاف ماهیت طی دوره (راهکاران)
    - صفحه‌بندی واقعی گروه‌ها و بارگذاری تنبل (Lazy Load) اقلام هر گروه
    """
    use_base_amounts = currency_id is None
    base_currency_meta = _resolve_base_currency_meta(db, business_id)

    norm_review_level = review_level if review_level in REVIEW_LEVELS else "general"
    norm_balance_scope = balance_scope if balance_scope in BALANCE_SCOPES else "with_balance"
    norm_detail_mode = detail_mode if detail_mode in DETAIL_MODES else "full"
    norm_description_mode = description_mode if description_mode in DESCRIPTION_MODES else "line"

    if include_group_items is None:
        effective_include_group_items = bool(group_by_general)
    else:
        effective_include_group_items = bool(include_group_items)

    if not all_accounts and not account_ids:
        return _empty_result(take, use_base_amounts, base_currency_meta)

    # تبدیل تاریخ‌ها
    date_from_obj: Optional[date] = None
    date_to_obj: Optional[date] = None

    if date_from:
        try:
            date_from_obj = _parse_iso_date(date_from)
        except Exception:
            pass
    if date_to:
        try:
            date_to_obj = _parse_iso_date(date_to)
        except Exception:
            pass

    explicit_dates_provided = (date_from_obj is not None) or (date_to_obj is not None)

    # بازیابی سال مالی بدون اعمال اشتباه سال جاری روی تاریخ‌های سال قبل
    fiscal_year: Optional[FiscalYear] = None
    resolved_fy_id: Optional[int] = fiscal_year_id
    try:
        if fiscal_year_id:
            fiscal_year = (
                db.query(FiscalYear)
                .filter(
                    FiscalYear.id == fiscal_year_id,
                    FiscalYear.business_id == business_id,
                )
                .first()
            )
            resolved_fy_id = fiscal_year.id if fiscal_year else fiscal_year_id
        elif explicit_dates_provided:
            probe_date = date_from_obj or date_to_obj
            if probe_date is not None:
                fiscal_year = (
                    db.query(FiscalYear)
                    .filter(
                        FiscalYear.business_id == business_id,
                        FiscalYear.start_date <= probe_date,
                        or_(FiscalYear.end_date == None, FiscalYear.end_date >= probe_date),  # noqa: E711
                    )
                    .order_by(FiscalYear.start_date.desc())
                    .first()
                )
                # فقط اگر هر دو تاریخ داخل همین سال مالی باشند آن را محدود می‌کنیم
                if fiscal_year and date_from_obj and date_to_obj:
                    fy_end_check = fiscal_year.end_date or date.max
                    if date_from_obj >= fiscal_year.start_date and date_to_obj <= fy_end_check:
                        resolved_fy_id = fiscal_year.id
                    else:
                        resolved_fy_id = None
                else:
                    resolved_fy_id = None
        else:
            fiscal_year = (
                db.query(FiscalYear)
                .filter(
                    and_(
                        FiscalYear.business_id == business_id,
                        FiscalYear.is_last == True,  # noqa: E712
                    )
                )
                .first()
            )
            if fiscal_year:
                resolved_fy_id = fiscal_year.id

        if fiscal_year:
            if date_from_obj is None:
                date_from_obj = fiscal_year.start_date
            if date_to_obj is None:
                date_to_obj = fiscal_year.end_date if fiscal_year.end_date else date.today()
    except Exception:
        pass

    if date_to_obj is None:
        date_to_obj = date.today()
    if date_from_obj is None:
        date_from_obj = date(date.today().year, 1, 1)

    search_needle = (search or "").strip().lower()
    doc_code_from_key = _parse_doc_code_bound(doc_code_from)
    doc_code_to_key = _parse_doc_code_bound(doc_code_to)
    amount_from_dec = _parse_optional_decimal(amount_from)
    amount_to_dec = _parse_optional_decimal(amount_to)

    is_filtered_view = bool(
        document_type
        or search_needle
        or doc_code_from_key is not None
        or doc_code_to_key is not None
        or amount_from_dec is not None
        or amount_to_dec is not None
    )

    effective_separate_opening = bool(separate_opening_entry) and bool(include_opening_entry)

    filters_meta: Dict[str, Any] = {
        "date_from": date_from_obj.isoformat(),
        "date_to": date_to_obj.isoformat(),
        "fiscal_year_id": resolved_fy_id,
        "fiscal_year_title": fiscal_year.title if fiscal_year else None,
        "currency_id": currency_id,
        "review_level": norm_review_level,
        "balance_scope": norm_balance_scope,
        "detail_mode": norm_detail_mode,
        "description_mode": norm_description_mode,
        "aggregate_by_doc_account": bool(aggregate_by_doc_account),
        "include_opening_entry": bool(include_opening_entry),
        "separate_opening_entry": effective_separate_opening,
        "include_closing_entry": bool(include_closing_entry),
        "include_proforma": bool(include_proforma),
        "hide_zero_opening_row": bool(hide_zero_opening_row),
        "hide_opening_row": norm_detail_mode == "summary_without_opening",
        "is_filtered_view": is_filtered_view,
        "is_custom_sorted": False,
        "sort_by": sort_by if sort_by in ALLOWED_SORT_FIELDS else "document_date",
        "sort_desc": bool(sort_desc),
    }

    # نقشه کامل حساب‌ها برای استخراج دقیق سلسله‌مراتب گروه/کل/معین/تفصیلی
    accounts_map = _build_accounts_map(db, business_id)
    branch_max_depths = compute_branch_max_depths(accounts_map)
    has_group_level = chart_has_group_level(branch_max_depths)

    if all_accounts:
        target_account_ids: Optional[List[int]] = None
    else:
        raw_ids = [int(aid) for aid in (account_ids or []) if aid is not None]
        if not raw_ids:
            return _empty_result(take, use_base_amounts, base_currency_meta, filters_meta)
        if include_descendants:
            target_account_ids = collect_descendant_account_ids(raw_ids, accounts_map)
        else:
            target_account_ids = sorted(set(raw_ids))

        if not any(aid in accounts_map for aid in target_account_ids):
            return _empty_result(take, use_base_amounts, base_currency_meta, filters_meta)

    debit_expr = func.coalesce(DocumentLine.debit_base, DocumentLine.debit) if use_base_amounts else DocumentLine.debit
    credit_expr = func.coalesce(DocumentLine.credit_base, DocumentLine.credit) if use_base_amounts else DocumentLine.credit

    def _apply_common_filters(filters_list: List[Any]) -> None:
        if target_account_ids is not None:
            filters_list.append(DocumentLine.account_id.in_(target_account_ids))
        if not include_proforma:
            filters_list.append(Document.is_proforma == False)  # noqa: E712
        if not include_opening_entry:
            filters_list.append(Document.document_type != "opening_balance")
        if not include_closing_entry:
            filters_list.append(Document.document_type != "year_end_closing")
        if resolved_fy_id:
            filters_list.append(Document.fiscal_year_id == resolved_fy_id)
        if currency_id is not None:
            filters_list.append(Document.currency_id == currency_id)
        if person_id is not None:
            filters_list.append(DocumentLine.person_id == person_id)
        if project_id is not None:
            filters_list.append(Document.project_id == project_id)
        if tafsil2_id is not None:
            filters_list.append(DocumentLine.tafsil2_id == tafsil2_id)
        if tafsil3_id is not None:
            filters_list.append(DocumentLine.tafsil3_id == tafsil3_id)

    # ------------------------------------------------------------------
    # ۱) محاسبه دقیق مانده ابتدای دوره (بدون هم‌پوشانی و دوباره‌شماری)
    # ------------------------------------------------------------------
    opening_filters: List[Any] = [
        Document.business_id == business_id,
        DocumentLine.account_id.isnot(None),
    ]
    _apply_common_filters(opening_filters)

    if effective_separate_opening:
        opening_filters.append(
            or_(
                Document.document_date < date_from_obj,
                and_(
                    Document.document_date == date_from_obj,
                    Document.document_type == "opening_balance",
                ),
            )
        )
    else:
        opening_filters.append(Document.document_date < date_from_obj)

    opening_rows = (
        db.query(
            DocumentLine.account_id.label("account_id"),
            func.coalesce(func.sum(debit_expr), 0).label("total_debit"),
            func.coalesce(func.sum(credit_expr), 0).label("total_credit"),
        )
        .join(Document, DocumentLine.document_id == Document.id)
        .filter(and_(*opening_filters))
        .group_by(DocumentLine.account_id)
        .all()
    )

    opening_by_group: Dict[str, Decimal] = {}
    opening_meta_by_group: Dict[str, Dict[str, Any]] = {}
    opening_debit_total = Decimal(0)
    opening_credit_total = Decimal(0)

    def _levels_for(acc_id: int) -> Dict[str, Any]:
        return resolve_account_levels(acc_id, accounts_map, branch_max_depths, has_group_level)

    for row in opening_rows:
        acc_id = int(row.account_id)
        deb = Decimal(str(row.total_debit or 0))
        cred = Decimal(str(row.total_credit or 0))
        opening_debit_total += deb
        opening_credit_total += cred
        levels = _levels_for(acc_id)
        acc_info = accounts_map.get(acc_id)
        gkey, gmeta = _resolve_group_key_and_meta(
            norm_review_level if norm_review_level != "floating_tafsil" else "general",
            levels,
            acc_info,
            "",
            None,
            "",
            "",
            acc_id,
        )
        opening_by_group[gkey] = opening_by_group.get(gkey, Decimal(0)) + (deb - cred)
        if gkey not in opening_meta_by_group:
            opening_meta_by_group[gkey] = {**gmeta, "levels": levels}

    # در حالت خلاصه بدون افتتاحیه، مانده اولیه نمایشی و جاری صفر است
    opening_balance_true = opening_debit_total - opening_credit_total
    opening_balance_type_true = _balance_type(opening_balance_true)
    effective_opening = (
        Decimal(0) if norm_detail_mode == "summary_without_opening" else opening_balance_true
    )

    # ------------------------------------------------------------------
    # ۲) کوئری خطوط گردش طی دوره
    # ------------------------------------------------------------------
    line_filters: List[Any] = [
        Document.business_id == business_id,
        DocumentLine.account_id.isnot(None),
        Document.document_date >= date_from_obj,
        Document.document_date <= date_to_obj,
    ]
    _apply_common_filters(line_filters)

    if effective_separate_opening:
        line_filters.append(
            ~and_(
                Document.document_date == date_from_obj,
                Document.document_type == "opening_balance",
            )
        )

    raw_lines: List[Tuple[DocumentLine, Document]] = (
        db.query(DocumentLine, Document)
        .join(Document, DocumentLine.document_id == Document.id)
        .filter(and_(*line_filters))
        .all()
    )

    # مرتب‌سازی کرونولوژیک و عددی شماره سند (حل باگ 10 قبل از 2)
    raw_lines.sort(
        key=lambda pair: (
            pair[1].document_date or date.min,
            natural_sort_key(pair[1].code),
            int(pair[1].id or 0),
            int(pair[0].id or 0),
        )
    )

    # بارگذاری طرف‌حساب‌ها / تفصیلی‌های شناور / چک / ارزها
    person_ids = list({line.person_id for line, _ in raw_lines if line.person_id is not None})
    bank_account_ids = list({line.bank_account_id for line, _ in raw_lines if line.bank_account_id is not None})
    cash_register_ids = list({line.cash_register_id for line, _ in raw_lines if line.cash_register_id is not None})
    petty_cash_ids = list({line.petty_cash_id for line, _ in raw_lines if line.petty_cash_id is not None})
    product_ids = list({line.product_id for line, _ in raw_lines if line.product_id is not None})
    check_ids = list({line.check_id for line, _ in raw_lines if getattr(line, "check_id", None) is not None})
    tafsil_ids = list(
        {
            tid
            for line, _ in raw_lines
            for tid in (getattr(line, "tafsil2_id", None), getattr(line, "tafsil3_id", None))
            if tid is not None
        }
    )

    persons_map: Dict[int, Dict[str, Any]] = {}
    if person_ids:
        for person in db.query(Person).filter(Person.id.in_(person_ids)).all():
            persons_map[person.id] = {
                "code": person.code,
                "name": person.alias_name or person.name or "",
            }

    bank_accounts_map: Dict[int, Dict[str, Any]] = {}
    if bank_account_ids:
        for ba in db.query(BankAccount).filter(BankAccount.id.in_(bank_account_ids)).all():
            bank_accounts_map[ba.id] = {"code": ba.code, "name": ba.name or ""}

    cash_registers_map: Dict[int, Dict[str, Any]] = {}
    if cash_register_ids:
        for cr in db.query(CashRegister).filter(CashRegister.id.in_(cash_register_ids)).all():
            cash_registers_map[cr.id] = {"code": cr.code, "name": cr.name or ""}

    petty_cash_map: Dict[int, Dict[str, Any]] = {}
    if petty_cash_ids:
        for pc in db.query(PettyCash).filter(PettyCash.id.in_(petty_cash_ids)).all():
            petty_cash_map[pc.id] = {"code": pc.code, "name": pc.name or ""}

    products_map: Dict[int, Dict[str, Any]] = {}
    if product_ids:
        for product in db.query(Product).filter(Product.id.in_(product_ids)).all():
            products_map[product.id] = {"code": product.code, "name": product.name or ""}

    checks_map: Dict[int, Dict[str, Any]] = {}
    if check_ids:
        for chk in db.query(Check).filter(Check.id.in_(check_ids)).all():
            checks_map[chk.id] = {"number": str(getattr(chk, "check_number", "") or "")}

    tafsils_map: Dict[int, Dict[str, Any]] = {}
    if tafsil_ids:
        for ft in db.query(FloatingTafsil).filter(FloatingTafsil.id.in_(tafsil_ids)).all():
            tafsils_map[ft.id] = {"code": ft.code or "", "name": ft.name or ""}

    currency_ids = {int(doc.currency_id) for _, doc in raw_lines if doc.currency_id}
    currencies_map: Dict[int, Dict[str, Any]] = {}
    if currency_ids:
        for cur in db.query(Currency).filter(Currency.id.in_(list(currency_ids))).all():
            currencies_map[int(cur.id)] = {
                "code": cur.code or "",
                "symbol": cur.symbol or cur.code or "",
                "decimal_places": int(getattr(cur, "decimal_places", None) or 0),
            }

    # ------------------------------------------------------------------
    # ۳) ساخت آیتم‌ها، محاسبه آمار واقعی و سپس اعمال فیلترهای ثانویه
    # ------------------------------------------------------------------
    all_built_items: List[Dict[str, Any]] = []
    true_period_debit = Decimal(0)
    true_period_credit = Decimal(0)
    true_doc_ids: Set[int] = set()
    true_account_ids: Set[int] = set()

    for line, doc in raw_lines:
        if use_base_amounts:
            debit = Decimal(str(line.debit_base if line.debit_base is not None else line.debit or 0))
            credit = Decimal(str(line.credit_base if line.credit_base is not None else line.credit or 0))
            native_debit = Decimal(str(line.debit or 0))
            native_credit = Decimal(str(line.credit or 0))
        else:
            debit = Decimal(str(line.debit or 0))
            credit = Decimal(str(line.credit or 0))
            native_debit = debit
            native_credit = credit

        true_period_debit += debit
        true_period_credit += credit
        true_doc_ids.add(int(doc.id))
        true_account_ids.add(int(line.account_id))

        acc_info = accounts_map.get(line.account_id)
        levels = _levels_for(line.account_id)

        floating_type = ""
        floating_id: Optional[int] = None
        floating_name = ""
        floating_code = ""
        if line.person_id and line.person_id in persons_map:
            p = persons_map[line.person_id]
            floating_type, floating_id = "person", int(line.person_id)
            floating_name, floating_code = p["name"], str(p["code"] or "")
        elif line.bank_account_id and line.bank_account_id in bank_accounts_map:
            ba = bank_accounts_map[line.bank_account_id]
            floating_type, floating_id = "bank_account", int(line.bank_account_id)
            floating_name, floating_code = ba["name"], str(ba["code"] or "")
        elif line.cash_register_id and line.cash_register_id in cash_registers_map:
            cr = cash_registers_map[line.cash_register_id]
            floating_type, floating_id = "cash_register", int(line.cash_register_id)
            floating_name, floating_code = cr["name"], str(cr["code"] or "")
        elif line.petty_cash_id and line.petty_cash_id in petty_cash_map:
            pc = petty_cash_map[line.petty_cash_id]
            floating_type, floating_id = "petty_cash", int(line.petty_cash_id)
            floating_name, floating_code = pc["name"], str(pc["code"] or "")
        elif line.product_id and line.product_id in products_map:
            pr = products_map[line.product_id]
            floating_type, floating_id = "product", int(line.product_id)
            floating_name, floating_code = pr["name"], str(pr["code"] or "")

        t2_id = getattr(line, "tafsil2_id", None)
        t3_id = getattr(line, "tafsil3_id", None)
        chk_id = getattr(line, "check_id", None)
        t2_meta = tafsils_map.get(int(t2_id), {}) if t2_id else {}
        t3_meta = tafsils_map.get(int(t3_id), {}) if t3_id else {}
        chk_meta = checks_map.get(int(chk_id), {}) if chk_id else {}

        gkey, gmeta = _resolve_group_key_and_meta(
            norm_review_level,
            levels,
            acc_info,
            floating_type,
            floating_id,
            floating_code,
            floating_name,
            int(line.account_id),
        )

        document_type_name = _get_document_type_name(doc.document_type)
        composed_desc = _compose_description(
            line.description or "",
            doc.description or "",
            document_type_name,
            norm_description_mode,
        )
        cur_meta = currencies_map.get(int(doc.currency_id), {}) if doc.currency_id else {}
        line_doc_code_key = natural_sort_key(doc.code)

        item: Dict[str, Any] = {
            "_group_key": gkey,
            "_group_meta": gmeta,
            "_doc_code_key": line_doc_code_key,
            "line_id": int(line.id),
            "document_id": int(doc.id),
            "document_code": doc.code or "",
            "reference_code": _extract_reference_code(doc, line),
            "document_date": doc.document_date.isoformat() if doc.document_date else None,
            "document_type": doc.document_type or "",
            "document_type_name": document_type_name,
            "account_id": int(line.account_id),
            "account_code": acc_info["code"] if acc_info else "",
            "account_name": acc_info["name"] if acc_info else "",
            "account_type": acc_info["account_type"] if acc_info else "",
            "group_account_id": levels["group_account_id"],
            "group_account_code": levels["group_account_code"],
            "group_account_name": levels["group_account_name"],
            "general_account_id": levels["general_account_id"],
            "general_account_code": levels["general_account_code"],
            "general_account_name": levels["general_account_name"],
            "subsidiary_account_id": levels["subsidiary_account_id"],
            "subsidiary_account_code": levels["subsidiary_account_code"],
            "subsidiary_account_name": levels["subsidiary_account_name"],
            "detail_account_id": levels["detail_account_id"],
            "detail_account_code": levels["detail_account_code"],
            "detail_account_name": levels["detail_account_name"],
            "person_id": line.person_id,
            "person_name": floating_name if line.person_id else "",
            "person_code": floating_code if line.person_id else "",
            "counterpart_name": floating_name,
            "counterpart_code": floating_code,
            "floating_tafsil_type": floating_type,
            "floating_tafsil_code": floating_code,
            "floating_tafsil_name": floating_name,
            "tafsil2_id": int(t2_id) if t2_id else None,
            "tafsil2_code": t2_meta.get("code", ""),
            "tafsil2_name": t2_meta.get("name", ""),
            "tafsil3_id": int(t3_id) if t3_id else None,
            "tafsil3_code": t3_meta.get("code", ""),
            "tafsil3_name": t3_meta.get("name", ""),
            "check_id": int(chk_id) if chk_id else None,
            "check_number": chk_meta.get("number", ""),
            "debit": float(debit),
            "credit": float(credit),
            "debit_amount": float(debit),
            "credit_amount": float(credit),
            "native_debit": float(native_debit),
            "native_credit": float(native_credit),
            "document_currency_id": int(doc.currency_id) if doc.currency_id else None,
            "document_currency_code": cur_meta.get("code"),
            "document_currency_symbol": cur_meta.get("symbol"),
            "document_currency_decimal_places": cur_meta.get("decimal_places", 0),
            "base_currency_decimal_places": int(base_currency_meta.get("decimal_places", 0)),
            "amounts_in_base": use_base_amounts,
            "line_description": line.description or "",
            "document_description": doc.description or "",
            "description": composed_desc,
            "aggregated_line_count": 1,
        }
        all_built_items.append(item)

    # تجمیع سبک هلو (جمع خطوط هم‌حساب داخل هر سند در یک سطر)
    if aggregate_by_doc_account and all_built_items:
        all_built_items = _aggregate_items_by_doc_and_group(all_built_items)

    # ساخت آمار گروه‌ها روی کل داده‌های واقعی (قبل از search/amount فیلتر، تا مانده گروه‌ها دقیق بماند)
    group_stats: Dict[str, Dict[str, Any]] = {}

    def _ensure_group(
        gkey: str,
        gmeta: Dict[str, Any],
        levels: Dict[str, Any],
        acc_type: str = "",
    ) -> Dict[str, Any]:
        if gkey not in group_stats:
            op = Decimal(0) if norm_detail_mode == "summary_without_opening" else opening_by_group.get(gkey, Decimal(0))
            op_d, op_c = _split_debit_credit(op)
            resolved_type = acc_type or (accounts_map.get(int(gmeta.get("account_id") or 0), {}) or {}).get("account_type", "")
            norm_bal = _normal_balance_for_account_type(resolved_type)
            group_stats[gkey] = {
                "group_key": gkey,
                "account_id": int(gmeta.get("account_id") or 0),
                "account_code": gmeta.get("account_code") or "",
                "account_name": gmeta.get("account_name") or "",
                "account_level": gmeta.get("account_level") or norm_review_level,
                "account_type": resolved_type,
                "normal_balance": norm_bal,
                "general_account_id": int(levels.get("general_account_id") or gmeta.get("account_id") or 0),
                "general_account_code": levels.get("general_account_code") or gmeta.get("account_code") or "",
                "general_account_name": levels.get("general_account_name") or gmeta.get("account_name") or "",
                "opening_balance": op,
                "opening_debit": op_d,
                "opening_credit": op_c,
                "total_debit": Decimal(0),
                "total_credit": Decimal(0),
                "closing_balance": op,
                "had_intra_period_abnormal": _is_abnormal_balance(op, norm_bal),
                "row_count": 0,
                "doc_ids": set(),
                "items": [],
            }
        return group_stats[gkey]

    # حساب‌هایی که مانده ابتدای دوره دارند
    if norm_review_level != "floating_tafsil":
        for gkey, op_bal in opening_by_group.items():
            if op_bal != 0 or norm_balance_scope == "all":
                om = opening_meta_by_group.get(gkey) or {}
                _ensure_group(gkey, om, om.get("levels") or {})

    # در حالت balance_scope='all' همه حساب‌های هدف در سطح مرور را اضافه می‌کنیم
    if norm_balance_scope == "all" and norm_review_level != "floating_tafsil":
        allowed_set = set(target_account_ids) if target_account_ids is not None else None
        for aid, ainfo in accounts_map.items():
            if allowed_set is not None and aid not in allowed_set:
                continue
            levels = _levels_for(aid)
            level_id_map = {
                "group": levels.get("group_account_id"),
                "general": levels.get("general_account_id"),
                "subsidiary": levels.get("subsidiary_account_id"),
                "detail": levels.get("detail_account_id"),
            }
            if level_id_map.get(norm_review_level) == aid:
                gkey, gmeta = _resolve_group_key_and_meta(
                    norm_review_level, levels, ainfo, "", None, "", "", aid
                )
                _ensure_group(gkey, gmeta, levels, ainfo.get("account_type", ""))

    # محاسبه مانده لحظه‌ای واقعی روی ترتیب کرونولوژیک
    running_balance = effective_opening
    running_by_group: Dict[str, Decimal] = {
        gk: (Decimal(0) if norm_detail_mode == "summary_without_opening" else gv)
        for gk, gv in opening_by_group.items()
    }

    filtered_items: List[Dict[str, Any]] = []
    filtered_debit = Decimal(0)
    filtered_credit = Decimal(0)
    filtered_doc_ids: Set[int] = set()
    filtered_account_ids: Set[int] = set()

    for it in all_built_items:
        debit = Decimal(str(it["debit"]))
        credit = Decimal(str(it["credit"]))
        gkey = it["_group_key"]
        gmeta = it["_group_meta"]

        # مانده لحظه‌ای واقعی قبل از اعمال فیلتر جستجو/مبلغ/نوع‌سند
        running_balance = running_balance + debit - credit
        gen_running = running_by_group.get(gkey, Decimal(0)) + debit - credit
        running_by_group[gkey] = gen_running

        grp = _ensure_group(
            gkey,
            gmeta,
            {
                "general_account_id": it["general_account_id"],
                "general_account_code": it["general_account_code"],
                "general_account_name": it["general_account_name"],
            },
            it.get("account_type", ""),
        )
        is_row_abnormal = _is_abnormal_balance(gen_running, grp["normal_balance"])
        if is_row_abnormal:
            grp["had_intra_period_abnormal"] = True

        # اعمال فیلترهای ثانویه (جستجو، نوع سند، بازه شماره سند، بازه مبلغ)
        matches = True
        if document_type and it.get("document_type") != document_type:
            matches = False
        if matches and doc_code_from_key is not None and it["_doc_code_key"] < doc_code_from_key:
            matches = False
        if matches and doc_code_to_key is not None and it["_doc_code_key"] > doc_code_to_key:
            matches = False
        if matches and (amount_from_dec is not None or amount_to_dec is not None):
            row_mag = max(debit, credit)
            if amount_from_dec is not None and row_mag < amount_from_dec:
                matches = False
            if amount_to_dec is not None and row_mag > amount_to_dec:
                matches = False
        if matches and search_needle and not _matches_search(it, search_needle):
            matches = False

        if not matches:
            continue

        # آمار گروه
        grp["total_debit"] += debit
        grp["total_credit"] += credit
        grp["closing_balance"] = gen_running if not is_filtered_view else (grp["opening_balance"] + grp["total_debit"] - grp["total_credit"])
        grp["row_count"] += 1
        grp["doc_ids"].add(it["document_id"])

        filtered_debit += debit
        filtered_credit += credit
        filtered_doc_ids.add(it["document_id"])
        filtered_account_ids.add(it["account_id"])

        clean_item = {k: v for k, v in it.items() if not k.startswith("_")}
        clean_item["group_key"] = gkey
        if is_filtered_view:
            # در نمای فیلترشده از نمایش مانده لحظه‌ای جعلی خودداری می‌کنیم
            clean_item["balance"] = None
            clean_item["balance_type"] = "filtered"
            clean_item["account_balance"] = None
            clean_item["account_balance_type"] = "filtered"
            clean_item["is_abnormal_at_row"] = False
        else:
            clean_item["balance"] = float(running_balance)
            clean_item["balance_type"] = _balance_type(running_balance)
            clean_item["account_balance"] = float(gen_running)
            clean_item["account_balance_type"] = _balance_type(gen_running)
            clean_item["is_abnormal_at_row"] = is_row_abnormal

        filtered_items.append(clean_item)
        if effective_include_group_items:
            grp["items"].append(clean_item)

    # اعمال sort_by / sort_desc سفارشی (پس از محاسبه مانده کرونولوژیک!)
    is_custom_sorted = False
    if sort_by in ALLOWED_SORT_FIELDS and (sort_by != "document_date" or sort_desc):
        is_custom_sorted = True
        filtered_items.sort(
            key=lambda x: _sort_value_for_item(x, sort_by),
            reverse=bool(sort_desc),
        )
    filters_meta["is_custom_sorted"] = is_custom_sorted

    # در نمای خلاصه (summary_with_opening / summary_without_opening)
    # خروجی صفحه‌بندی‌شده خطوط همچنان قابل دسترسی است اما UI می‌تواند روی groups تمرکز کند.
    total = len(filtered_items)
    if disable_pagination:
        paginated_items = filtered_items
        current_page = 1
        total_pages = 1
        page_start = 0
    else:
        safe_take = max(1, take)
        safe_skip = max(0, skip)
        current_page = (safe_skip // safe_take) + 1
        total_pages = max(1, (total + safe_take - 1) // safe_take)
        paginated_items = filtered_items[safe_skip : safe_skip + safe_take]
        page_start = safe_skip

    # خلاصه صفحه جاری (منقول از قبل / جمع صفحه / منقول به صفحه بعد)
    page_debit = sum((Decimal(str(it["debit"])) for it in paginated_items), Decimal(0))
    page_credit = sum((Decimal(str(it["credit"])) for it in paginated_items), Decimal(0))
    if is_filtered_view or is_custom_sorted:
        page_summary: Dict[str, Any] = {
            "brought_forward_balance": None,
            "brought_forward_balance_type": "filtered",
            "page_debit": float(page_debit),
            "page_credit": float(page_credit),
            "carried_forward_balance": None,
            "carried_forward_balance_type": "filtered",
        }
    else:
        if page_start == 0:
            brought_forward = effective_opening
        elif page_start <= len(filtered_items):
            brought_forward = Decimal(str(filtered_items[page_start - 1]["balance"] or 0))
        else:
            brought_forward = running_balance
        carried_forward = brought_forward + page_debit - page_credit
        page_summary = {
            "brought_forward_balance": float(brought_forward),
            "brought_forward_balance_type": _balance_type(brought_forward),
            "page_debit": float(page_debit),
            "page_credit": float(page_credit),
            "carried_forward_balance": float(carried_forward),
            "carried_forward_balance_type": _balance_type(carried_forward),
        }

    # محاسبات نهایی summary
    closing_balance_true = effective_opening + true_period_debit - true_period_credit
    closing_debit_true, closing_credit_true = _split_debit_credit(closing_balance_true)
    opening_debit_eff, opening_credit_eff = _split_debit_credit(effective_opening)

    # تراز فقط وقتی معنا دارد که کل حساب‌ها بدون فیلتر شخص/پروژه/تفصیلی/نوع‌سند/جستجو دیده شوند
    balance_applicable = bool(
        all_accounts
        and not is_filtered_view
        and person_id is None
        and project_id is None
        and tafsil2_id is None
        and tafsil3_id is None
    )
    balance_diff = true_period_debit - true_period_credit
    balance_valid = abs(balance_diff) < Decimal("0.01") if balance_applicable else True

    # فیلتر balance_scope روی groups و مرتب‌سازی طبیعی
    groups_all: List[Dict[str, Any]] = []
    abnormal_group_count = 0
    for grp in sorted(group_stats.values(), key=lambda g: account_sort_key(g["account_code"], g["account_name"])):
        has_turnover = grp["row_count"] > 0
        has_balance = grp["opening_balance"] != 0 or grp["closing_balance"] != 0
        if norm_balance_scope == "with_turnover" and not has_turnover:
            continue
        if norm_balance_scope == "with_balance" and not (has_turnover or has_balance):
            continue
        if is_filtered_view and not has_turnover:
            continue

        op = grp["opening_balance"]
        cl = grp["closing_balance"]
        op_d, op_c = _split_debit_credit(op)
        cl_d, cl_c = _split_debit_credit(cl)
        abn = False if is_filtered_view else _is_abnormal_balance(cl, grp["normal_balance"])
        if abn:
            abnormal_group_count += 1

        entry: Dict[str, Any] = {
            "group_key": grp["group_key"],
            "account_id": grp["account_id"],
            "account_code": grp["account_code"],
            "account_name": grp["account_name"],
            "account_level": grp["account_level"],
            "account_type": grp["account_type"],
            "normal_balance": grp["normal_balance"],
            "general_account_id": grp["general_account_id"],
            "general_account_code": grp["general_account_code"],
            "general_account_name": grp["general_account_name"],
            "opening_balance": float(op),
            "opening_balance_type": _balance_type(op),
            "opening_debit": float(op_d),
            "opening_credit": float(op_c),
            "total_debit": float(grp["total_debit"]),
            "total_credit": float(grp["total_credit"]),
            "net_movement": float(grp["total_debit"] - grp["total_credit"]),
            "closing_balance": float(cl),
            "closing_balance_type": _balance_type(cl),
            "closing_debit": float(cl_d),
            "closing_credit": float(cl_c),
            "abnormal_balance": abn,
            "had_intra_period_abnormal": False if is_filtered_view else bool(grp["had_intra_period_abnormal"]),
            "row_count": grp["row_count"],
            "document_count": len(grp["doc_ids"]),
        }
        if effective_include_group_items:
            entry["items"] = grp["items"]
        groups_all.append(entry)

    # صفحه‌بندی واقعی groups
    total_groups = len(groups_all)
    if disable_group_pagination or (group_by_general and include_group_items is None):
        groups_out = groups_all
        eff_group_page = 1
        eff_group_per_page = max(1, total_groups)
        total_group_pages = 1
    else:
        eff_group_per_page = max(1, min(500, int(group_per_page or 50)))
        eff_group_page = max(1, int(group_page or 1))
        total_group_pages = max(1, (total_groups + eff_group_per_page - 1) // eff_group_per_page)
        g_start = (eff_group_page - 1) * eff_group_per_page
        groups_out = groups_all[g_start : g_start + eff_group_per_page]

    # در نمای فیلترشده، جمع‌های دوره همان جمع نتایج فیلترشده هستند (و true_opening برای شفافیت حفظ می‌شود)
    summary_debit = filtered_debit if is_filtered_view else true_period_debit
    summary_credit = filtered_credit if is_filtered_view else true_period_credit

    return {
        "items": paginated_items,
        "groups": groups_out,
        "summary": {
            "review_level": norm_review_level,
            "opening_balance": float(effective_opening),
            "opening_balance_type": _balance_type(effective_opening),
            "opening_debit": float(opening_debit_eff),
            "opening_credit": float(opening_credit_eff),
            "true_opening_balance": float(opening_balance_true),
            "true_opening_balance_type": opening_balance_type_true,
            "total_debit": float(summary_debit),
            "total_credit": float(summary_credit),
            "net_movement": float(summary_debit - summary_credit),
            "closing_balance": float(closing_balance_true),
            "closing_balance_type": _balance_type(closing_balance_true),
            "closing_debit": float(closing_debit_true),
            "closing_credit": float(closing_credit_true),
            "balance_valid": balance_valid,
            "balance_applicable": balance_applicable,
            "balance_diff": float(balance_diff),
            "is_filtered_view": is_filtered_view,
            "filtered_total_debit": float(filtered_debit),
            "filtered_total_credit": float(filtered_credit),
            "filtered_net": float(filtered_debit - filtered_credit),
            "amounts_in_base": use_base_amounts,
            "base_currency_code": base_currency_meta.get("code") or "",
            "base_currency_symbol": base_currency_meta.get("symbol") or base_currency_meta.get("code") or "ریال",
            "base_currency_decimal_places": int(base_currency_meta.get("decimal_places", 0)),
            "document_count": len(filtered_doc_ids) if is_filtered_view else len(true_doc_ids),
            "line_count": len(filtered_items),
            "account_count": len(filtered_account_ids) if is_filtered_view else len(groups_all),
            "abnormal_group_count": abnormal_group_count,
        },
        "page_summary": page_summary,
        "pagination": {
            "total": total,
            "page": current_page,
            "per_page": total if disable_pagination else max(1, take),
            "total_pages": total_pages,
            "has_next": current_page < total_pages,
            "has_prev": current_page > 1,
        },
        "group_pagination": {
            "total": total_groups,
            "page": eff_group_page,
            "per_page": eff_group_per_page,
            "total_pages": total_group_pages,
            "has_next": eff_group_page < total_group_pages,
            "has_prev": eff_group_page > 1,
        },
        "filters_meta": filters_meta,
    }
