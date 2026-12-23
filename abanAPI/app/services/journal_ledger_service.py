from __future__ import annotations

from typing import Any, Dict, List, Optional
from datetime import date
from decimal import Decimal

from sqlalchemy.orm import Session
from sqlalchemy import and_, func

from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from adapters.db.models.account import Account
from adapters.db.models.fiscal_year import FiscalYear
from adapters.db.models.person import Person
from adapters.db.models.currency import Currency
from app.services.opening_balance_service import _ensure_fiscal_year
from app.services.account_hierarchy import (
    compute_branch_max_depths as _compute_branch_max_depths,
    find_detail_account as _find_detail_account,
    find_general_account as _find_general_account,
    find_subsidiary_account as _find_subsidiary_account,
    get_ancestor_chain as _get_ancestor_chain,
    get_group_offset as _get_group_offset,
)


def _parse_iso_date(dt: str | date) -> date:
    if isinstance(dt, date):
        return dt
    if isinstance(dt, str):
        return date.fromisoformat(dt.split('T')[0])
    raise ValueError(f"Invalid date format: {dt}")


def _get_document_type_name(doc_type: str | None) -> str:
    """تبدیل نوع سند به نام فارسی"""
    if not doc_type:
        return ''
    
    mapping = {
        'invoice_sales': 'فاکتور فروش',
        'invoice_sales_return': 'برگشت از فروش',
        'invoice_purchase': 'فاکتور خرید',
        'invoice_purchase_return': 'برگشت از خرید',
        'invoice_production': 'فاکتور تولید',
        'invoice_direct_consumption': 'مصرف مستقیم',
        'invoice_waste': 'ضایعات',
        'receipt': 'دریافت',
        'payment': 'پرداخت',
        'transfer': 'انتقال',
        'expense': 'هزینه',
        'income': 'درآمد',
        'expense_income': 'درآمد/هزینه',
        'opening_balance': 'تراز افتتاحیه',
        'manual': 'سند دستی',
        'manual_document': 'سند دستی',
        'check_endorse': 'واگذاری چک',
        'check_clear': 'وصول چک',
        'check_pay': 'پرداخت چک',
        'check_return': 'برگشت چک',
        'check_bounce': 'برگشت خوردن چک',
        'check_deposit': 'واریز به حساب',
        'check_delete': 'حذف چک',
    }
    return mapping.get(doc_type, doc_type)


def _period_key_for_group_by(doc_date: Any, group_by: str) -> tuple[str, str, date | None]:
    """محاسبه کلید دوره زمانی برای تجمیع اسناد (روزانه، ماهانه، فصلی)."""
    if doc_date is None:
        return ("unknown", "نامشخص", None)
    d = _parse_iso_date(doc_date) if not isinstance(doc_date, date) else doc_date
    try:
        import jdatetime
        jd = jdatetime.date.fromgregorian(date=d)
        if group_by == "daily":
            label = f"{jd.year:04d}/{jd.month:02d}/{jd.day:02d}"
            return (label, f"تجمیع روزانه {label}", d)
        if group_by == "monthly":
            label = f"{jd.year:04d}/{jd.month:02d}"
            return (label, f"تجمیع ماهانه {label}", d)
        if group_by == "quarterly":
            quarter = ((jd.month - 1) // 3) + 1
            label = f"{jd.year:04d}-Q{quarter}"
            return (label, f"تجمیع سه‌ماهه {quarter} سال {jd.year}", d)
    except Exception:
        pass
    if group_by == "daily":
        label = d.isoformat()
        return (label, f"تجمیع روزانه {label}", d)
    if group_by == "monthly":
        label = f"{d.year:04d}-{d.month:02d}"
        return (label, f"تجمیع ماهانه {label}", d)
    if group_by == "quarterly":
        quarter = ((d.month - 1) // 3) + 1
        label = f"{d.year:04d}-Q{quarter}"
        return (label, f"تجمیع سه‌ماهه {quarter} سال {d.year}", d)
    return (d.isoformat(), d.isoformat(), d)


def _aggregate_journal_items(items: List[Dict[str, Any]], group_by: str) -> List[Dict[str, Any]]:
    """تجمیع سطرهای دفتر روزنامه در بازه‌های روزانه، ماهانه یا سه‌ماهه (مشابه حسابفا)."""
    mode = (group_by or "none").strip().lower()
    if mode not in ("daily", "monthly", "quarterly"):
        return items

    buckets: Dict[tuple, Dict[str, Any]] = {}
    for item in items:
        debit = Decimal(str(item.get("debit_amount") or 0))
        credit = Decimal(str(item.get("credit_amount") or 0))
        if debit == 0 and credit == 0:
            continue
        period_code, period_label, period_date = _period_key_for_group_by(item.get("document_date"), mode)
        side = "D" if debit > 0 else "C"
        gen_code = item.get("general_account_code") or ""
        sub_code = item.get("subsidiary_account_code") or ""
        key = (period_code, gen_code, sub_code, side)
        if key not in buckets:
            acc_id = item.get("debit_account_id") if side == "D" else item.get("credit_account_id")
            acc_code = item.get("debit_account_code") if side == "D" else item.get("credit_account_code")
            acc_name = item.get("debit_account_name") if side == "D" else item.get("credit_account_name")
            buckets[key] = {
                "document_id": None,
                "document_code": f"AGG-{period_code}",
                "document_date": period_date,
                "document_type": f"aggregated_{mode}",
                "document_type_name": "سند تجمیعی",
                "description": period_label,
                "general_account_code": item.get("general_account_code"),
                "general_account_name": item.get("general_account_name"),
                "subsidiary_account_code": item.get("subsidiary_account_code"),
                "subsidiary_account_name": item.get("subsidiary_account_name"),
                "detail_account_code": None,
                "detail_account_name": None,
                "debit_account_id": acc_id if side == "D" else None,
                "debit_account_code": acc_code if side == "D" else None,
                "debit_account_name": acc_name if side == "D" else None,
                "debit_amount": Decimal(0),
                "credit_account_id": acc_id if side == "C" else None,
                "credit_account_code": acc_code if side == "C" else None,
                "credit_account_name": acc_name if side == "C" else None,
                "credit_amount": Decimal(0),
                "native_debit_amount": Decimal(0),
                "native_credit_amount": Decimal(0),
                "document_currency_id": item.get("document_currency_id"),
                "document_currency_code": item.get("document_currency_code"),
                "document_currency_symbol": item.get("document_currency_symbol"),
                "document_currency_decimal_places": item.get("document_currency_decimal_places", 0),
                "amounts_in_base": item.get("amounts_in_base", True),
                "person_id": None,
                "person_name": None,
                "person_code": None,
            }
        bucket = buckets[key]
        bucket["debit_amount"] += debit
        bucket["credit_amount"] += credit
        bucket["native_debit_amount"] += Decimal(str(item.get("native_debit_amount") or 0))
        bucket["native_credit_amount"] += Decimal(str(item.get("native_credit_amount") or 0))

    sorted_keys = sorted(buckets.keys(), key=lambda k: (k[0], 0 if k[3] == "D" else 1, k[1], k[2]))
    result: List[Dict[str, Any]] = []
    for k in sorted_keys:
        row = buckets[k]
        row["debit_amount"] = float(row["debit_amount"])
        row["credit_amount"] = float(row["credit_amount"])
        row["native_debit_amount"] = float(row["native_debit_amount"])
        row["native_credit_amount"] = float(row["native_credit_amount"])
        result.append(row)
    return result


def get_journal_ledger_report(
    db: Session,
    business_id: int,
    fiscal_year_id: Optional[int] = None,
    currency_id: Optional[int] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    document_type: Optional[str] = None,
    project_id: Optional[int] = None,  # 🆕 فیلتر پروژه
    include_proforma: bool = False,
    skip: int = 0,
    take: int = 50,
    disable_pagination: bool = False,
    use_base_for_all: bool = False,
    group_by: str = "none",
) -> Dict[str, Any]:
    """
    گزارش دفتر روزنامه
    
    این گزارش تمام تراکنش‌های مالی را به ترتیب تاریخ نمایش می‌دهد:
    - لیست تمام DocumentLine ها مرتب شده بر اساس تاریخ
    - برای هر خط: حساب بدهکار و بستانکار با مبالغ
    - بررسی تراز (جمع بدهکارها باید برابر جمع بستانکارها باشد)
    
    Args:
        db: نشست پایگاه داده
        business_id: شناسه کسب‌وکار
        fiscal_year_id: شناسه سال مالی (اختیاری)
        currency_id: شناسه ارز (اختیاری)
        date_from: از تاریخ (اختیاری، فرمت YYYY-MM-DD)
        date_to: تا تاریخ (اختیاری، فرمت YYYY-MM-DD)
        document_type: نوع سند برای فیلتر (اختیاری)
        include_proforma: شامل اسناد پیش‌نویس (پیش‌فرض: False)
        skip: تعداد رکوردهای رد شده برای pagination
        take: تعداد رکوردهای برگشتی
        disable_pagination: بازگرداندن تمام سطرها بدون صفحه‌بندی (برای export)
    
    Returns:
        dict: {
            'items': لیست تراکنش‌ها با حساب بدهکار و بستانکار,
            'summary': خلاصه آمار (جمع بدهکار/بستانکار، وضعیت تراز),
            'pagination': اطلاعات pagination
        }
    """
    fy_id, fy_start_date, _fy_end = _ensure_fiscal_year(db, business_id, fiscal_year_id)
    
    # تبدیل تاریخ‌ها
    date_from_obj = None
    date_to_obj = None
    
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
    
    # اگر تاریخ‌ها مشخص نشده‌اند، از سال مالی استفاده کن
    if date_from_obj is None:
        date_from_obj = fy_start_date
    if date_to_obj is None:
        fiscal_year = db.query(FiscalYear).filter(FiscalYear.id == fy_id).first()
        date_to_obj = fiscal_year.end_date if fiscal_year and fiscal_year.end_date else date.today()
    
    # Query خطوط DocumentLine در بازه تاریخ
    lines_query = db.query(
        DocumentLine,
        Document,
    ).join(
        Document, DocumentLine.document_id == Document.id
    ).filter(
        and_(
            Document.business_id == business_id,
            DocumentLine.account_id.isnot(None),
            Document.document_date >= date_from_obj,
            Document.document_date <= date_to_obj,
        )
    )
    
    if not include_proforma:
        lines_query = lines_query.filter(Document.is_proforma == False)
    
    if fiscal_year_id:
        lines_query = lines_query.filter(Document.fiscal_year_id == fy_id)
    
    if currency_id and not use_base_for_all:
        lines_query = lines_query.filter(Document.currency_id == currency_id)
    
    if document_type:
        lines_query = lines_query.filter(Document.document_type == document_type)
    
    # 🆕 فیلتر پروژه
    if project_id:
        lines_query = lines_query.filter(Document.project_id == project_id)
    
    # محاسبه تعداد کل و جمع‌های بدهکار/بستانکار در SQL (بدون بارگذاری کل خطوط در حافظه)
    use_base_amounts = True if use_base_for_all else (currency_id is None)
    if use_base_amounts:
        debit_expr = func.coalesce(DocumentLine.debit_base, DocumentLine.debit, 0)
        credit_expr = func.coalesce(DocumentLine.credit_base, DocumentLine.credit, 0)
    else:
        debit_expr = func.coalesce(DocumentLine.debit, 0)
        credit_expr = func.coalesce(DocumentLine.credit, 0)

    totals_row = lines_query.with_entities(
        func.count(DocumentLine.id),
        func.coalesce(func.sum(debit_expr), 0),
        func.coalesce(func.sum(credit_expr), 0),
    ).one()
    total = int(totals_row[0] or 0)
    total_debit = Decimal(str(totals_row[1] or 0))
    total_credit = Decimal(str(totals_row[2] or 0))

    # مرتب‌سازی استاندارد دفتر روزنامه: تاریخ، کد/شناسه سند، ابتدا بدهکار سپس بستانکار، شناسه خط
    from sqlalchemy import case
    lines_query = lines_query.order_by(
        Document.document_date.asc(),
        Document.code.asc(),
        Document.id.asc(),
        case((DocumentLine.debit > 0, 0), else_=1).asc(),
        DocumentLine.id.asc()
    )

    normalized_group_by = (group_by or "none").strip().lower()
    is_aggregated = normalized_group_by in ("daily", "monthly", "quarterly")

    if disable_pagination or is_aggregated:
        all_lines = lines_query.all()
        current_page = 1
        total_pages = 1
        brought_forward_debit = Decimal(0)
        brought_forward_credit = Decimal(0)
    else:
        current_page = (skip // take) + 1 if take > 0 else 1
        total_pages = (total + take - 1) // take if take > 0 else 1
        if skip > 0:
            prev_subq = lines_query.with_entities(
                debit_expr.label("d"),
                credit_expr.label("c"),
            ).limit(skip).subquery()
            prev_row = db.query(
                func.coalesce(func.sum(prev_subq.c.d), 0),
                func.coalesce(func.sum(prev_subq.c.c), 0),
            ).one()
            brought_forward_debit = Decimal(str(prev_row[0] or 0))
            brought_forward_credit = Decimal(str(prev_row[1] or 0))
        else:
            brought_forward_debit = Decimal(0)
            brought_forward_credit = Decimal(0)
        all_lines = lines_query.offset(skip).limit(take).all()
    
    # استخراج شناسه‌های حساب و شخص
    account_ids = list(set(
        line.account_id for line, doc in all_lines
        if line.account_id is not None
    ))
    person_ids = list(set(
        line.person_id for line, doc in all_lines
        if line.person_id is not None
    ))
    
    # دریافت تمام حساب‌های کسب‌وکار (برای پیدا کردن حساب کل و معین)
    all_accounts = db.query(Account).filter(
        (Account.business_id == None) | (Account.business_id == business_id)  # noqa: E711
    ).all()
    
    # ساخت دیکشنری کامل از حساب‌ها با parent_id
    accounts_full_map = {}
    for acc in all_accounts:
        accounts_full_map[acc.id] = {
            'id': acc.id,
            'code': acc.code,
            'name': acc.name,
            'parent_id': acc.parent_id,
        }
    branch_max_depths = _compute_branch_max_depths(accounts_full_map)
    
    # ساخت دیکشنری حساب‌های استفاده شده از accounts_full_map (بدون کوئری تکراری)
    accounts_map = {
        aid: {
            'id': accounts_full_map[aid]['id'],
            'code': accounts_full_map[aid]['code'],
            'name': accounts_full_map[aid]['name'],
        }
        for aid in account_ids
        if aid in accounts_full_map
    }
    
    # دریافت اطلاعات اشخاص
    persons_map = {}
    if person_ids:
        persons = db.query(Person).filter(Person.id.in_(person_ids)).all()
        for person in persons:
            persons_map[person.id] = {
                'id': person.id,
                'code': person.code,
                'name': person.alias_name or person.name or '',
            }
    
    # نقشه کد/نماد ارز اسناد (برای نمایش مبلغ اصلی کنار معادل پایه)
    currency_ids = {int(doc.currency_id) for _, doc in all_lines if doc.currency_id}
    currencies_map: Dict[int, Dict[str, Any]] = {}
    if currency_ids:
        for cur in db.query(Currency).filter(Currency.id.in_(list(currency_ids))).all():
            currencies_map[int(cur.id)] = {
                'id': int(cur.id),
                'code': cur.code or '',
                'symbol': cur.symbol or cur.code or '',
                'title': cur.title or cur.code or '',
                'decimal_places': int(getattr(cur, 'decimal_places', None) or 0),
            }

    # ساخت آیتم‌ها
    items = []
    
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
        
        # تعیین حساب بدهکار و بستانکار
        debit_account = None
        credit_account = None
        
        if debit > 0 and line.account_id:
            acc = accounts_map.get(line.account_id)
            if acc:
                debit_account = {
                    'id': acc['id'],
                    'code': acc['code'],
                    'name': acc['name'],
                }
        
        if credit > 0 and line.account_id:
            acc = accounts_map.get(line.account_id)
            if acc:
                credit_account = {
                    'id': acc['id'],
                    'code': acc['code'],
                    'name': acc['name'],
                }
        
        # اطلاعات شخص
        person_info = None
        if line.person_id and line.person_id in persons_map:
            person = persons_map[line.person_id]
            person_info = {
                'id': person['id'],
                'code': person['code'],
                'name': person['name'],
            }
        
        document_type_name = _get_document_type_name(doc.document_type)
        
        # پیدا کردن حساب کل و معین برای حساب استفاده شده در این خط
        # هر خط یک حساب دارد (بدهکار یا بستانکار)
        account_id_for_general_subsidiary = None
        if debit > 0 and line.account_id:
            account_id_for_general_subsidiary = line.account_id
        elif credit > 0 and line.account_id:
            account_id_for_general_subsidiary = line.account_id
        
        general_account = None
        subsidiary_account = None
        detail_account = None
        if account_id_for_general_subsidiary:
            general_account = _find_general_account(
                account_id_for_general_subsidiary,
                accounts_full_map,
                branch_max_depths,
            )
            subsidiary_account = _find_subsidiary_account(
                account_id_for_general_subsidiary,
                accounts_full_map,
                general_account,
                branch_max_depths,
            )
            detail_account = _find_detail_account(
                account_id_for_general_subsidiary,
                accounts_full_map,
                subsidiary_account,
                branch_max_depths,
            )
        
        items.append({
            'document_id': doc.id,
            'document_code': doc.code or '',
            'document_date': doc.document_date if doc.document_date else None,  # Keep as date object for format_datetime_fields
            'document_type': doc.document_type or '',
            'document_type_name': document_type_name,
            'description': line.description or doc.description or '',
            'general_account_code': general_account['code'] if general_account else None,
            'general_account_name': general_account['name'] if general_account else None,
            'subsidiary_account_code': subsidiary_account['code'] if subsidiary_account else None,
            'subsidiary_account_name': subsidiary_account['name'] if subsidiary_account else None,
            'detail_account_code': detail_account['code'] if detail_account else None,
            'detail_account_name': detail_account['name'] if detail_account else None,
            'debit_account_id': debit_account['id'] if debit_account else None,
            'debit_account_code': debit_account['code'] if debit_account else None,
            'debit_account_name': debit_account['name'] if debit_account else None,
            'debit_amount': float(debit),
            'credit_account_id': credit_account['id'] if credit_account else None,
            'credit_account_code': credit_account['code'] if credit_account else None,
            'credit_account_name': credit_account['name'] if credit_account else None,
            'credit_amount': float(credit),
            'native_debit_amount': float(native_debit),
            'native_credit_amount': float(native_credit),
            'document_currency_id': int(doc.currency_id) if doc.currency_id else None,
            'document_currency_code': (
                currencies_map.get(int(doc.currency_id), {}).get('code')
                if doc.currency_id else None
            ),
            'document_currency_symbol': (
                currencies_map.get(int(doc.currency_id), {}).get('symbol')
                if doc.currency_id else None
            ),
            'document_currency_decimal_places': (
                currencies_map.get(int(doc.currency_id), {}).get('decimal_places', 0)
                if doc.currency_id else 0
            ),
            'amounts_in_base': use_base_amounts,
            'person_id': person_info['id'] if person_info else None,
            'person_name': person_info['name'] if person_info else None,
            'person_code': person_info['code'] if person_info else None,
        })
    
    # تجمیع اسناد در صورت درخواست کاربر (روزانه / ماهانه / سه‌ماهه)
    if is_aggregated:
        items = _aggregate_journal_items(items, normalized_group_by)
        total = len(items)
        if disable_pagination:
            paginated_items = items
            current_page = 1
            total_pages = 1
        else:
            current_page = (skip // take) + 1 if take > 0 else 1
            total_pages = (total + take - 1) // take if take > 0 else 1
            if skip > 0:
                brought_forward_debit = sum((Decimal(str(it.get("debit_amount") or 0)) for it in items[:skip]), Decimal(0))
                brought_forward_credit = sum((Decimal(str(it.get("credit_amount") or 0)) for it in items[:skip]), Decimal(0))
            paginated_items = items[skip:skip + take]
    else:
        # Pagination قبلاً در سطح SQL اعمال شده است
        paginated_items = items

    page_debit = sum((Decimal(str(it.get("debit_amount") or 0)) for it in paginated_items), Decimal(0))
    page_credit = sum((Decimal(str(it.get("credit_amount") or 0)) for it in paginated_items), Decimal(0))
    carry_forward_debit = brought_forward_debit + page_debit
    carry_forward_credit = brought_forward_credit + page_credit
    
    # بررسی تراز (Trial Balance Check)
    balance_valid = True
    balance_diff = Decimal(0)
    tolerance = Decimal('0.01')  # تحمل خطای گرد کردن
    
    balance_diff = abs(total_debit - total_credit)
    unbalanced_documents: List[Dict[str, Any]] = []
    if balance_diff > tolerance:
        balance_valid = False
        try:
            unbal_q = (
                db.query(
                    Document.id,
                    Document.code,
                    Document.document_date,
                    Document.document_type,
                    Document.description,
                    func.coalesce(func.sum(debit_expr), 0).label("doc_debit"),
                    func.coalesce(func.sum(credit_expr), 0).label("doc_credit"),
                )
                .join(DocumentLine, DocumentLine.document_id == Document.id)
                .filter(
                    and_(
                        Document.business_id == business_id,
                        DocumentLine.account_id.isnot(None),
                        Document.document_date >= date_from_obj,
                        Document.document_date <= date_to_obj,
                    )
                )
            )
            if not include_proforma:
                unbal_q = unbal_q.filter(Document.is_proforma == False)
            if fiscal_year_id:
                unbal_q = unbal_q.filter(Document.fiscal_year_id == fy_id)
            if currency_id and not use_base_for_all:
                unbal_q = unbal_q.filter(Document.currency_id == currency_id)
            if document_type:
                unbal_q = unbal_q.filter(Document.document_type == document_type)
            if project_id:
                unbal_q = unbal_q.filter(Document.project_id == project_id)

            unbal_rows = (
                unbal_q.group_by(
                    Document.id,
                    Document.code,
                    Document.document_date,
                    Document.document_type,
                    Document.description,
                )
                .having(func.abs(func.coalesce(func.sum(debit_expr), 0) - func.coalesce(func.sum(credit_expr), 0)) > float(tolerance))
                .order_by(func.abs(func.coalesce(func.sum(debit_expr), 0) - func.coalesce(func.sum(credit_expr), 0)).desc())
                .limit(50)
                .all()
            )
            for u in unbal_rows:
                ud = Decimal(str(u.doc_debit or 0))
                uc = Decimal(str(u.doc_credit or 0))
                unbalanced_documents.append({
                    "document_id": int(u.id),
                    "document_code": u.code or "",
                    "document_date": u.document_date.isoformat() if u.document_date else None,
                    "document_type": u.document_type or "",
                    "document_type_name": _get_document_type_name(u.document_type),
                    "description": u.description or "",
                    "debit_amount": float(ud),
                    "credit_amount": float(uc),
                    "diff_amount": float(ud - uc),
                })
        except Exception:
            unbalanced_documents = []
    
    return {
        'items': paginated_items,
        'summary': {
            'total_debit': float(total_debit),
            'total_credit': float(total_credit),
            'balance_valid': balance_valid,
            'balance_diff': float(balance_diff),
            'amounts_in_base': use_base_amounts,
            'group_by': normalized_group_by,
            'brought_forward_debit': float(brought_forward_debit),
            'brought_forward_credit': float(brought_forward_credit),
            'carry_forward_debit': float(carry_forward_debit),
            'carry_forward_credit': float(carry_forward_credit),
            'unbalanced_documents': unbalanced_documents,
        },
        'pagination': {
            'total': total,
            'page': current_page,
            'per_page': take,
            'total_pages': total_pages,
            'has_next': current_page < total_pages,
            'has_prev': current_page > 1,
        }
    }

