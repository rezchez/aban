from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple
from datetime import date
from decimal import Decimal

from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, func

from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from adapters.db.models.account import Account
from adapters.db.models.fiscal_year import FiscalYear
from adapters.db.models.person import Person
from adapters.db.models.bank_account import BankAccount
from adapters.db.models.cash_register import CashRegister
from adapters.db.models.petty_cash import PettyCash
from adapters.db.models.product import Product
from adapters.db.models.currency import Currency
from app.services.account_hierarchy import (
    collect_descendant_account_ids,
    compute_branch_max_depths,
    resolve_account_levels,
)


def _parse_iso_date(dt: str | date) -> date:
    if isinstance(dt, date):
        return dt
    if isinstance(dt, str):
        return date.fromisoformat(dt.split("T")[0])
    raise ValueError(f"Invalid date format: {dt}")


def _balance_type(amount: Decimal | float) -> str:
    if amount > 0:
        return "debit"
    if amount < 0:
        return "credit"
    return "balanced"


def _get_document_type_name(doc_type: str | None) -> str:
    """تبدیل نوع سند به نام فارسی."""
    if not doc_type:
        return ""

    mapping = {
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
        "manual": "سند دستی",
        "manual_document": "سند دستی",
        "check_endorse": "پاسخگویی چک",
        "check_clear": "وصول چک",
        "check_pay": "پرداخت چک",
        "check_return": "برگشت چک",
        "check_bounce": "برگشت خوردن چک",
        "check_deposit": "واریز به حساب",
        "check_delete": "حذف چک",
    }
    return mapping.get(doc_type, doc_type)


def _empty_result(take: int, use_base_amounts: bool = True) -> Dict[str, Any]:
    return {
        "items": [],
        "groups": [],
        "summary": {
            "opening_balance": 0.0,
            "opening_balance_type": "balanced",
            "total_debit": 0.0,
            "total_credit": 0.0,
            "closing_balance": 0.0,
            "closing_balance_type": "balanced",
            "balance_valid": True,
            "balance_diff": 0.0,
            "amounts_in_base": use_base_amounts,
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
            "per_page": take,
            "total_pages": 1,
            "has_next": False,
            "has_prev": False,
        },
    }


def _build_accounts_map(
    db: Session,
    business_id: int,
) -> Dict[int, Dict[str, Any]]:
    all_accounts = db.query(Account).filter(
        (Account.business_id == None) | (Account.business_id == business_id)  # noqa: E711
    ).all()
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


def _matches_search(item: Dict[str, Any], needle: str) -> bool:
    if not needle:
        return True
    haystack = " ".join(
        str(item.get(k) or "")
        for k in (
            "document_code",
            "document_type_name",
            "description",
            "account_code",
            "account_name",
            "general_account_code",
            "general_account_name",
            "subsidiary_account_code",
            "subsidiary_account_name",
            "detail_account_code",
            "detail_account_name",
            "counterpart_name",
            "counterpart_code",
            "person_name",
        )
    ).lower()
    return needle in haystack


def get_general_ledger_report(
    db: Session,
    business_id: int,
    account_ids: Optional[List[int]] = None,
    all_accounts: bool = False,
    fiscal_year_id: Optional[int] = None,
    currency_id: Optional[int] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    person_id: Optional[int] = None,
    project_id: Optional[int] = None,
    document_type: Optional[str] = None,
    search: Optional[str] = None,
    include_proforma: bool = False,
    include_descendants: bool = True,
    separate_opening_entry: bool = True,
    group_by_general: bool = False,
    skip: int = 0,
    take: int = 50,
    disable_pagination: bool = False,
) -> Dict[str, Any]:
    """
    گزارش دفتر کل استاندارد ایران (حساب کل / معین / تفصیلی)

    ویژگی‌ها:
    - بدون دوباره‌شماری سند تراز افتتاحیه
    - بسط خودکار زیرمجموعه‌های حساب کل (معین و تفصیلی)
    - اعمال یکسان فیلترهای سال مالی، ارز، شخص، پروژه و پیش‌نویس روی مانده ابتدای دوره
    - محاسبه مانده لحظه‌ای مستقل به تفکیک هر حساب کل
    - پشتیبانی از فیلتر نوع سند و جستجوی متنی
    - بازگرداندن page_summary (منقول از قبل، جمع صفحه، منقول به صفحه بعد) و balance_valid
    """
    use_base_amounts = currency_id is None
    if not all_accounts and not account_ids:
        return _empty_result(take, use_base_amounts)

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

    # بازیابی سال مالی و بازه پیش‌فرض
    fiscal_year = None
    try:
        if fiscal_year_id:
            fiscal_year = db.query(FiscalYear).filter(
                FiscalYear.id == fiscal_year_id,
                FiscalYear.business_id == business_id,
            ).first()
        else:
            fiscal_year = db.query(FiscalYear).filter(
                and_(
                    FiscalYear.business_id == business_id,
                    FiscalYear.is_last == True,  # noqa: E712
                )
            ).first()
            if fiscal_year:
                fiscal_year_id = fiscal_year.id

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

    # نقشه کامل حساب‌ها برای استخراج سلسله‌مراتب کل / معین / تفصیلی
    accounts_map = _build_accounts_map(db, business_id)
    branch_max_depths = compute_branch_max_depths(accounts_map)

    if all_accounts:
        target_account_ids: Optional[List[int]] = None
    else:
        raw_ids = [int(aid) for aid in (account_ids or []) if aid is not None]
        if not raw_ids:
            return _empty_result(take, use_base_amounts)
        if include_descendants:
            target_account_ids = collect_descendant_account_ids(raw_ids, accounts_map)
        else:
            target_account_ids = sorted(set(raw_ids))

        # فقط اگر هیچ‌یک از شناسه‌ها در جدول حساب‌های این کسب‌وکار نبودند، خالی برگردان
        if not any(aid in accounts_map for aid in target_account_ids):
            return _empty_result(take, use_base_amounts)

    # ستون‌های مبلغ برای جمع‌زدن (پایه یا ارز سند)
    debit_expr = func.coalesce(DocumentLine.debit_base, DocumentLine.debit) if use_base_amounts else DocumentLine.debit
    credit_expr = func.coalesce(DocumentLine.credit_base, DocumentLine.credit) if use_base_amounts else DocumentLine.credit

    # ------------------------------------------------------------------
    # ۱) محاسبه دقیق مانده ابتدای دوره بدون دوباره‌شماری تراز افتتاحیه
    # ------------------------------------------------------------------
    opening_filters = [
        Document.business_id == business_id,
        DocumentLine.account_id.isnot(None),
    ]
    if target_account_ids is not None:
        opening_filters.append(DocumentLine.account_id.in_(target_account_ids))
    if not include_proforma:
        opening_filters.append(Document.is_proforma == False)  # noqa: E712
    if fiscal_year_id:
        opening_filters.append(Document.fiscal_year_id == fiscal_year_id)
    if currency_id is not None:
        opening_filters.append(Document.currency_id == currency_id)
    if person_id is not None:
        opening_filters.append(DocumentLine.person_id == person_id)
    if project_id is not None:
        opening_filters.append(Document.project_id == project_id)

    if separate_opening_entry:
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

    opening_by_general: Dict[int, Decimal] = {}
    opening_debit_total = Decimal(0)
    opening_credit_total = Decimal(0)

    for row in opening_rows:
        acc_id = int(row.account_id)
        deb = Decimal(str(row.total_debit or 0))
        cred = Decimal(str(row.total_credit or 0))
        opening_debit_total += deb
        opening_credit_total += cred
        levels = resolve_account_levels(acc_id, accounts_map, branch_max_depths)
        gen_id = int(levels["general_account_id"] or acc_id)
        opening_by_general[gen_id] = opening_by_general.get(gen_id, Decimal(0)) + (deb - cred)

    opening_balance = opening_debit_total - opening_credit_total
    opening_balance_type = _balance_type(opening_balance)

    # ------------------------------------------------------------------
    # ۲) کوئری خطوط گردش طی دوره (بدون هم‌پوشانی با مانده ابتدای دوره)
    # ------------------------------------------------------------------
    line_filters = [
        Document.business_id == business_id,
        DocumentLine.account_id.isnot(None),
        Document.document_date >= date_from_obj,
        Document.document_date <= date_to_obj,
    ]
    if target_account_ids is not None:
        line_filters.append(DocumentLine.account_id.in_(target_account_ids))
    if not include_proforma:
        line_filters.append(Document.is_proforma == False)  # noqa: E712
    if fiscal_year_id:
        line_filters.append(Document.fiscal_year_id == fiscal_year_id)
    if currency_id is not None:
        line_filters.append(Document.currency_id == currency_id)
    if person_id is not None:
        line_filters.append(DocumentLine.person_id == person_id)
    if project_id is not None:
        line_filters.append(Document.project_id == project_id)
    if document_type:
        line_filters.append(Document.document_type == document_type)
    if separate_opening_entry:
        line_filters.append(
            ~and_(
                Document.document_date == date_from_obj,
                Document.document_type == "opening_balance",
            )
        )

    all_lines: List[Tuple[DocumentLine, Document]] = (
        db.query(DocumentLine, Document)
        .join(Document, DocumentLine.document_id == Document.id)
        .filter(and_(*line_filters))
        .order_by(
            Document.document_date.asc(),
            Document.code.asc(),
            Document.id.asc(),
            DocumentLine.id.asc(),
        )
        .all()
    )

    # بارگذاری طرف‌حساب‌ها
    person_ids = list({line.person_id for line, _ in all_lines if line.person_id is not None})
    bank_account_ids = list({line.bank_account_id for line, _ in all_lines if line.bank_account_id is not None})
    cash_register_ids = list({line.cash_register_id for line, _ in all_lines if line.cash_register_id is not None})
    petty_cash_ids = list({line.petty_cash_id for line, _ in all_lines if line.petty_cash_id is not None})
    product_ids = list({line.product_id for line, _ in all_lines if line.product_id is not None})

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

    currency_ids = {int(doc.currency_id) for _, doc in all_lines if doc.currency_id}
    currencies_map: Dict[int, Dict[str, Any]] = {}
    if currency_ids:
        for cur in db.query(Currency).filter(Currency.id.in_(list(currency_ids))).all():
            currencies_map[int(cur.id)] = {
                "code": cur.code or "",
                "symbol": cur.symbol or cur.code or "",
                "decimal_places": int(getattr(cur, "decimal_places", None) or 0),
            }

    # ------------------------------------------------------------------
    # ۳) ساخت آیتم‌ها با سلسله‌مراتب کل/معین/تفصیلی و مانده لحظه‌ای مستقل
    # ------------------------------------------------------------------
    items: List[Dict[str, Any]] = []
    running_balance = opening_balance
    running_by_general: Dict[int, Decimal] = dict(opening_by_general)
    total_debit = Decimal(0)
    total_credit = Decimal(0)
    search_needle = (search or "").strip().lower()

    # آمار به تفکیک حساب کل
    group_stats: Dict[int, Dict[str, Any]] = {}

    def _ensure_group(gen_id: int, levels: Dict[str, Any]) -> Dict[str, Any]:
        if gen_id not in group_stats:
            op = opening_by_general.get(gen_id, Decimal(0))
            group_stats[gen_id] = {
                "general_account_id": gen_id,
                "general_account_code": levels.get("general_account_code") or "",
                "general_account_name": levels.get("general_account_name") or "",
                "opening_balance": op,
                "total_debit": Decimal(0),
                "total_credit": Decimal(0),
                "closing_balance": op,
                "row_count": 0,
                "items": [],
            }
        return group_stats[gen_id]

    # حساب‌هایی که مانده ابتدای دوره دارند حتی بدون گردش دوره
    for gen_id, op_bal in opening_by_general.items():
        if op_bal != 0:
            levels = resolve_account_levels(gen_id, accounts_map, branch_max_depths)
            _ensure_group(gen_id, levels)

    for line, doc in all_lines:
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

        acc_info = accounts_map.get(line.account_id)
        levels = resolve_account_levels(line.account_id, accounts_map, branch_max_depths)
        gen_id = int(levels["general_account_id"] or line.account_id)

        counterpart_name = ""
        counterpart_code = ""
        if line.person_id and line.person_id in persons_map:
            person = persons_map[line.person_id]
            counterpart_name = person["name"]
            counterpart_code = str(person["code"] or "")
        elif line.bank_account_id and line.bank_account_id in bank_accounts_map:
            ba = bank_accounts_map[line.bank_account_id]
            counterpart_name = ba["name"]
            counterpart_code = str(ba["code"] or "")
        elif line.cash_register_id and line.cash_register_id in cash_registers_map:
            cr = cash_registers_map[line.cash_register_id]
            counterpart_name = cr["name"]
            counterpart_code = str(cr["code"] or "")
        elif line.petty_cash_id and line.petty_cash_id in petty_cash_map:
            pc = petty_cash_map[line.petty_cash_id]
            counterpart_name = pc["name"]
            counterpart_code = str(pc["code"] or "")
        elif line.product_id and line.product_id in products_map:
            product = products_map[line.product_id]
            counterpart_name = product["name"]
            counterpart_code = str(product["code"] or "")

        document_type_name = _get_document_type_name(doc.document_type)
        cur_meta = currencies_map.get(int(doc.currency_id), {}) if doc.currency_id else {}

        item_preview = {
            "document_id": doc.id,
            "document_code": doc.code or "",
            "document_date": doc.document_date.isoformat() if doc.document_date else None,
            "document_type": doc.document_type or "",
            "document_type_name": document_type_name,
            "account_id": line.account_id,
            "account_code": acc_info["code"] if acc_info else "",
            "account_name": acc_info["name"] if acc_info else "",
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
            "person_name": counterpart_name if line.person_id else "",
            "person_code": counterpart_code if line.person_id else "",
            "counterpart_name": counterpart_name,
            "counterpart_code": counterpart_code,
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
            "amounts_in_base": use_base_amounts,
            "description": line.description or doc.description or "",
        }

        if search_needle and not _matches_search(item_preview, search_needle):
            continue

        running_balance = running_balance + debit - credit
        total_debit += debit
        total_credit += credit

        gen_running = running_by_general.get(gen_id, Decimal(0)) + debit - credit
        running_by_general[gen_id] = gen_running

        item_preview["balance"] = float(running_balance)
        item_preview["balance_type"] = _balance_type(running_balance)
        item_preview["account_balance"] = float(gen_running)
        item_preview["account_balance_type"] = _balance_type(gen_running)

        items.append(item_preview)

        grp = _ensure_group(gen_id, levels)
        grp["total_debit"] += debit
        grp["total_credit"] += credit
        grp["closing_balance"] = gen_running
        grp["row_count"] += 1
        if group_by_general:
            grp["items"].append(item_preview)

    # صفحه‌بندی
    total = len(items)
    if disable_pagination:
        paginated_items = items
        current_page = 1
        total_pages = 1
        page_start = 0
    else:
        safe_take = max(1, take)
        safe_skip = max(0, skip)
        current_page = (safe_skip // safe_take) + 1
        total_pages = max(1, (total + safe_take - 1) // safe_take)
        paginated_items = items[safe_skip:safe_skip + safe_take]
        page_start = safe_skip

    # خلاصه صفحه جاری (منقول از قبل / جمع صفحه / منقول به صفحه بعد)
    if page_start == 0:
        brought_forward = opening_balance
    elif page_start <= len(items):
        brought_forward = Decimal(str(items[page_start - 1]["balance"]))
    else:
        brought_forward = running_balance

    page_debit = sum((Decimal(str(it["debit"])) for it in paginated_items), Decimal(0))
    page_credit = sum((Decimal(str(it["credit"])) for it in paginated_items), Decimal(0))
    carried_forward = brought_forward + page_debit - page_credit

    # مانده انتهای دوره و وضعیت تراز
    closing_balance = opening_balance + total_debit - total_credit
    balance_diff = total_debit - total_credit
    balance_valid = abs(balance_diff) < Decimal("0.01")

    # ساخت لیست گروه‌ها مرتب‌شده بر اساس کد حساب کل
    groups_out: List[Dict[str, Any]] = []
    for grp in sorted(group_stats.values(), key=lambda g: (g["general_account_code"] or g["general_account_name"])):
        op = grp["opening_balance"]
        cl = grp["closing_balance"]
        entry: Dict[str, Any] = {
            "general_account_id": grp["general_account_id"],
            "general_account_code": grp["general_account_code"],
            "general_account_name": grp["general_account_name"],
            "opening_balance": float(op),
            "opening_balance_type": _balance_type(op),
            "total_debit": float(grp["total_debit"]),
            "total_credit": float(grp["total_credit"]),
            "closing_balance": float(cl),
            "closing_balance_type": _balance_type(cl),
            "row_count": grp["row_count"],
        }
        if group_by_general:
            entry["items"] = grp["items"]
        groups_out.append(entry)

    return {
        "items": paginated_items,
        "groups": groups_out,
        "summary": {
            "opening_balance": float(opening_balance),
            "opening_balance_type": opening_balance_type,
            "total_debit": float(total_debit),
            "total_credit": float(total_credit),
            "closing_balance": float(closing_balance),
            "closing_balance_type": _balance_type(closing_balance),
            "balance_valid": balance_valid,
            "balance_diff": float(balance_diff),
            "amounts_in_base": use_base_amounts,
        },
        "page_summary": {
            "brought_forward_balance": float(brought_forward),
            "brought_forward_balance_type": _balance_type(brought_forward),
            "page_debit": float(page_debit),
            "page_credit": float(page_credit),
            "carried_forward_balance": float(carried_forward),
            "carried_forward_balance_type": _balance_type(carried_forward),
        },
        "pagination": {
            "total": total,
            "page": current_page,
            "per_page": total if disable_pagination else max(1, take),
            "total_pages": total_pages,
            "has_next": current_page < total_pages,
            "has_prev": current_page > 1,
        },
    }
