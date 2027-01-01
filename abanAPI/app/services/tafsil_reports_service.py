from __future__ import annotations

import io
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

import jdatetime
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from sqlalchemy import and_, func, or_, cast, String
from sqlalchemy.orm import Session, aliased

from adapters.db.models.account import Account
from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from adapters.db.models.floating_tafsil import FloatingTafsil
from adapters.db.models.person import Person
from adapters.db.models.bank_account import BankAccount
from adapters.db.models.cash_register import CashRegister
from adapters.db.models.petty_cash import PettyCash
from adapters.db.models.fiscal_year import FiscalYear
from app.core.date_input import parse_user_date


def get_tafsil1_items(db: Session, business_id: int) -> List[Dict[str, Any]]:
    """
    دریافت کلیه تفضیل‌های سطح ۱ کسب‌وکار شامل:
    - اشخاص (طرف‌حساب‌ها)
    - حساب‌های بانکی
    - صندوق‌ها
    - تنخواه‌گردان‌ها
    - تفضیل‌های شناور سطح ۱ (در صورت تعریف)
    """
    items: List[Dict[str, Any]] = []

    # ۱. اشخاص
    persons = (
        db.query(Person.id, Person.code, Person.alias_name)
        .filter(Person.business_id == business_id)
        .order_by(Person.code.asc().nulls_last(), Person.alias_name.asc())
        .all()
    )
    for p in persons:
        items.append({
            "key": f"person:{p.id}",
            "id": p.id,
            "type": "person",
            "type_title": "شخص",
            "code": p.code or "",
            "name": p.alias_name or "",
        })

    # ۲. حساب‌های بانکی
    banks = (
        db.query(BankAccount.id, BankAccount.code, BankAccount.name)
        .filter(BankAccount.business_id == business_id)
        .order_by(BankAccount.code.asc().nulls_last(), BankAccount.name.asc())
        .all()
    )
    for b in banks:
        items.append({
            "key": f"bank:{b.id}",
            "id": b.id,
            "type": "bank",
            "type_title": "بانک",
            "code": b.code or "",
            "name": b.name or "",
        })

    # ۳. صندوق‌ها
    cashes = (
        db.query(CashRegister.id, CashRegister.code, CashRegister.name)
        .filter(CashRegister.business_id == business_id)
        .order_by(CashRegister.code.asc().nulls_last(), CashRegister.name.asc())
        .all()
    )
    for c in cashes:
        items.append({
            "key": f"cash:{c.id}",
            "id": c.id,
            "type": "cash",
            "type_title": "صندوق",
            "code": c.code or "",
            "name": c.name or "",
        })

    # ۴. تنخواه‌گردان‌ها
    petties = (
        db.query(PettyCash.id, PettyCash.code, PettyCash.name)
        .filter(PettyCash.business_id == business_id)
        .order_by(PettyCash.code.asc().nulls_last(), PettyCash.name.asc())
        .all()
    )
    for pt in petties:
        items.append({
            "key": f"petty_cash:{pt.id}",
            "id": pt.id,
            "type": "petty_cash",
            "type_title": "تنخواه",
            "code": pt.code or "",
            "name": pt.name or "",
        })

    # ۵. تفضیل‌های شناور سطح ۱ (در صورت تعریف)
    floatings = (
        db.query(FloatingTafsil.id, FloatingTafsil.code, FloatingTafsil.name)
        .filter(FloatingTafsil.business_id == business_id, FloatingTafsil.level == 1)
        .order_by(FloatingTafsil.code.asc().nulls_last(), FloatingTafsil.name.asc())
        .all()
    )
    for fl in floatings:
        items.append({
            "key": f"floating:{fl.id}",
            "id": fl.id,
            "type": "floating",
            "type_title": "تفضیل ۱",
            "code": fl.code or "",
            "name": fl.name or "",
        })

    return items



def _to_jalali_str(d: Any) -> str:
    """تبدیل تاریخ میلادی به رشته تاریخ شمسی YYYY/MM/DD"""
    if not d:
        return ""
    if isinstance(d, datetime):
        d = d.date()
    if isinstance(d, date):
        try:
            jd = jdatetime.date.fromgregorian(date=d)
            return jd.strftime("%Y/%m/%d")
        except Exception:
            return str(d)
    return str(d)


def _parse_input_date(d_val: Any) -> Optional[date]:
    """تبدیل تاریخ ورودی شمسی یا میلادی به date میلادی برای فیلتر پایگاه داده"""
    if not d_val:
        return None
    if isinstance(d_val, datetime):
        return d_val.date()
    if isinstance(d_val, date):
        return d_val
    s = str(d_val).strip()
    if not s or s == "_____" or s.lower() == "none":
        return None
    # تبدیل ارقام فارسی به انگلیسی
    s = s.translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789"))
    parts = s.replace("-", "/").split("/")
    if len(parts) == 3:
        try:
            y, m, d = int(parts[0]), int(parts[1]), int(parts[2])
            if 1300 <= y <= 1500:
                # سال شمسی
                return jdatetime.date(y, m, d).togregorian()
            elif 1900 <= y <= 2100:
                # سال میلادی
                return date(y, m, d)
        except Exception:
            pass
    try:
        return parse_user_date(s)
    except Exception:
        return None


def get_detailed_tafsil_report(
    db: Session,
    business_id: int,
    *,
    fiscal_year_id: Optional[int] = None,
    account_ids: Optional[List[int]] = None,
    account_code: Optional[str] = None,
    person_ids: Optional[List[int]] = None,
    bank_account_ids: Optional[List[int]] = None,
    cash_register_ids: Optional[List[int]] = None,
    petty_cash_ids: Optional[List[int]] = None,
    tafsil2_ids: Optional[List[int]] = None,
    tafsil3_ids: Optional[List[int]] = None,
    date_from: Optional[Any] = None,
    date_to: Optional[Any] = None,
    search: Optional[str] = None,
    column_filters: Optional[List[Dict[str, Any]]] = None,
    sort_desc: bool = False,
    skip: int = 0,
    take: int = 50,
) -> Dict[str, Any]:
    """
    گزارش دفتر تفصیلی (مطابق با چینش و ستون‌های اکسل دفتر تفضیل):
    """
    T2 = aliased(FloatingTafsil, name="detailed_t2")
    T3 = aliased(FloatingTafsil, name="detailed_t3")

    # ساخت کوئری پایه با join های بهینه
    q = (
        db.query(
            DocumentLine,
            Document.code.label("doc_code"),
            Document.document_date.label("doc_date"),
            FiscalYear.title.label("fiscal_year_title"),
            Account.code.label("account_code"),
            Account.name.label("account_name"),
            Person.code.label("person_code"),
            Person.alias_name.label("person_name"),
            BankAccount.code.label("bank_code"),
            BankAccount.name.label("bank_name"),
            CashRegister.code.label("cash_code"),
            CashRegister.name.label("cash_name"),
            PettyCash.code.label("petty_code"),
            PettyCash.name.label("petty_name"),
            T2.code.label("t2_code"),
            T2.name.label("t2_name"),
            T3.code.label("t3_code"),
            T3.name.label("t3_name"),
        )
        .join(Document, Document.id == DocumentLine.document_id)
        .outerjoin(FiscalYear, FiscalYear.id == Document.fiscal_year_id)
        .outerjoin(Account, Account.id == DocumentLine.account_id)
        .outerjoin(Person, Person.id == DocumentLine.person_id)
        .outerjoin(BankAccount, BankAccount.id == DocumentLine.bank_account_id)
        .outerjoin(CashRegister, CashRegister.id == DocumentLine.cash_register_id)
        .outerjoin(PettyCash, PettyCash.id == DocumentLine.petty_cash_id)
        .outerjoin(T2, T2.id == DocumentLine.tafsil2_id)
        .outerjoin(T3, T3.id == DocumentLine.tafsil3_id)
        .filter(Document.business_id == business_id)
    )

    # فیلتر سال مالی
    if fiscal_year_id:
        q = q.filter(Document.fiscal_year_id == fiscal_year_id)

    # فیلتر تاریخ
    dt_from = _parse_input_date(date_from)
    if dt_from:
        q = q.filter(Document.document_date >= dt_from)
    dt_to = _parse_input_date(date_to)
    if dt_to:
        q = q.filter(Document.document_date <= dt_to)

    # فیلتر حساب‌ها (۰ یا خالی = همه حساب‌ها؛ در صورت انتخاب حساب کل/معین، زیرحساب‌ها نیز شامل می‌شوند)
    selected_acc_cond = None
    if account_ids:
        valid_aids = [int(aid) for aid in account_ids if aid is not None and int(aid) > 0]
        if valid_aids:
            acc_code_rows = (
                db.query(Account.code)
                .filter(Account.business_id == business_id, Account.id.in_(valid_aids))
                .all()
            )
            conds = [DocumentLine.account_id.in_(valid_aids)]
            for (ac_code,) in acc_code_rows:
                ac_str = str(ac_code or "").strip()
                if ac_str and ac_str != "0":
                    conds.append(cast(Account.code, String).like(f"{ac_str}%"))
            selected_acc_cond = or_(*conds)
            q = q.filter(selected_acc_cond)
    if account_code:
        c = str(account_code).strip().translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789"))
        if c not in ("0", ""):
            q = q.filter(or_(cast(Account.code, String) == c, cast(Account.code, String).like(f"{c}%")))

    # فیلتر تفضیل ۱ (شخص، بانک، صندوق، تنخواه)
    t1_conds = []
    if person_ids:
        valid_pids = [int(pid) for pid in person_ids if pid is not None and int(pid) > 0]
        if valid_pids:
            t1_conds.append(DocumentLine.person_id.in_(valid_pids))
    if bank_account_ids:
        valid_bids = [int(bid) for bid in bank_account_ids if bid is not None and int(bid) > 0]
        if valid_bids:
            t1_conds.append(DocumentLine.bank_account_id.in_(valid_bids))
    if cash_register_ids:
        valid_cids = [int(cid) for cid in cash_register_ids if cid is not None and int(cid) > 0]
        if valid_cids:
            t1_conds.append(DocumentLine.cash_register_id.in_(valid_cids))
    if petty_cash_ids:
        valid_ptids = [int(ptid) for ptid in petty_cash_ids if ptid is not None and int(ptid) > 0]
        if valid_ptids:
            t1_conds.append(DocumentLine.petty_cash_id.in_(valid_ptids))
    if t1_conds:
        q = q.filter(or_(*t1_conds))

    # فیلتر تفضیل ۲
    if tafsil2_ids:
        valid_t2s = [int(tid) for tid in tafsil2_ids if tid is not None and int(tid) > 0]
        if valid_t2s:
            q = q.filter(DocumentLine.tafsil2_id.in_(valid_t2s))

    # فیلتر تفضیل ۳
    if tafsil3_ids:
        valid_t3s = [int(tid) for tid in tafsil3_ids if tid is not None and int(tid) > 0]
        if valid_t3s:
            q = q.filter(DocumentLine.tafsil3_id.in_(valid_t3s))

    # فیلترهای جستجو در سر ستون‌ها (Column Filters)
    if column_filters:
        for flt in column_filters:
            if not isinstance(flt, dict):
                continue
            prop = flt.get("property")
            op = flt.get("operator", "*")
            val = flt.get("value")
            if val is None or str(val).strip() == "":
                continue
            val_str = str(val).strip()
            val_en = val_str.translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789"))
            val_fa = val_str.translate(str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"))

            if prop == "document_code":
                q = q.filter(or_(cast(Document.code, String).ilike(f"%{val_en}%"), cast(Document.code, String).ilike(f"%{val_fa}%")))
            elif prop == "document_date":
                dt = _parse_input_date(val_str)
                if dt:
                    q = q.filter(Document.document_date == dt)
                else:
                    q = q.filter(cast(Document.document_date, String).ilike(f"%{val_en}%"))
            elif prop == "account_code":
                q = q.filter(or_(cast(Account.code, String).ilike(f"%{val_en}%"), cast(Account.code, String).ilike(f"%{val_fa}%")))
            elif prop == "account_name":
                q = q.filter(Account.name.ilike(f"%{val_str}%"))
            elif prop == "tafsil1_code":
                q = q.filter(
                    or_(
                        cast(Person.code, String).ilike(f"%{val_en}%"),
                        cast(Person.code, String).ilike(f"%{val_fa}%"),
                        cast(BankAccount.code, String).ilike(f"%{val_en}%"),
                        cast(BankAccount.code, String).ilike(f"%{val_fa}%"),
                        cast(CashRegister.code, String).ilike(f"%{val_en}%"),
                        cast(CashRegister.code, String).ilike(f"%{val_fa}%"),
                        cast(PettyCash.code, String).ilike(f"%{val_en}%"),
                        cast(PettyCash.code, String).ilike(f"%{val_fa}%"),
                    )
                )
            elif prop == "tafsil1_name":
                q = q.filter(
                    or_(
                        Person.alias_name.ilike(f"%{val_str}%"),
                        BankAccount.name.ilike(f"%{val_str}%"),
                        CashRegister.name.ilike(f"%{val_str}%"),
                        PettyCash.name.ilike(f"%{val_str}%"),
                    )
                )
            elif prop == "tafsil2_code":
                q = q.filter(or_(cast(T2.code, String).ilike(f"%{val_en}%"), cast(T2.code, String).ilike(f"%{val_fa}%")))
            elif prop == "tafsil2_name":
                q = q.filter(T2.name.ilike(f"%{val_str}%"))
            elif prop == "tafsil3_code":
                q = q.filter(or_(cast(T3.code, String).ilike(f"%{val_en}%"), cast(T3.code, String).ilike(f"%{val_fa}%")))
            elif prop == "tafsil3_name":
                q = q.filter(T3.name.ilike(f"%{val_str}%"))
            elif prop == "description":
                q = q.filter(DocumentLine.description.ilike(f"%{val_str}%"))
            elif prop == "debit":
                try:
                    num_val = float(val_en.replace(",", ""))
                    if op == "=":
                        q = q.filter(DocumentLine.debit == num_val)
                    elif op == ">=":
                        q = q.filter(DocumentLine.debit >= num_val)
                    elif op == "<=":
                        q = q.filter(DocumentLine.debit <= num_val)
                    elif op == ">":
                        q = q.filter(DocumentLine.debit > num_val)
                    elif op == "<":
                        q = q.filter(DocumentLine.debit < num_val)
                    else:
                        q = q.filter(cast(DocumentLine.debit, String).ilike(f"%{val_en}%"))
                except Exception:
                    q = q.filter(cast(DocumentLine.debit, String).ilike(f"%{val_en}%"))
            elif prop == "credit":
                try:
                    num_val = float(val_en.replace(",", ""))
                    if op == "=":
                        q = q.filter(DocumentLine.credit == num_val)
                    elif op == ">=":
                        q = q.filter(DocumentLine.credit >= num_val)
                    elif op == "<=":
                        q = q.filter(DocumentLine.credit <= num_val)
                    elif op == ">":
                        q = q.filter(DocumentLine.credit > num_val)
                    elif op == "<":
                        q = q.filter(DocumentLine.credit < num_val)
                    else:
                        q = q.filter(cast(DocumentLine.credit, String).ilike(f"%{val_en}%"))
                except Exception:
                    q = q.filter(cast(DocumentLine.credit, String).ilike(f"%{val_en}%"))
            elif prop == "balance_nature":
                if val_str in ("بد", "بدهکار"):
                    q = q.filter(DocumentLine.debit > DocumentLine.credit)
                elif val_str in ("بس", "بستانکار"):
                    q = q.filter(DocumentLine.credit > DocumentLine.debit)
                elif val_str in ("تسویه", "0", "۰"):
                    q = q.filter(DocumentLine.debit == DocumentLine.credit)

    # جستجو در متن شرح، نام‌ها، کدها یا سال مالی (فارسی و انگلیسی)
    if search:
        s_clean = search.strip()
        s = f"%{s_clean}%"
        s_en = s_clean.translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789"))
        s_fa = s_clean.translate(str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"))
        q = q.filter(
            or_(
                cast(Document.code, String).ilike(s),
                DocumentLine.description.ilike(s),
                Account.name.ilike(s),
                cast(Account.code, String).ilike(s),
                Person.alias_name.ilike(s),
                cast(Person.code, String).ilike(s),
                BankAccount.name.ilike(s),
                cast(BankAccount.code, String).ilike(s),
                CashRegister.name.ilike(s),
                cast(CashRegister.code, String).ilike(s),
                PettyCash.name.ilike(s),
                cast(PettyCash.code, String).ilike(s),
                FiscalYear.title.ilike(f"%{s_en}%"),
                FiscalYear.title.ilike(f"%{s_fa}%"),
            )
        )

    # آمار کل (شمارش و مجموع بدهکار/بستانکار قبل از صفحه‌بندی)
    stats = q.order_by(None).with_entities(
        func.count(DocumentLine.id),
        func.coalesce(func.sum(DocumentLine.debit), 0),
        func.coalesce(func.sum(DocumentLine.credit), 0),
    ).one()

    total_count = int(stats[0] or 0)
    total_debit = float(stats[1] or 0)
    total_credit = float(stats[2] or 0)

    # واکشی اطلاعات تفضیل‌های ۲ و ۳ در صورت نیاز به سرعت
    # مرتب‌سازی بر اساس تاریخ سند، کد سند، و شناسه سطر
    if sort_desc:
        ordered_q = q.order_by(
            Document.document_date.desc(),
            Document.id.desc(),
            DocumentLine.id.desc()
        )
    else:
        ordered_q = q.order_by(
            Document.document_date.asc(),
            Document.id.asc(),
            DocumentLine.id.asc()
        )

    # برای محاسبه مانده متوالی (Running Balance):
    # مانده ردیف‌های قبل از صفحه جاری (prefix)
    running_balance = 0.0
    if skip > 0:
        sub = (
            ordered_q.with_entities(DocumentLine.debit, DocumentLine.credit)
            .limit(skip)
            .subquery()
        )
        prefix_sum = db.query(
            func.coalesce(func.sum(sub.c.debit - sub.c.credit), 0)
        ).scalar()
        running_balance = float(prefix_sum or 0)

    rows = ordered_q.offset(skip).limit(take).all()

    # واکشی سریع نام‌های تفضیل ۲ و ۳ برای ردیف‌های صفحه
    t2_ids = {r.DocumentLine.tafsil2_id for r in rows if r.DocumentLine.tafsil2_id}
    t3_ids = {r.DocumentLine.tafsil3_id for r in rows if r.DocumentLine.tafsil3_id}
    t2_map = {}
    if t2_ids:
        for t in db.query(FloatingTafsil.id, FloatingTafsil.code, FloatingTafsil.name).filter(FloatingTafsil.id.in_(t2_ids)).all():
            t2_map[t.id] = (t.code, t.name)
    t3_map = {}
    if t3_ids:
        for t in db.query(FloatingTafsil.id, FloatingTafsil.code, FloatingTafsil.name).filter(FloatingTafsil.id.in_(t3_ids)).all():
            t3_map[t.id] = (t.code, t.name)

    items = []
    for r in rows:
        line = r.DocumentLine
        ex = line.extra_info or {}
        debit = float(line.debit or 0)
        credit = float(line.credit or 0)
        running_balance += (debit - credit)

        # تفضیل ۱: بانک، صندوق، تنخواه، شخص یا fallback از extra_info
        t1_code = ""
        t1_name = ""
        if r.bank_code or r.bank_name:
            t1_code = r.bank_code or ""
            t1_name = r.bank_name or ""
        elif getattr(r, "cash_code", None) or getattr(r, "cash_name", None):
            t1_code = r.cash_code or ""
            t1_name = r.cash_name or ""
        elif getattr(r, "petty_code", None) or getattr(r, "petty_name", None):
            t1_code = r.petty_code or ""
            t1_name = r.petty_name or ""
        elif r.person_code or r.person_name:
            t1_code = str(r.person_code or "")
            t1_name = r.person_name or ""
        else:
            t1_code = str(ex.get("tafsil1_code") or "")
            t1_name = str(ex.get("tafsil1_name") or "")

        # تفضیل ۲: مدرسه / مرکز
        t2_code = getattr(r, "t2_code", None) or ""
        t2_name = getattr(r, "t2_name", None) or ""
        if not t2_name:
            if line.tafsil2_id and line.tafsil2_id in t2_map:
                t2_code, t2_name = t2_map[line.tafsil2_id]
            else:
                t2_code = str(ex.get("tafsil2_code") or "")
                t2_name = str(ex.get("tafsil2_name") or "")

        # تفضیل ۳: سال تحصیلی / دوره
        t3_code = getattr(r, "t3_code", None) or ""
        t3_name = getattr(r, "t3_name", None) or ""
        if not t3_name:
            if line.tafsil3_id and line.tafsil3_id in t3_map:
                t3_code, t3_name = t3_map[line.tafsil3_id]
            else:
                t3_code = str(ex.get("tafsil3_code") or "")
                t3_name = str(ex.get("tafsil3_name") or "")

        items.append({
            "line_id": line.id,
            "document_id": line.document_id,
            "document_code": r.doc_code,
            "document_date": _to_jalali_str(r.doc_date),
            "fiscal_year_name": r.fiscal_year_title or "",
            "account_code": r.account_code or "",
            "account_name": r.account_name or "",
            "tafsil1_code": t1_code,
            "tafsil1_name": t1_name,
            "tafsil2_code": t2_code,
            "tafsil2_name": t2_name,
            "tafsil3_code": t3_code,
            "tafsil3_name": t3_name,
            "description": line.description or "",
            "debit": debit,
            "credit": credit,
            "balance": abs(running_balance),
            "balance_nature": "بد" if running_balance > 0 else ("بس" if running_balance < 0 else "تسویه"),
            "financial_center": str(ex.get("financial_center") or ""),
        })

    # تفکیک تعداد اسناد بر اساس سال‌های مالی (با اعمال فیلترهای حساب و تفضیل)
    fy_q = (
        db.query(
            FiscalYear.title.label("title"),
            func.count(DocumentLine.id).label("count"),
        )
        .join(Document, Document.id == DocumentLine.document_id)
        .outerjoin(FiscalYear, FiscalYear.id == Document.fiscal_year_id)
        .outerjoin(Account, Account.id == DocumentLine.account_id)
        .filter(Document.business_id == business_id)
    )
    if selected_acc_cond is not None:
        fy_q = fy_q.filter(selected_acc_cond)
    if account_code:
        c = str(account_code).strip()
        if c not in ("0", "۰", ""):
            fy_q = fy_q.filter(or_(cast(Account.code, String) == c, cast(Account.code, String).like(f"{c}%")))
    if person_ids:
        valid_pids = [int(pid) for pid in person_ids if pid is not None and int(pid) > 0]
        if valid_pids:
            fy_q = fy_q.filter(DocumentLine.person_id.in_(valid_pids))
    if tafsil2_ids:
        valid_t2s = [int(tid) for tid in tafsil2_ids if tid is not None and int(tid) > 0]
        if valid_t2s:
            fy_q = fy_q.filter(DocumentLine.tafsil2_id.in_(valid_t2s))
    if tafsil3_ids:
        valid_t3s = [int(tid) for tid in tafsil3_ids if tid is not None and int(tid) > 0]
        if valid_t3s:
            fy_q = fy_q.filter(DocumentLine.tafsil3_id.in_(valid_t3s))

    fy_breakdown = (
        fy_q.group_by(FiscalYear.title)
        .order_by(FiscalYear.title.asc())
        .all()
    )
    fy_counts_str = " | ".join([f"{fb.title or 'نامشخص'}: {int(fb.count or 0):,}" for fb in fy_breakdown])

    totals_data = {
        "total_count": total_count,
        "total_debit": total_debit,
        "total_credit": total_credit,
        "final_balance": total_debit - total_credit,
        "balance_nature": "بد" if (total_debit - total_credit) > 0 else ("بس" if (total_debit - total_credit) < 0 else "تسویه"),
        "fy_counts_str": fy_counts_str,
    }
    return {
        "items": items,
        "totals": totals_data,
        "summary": totals_data,
        "pagination": {
            "total": total_count,
            "skip": skip,
            "take": take,
            "per_page": take,
            "limit": take,
            "page": (skip // take) + 1 if take > 0 else 1,
            "pages": (total_count + take - 1) // take if take > 0 else 1,
            "total_pages": (total_count + take - 1) // take if take > 0 else 1,
        }
    }


def get_cumulative_tafsil_report(
    db: Session,
    business_id: int,
    *,
    fiscal_year_id: Optional[int] = None,
    account_ids: Optional[List[int]] = None,
    account_code: Optional[str] = None,
    person_ids: Optional[List[int]] = None,
    bank_account_ids: Optional[List[int]] = None,
    cash_register_ids: Optional[List[int]] = None,
    petty_cash_ids: Optional[List[int]] = None,
    tafsil2_ids: Optional[List[int]] = None,
    tafsil3_ids: Optional[List[int]] = None,
    date_from: Optional[Any] = None,
    date_to: Optional[Any] = None,
    search: Optional[str] = None,
    column_filters: Optional[List[Dict[str, Any]]] = None,
    group_by: str = "account",  # "account", "account_t1", "account_t2", "account_t3", "all"
    skip: int = 0,
    take: int = 50,
) -> Dict[str, Any]:
    """
    گزارش دفتر تجمعی (خلاصه تجمیعی گردش و مانده حساب‌ها به تفکیک سطوح تفضیل):
    ستون‌ها:
    - کد و نام حساب
    - کد و نام تفضیل ۱ (شخص/بانک/صندوق/تنخواه)
    - کد و نام تفضیل ۲ (مدرسه/مرکز)
    - کد و نام تفضیل ۳ (سال تحصیلی/دوره)
    - تعداد تراکنش
    - مجموع بدهکار
    - مجموع بستانکار
    - مانده نهایی
    - تشخیص (بد / بس)
    """
    # تعیین فیلدهای گروه بندی بر اساس group_by (تفکیک بر اساس حساب و تفضیل‌ها)
    group_cols = []
    select_cols = []

    include_account = True
    include_t1 = group_by in ("all", "account_t1")
    include_t2 = group_by in ("all", "account_t2")
    include_t3 = group_by in ("all", "account_t3")

    if include_account:
        group_cols.extend([
            DocumentLine.account_id,
            Account.code.label("account_code"),
            Account.name.label("account_name"),
        ])
        select_cols.extend([
            DocumentLine.account_id,
            Account.code.label("account_code"),
            Account.name.label("account_name"),
        ])

    select_cols.extend([
        func.count(DocumentLine.id).label("tx_count"),
        func.sum(DocumentLine.debit).label("sum_debit"),
        func.sum(DocumentLine.credit).label("sum_credit"),
    ])

    if include_t1:
        select_cols.extend([
            DocumentLine.person_id,
            Person.code.label("person_code"),
            Person.alias_name.label("person_name"),
            DocumentLine.bank_account_id,
            BankAccount.code.label("bank_code"),
            BankAccount.name.label("bank_name"),
            DocumentLine.cash_register_id,
            CashRegister.code.label("cash_code"),
            CashRegister.name.label("cash_name"),
            DocumentLine.petty_cash_id,
            PettyCash.code.label("petty_code"),
            PettyCash.name.label("petty_name"),
        ])
        group_cols.extend([
            DocumentLine.person_id,
            Person.code,
            Person.alias_name,
            DocumentLine.bank_account_id,
            BankAccount.code,
            BankAccount.name,
            DocumentLine.cash_register_id,
            CashRegister.code,
            CashRegister.name,
            DocumentLine.petty_cash_id,
            PettyCash.code,
            PettyCash.name,
        ])

    T2 = aliased(FloatingTafsil, name="cum_t2")
    T3 = aliased(FloatingTafsil, name="cum_t3")

    if include_t2:
        select_cols.extend([
            DocumentLine.tafsil2_id,
            T2.code.label("t2_code"),
            T2.name.label("t2_name"),
        ])
        group_cols.extend([
            DocumentLine.tafsil2_id,
            T2.code,
            T2.name,
        ])

    if include_t3:
        select_cols.extend([
            DocumentLine.tafsil3_id,
            T3.code.label("t3_code"),
            T3.name.label("t3_name"),
        ])
        group_cols.extend([
            DocumentLine.tafsil3_id,
            T3.code,
            T3.name,
        ])

    q = (
        db.query(*select_cols)
        .join(Document, Document.id == DocumentLine.document_id)
        .outerjoin(Account, Account.id == DocumentLine.account_id)
        .outerjoin(FiscalYear, FiscalYear.id == Document.fiscal_year_id)
        .filter(Document.business_id == business_id)
    )

    if include_t1:
        q = q.outerjoin(Person, Person.id == DocumentLine.person_id)
        q = q.outerjoin(BankAccount, BankAccount.id == DocumentLine.bank_account_id)
        q = q.outerjoin(CashRegister, CashRegister.id == DocumentLine.cash_register_id)
        q = q.outerjoin(PettyCash, PettyCash.id == DocumentLine.petty_cash_id)

    if include_t2:
        q = q.outerjoin(T2, T2.id == DocumentLine.tafsil2_id)

    if include_t3:
        q = q.outerjoin(T3, T3.id == DocumentLine.tafsil3_id)

    # فیلترها
    if fiscal_year_id:
        q = q.filter(Document.fiscal_year_id == fiscal_year_id)
    dt_from = _parse_input_date(date_from)
    if dt_from:
        q = q.filter(Document.document_date >= dt_from)
    dt_to = _parse_input_date(date_to)
    if dt_to:
        q = q.filter(Document.document_date <= dt_to)

    if account_ids:
        valid_aids = [int(aid) for aid in account_ids if aid is not None and int(aid) > 0]
        if valid_aids:
            q = q.filter(DocumentLine.account_id.in_(valid_aids))
    if account_code:
        c = str(account_code).strip().translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789"))
        if c not in ("0", ""):
            q = q.filter(or_(cast(Account.code, String) == c, cast(Account.code, String).like(f"{c}%")))

    # فیلتر تفضیل ۱ (شخص، بانک، صندوق، تنخواه)
    t1_conds = []
    if person_ids:
        valid_pids = [int(pid) for pid in person_ids if pid is not None and int(pid) > 0]
        if valid_pids:
            t1_conds.append(DocumentLine.person_id.in_(valid_pids))
    if bank_account_ids:
        valid_bids = [int(bid) for bid in bank_account_ids if bid is not None and int(bid) > 0]
        if valid_bids:
            t1_conds.append(DocumentLine.bank_account_id.in_(valid_bids))
    if cash_register_ids:
        valid_cids = [int(cid) for cid in cash_register_ids if cid is not None and int(cid) > 0]
        if valid_cids:
            t1_conds.append(DocumentLine.cash_register_id.in_(valid_cids))
    if petty_cash_ids:
        valid_ptids = [int(ptid) for ptid in petty_cash_ids if ptid is not None and int(ptid) > 0]
        if valid_ptids:
            t1_conds.append(DocumentLine.petty_cash_id.in_(valid_ptids))
    if t1_conds:
        q = q.filter(or_(*t1_conds))

    if tafsil2_ids:
        valid_t2s = [int(tid) for tid in tafsil2_ids if tid is not None and int(tid) > 0]
        if valid_t2s:
            q = q.filter(DocumentLine.tafsil2_id.in_(valid_t2s))
    if tafsil3_ids:
        valid_t3s = [int(tid) for tid in tafsil3_ids if tid is not None and int(tid) > 0]
        if valid_t3s:
            q = q.filter(DocumentLine.tafsil3_id.in_(valid_t3s))

    having_conds = []
    if column_filters:
        for flt in column_filters:
            if not isinstance(flt, dict):
                continue
            prop = flt.get("property")
            op = flt.get("operator", "*")
            val = flt.get("value")
            if val is None or str(val).strip() == "":
                continue
            val_str = str(val).strip()
            val_en = val_str.translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789"))
            val_fa = val_str.translate(str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"))

            if prop == "account_code":
                q = q.filter(or_(cast(Account.code, String).ilike(f"%{val_en}%"), cast(Account.code, String).ilike(f"%{val_fa}%")))
            elif prop == "account_name":
                q = q.filter(Account.name.ilike(f"%{val_str}%"))
            elif prop == "tafsil1_code" and include_t1:
                q = q.filter(
                    or_(
                        cast(Person.code, String).ilike(f"%{val_en}%"),
                        cast(Person.code, String).ilike(f"%{val_fa}%"),
                        cast(BankAccount.code, String).ilike(f"%{val_en}%"),
                        cast(BankAccount.code, String).ilike(f"%{val_fa}%"),
                        cast(CashRegister.code, String).ilike(f"%{val_en}%"),
                        cast(CashRegister.code, String).ilike(f"%{val_fa}%"),
                        cast(PettyCash.code, String).ilike(f"%{val_en}%"),
                        cast(PettyCash.code, String).ilike(f"%{val_fa}%"),
                    )
                )
            elif prop == "tafsil1_name" and include_t1:
                q = q.filter(
                    or_(
                        Person.alias_name.ilike(f"%{val_str}%"),
                        BankAccount.name.ilike(f"%{val_str}%"),
                        CashRegister.name.ilike(f"%{val_str}%"),
                        PettyCash.name.ilike(f"%{val_str}%"),
                    )
                )
            elif prop == "tafsil2_code" and include_t2:
                q = q.filter(or_(cast(T2.code, String).ilike(f"%{val_en}%"), cast(T2.code, String).ilike(f"%{val_fa}%")))
            elif prop == "tafsil2_name" and include_t2:
                q = q.filter(T2.name.ilike(f"%{val_str}%"))
            elif prop == "tafsil3_code" and include_t3:
                q = q.filter(or_(cast(T3.code, String).ilike(f"%{val_en}%"), cast(T3.code, String).ilike(f"%{val_fa}%")))
            elif prop == "tafsil3_name" and include_t3:
                q = q.filter(T3.name.ilike(f"%{val_str}%"))
            elif prop == "tx_count":
                try:
                    c_num = int(val_en.replace(",", ""))
                    if op == "=":
                        having_conds.append(func.count(DocumentLine.id) == c_num)
                    elif op == ">=":
                        having_conds.append(func.count(DocumentLine.id) >= c_num)
                    elif op == "<=":
                        having_conds.append(func.count(DocumentLine.id) <= c_num)
                    elif op == ">":
                        having_conds.append(func.count(DocumentLine.id) > c_num)
                    elif op == "<":
                        having_conds.append(func.count(DocumentLine.id) < c_num)
                except Exception:
                    pass
            elif prop == "debit":
                try:
                    d_num = float(val_en.replace(",", ""))
                    if op == "=":
                        having_conds.append(func.sum(DocumentLine.debit) == d_num)
                    elif op == ">=":
                        having_conds.append(func.sum(DocumentLine.debit) >= d_num)
                    elif op == "<=":
                        having_conds.append(func.sum(DocumentLine.debit) <= d_num)
                    elif op == ">":
                        having_conds.append(func.sum(DocumentLine.debit) > d_num)
                    elif op == "<":
                        having_conds.append(func.sum(DocumentLine.debit) < d_num)
                    else:
                        having_conds.append(cast(func.sum(DocumentLine.debit), String).ilike(f"%{val_en}%"))
                except Exception:
                    pass
            elif prop == "credit":
                try:
                    c_num = float(val_en.replace(",", ""))
                    if op == "=":
                        having_conds.append(func.sum(DocumentLine.credit) == c_num)
                    elif op == ">=":
                        having_conds.append(func.sum(DocumentLine.credit) >= c_num)
                    elif op == "<=":
                        having_conds.append(func.sum(DocumentLine.credit) <= c_num)
                    elif op == ">":
                        having_conds.append(func.sum(DocumentLine.credit) > c_num)
                    elif op == "<":
                        having_conds.append(func.sum(DocumentLine.credit) < c_num)
                    else:
                        having_conds.append(cast(func.sum(DocumentLine.credit), String).ilike(f"%{val_en}%"))
                except Exception:
                    pass
            elif prop == "balance":
                try:
                    b_num = float(val_en.replace(",", ""))
                    net_expr = func.sum(DocumentLine.debit) - func.sum(DocumentLine.credit)
                    if op == "=":
                        having_conds.append(net_expr == b_num)
                    elif op == ">=":
                        having_conds.append(net_expr >= b_num)
                    elif op == "<=":
                        having_conds.append(net_expr <= b_num)
                    elif op == ">":
                        having_conds.append(net_expr > b_num)
                    elif op == "<":
                        having_conds.append(net_expr < b_num)
                    else:
                        having_conds.append(cast(net_expr, String).ilike(f"%{val_en}%"))
                except Exception:
                    pass
            elif prop == "balance_nature":
                if val_str in ("بد", "بدهکار"):
                    having_conds.append(func.sum(DocumentLine.debit) > func.sum(DocumentLine.credit))
                elif val_str in ("بس", "بستانکار"):
                    having_conds.append(func.sum(DocumentLine.credit) > func.sum(DocumentLine.debit))
                elif val_str in ("تسویه", "0", "۰"):
                    having_conds.append(func.sum(DocumentLine.debit) == func.sum(DocumentLine.credit))

    if search:
        s_clean = search.strip()
        s = f"%{s_clean}%"
        s_en = s_clean.translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789"))
        s_fa = s_clean.translate(str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"))
        search_conds = [
            Account.name.ilike(s),
            cast(Account.code, String).ilike(s),
            FiscalYear.title.ilike(f"%{s_en}%"),
            FiscalYear.title.ilike(f"%{s_fa}%"),
        ]
        if include_t1:
            search_conds.extend([
                Person.alias_name.ilike(s),
                cast(Person.code, String).ilike(s),
                BankAccount.name.ilike(s),
                cast(BankAccount.code, String).ilike(s),
                CashRegister.name.ilike(s),
                cast(CashRegister.code, String).ilike(s),
                PettyCash.name.ilike(s),
                cast(PettyCash.code, String).ilike(s),
            ])
        q = q.filter(or_(*search_conds))

    # اعمال Group By
    q_grouped = q.group_by(*group_cols)
    if having_conds:
        q_grouped = q_grouped.having(and_(*having_conds))

    # شمارش گروه‌ها و آمار کلی
    subq = q_grouped.subquery()
    stats = db.query(
        func.count().label("group_count"),
        func.coalesce(func.sum(subq.c.sum_debit), 0).label("grand_debit"),
        func.coalesce(func.sum(subq.c.sum_credit), 0).label("grand_credit"),
    ).one()

    total_groups = int(stats.group_count or 0)
    grand_debit = float(stats.grand_debit or 0)
    grand_credit = float(stats.grand_credit or 0)

    # مرتب‌سازی و صفحه‌بندی
    order_by_cols = []
    if include_account:
        order_by_cols.append(Account.code.asc())
    order_by_cols.append(func.sum(DocumentLine.debit).desc())

    rows = (
        q_grouped.order_by(*order_by_cols)
        .offset(skip)
        .limit(take)
        .all()
    )

    # نقشه تفضیل ۲ و ۳
    t2_ids = {r.tafsil2_id for r in rows if getattr(r, "tafsil2_id", None)}
    t3_ids = {r.tafsil3_id for r in rows if getattr(r, "tafsil3_id", None)}
    t2_map = {}
    if t2_ids:
        for t in db.query(FloatingTafsil.id, FloatingTafsil.code, FloatingTafsil.name).filter(FloatingTafsil.id.in_(t2_ids)).all():
            t2_map[t.id] = (t.code, t.name)
    t3_map = {}
    if t3_ids:
        for t in db.query(FloatingTafsil.id, FloatingTafsil.code, FloatingTafsil.name).filter(FloatingTafsil.id.in_(t3_ids)).all():
            t3_map[t.id] = (t.code, t.name)

    items = []
    for r in rows:
        debit = float(r.sum_debit or 0)
        credit = float(r.sum_credit or 0)
        net = debit - credit

        # تفضیل ۱: بانک، صندوق، تنخواه، شخص
        t1_code = ""
        t1_name = ""
        if getattr(r, "bank_code", None) or getattr(r, "bank_name", None):
            t1_code = getattr(r, "bank_code", "") or ""
            t1_name = getattr(r, "bank_name", "") or ""
        elif getattr(r, "cash_code", None) or getattr(r, "cash_name", None):
            t1_code = getattr(r, "cash_code", "") or ""
            t1_name = getattr(r, "cash_name", "") or ""
        elif getattr(r, "petty_code", None) or getattr(r, "petty_name", None):
            t1_code = getattr(r, "petty_code", "") or ""
            t1_name = getattr(r, "petty_name", "") or ""
        elif getattr(r, "person_name", None) or getattr(r, "person_code", None):
            t1_code = str(getattr(r, "person_code", "") or "")
            t1_name = getattr(r, "person_name", "") or ""

        # تفضیل ۲
        t2_code = ""
        t2_name = ""
        t2_id = getattr(r, "tafsil2_id", None)
        if t2_id and t2_id in t2_map:
            t2_code, t2_name = t2_map[t2_id]

        # تفضیل ۳
        t3_code = ""
        t3_name = ""
        t3_id = getattr(r, "tafsil3_id", None)
        if t3_id and t3_id in t3_map:
            t3_code, t3_name = t3_map[t3_id]

        items.append({
            "account_id": getattr(r, "account_id", None),
            "account_code": getattr(r, "account_code", "") or "",
            "account_name": getattr(r, "account_name", "") or "",
            "fiscal_year_id": getattr(r, "fiscal_year_id", None),
            "fiscal_year_name": getattr(r, "fiscal_year_name", "") or "",
            "person_id": getattr(r, "person_id", None),
            "tafsil2_id": getattr(r, "tafsil2_id", None),
            "tafsil3_id": getattr(r, "tafsil3_id", None),
            "tafsil1_code": t1_code,
            "tafsil1_name": t1_name,
            "tafsil2_code": t2_code,
            "tafsil2_name": t2_name,
            "tafsil3_code": t3_code,
            "tafsil3_name": t3_name,
            "tx_count": int(r.tx_count or 0),
            "debit": debit,
            "credit": credit,
            "balance": net,
            "balance_nature": "بد" if net > 0 else ("بس" if net < 0 else "تسویه"),
        })

    # ساخت ساختار درختی تفضیل‌ها -> حساب‌ها برای نمای کشویی/آکاردئونی
    groups_dict = {}
    for item in items:
        if group_by == "account_t1":
            g_key = (item["tafsil1_code"], item["tafsil1_name"])
            g_title = f"{item['tafsil1_name']} ({item['tafsil1_code']})" if item["tafsil1_code"] else (item["tafsil1_name"] or "نامشخص")
        elif group_by == "account_t2":
            g_key = (item["tafsil2_code"], item["tafsil2_name"])
            g_title = f"{item['tafsil2_name']} ({item['tafsil2_code']})" if item["tafsil2_code"] else (item["tafsil2_name"] or "نامشخص")
        elif group_by == "account_t3":
            g_key = (item["tafsil3_code"], item["tafsil3_name"])
            g_title = f"{item['tafsil3_name']} ({item['tafsil3_code']})" if item["tafsil3_code"] else (item["tafsil3_name"] or "نامشخص")
        elif group_by == "account":
            g_key = (item["account_code"], item["account_name"])
            g_title = f"{item['account_name']} ({item['account_code']})"
        else:  # "all"
            g_key = (item["tafsil1_code"], item["tafsil1_name"], item["tafsil2_code"], item["tafsil2_name"], item["tafsil3_code"], item["tafsil3_name"])
            parts = []
            if item["tafsil1_name"]:
                parts.append(f"طرف‌حساب: {item['tafsil1_name']}")
            if item["tafsil2_name"]:
                parts.append(f"مدرسه: {item['tafsil2_name']}")
            if item["tafsil3_name"]:
                parts.append(f"دوره: {item['tafsil3_name']}")
            g_title = " | ".join(parts) if parts else (item.get("account_name") or "عمومی")

        if g_key not in groups_dict:
            groups_dict[g_key] = {
                "group_key": str(g_key),
                "title": g_title,
                "tafsil1_code": item.get("tafsil1_code", ""),
                "tafsil1_name": item.get("tafsil1_name", ""),
                "tafsil2_code": item.get("tafsil2_code", ""),
                "tafsil2_name": item.get("tafsil2_name", ""),
                "tafsil3_code": item.get("tafsil3_code", ""),
                "tafsil3_name": item.get("tafsil3_name", ""),
                "total_debit": 0.0,
                "total_credit": 0.0,
                "balance": 0.0,
                "balance_nature": "تسویه",
                "tx_count": 0,
                "accounts": [],
            }

        grp = groups_dict[g_key]
        grp["total_debit"] += item["debit"]
        grp["total_credit"] += item["credit"]
        grp["balance"] += item["balance"]
        grp["balance_nature"] = "بد" if grp["balance"] > 0 else ("بس" if grp["balance"] < 0 else "تسویه")
        grp["tx_count"] += item["tx_count"]
        grp["accounts"].append({
            "account_id": item["account_id"],
            "account_code": item["account_code"],
            "account_name": item["account_name"],
            "debit": item["debit"],
            "credit": item["credit"],
            "balance": item["balance"],
            "balance_nature": item["balance_nature"],
            "tx_count": item["tx_count"],
        })

    groups_list = list(groups_dict.values())

    totals_data = {
        "total_debit": grand_debit,
        "total_credit": grand_credit,
        "final_balance": grand_debit - grand_credit,
        "balance_nature": "بد" if (grand_debit - grand_credit) > 0 else ("بس" if (grand_debit - grand_credit) < 0 else "تسویه"),
    }
    return {
        "items": items,
        "groups": groups_list,
        "totals": totals_data,
        "summary": totals_data,
        "pagination": {
            "total": total_groups,
            "skip": skip,
            "take": take,
            "per_page": take,
            "limit": take,
            "page": (skip // take) + 1 if take > 0 else 1,
            "pages": (total_groups + take - 1) // take if take > 0 else 1,
            "total_pages": (total_groups + take - 1) // take if take > 0 else 1,
        }
    }


def export_detailed_tafsil_excel(
    db: Session,
    business_id: int,
    business_name: str,
    filters: Dict[str, Any],
) -> io.BytesIO:
    """
    تولید فایل اکسل دفتر تفصیلی دقیقاً مشابه و متناظر با فایل ورودی کاربر (tafzili kol servise.xlsx)
    """
    # واکشی همه رکوردها بدون محدودیت صفحه‌بندی
    rep = get_detailed_tafsil_report(
        db,
        business_id,
        fiscal_year_id=filters.get("fiscal_year_id"),
        account_ids=filters.get("account_ids"),
        account_code=filters.get("account_code"),
        person_ids=filters.get("person_ids"),
        bank_account_ids=filters.get("bank_account_ids"),
        cash_register_ids=filters.get("cash_register_ids"),
        petty_cash_ids=filters.get("petty_cash_ids"),
        tafsil2_ids=filters.get("tafsil2_ids"),
        tafsil3_ids=filters.get("tafsil3_ids"),
        date_from=filters.get("date_from"),
        date_to=filters.get("date_to"),
        search=filters.get("search"),
        column_filters=filters.get("filters"),
        skip=0,
        take=100000,
    )

    wb = Workbook()
    ws = wb.active
    ws.title = "نمایش"
    ws.views.sheetView[0].rightToLeft = True

    # ستون‌های استاندارد مطابق فایل ارسالی کاربر (۱۶ ستون بدون سال مالی)
    headers = [
        "شماره سند",
        "تاريخ سند",
        "كد حساب",
        "نام حساب",
        "کد تفصيلي يك",
        "نام تفصيلي يك (طرف‌حساب/بانک)",
        "کد تفصيلي دو",
        "نام تفصيلي دو (مدرسه/مرکز)",
        "کد تفصيلي سه",
        "نام تفصيلي سه (سال تحصیلی)",
        "شرح آرتيكل",
        "گردش بدهكار",
        "گردش بستانكار",
        "مانده",
        "تشخیص",
        "مرکز مالي",
    ]

    header_font = Font(name="B Nazanin", size=11, bold=True, color="000000")
    header_fill = PatternFill(start_color="D9E1F2", end_color="D9E1F2", fill_type="solid")
    center_align = Alignment(horizontal="center", vertical="center")
    thin_border = Border(
        left=Side(style="thin", color="D3D3D3"),
        right=Side(style="thin", color="D3D3D3"),
        top=Side(style="thin", color="D3D3D3"),
        bottom=Side(style="thin", color="D3D3D3"),
    )

    ws.append(headers)
    for col_num in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_num)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = center_align
        cell.border = thin_border

    data_font = Font(name="B Nazanin", size=10)
    for item in rep["items"]:
        row = [
            item["document_code"],
            item["document_date"],
            item["account_code"],
            item["account_name"],
            item["tafsil1_code"],
            item["tafsil1_name"],
            item["tafsil2_code"],
            item["tafsil2_name"],
            item["tafsil3_code"],
            item["tafsil3_name"],
            item["description"],
            item["debit"],
            item["credit"],
            item["balance"],
            item.get("balance_nature", ""),
            item["financial_center"],
        ]
        ws.append(row)
        current_row = ws.max_row
        for col_idx in range(1, len(row) + 1):
            c = ws.cell(row=current_row, column=col_idx)
            c.font = data_font
            c.border = thin_border
            # فرمت ارقام برای بدهکار، بستانکار، مانده
            if col_idx in (12, 13, 14):
                c.number_format = '#,##0'
                c.alignment = Alignment(horizontal="right", vertical="center")
            else:
                c.alignment = Alignment(horizontal="center" if col_idx in (1, 2, 3, 5, 7, 9, 15, 16) else "right", vertical="center")

    # ردیف جمع کل
    totals = rep.get("totals", {})
    summary_row = [
        "جمع کل", "", "", "", "", "", "", "", "", "", "",
        totals.get("total_debit", 0),
        totals.get("total_credit", 0),
        abs(totals.get("final_balance", 0)),
        totals.get("balance_nature", ""),
        "",
    ]
    ws.append(summary_row)
    sum_row_idx = ws.max_row
    sum_fill = PatternFill(start_color="FFF2CC", end_color="FFF2CC", fill_type="solid")
    sum_font = Font(name="B Nazanin", size=11, bold=True)
    for col_idx in range(1, len(summary_row) + 1):
        c = ws.cell(row=sum_row_idx, column=col_idx)
        c.font = sum_font
        c.fill = sum_fill
        c.border = thin_border
        if col_idx in (12, 13, 14):
            c.number_format = '#,##0'
            c.alignment = Alignment(horizontal="right", vertical="center")
        else:
            c.alignment = Alignment(horizontal="center", vertical="center")

    # تنظیم عرض ستون‌ها
    col_widths = [12, 14, 14, 12, 28, 14, 25, 14, 30, 14, 22, 45, 18, 18, 20, 12]
    for idx, width in enumerate(col_widths, start=1):
        col_letter = get_column_letter(idx)
        ws.column_dimensions[col_letter].width = width

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return output


def export_cumulative_tafsil_excel(
    db: Session,
    business_id: int,
    business_name: str,
    filters: Dict[str, Any],
) -> io.BytesIO:
    """
    تولید فایل اکسل دفتر تجمعی حساب‌ها و تفضیل‌ها (متناسب با سطح گروه‌بندی انتخابی)
    """
    grp = filters.get("group_by", "account")
    rep = get_cumulative_tafsil_report(
        db,
        business_id,
        fiscal_year_id=filters.get("fiscal_year_id"),
        account_ids=filters.get("account_ids"),
        account_code=filters.get("account_code"),
        person_ids=filters.get("person_ids"),
        bank_account_ids=filters.get("bank_account_ids"),
        cash_register_ids=filters.get("cash_register_ids"),
        petty_cash_ids=filters.get("petty_cash_ids"),
        tafsil2_ids=filters.get("tafsil2_ids"),
        tafsil3_ids=filters.get("tafsil3_ids"),
        date_from=filters.get("date_from"),
        date_to=filters.get("date_to"),
        search=filters.get("search"),
        column_filters=filters.get("filters"),
        group_by=grp,
        skip=0,
        take=100000,
    )

    wb = Workbook()
    ws = wb.active
    ws.title = "دفتر تجمعی"
    ws.views.sheetView[0].rightToLeft = True

    if grp == "account":
        headers = [
            "ردیف",
            "کد حساب",
            "نام حساب",
            "تعداد آرتیکل",
            "مجموع بدهکار",
            "مجموع بستانکار",
            "مانده نهایی",
            "تشخیص",
        ]
        col_widths = [8, 14, 38, 14, 22, 22, 22, 12]
        num_cols = (5, 6, 7)
    elif grp == "account_fy":
        headers = [
            "ردیف",
            "کد حساب",
            "نام حساب",
            "سال مالی",
            "تعداد آرتیکل",
            "مجموع بدهکار",
            "مجموع بستانکار",
            "مانده نهایی",
            "تشخیص",
        ]
        col_widths = [8, 14, 34, 18, 14, 22, 22, 22, 12]
        num_cols = (6, 7, 8)
    elif grp == "fy":
        headers = [
            "ردیف",
            "سال مالی",
            "تعداد آرتیکل",
            "مجموع بدهکار",
            "مجموع بستانکار",
            "مانده نهایی",
            "تشخیص",
        ]
        col_widths = [8, 22, 16, 24, 24, 24, 12]
        num_cols = (4, 5, 6)
    elif grp == "account_t1":
        headers = [
            "ردیف",
            "کد حساب",
            "نام حساب",
            "کد تفضیل ۱",
            "نام تفضیل ۱",
            "تعداد آرتیکل",
            "مجموع بدهکار",
            "مجموع بستانکار",
            "مانده نهایی",
            "تشخیص",
        ]
        col_widths = [8, 14, 30, 14, 28, 14, 20, 20, 20, 12]
        num_cols = (7, 8, 9)
    elif grp == "account_t2":
        headers = [
            "ردیف",
            "کد حساب",
            "نام حساب",
            "کد تفضیل ۲",
            "نام تفضیل ۲",
            "تعداد آرتیکل",
            "مجموع بدهکار",
            "مجموع بستانکار",
            "مانده نهایی",
            "تشخیص",
        ]
        col_widths = [8, 14, 30, 14, 30, 14, 20, 20, 20, 12]
        num_cols = (7, 8, 9)
    elif grp == "account_t3":
        headers = [
            "ردیف",
            "کد حساب",
            "نام حساب",
            "کد تفضیل ۳",
            "نام تفضیل ۳",
            "تعداد آرتیکل",
            "مجموع بدهکار",
            "مجموع بستانکار",
            "مانده نهایی",
            "تشخیص",
        ]
        col_widths = [8, 14, 30, 14, 25, 14, 20, 20, 20, 12]
        num_cols = (7, 8, 9)
    else:  # "all"
        headers = [
            "ردیف",
            "کد حساب",
            "نام حساب",
            "کد تفضیل ۱",
            "نام تفضیل ۱",
            "کد تفضیل ۲",
            "نام تفضیل ۲",
            "کد تفضیل ۳",
            "نام تفضیل ۳",
            "تعداد گردش",
            "مجموع بدهکار",
            "مجموع بستانکار",
            "مانده نهایی",
            "تشخیص",
        ]
        col_widths = [8, 12, 26, 14, 25, 14, 30, 14, 22, 12, 18, 18, 20, 10]
        num_cols = (11, 12, 13)

    header_font = Font(name="B Nazanin", size=11, bold=True, color="000000")
    header_fill = PatternFill(start_color="D9E1F2", end_color="D9E1F2", fill_type="solid")
    center_align = Alignment(horizontal="center", vertical="center")
    thin_border = Border(
        left=Side(style="thin", color="D3D3D3"),
        right=Side(style="thin", color="D3D3D3"),
        top=Side(style="thin", color="D3D3D3"),
        bottom=Side(style="thin", color="D3D3D3"),
    )

    ws.append(headers)
    for col_num in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_num)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = center_align
        cell.border = thin_border

    data_font = Font(name="B Nazanin", size=10)
    for idx, item in enumerate(rep["items"], start=1):
        if grp == "account":
            row = [
                idx,
                item["account_code"],
                item["account_name"],
                item["tx_count"],
                item["debit"],
                item["credit"],
                abs(item["balance"]),
                item["balance_nature"],
            ]
        elif grp == "account_fy":
            row = [
                idx,
                item["account_code"],
                item["account_name"],
                item.get("fiscal_year_name", ""),
                item["tx_count"],
                item["debit"],
                item["credit"],
                abs(item["balance"]),
                item["balance_nature"],
            ]
        elif grp == "fy":
            row = [
                idx,
                item.get("fiscal_year_name", ""),
                item["tx_count"],
                item["debit"],
                item["credit"],
                abs(item["balance"]),
                item["balance_nature"],
            ]
        elif grp == "account_t1":
            row = [
                idx,
                item["account_code"],
                item["account_name"],
                item["tafsil1_code"],
                item["tafsil1_name"],
                item["tx_count"],
                item["debit"],
                item["credit"],
                abs(item["balance"]),
                item["balance_nature"],
            ]
        elif grp == "account_t2":
            row = [
                idx,
                item["account_code"],
                item["account_name"],
                item["tafsil2_code"],
                item["tafsil2_name"],
                item["tx_count"],
                item["debit"],
                item["credit"],
                abs(item["balance"]),
                item["balance_nature"],
            ]
        elif grp == "account_t3":
            row = [
                idx,
                item["account_code"],
                item["account_name"],
                item["tafsil3_code"],
                item["tafsil3_name"],
                item["tx_count"],
                item["debit"],
                item["credit"],
                abs(item["balance"]),
                item["balance_nature"],
            ]
        else:
            row = [
                idx,
                item["account_code"],
                item["account_name"],
                item["tafsil1_code"],
                item["tafsil1_name"],
                item["tafsil2_code"],
                item["tafsil2_name"],
                item["tafsil3_code"],
                item["tafsil3_name"],
                item["tx_count"],
                item["debit"],
                item["credit"],
                abs(item["balance"]),
                item["balance_nature"],
            ]

        ws.append(row)
        current_row = ws.max_row
        for col_idx in range(1, len(row) + 1):
            c = ws.cell(row=current_row, column=col_idx)
            c.font = data_font
            c.border = thin_border
            if col_idx in num_cols:
                c.number_format = '#,##0'
                c.alignment = Alignment(horizontal="right", vertical="center")
            else:
                c.alignment = Alignment(horizontal="center" if col_idx in (1, 2) or col_idx == len(row) else "right", vertical="center")

    totals = rep.get("totals", {})
    if grp == "account":
        summary_row = [
            "جمع کل", "", "", "",
            totals.get("total_debit", 0),
            totals.get("total_credit", 0),
            abs(totals.get("final_balance", 0)),
            totals.get("balance_nature", ""),
        ]
    elif grp in ("account_t1", "account_t2", "account_t3"):
        summary_row = [
            "جمع کل", "", "", "", "", "",
            totals.get("total_debit", 0),
            totals.get("total_credit", 0),
            abs(totals.get("final_balance", 0)),
            totals.get("balance_nature", ""),
        ]
    else:
        summary_row = [
            "جمع کل", "", "", "", "", "", "", "", "", "",
            totals.get("total_debit", 0),
            totals.get("total_credit", 0),
            abs(totals.get("final_balance", 0)),
            totals.get("balance_nature", ""),
        ]

    ws.append(summary_row)
    sum_row_idx = ws.max_row
    sum_fill = PatternFill(start_color="FFF2CC", end_color="FFF2CC", fill_type="solid")
    sum_font = Font(name="B Nazanin", size=11, bold=True)
    for col_idx in range(1, len(summary_row) + 1):
        c = ws.cell(row=sum_row_idx, column=col_idx)
        c.font = sum_font
        c.fill = sum_fill
        c.border = thin_border
        if col_idx in num_cols:
            c.number_format = '#,##0'
            c.alignment = Alignment(horizontal="right", vertical="center")
        else:
            c.alignment = Alignment(horizontal="center", vertical="center")

    for idx, width in enumerate(col_widths, start=1):
        col_letter = get_column_letter(idx)
        ws.column_dimensions[col_letter].width = width

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return output
