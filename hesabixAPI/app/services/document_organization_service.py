"""
سرویس مرتب‌سازی، شماره‌گذاری مجدد، استانداردسازی و ادغام اسناد حسابداری
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from datetime import date, datetime
import uuid
import logging
from collections import defaultdict
from decimal import Decimal

from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, asc, desc

from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from app.core.responses import ApiError
from app.services.document_service import invalidate_documents_cache

logger = logging.getLogger(__name__)


def renumber_documents(
    db: Session,
    business_id: int,
    fiscal_year_id: int,
    start_number: int = 1,
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    document_types: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    شماره‌گذاری مجدد اسناد بر اساس ترتیب تاریخی
    
    به دلیل وجود قید یکتایی (business_id, fiscal_year_id, code)،
    شماره‌گذاری در دو مرحله امن انجام می‌شود تا از تداخل موقت شماره‌ها جلوگیری شود.
    """
    if start_number < 1:
        start_number = 1

    query = db.query(Document).filter(
        and_(
            Document.business_id == business_id,
            Document.fiscal_year_id == fiscal_year_id,
        )
    )

    if from_date:
        query = query.filter(Document.document_date >= from_date)
    if to_date:
        query = query.filter(Document.document_date <= to_date)
    if document_types and len(document_types) > 0 and "all" not in document_types:
        query = query.filter(Document.document_type.in_(document_types))

    # مرتب‌سازی دقیق تاریخی
    documents = (
        query.order_by(
            Document.document_date.asc(),
            Document.registered_at.asc(),
            Document.id.asc(),
        )
        .with_for_update()
        .all()
    )

    if not documents:
        return {
            "renumbered_count": 0,
            "start_number": start_number,
            "end_number": start_number,
            "message": "هیچ سندی برای شماره‌گذاری مجدد یافت نشد",
        }

    # فاز 1: تخصیص کدهای موقت منحصر‌به‌فرد برای جلوگیری از Unique Constraint Collision
    for doc in documents:
        doc.code = f"__TMP_RENUM_{doc.id}_{uuid.uuid4().hex[:6]}__"
    db.flush()

    # فاز 2: شماره‌گذاری ترتیبی صعودی
    current_num = start_number
    for doc in documents:
        doc.code = str(current_num)
        current_num += 1

    db.commit()

    # حذف کش‌های اسناد
    invalidate_documents_cache(business_id=business_id, fiscal_year_id=fiscal_year_id)

    return {
        "renumbered_count": len(documents),
        "start_number": start_number,
        "end_number": current_num - 1,
        "message": f"تعداد {len(documents)} سند با موفقیت از شماره {start_number} تا {current_num - 1} شماره‌گذاری مجدد شد",
    }


def standardize_document_order(
    db: Session,
    business_id: int,
    fiscal_year_id: int,
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
) -> Dict[str, Any]:
    """
    استانداردسازی اسناد بر اساس چینش تاریخی:
    اسناد بر اساس تاریخ وقوع مرتب شده و شماره اسناد به ترتیب صعودی بازتنظیم می‌شوند
    تا توالی زمانی و شماره اسناد کاملاً یکپارچه و استاندارد شود.
    """
    from sqlalchemy import func, Numeric

    query = db.query(Document).filter(
        and_(
            Document.business_id == business_id,
            Document.fiscal_year_id == fiscal_year_id,
        )
    )

    if from_date:
        query = query.filter(Document.document_date >= from_date)
    if to_date:
        query = query.filter(Document.document_date <= to_date)

    # حفظ ترتیب عددی قبلی برای اسناد در یک تاریخ مشخص
    code_numeric = func.coalesce(
        func.nullif(func.regexp_replace(Document.code, r"\D", "", "g"), "").cast(Numeric),
        0
    )

    documents = (
        query.order_by(
            Document.document_date.asc(),
            code_numeric.asc(),
            Document.registered_at.asc(),
            Document.id.asc(),
        )
        .with_for_update()
        .all()
    )

    if not documents:
        return {
            "standardized_count": 0,
            "message": "هیچ سندی برای استانداردسازی یافت نشد",
        }

    # تعیین شماره شروع مناسب (اگر from_date فیلتر شده باشد، از بعد از آخرین سند قبل از بازه شروع می‌شود)
    start_num = 1
    if from_date:
        prev_max = (
            db.query(func.max(code_numeric))
            .filter(
                and_(
                    Document.business_id == business_id,
                    Document.fiscal_year_id == fiscal_year_id,
                    Document.document_date < from_date,
                )
            )
            .scalar()
        )
        if prev_max and prev_max >= 1:
            start_num = int(prev_max) + 1

    # فاز 1: کدهای موقت
    for doc in documents:
        doc.code = f"__TMP_STD_{doc.id}_{uuid.uuid4().hex[:6]}__"
    db.flush()

    # فاز 2: انتساب شماره استاندارد از start_num به بالا
    current_num = start_num
    for doc in documents:
        doc.code = str(current_num)
        current_num += 1

    db.commit()
    invalidate_documents_cache(business_id=business_id, fiscal_year_id=fiscal_year_id)

    return {
        "standardized_count": len(documents),
        "start_number": start_num,
        "end_number": current_num - 1,
        "message": f"استانداردسازی و مرتب‌سازی چینش {len(documents)} سند با موفقیت انجام شد (از شماره {start_num} تا {current_num - 1})",
    }


def merge_documents(
    db: Session,
    business_id: int,
    fiscal_year_id: int,
    merge_mode: str,
    document_ids: Optional[List[int]] = None,
    document_type: Optional[str] = None,
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    user_id: Optional[int] = None,
) -> Dict[str, Any]:
    """
    ادغام اسناد برای کاهش تعداد اسناد:
    
    حالت‌های ادغام (merge_mode):
    - 'selected': ادغام اسناد انتخاب‌شده توسط کاربر (document_ids)
    - 'by_date': ادغام کلیه اسناد هر روز در یک سند روزانه
    - 'by_type': ادغام اسناد هم‌نوع در بازه مشخص
    - 'by_date_and_type': ادغام اسناد هم‌نوع در هر روز (مثلاً اسناد بانک در یک روز)
    """
    groups_to_merge: List[List[Document]] = []

    if merge_mode == "selected":
        if not document_ids or len(document_ids) < 2:
            raise ApiError("MIN_DOCUMENTS_REQUIRED", "برای ادغام حداقل باید 2 سند انتخاب شود", http_status=400)
        
        docs = (
            db.query(Document)
            .filter(
                and_(
                    Document.business_id == business_id,
                    Document.fiscal_year_id == fiscal_year_id,
                    Document.id.in_(document_ids),
                )
            )
            .order_by(Document.document_date.asc(), Document.id.asc())
            .all()
        )
        if len(docs) < 2:
            raise ApiError("DOCUMENTS_NOT_FOUND", "اسناد انتخاب شده برای ادغام یافت نشدند", http_status=404)
        groups_to_merge.append(docs)

    else:
        query = db.query(Document).filter(
            and_(
                Document.business_id == business_id,
                Document.fiscal_year_id == fiscal_year_id,
            )
        )
        if from_date:
            query = query.filter(Document.document_date >= from_date)
        if to_date:
            query = query.filter(Document.document_date <= to_date)
        if document_type and document_type != "all":
            query = query.filter(Document.document_type == document_type)

        all_docs = query.order_by(Document.document_date.asc(), Document.id.asc()).all()

        if merge_mode == "by_date":
            # گروه‌بندی بر اساس تاریخ
            date_groups = defaultdict(list)
            for doc in all_docs:
                date_groups[doc.document_date].append(doc)
            for d, doc_list in date_groups.items():
                if len(doc_list) >= 2:
                    groups_to_merge.append(doc_list)

        elif merge_mode == "by_type":
            # گروه‌بندی بر اساس نوع سند
            type_groups = defaultdict(list)
            for doc in all_docs:
                type_groups[doc.document_type].append(doc)
            for t, doc_list in type_groups.items():
                if len(doc_list) >= 2:
                    groups_to_merge.append(doc_list)

        elif merge_mode == "by_date_and_type":
            # گروه‌بندی بر اساس (تاریخ، نوع سند)
            combined_groups = defaultdict(list)
            for doc in all_docs:
                combined_groups[(doc.document_date, doc.document_type)].append(doc)
            for dt_key, doc_list in combined_groups.items():
                if len(doc_list) >= 2:
                    groups_to_merge.append(doc_list)

        else:
            raise ApiError("INVALID_MERGE_MODE", f"حالت ادغام نامعتبر است: {merge_mode}", http_status=400)

    if not groups_to_merge:
        return {
            "merged_groups_count": 0,
            "merged_documents_count": 0,
            "surviving_documents_count": 0,
            "message": "هیچ گروه سندی واجد شرایط ادغام پیدا نشد",
        }

    total_merged_docs = 0

    for doc_group in groups_to_merge:
        # سند مقصد: اولین سند از نظر تاریخ و شناسه
        master_doc = doc_group[0]
        other_docs = doc_group[1:]

        merged_codes = [d.code for d in doc_group]
        other_ids = [d.id for d in other_docs]

        # انتقال سطرهای اسناد دیگر به سند مقصد
        db.query(DocumentLine).filter(DocumentLine.document_id.in_(other_ids)).update(
            {"document_id": master_doc.id},
            synchronize_session=False,
        )

        # به‌روزرسانی شرح و اطلاعات اضافی سند ادغامی
        merged_desc_addition = f" (ادغام شده از اسناد شماره: {', '.join(merged_codes)})"
        current_desc = master_doc.description or ""
        if "ادغام شده از اسناد" not in current_desc:
            master_doc.description = (current_desc + merged_desc_addition).strip()

        extra = master_doc.extra_info or {}
        if not isinstance(extra, dict):
            extra = {}
        merged_list = extra.get("merged_codes", [])
        for c in merged_codes:
            if c not in merged_list:
                merged_list.append(c)
        extra["merged_codes"] = merged_list
        master_doc.extra_info = extra

        # حذف اسناد منبع
        for od in other_docs:
            db.delete(od)

        total_merged_docs += len(doc_group)

    db.commit()
    invalidate_documents_cache(business_id=business_id, fiscal_year_id=fiscal_year_id)

    return {
        "merged_groups_count": len(groups_to_merge),
        "merged_documents_count": total_merged_docs,
        "surviving_documents_count": len(groups_to_merge),
        "message": f"تعداد {total_merged_docs} سند در قالب {len(groups_to_merge)} سند تجمیعی با موفقیت ادغام شدند",
    }
