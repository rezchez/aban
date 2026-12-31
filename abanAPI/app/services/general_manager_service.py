# -*- coding: utf-8 -*-
"""سرویس عملیات و اختیارات کامل مدیر کل (General Manager / Superadmin)
شامل:
- داشبورد نظارتی کلان سیستم
- مدیریت کامل کاربران (ایجاد، ویرایش، حذف، مسدودسازی فوری با ابطال توکن‌ها، فعالسازی، تغییر اجباری رمز، ورود نیابتی)
- مدیریت کامل کسب‌وکارها (ایجاد برای هر کاربر، مسدودسازی، فعالسازی مجدد، حذف نرم/سخت، انتقال مالکیت)
- مدیریت سطوح دسترسی اپلیکیشن و اعضای درون کسب‌وکارها
- لاگ‌های جامع حسابرسی و نظارتی تمام عملیات
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

from fastapi import Request
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.orm import Session

from adapters.db.models.account import Account
from adapters.db.models.activity_log import ActivityLog
from adapters.db.models.api_key import ApiKey
from adapters.db.models.business import Business, BusinessType, BusinessField
from adapters.db.models.business_permission import BusinessPermission
from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from adapters.db.models.person import Person
from adapters.db.models.user import User
from adapters.db.repositories.business_permission_repo import BusinessPermissionRepository
from adapters.db.repositories.business_repo import BusinessRepository
from adapters.db.repositories.fiscal_year_repo import FiscalYearRepository
from adapters.db.repositories.user_repo import UserRepository
from app.core.cache import get_cache
from app.core.responses import ApiError
from app.core.security import hash_password
from app.services.activity_log_service import log_activity
from app.services.api_key_service import create_personal_key
from app.services.auth_service import _generate_referral_code


def _invalidate_api_key_caches(key_hashes: List[str]) -> None:
    if not key_hashes:
        return
    try:
        cache = get_cache()
        for kh in key_hashes:
            if kh:
                cache.delete(f"api_key:{kh}")
    except Exception:
        pass


def _revoke_all_user_api_keys(db: Session, user_id: int) -> int:
    """ابطال کلیه کلیدهای فعال کاربر در دیتابیس و حذف فوری آن‌ها از کش"""
    active_keys = (
        db.query(ApiKey)
        .filter(ApiKey.user_id == user_id, ApiKey.revoked_at.is_(None))
        .all()
    )
    if not active_keys:
        return 0
    now = datetime.utcnow()
    hashes: List[str] = []
    for k in active_keys:
        k.revoked_at = now
        if k.key_hash:
            hashes.append(k.key_hash)
    _invalidate_api_key_caches(hashes)
    return len(active_keys)


def _invalidate_users_cache() -> None:
    try:
        get_cache().invalidate("users_list:*")
    except Exception:
        pass


def _normalize_business_type(val: Any) -> BusinessType:
    if isinstance(val, BusinessType):
        return val
    if not val:
        return BusinessType.STORE
    val_str = str(val).strip()
    for b in BusinessType:
        if val_str in (b.name, b.value, b.name.lower()):
            return b
    return BusinessType.STORE


def _normalize_business_field(val: Any) -> BusinessField:
    if isinstance(val, BusinessField):
        return val
    if not val:
        return BusinessField.OTHER
    val_str = str(val).strip()
    for b in BusinessField:
        if val_str in (b.name, b.value, b.name.lower()):
            return b
    return BusinessField.OTHER


# ==============================================================================
# ۱. داشبورد و شاخص‌های کلان سیستم برای مدیر کل
# ==============================================================================

def get_dashboard_metrics(db: Session) -> Dict[str, Any]:
    """دریافت آمار جامع و زنده کل سیستم برای مدیر کل"""
    # آمار کاربران
    total_users = db.scalar(select(func.count(User.id))) or 0
    active_users = db.scalar(select(func.count(User.id)).where(User.is_active == True)) or 0
    suspended_users = db.scalar(select(func.count(User.id)).where(User.is_active == False)) or 0
    
    # آمار کسب و کارها
    total_businesses = db.scalar(
        select(func.count(Business.id)).where(Business.deleted_at.is_(None))
    ) or 0
    active_businesses = db.scalar(
        select(func.count(Business.id)).where(
            Business.deleted_at.is_(None),
            Business.is_active == True,
        )
    ) or 0
    suspended_businesses = db.scalar(
        select(func.count(Business.id)).where(
            Business.deleted_at.is_(None),
            Business.is_active == False,
        )
    ) or 0
    deleted_businesses = db.scalar(
        select(func.count(Business.id)).where(Business.deleted_at.is_not(None))
    ) or 0

    # آمار اسناد و عملیات مالی
    total_documents = db.scalar(select(func.count(Document.id))) or 0
    total_persons = db.scalar(select(func.count(Person.id))) or 0
    total_accounts = db.scalar(select(func.count(Account.id))) or 0
    
    # گردش مالی کل (جمع بدهکار در کل سیستم)
    total_turnover = db.scalar(select(func.coalesce(func.sum(DocumentLine.debit), 0))) or 0

    # ۱۰ فعالیت اخیر مدیران و سیستم
    recent_logs_stmt = (
        select(ActivityLog)
        .order_by(ActivityLog.created_at.desc())
        .limit(10)
    )
    recent_logs = db.execute(recent_logs_stmt).scalars().all()
    recent_activities = []
    for log in recent_logs:
        recent_activities.append({
            "id": log.id,
            "user_id": log.user_id,
            "business_id": log.business_id,
            "category": log.category,
            "action": log.action,
            "description": log.description,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        })

    return {
        "users": {
            "total": total_users,
            "active": active_users,
            "suspended": suspended_users,
        },
        "businesses": {
            "total": total_businesses,
            "active": active_businesses,
            "suspended": suspended_businesses,
            "deleted": deleted_businesses,
        },
        "financial_and_data": {
            "total_documents": total_documents,
            "total_persons": total_persons,
            "total_accounts": total_accounts,
            "total_turnover": float(total_turnover),
        },
        "recent_activities": recent_activities,
    }


# ==============================================================================
# ۲. مدیریت جامع کاربران توسط مدیر کل
# ==============================================================================

def list_users(
    db: Session,
    query: Optional[str] = None,
    is_active: Optional[bool] = None,
    role: Optional[str] = None,
    sort_by: Optional[str] = "id",
    sort_desc: bool = True,
    created_from: Optional[str] = None,
    created_to: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
) -> Dict[str, Any]:
    """دریافت لیست کاربران با امکان جستجو، فیلتر وضعیت و نقش، بازه تاریخ، مرتب‌سازی و صفحه‌بندی"""
    page = max(1, page)
    limit = max(1, min(limit, 100))
    offset = (page - 1) * limit

    stmt = select(User)

    if query:
        raw_q = query.strip()
        p_digits = "۰۱۲۳۴۵۶۷۸۹"
        a_digits = "٠١٢٣٤٥٦٧٨٩"
        norm_q = raw_q
        for i in range(10):
            norm_q = norm_q.replace(p_digits[i], str(i)).replace(a_digits[i], str(i))
        like_expr = f"%{norm_q}%"
        search_conds = [
            User.first_name.ilike(f"%{raw_q}%"),
            User.last_name.ilike(f"%{raw_q}%"),
            User.email.ilike(like_expr),
            User.mobile.ilike(like_expr),
        ]
        # Support searching Iranian mobile with 09... or +989...
        digits_only = "".join(ch for ch in norm_q if ch.isdigit())
        if len(digits_only) >= 4:
            search_conds.append(User.mobile.ilike(f"%{digits_only[-9:]}%"))
        if norm_q.lstrip("#").isdigit():
            search_conds.append(User.id == int(norm_q.lstrip("#")))
        stmt = stmt.where(or_(*search_conds))

    if is_active is not None:
        stmt = stmt.where(User.is_active == is_active)

    if created_from:
        try:
            dt_from = datetime.fromisoformat(created_from.strip())
            stmt = stmt.where(User.created_at >= dt_from)
        except Exception:
            pass
    if created_to:
        try:
            dt_to = datetime.fromisoformat(created_to.strip())
            if len(created_to.strip()) == 10:
                dt_to = dt_to + timedelta(days=1)
            stmt = stmt.where(User.created_at < dt_to)
        except Exception:
            pass

    if role:
        r = role.strip()
        r_low = r.lower()
        from adapters.db.models.permission_workgroup import PermissionWorkgroup, PermissionWorkgroupMember
        if r_low in ("general_manager", "superadmin", "مدیر کل"):
            stmt = stmt.where(
                or_(
                    User.app_permissions.contains({"superadmin": True}),
                    User.app_permissions.contains({"general_manager": True}),
                    User.app_permissions.contains({"مدیر کل": True}),
                )
            )
        elif r_low == "normal":
            member_subq = (
                select(PermissionWorkgroupMember.user_id)
                .join(PermissionWorkgroup, PermissionWorkgroup.id == PermissionWorkgroupMember.workgroup_id)
                .where(
                    PermissionWorkgroupMember.is_active == True,
                    PermissionWorkgroupMember.business_id.is_(None),
                    PermissionWorkgroup.is_active == True,
                )
            )
            stmt = stmt.where(
                ~User.app_permissions.contains({"superadmin": True}),
                ~User.app_permissions.contains({"general_manager": True}),
                ~User.app_permissions.contains({"مدیر کل": True}),
                ~User.id.in_(member_subq),
            )
        elif r_low.startswith("wg:"):
            wg_key = r[3:].strip()
            wg_cond = (
                PermissionWorkgroup.id == int(wg_key)
                if wg_key.isdigit()
                else PermissionWorkgroup.slug == wg_key
            )
            member_subq = (
                select(PermissionWorkgroupMember.user_id)
                .join(PermissionWorkgroup, PermissionWorkgroup.id == PermissionWorkgroupMember.workgroup_id)
                .where(
                    PermissionWorkgroupMember.is_active == True,
                    PermissionWorkgroupMember.business_id.is_(None),
                    PermissionWorkgroup.is_active == True,
                    wg_cond,
                )
            )
            stmt = stmt.where(User.id.in_(member_subq))
        elif r_low == "support_operator":
            stmt = stmt.where(User.app_permissions.contains({"support_operator": True}))

    # شمارش کل رکوردها
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = db.scalar(count_stmt) or 0

    # مرتب‌سازی سمت سرور
    sort_key = (sort_by or "id").strip().lower()
    if sort_key == "name":
        order_col = User.first_name
    elif sort_key == "created_at":
        order_col = User.created_at
    elif sort_key == "last_activity_at":
        order_col = User.last_activity_at
    else:
        order_col = User.id

    stmt = stmt.order_by(order_col.desc() if sort_desc else order_col.asc()).offset(offset).limit(limit)
    users = db.execute(stmt).scalars().all()

    # دریافت یک‌باره گروه‌های کاری سراسری کاربران این صفحه
    user_ids = [u.id for u in users]
    user_workgroups_map: Dict[int, List[Dict[str, Any]]] = {uid: [] for uid in user_ids}
    if user_ids:
        try:
            from adapters.db.models.permission_workgroup import PermissionWorkgroup, PermissionWorkgroupMember
            wg_rows = (
                db.query(PermissionWorkgroupMember, PermissionWorkgroup)
                .join(PermissionWorkgroup, PermissionWorkgroup.id == PermissionWorkgroupMember.workgroup_id)
                .filter(
                    PermissionWorkgroupMember.user_id.in_(user_ids),
                    PermissionWorkgroupMember.is_active == True,
                    PermissionWorkgroupMember.business_id.is_(None),
                    PermissionWorkgroup.is_active == True,
                )
                .order_by(PermissionWorkgroup.id.asc())
                .all()
            )
            for m, wg in wg_rows:
                user_workgroups_map.setdefault(m.user_id, []).append({
                    "id": wg.id,
                    "name": wg.name,
                    "slug": wg.slug,
                    "icon": wg.icon,
                    "color": wg.color,
                })
        except Exception:
            pass

    items = []
    now = datetime.utcnow()
    for u in users:
        # تعداد کسب‌وکارهای تحت مالکیت
        owned_count = db.scalar(
            select(func.count(Business.id)).where(
                Business.owner_id == u.id,
                Business.deleted_at.is_(None),
            )
        ) or 0

        # تعداد نشست‌های فعال
        active_sessions = db.scalar(
            select(func.count(ApiKey.id)).where(
                ApiKey.user_id == u.id,
                ApiKey.revoked_at.is_(None),
                or_(ApiKey.expires_at.is_(None), ApiKey.expires_at > now),
            )
        ) or 0

        is_gm = bool(
            u.app_permissions
            and (
                u.app_permissions.get("superadmin")
                or u.app_permissions.get("general_manager")
                or u.app_permissions.get("مدیر کل")
            )
        )

        items.append({
            "id": u.id,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "full_name": f"{u.first_name or ''} {u.last_name or ''}".strip() or "بدون نام",
            "email": u.email,
            "mobile": u.mobile,
            "is_active": u.is_active,
            "email_verified": u.email_verified,
            "mobile_verified": u.mobile_verified,
            "referral_code": u.referral_code,
            "app_permissions": u.app_permissions or {},
            "is_general_manager": is_gm,
            "is_superadmin": is_gm,
            "workgroups": user_workgroups_map.get(u.id, []),
            "owned_businesses_count": owned_count,
            "active_sessions_count": active_sessions,
            "created_at": u.created_at.isoformat() if u.created_at else None,
            "last_activity_at": u.last_activity_at.isoformat() if u.last_activity_at else None,
        })

    return {
        "items": items,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit if total > 0 else 1,
        },
    }


def get_user_detail(db: Session, user_id: int) -> Dict[str, Any]:
    """دریافت جزییات کامل کاربر به همراه کسب‌وکارهای او و نشست‌های فعال"""
    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    # کسب‌وکارهای تحت مالکیت
    owned_businesses = db.execute(
        select(Business).where(Business.owner_id == user.id, Business.deleted_at.is_(None))
    ).scalars().all()

    # عضویت در کسب‌وکارهای دیگر
    perm_repo = BusinessPermissionRepository(db)
    memberships = perm_repo.get_user_member_businesses(user.id)

    memberships_data = []
    for m in memberships:
        biz = db.get(Business, m.business_id)
        if biz and biz.deleted_at is None:
            memberships_data.append({
                "business_id": biz.id,
                "business_name": biz.name,
                "permissions": m.business_permissions or {},
                "membership_expires_at": m.membership_expires_at.isoformat() if m.membership_expires_at else None,
            })

    # نشست‌های فعال
    now = datetime.utcnow()
    active_keys = db.execute(
        select(ApiKey).where(
            ApiKey.user_id == user.id,
            ApiKey.revoked_at.is_(None),
            or_(ApiKey.expires_at.is_(None), ApiKey.expires_at > now),
        )
    ).scalars().all()

    sessions = [
        {
            "id": k.id,
            "name": k.name,
            "key_type": k.key_type,
            "ip": k.ip,
            "user_agent": k.user_agent,
            "created_at": k.created_at.isoformat() if k.created_at else None,
            "last_used_at": k.last_used_at.isoformat() if k.last_used_at else None,
            "expires_at": k.expires_at.isoformat() if k.expires_at else None,
        }
        for k in active_keys
    ]

    is_gm = bool(
        user.app_permissions
        and (
            user.app_permissions.get("superadmin")
            or user.app_permissions.get("general_manager")
            or user.app_permissions.get("مدیر کل")
        )
    )

    # عضویت در گروه‌های کاری و دسترسی مؤثر اپلیکیشن
    workgroup_memberships = []
    effective_app_info = {}
    try:
        from adapters.db.models.permission_workgroup import PermissionWorkgroupMember
        from app.services.workgroups_service import calculate_user_effective_app_permissions

        wg_members = (
            db.query(PermissionWorkgroupMember)
            .filter(PermissionWorkgroupMember.user_id == user.id)
            .order_by(PermissionWorkgroupMember.id.asc())
            .all()
        )
        for m in wg_members:
            wg = m.workgroup
            biz_name = "سراسری / تمام کسب‌وکارها"
            if m.business_id:
                biz_obj = db.get(Business, m.business_id)
                biz_name = biz_obj.name if biz_obj else f"کسب‌وکار #{m.business_id}"
            m_dict = m.to_dict()
            m_dict["workgroup"] = {
                "id": wg.id,
                "name": wg.name,
                "slug": wg.slug,
                "icon": wg.icon,
                "color": wg.color,
                "is_active": wg.is_active,
            } if wg else None
            m_dict["business_name"] = biz_name
            workgroup_memberships.append(m_dict)
        effective_app_info = calculate_user_effective_app_permissions(db, user.id)
    except Exception:
        pass

    return {
        "id": user.id,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": f"{user.first_name or ''} {user.last_name or ''}".strip() or "بدون نام",
        "email": user.email,
        "mobile": user.mobile,
        "is_active": user.is_active,
        "email_verified": user.email_verified,
        "mobile_verified": user.mobile_verified,
        "referral_code": user.referral_code,
        "telegram_chat_id": getattr(user, "telegram_chat_id", None),
        "bale_chat_id": getattr(user, "bale_chat_id", None),
        "signature_file_id": getattr(user, "signature_file_id", None),
        "app_permissions": user.app_permissions or {},
        "effective_app_permissions": effective_app_info.get("effective_app_permissions", user.app_permissions or {}),
        "app_permission_sources": effective_app_info.get("permission_sources", {}),
        "is_general_manager": is_gm,
        "is_superadmin": is_gm,
        "workgroup_memberships": workgroup_memberships,
        "owned_businesses": [
            {
                "id": b.id,
                "name": b.name,
                "business_type": b.business_type,
                "is_active": getattr(b, "is_active", True),
                "created_at": b.created_at.isoformat() if b.created_at else None,
            }
            for b in owned_businesses
        ],
        "memberships": memberships_data,
        "active_sessions": sessions,
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "updated_at": user.updated_at.isoformat() if user.updated_at else None,
        "last_activity_at": user.last_activity_at.isoformat() if user.last_activity_at else None,
    }


def create_user_by_gm(
    db: Session,
    admin_id: int,
    data: Dict[str, Any],
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """ایجاد مستقیم کاربر جدید توسط مدیر کل با رمز عبور و دسترسی‌های دلخواه"""
    email = data.get("email")
    mobile = data.get("mobile")
    password = data.get("password")
    first_name = data.get("first_name")
    last_name = data.get("last_name")
    full_name = data.get("full_name")
    if full_name is not None and not first_name and not last_name:
        parts = str(full_name).strip().split(None, 1)
        first_name = parts[0] if parts else None
        last_name = parts[1] if len(parts) > 1 else None
    is_active = data.get("is_active", True)
    is_gm = data.get("is_general_manager", False)
    app_permissions = dict(data.get("app_permissions") or {})

    if not mobile and not email:
        raise ApiError("INVALID_INPUT", "حداقل یکی از موارد شماره موبایل یا ایمیل الزامی است", http_status=400)
    if not password:
        raise ApiError("INVALID_INPUT", "رمز عبور الزامی است", http_status=400)

    # بررسی عدم تکراری بودن
    if email:
        existing_email = db.scalar(select(User).where(User.email == email))
        if existing_email:
            raise ApiError("EMAIL_EXISTS", "این ایمیل قبلاً ثبت شده است", http_status=409)
    if mobile:
        existing_mobile = db.scalar(select(User).where(User.mobile == mobile))
        if existing_mobile:
            raise ApiError("MOBILE_EXISTS", "این شماره موبایل قبلاً ثبت شده است", http_status=409)

    if is_gm:
        app_permissions["superadmin"] = True
        app_permissions["general_manager"] = True
        app_permissions["مدیر کل"] = True

    pwd_hash = hash_password(password)
    ref_code = _generate_referral_code(db)

    new_user = User(
        email=email,
        mobile=mobile,
        password_hash=pwd_hash,
        first_name=first_name,
        last_name=last_name,
        referral_code=ref_code,
        is_active=is_active,
        email_verified=bool(email),
        mobile_verified=bool(mobile),
        app_permissions=app_permissions,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="create_user",
        description=f"ایجاد کاربر جدید با شناسه {new_user.id} ({mobile or email}) توسط مدیر کل",
        entity_type="user",
        entity_id=new_user.id,
        after_data={
            "user_id": new_user.id,
            "mobile": mobile,
            "email": email,
            "is_active": is_active,
            "app_permissions": app_permissions,
        },
        request=request,
    )

    _invalidate_users_cache()
    return get_user_detail(db, new_user.id)


def update_user_by_gm(
    db: Session,
    admin_id: int,
    user_id: int,
    data: Dict[str, Any],
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """ویرایش کامل مشخصات هویتی، وضعیت‌ها، تاییدیه‌ها، شناسه‌های پیام‌رسان و رمز کاربر توسط مدیر"""
    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    before_data = {
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "mobile": user.mobile,
        "is_active": user.is_active,
        "email_verified": user.email_verified,
        "mobile_verified": user.mobile_verified,
        "referral_code": user.referral_code,
        "telegram_chat_id": user.telegram_chat_id,
        "bale_chat_id": user.bale_chat_id,
    }

    if "full_name" in data and "first_name" not in data and "last_name" not in data:
        fn = (data["full_name"] or "").strip() if data["full_name"] is not None else ""
        if fn:
            parts = fn.split(None, 1)
            user.first_name = parts[0]
            user.last_name = parts[1] if len(parts) > 1 else None
        else:
            user.first_name = None
            user.last_name = None
    if "first_name" in data:
        val = (data["first_name"] or "").strip() if data["first_name"] is not None else None
        user.first_name = val or None
    if "last_name" in data:
        val = (data["last_name"] or "").strip() if data["last_name"] is not None else None
        user.last_name = val or None
    if "email" in data:
        new_email = (data["email"] or "").strip() or None
        if new_email != user.email:
            if new_email:
                exists = db.scalar(select(User).where(User.email == new_email, User.id != user.id))
                if exists:
                    raise ApiError("EMAIL_EXISTS", "این ایمیل قبلاً ثبت شده است", http_status=409)
            user.email = new_email
    if "mobile" in data:
        new_mobile = (data["mobile"] or "").strip() or None
        if new_mobile != user.mobile:
            if new_mobile:
                exists = db.scalar(select(User).where(User.mobile == new_mobile, User.id != user.id))
                if exists:
                    raise ApiError("MOBILE_EXISTS", "این شماره موبایل قبلاً ثبت شده است", http_status=409)
            user.mobile = new_mobile
    if "referral_code" in data and data["referral_code"] is not None:
        new_ref = str(data["referral_code"]).strip()
        if not new_ref:
            raise ApiError("INVALID_INPUT", "کد معرف نمی‌تواند خالی باشد", http_status=400)
        if new_ref != user.referral_code:
            exists = db.scalar(select(User).where(User.referral_code == new_ref, User.id != user.id))
            if exists:
                raise ApiError("REFERRAL_EXISTS", "این کد معرف قبلاً برای کاربر دیگری ثبت شده است", http_status=409)
            user.referral_code = new_ref
    if "email_verified" in data and data["email_verified"] is not None:
        user.email_verified = bool(data["email_verified"])
    if "mobile_verified" in data and data["mobile_verified"] is not None:
        user.mobile_verified = bool(data["mobile_verified"])
    if "telegram_chat_id" in data:
        tg = data["telegram_chat_id"]
        user.telegram_chat_id = int(tg) if tg not in (None, "") else None
    if "bale_chat_id" in data:
        bl = data["bale_chat_id"]
        user.bale_chat_id = int(bl) if bl not in (None, "") else None
    if "is_active" in data and data["is_active"] is not None:
        next_active = bool(data["is_active"])
        if not next_active and admin_id == user_id:
            raise ApiError("FORBIDDEN", "مدیر نمی‌تواند حساب خود را غیرفعال کند", http_status=400)
        if user.is_active and not next_active:
            _revoke_all_user_api_keys(db, user_id)
        user.is_active = next_active
    if data.get("password"):
        pwd = str(data["password"])
        if len(pwd) < 6:
            raise ApiError("INVALID_PASSWORD", "رمز عبور باید حداقل ۶ کاراکتر باشد", http_status=400)
        user.password_hash = hash_password(pwd)
        if data.get("revoke_existing_sessions", True):
            _revoke_all_user_api_keys(db, user_id)

    if not user.mobile and not user.email:
        raise ApiError("INVALID_INPUT", "حداقل یکی از موارد ایمیل یا شماره موبایل باید برای کاربر ثبت باشد", http_status=400)

    user.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(user)

    after_data = {
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "mobile": user.mobile,
        "is_active": user.is_active,
        "email_verified": user.email_verified,
        "mobile_verified": user.mobile_verified,
        "referral_code": user.referral_code,
        "telegram_chat_id": user.telegram_chat_id,
        "bale_chat_id": user.bale_chat_id,
    }

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="update_user",
        description=f"ویرایش کامل اطلاعات کاربر {user.id} توسط مدیر",
        entity_type="user",
        entity_id=user.id,
        before_data=before_data,
        after_data=after_data,
        request=request,
    )

    _invalidate_users_cache()
    return get_user_detail(db, user.id)


def change_user_id_by_gm(
    db: Session,
    admin_id: int,
    user_id: int,
    new_id: int,
    reason: Optional[str] = None,
    dry_run: bool = False,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """تغییر امن شناسه عددی کاربر (Primary Key) همراه با به‌روزرسانی تمام کلیدهای خارجی وابسته."""
    from sqlalchemy import inspect, text

    if new_id <= 0:
        raise ApiError("INVALID_INPUT", "شناسه جدید باید عدد صحیح مثبت و بزرگ‌تر از صفر باشد", http_status=400)
    if new_id == user_id:
        raise ApiError("INVALID_INPUT", "شناسه جدید با شناسه فعلی یکسان است", http_status=400)

    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    conflict = db.get(User, new_id)
    if conflict:
        raise ApiError(
            "USER_ID_EXISTS",
            f"شناسه #{new_id} قبلاً برای کاربر دیگری ثبت شده است",
            http_status=409,
        )

    is_target_gm = bool(
        (user.app_permissions or {}).get("superadmin")
        or (user.app_permissions or {}).get("general_manager")
        or (user.app_permissions or {}).get("مدیر کل")
    )
    warning_msg = None
    if user_id == 1 or is_target_gm:
        warning_msg = "هشدار: این کاربر مدیر کل / کاربر #1 است. تغییر شناسه تمام نشست‌های فعال او را باطل می‌کند."

    # پیدا کردن تمام ستون‌های وابسته (Foreign Key) به users.id به‌صورت پویا (شامل self-FK روی users)
    bind = db.get_bind()
    dialect = bind.dialect.name if bind is not None else ""
    fk_refs: List[Tuple[str, str]] = []
    try:
        inspector = inspect(bind)
        for table_name in inspector.get_table_names():
            for fk in inspector.get_foreign_keys(table_name):
                if fk.get("referred_table") == "users" and fk.get("referred_columns") == ["id"]:
                    for col in fk.get("constrained_columns", []):
                        pair = (table_name, col)
                        if pair not in fk_refs:
                            fk_refs.append(pair)
    except Exception:
        from adapters.db.session import Base
        for table in Base.metadata.tables.values():
            for col in table.columns:
                for fk in col.foreign_keys:
                    if fk.column.table.name == "users" and fk.column.name == "id":
                        pair = (table.name, col.name)
                        if pair not in fk_refs:
                            fk_refs.append(pair)

    affected_tables: List[Dict[str, Any]] = []
    total_affected = 0
    for table_name, col_name in fk_refs:
        try:
            cnt = db.execute(
                text(f'SELECT COUNT(*) FROM "{table_name}" WHERE "{col_name}" = :old_id'),
                {"old_id": user_id},
            ).scalar() or 0
            if cnt > 0:
                affected_tables.append({"table": table_name, "column": col_name, "count": int(cnt)})
                total_affected += int(cnt)
        except Exception:
            continue

    if dry_run:
        return {
            "dry_run": True,
            "old_id": user_id,
            "new_id": new_id,
            "user_name": f"{user.first_name or ''} {user.last_name or ''}".strip() or "بدون نام",
            "total_dependent_records": total_affected,
            "affected_tables": affected_tables,
            "warning": warning_msg,
        }

    # ابطال نشست‌های فعال قبل از تغییر شناسه و flush فوری روی دیتابیس
    revoked_sessions = _revoke_all_user_api_keys(db, user_id)
    if revoked_sessions:
        db.flush()

    import secrets as _secrets

    try:
        # الگوریتم ایمن و کاملاً سازگار با PostgreSQL بدون نیاز به DEFERRABLE یا ON UPDATE CASCADE:
        # ۱) خواندن تمام ستون‌های رکورد فعلی
        users_table = User.__table__
        old_row = db.execute(
            select(users_table).where(users_table.c.id == user_id)
        ).mappings().first()
        if not old_row:
            raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

        row_data = dict(old_row)
        row_data["id"] = new_id
        row_data["updated_at"] = datetime.utcnow()
        if row_data.get("referred_by_user_id") == user_id:
            row_data["referred_by_user_id"] = new_id

        # ۲) آزادسازی موقت ستون‌های UNIQUE روی رکورد قدیمی
        nonce = _secrets.token_hex(3)
        tmp_updates: Dict[str, Any] = {}
        if row_data.get("email") is not None:
            tmp_updates["email"] = f"_e_{user_id}_{nonce}@tmp.local"
        if row_data.get("mobile") is not None:
            tmp_updates["mobile"] = f"_m_{user_id}_{nonce}"[:32]
        if row_data.get("referral_code") is not None:
            tmp_updates["referral_code"] = f"_r_{user_id}_{nonce}"[:32]
        if tmp_updates:
            db.execute(
                users_table.update().where(users_table.c.id == user_id).values(**tmp_updates)
            )

        # ۳) درج رکورد جدید با id = new_id و مقادیر اصلی
        db.execute(users_table.insert().values(**row_data))

        # ۴) انتقال تمام کلیدهای خارجی (شامل self-FK روی users) به new_id
        for item in affected_tables:
            t_name = item["table"]
            c_name = item["column"]
            db.execute(
                text(f'UPDATE "{t_name}" SET "{c_name}" = :new_id WHERE "{c_name}" = :old_id'),
                {"new_id": new_id, "old_id": user_id},
            )

        # ۵) حذف رکورد قدیمی (تمام ارجاعات به new_id منتقل شده‌اند)
        db.execute(users_table.delete().where(users_table.c.id == user_id))

        # ۶) به‌روزرسانی sequence در PostgreSQL
        if dialect == "postgresql":
            db.execute(
                text(
                    "SELECT setval(pg_get_serial_sequence('users', 'id'), "
                    "GREATEST((SELECT COALESCE(MAX(id), 1) FROM users), :new_id), true)"
                ),
                {"new_id": new_id},
            )

        db.commit()
        db.expire_all()
    except ApiError:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise ApiError(
            "USER_ID_CHANGE_FAILED",
            f"خطا در تغییر شناسه کاربر: {exc}",
            http_status=500,
        )

    # ثبت در لاگ ممیزی (از شناسه جدید ادمین اگر خودش را تغییر داده باشد استفاده کن)
    actor_id = new_id if admin_id == user_id else admin_id
    log_activity(
        db=db,
        user_id=actor_id,
        category="admin",
        action="change_user_id",
        description=f"تغییر شناسه عددی کاربر از #{user_id} به #{new_id} توسط مدیر کل",
        entity_type="user",
        entity_id=new_id,
        before_data={"id": user_id},
        after_data={
            "id": new_id,
            "reason": (reason or "").strip() or None,
            "revoked_sessions": revoked_sessions,
            "total_dependent_records": total_affected,
        },
        request=request,
    )

    _invalidate_users_cache()
    try:
        cache = get_cache()
        cache.delete(f"user:{user_id}")
        cache.delete(f"user:{new_id}")
    except Exception:
        pass

    return {
        "old_id": user_id,
        "new_id": new_id,
        "revoked_sessions": revoked_sessions,
        "total_dependent_records": total_affected,
        "affected_tables": affected_tables,
        "warning": warning_msg,
        "message": f"شناسه کاربر با موفقیت از #{user_id} به #{new_id} تغییر یافت. تمام نشست‌های فعال کاربر باطل شدند.",
    }


def suspend_user(
    db: Session,
    admin_id: int,
    user_id: int,
    reason: Optional[str] = None,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """
    مسدودسازی فوری کاربر توسط مدیر کل.
    همچنین تمام نشست‌ها و توکن‌های فعال کاربر بلافاصله باطل می‌شوند تا فوراً از سیستم خارج شود.
    """
    if admin_id == user_id:
        raise ApiError("FORBIDDEN", "مدیر کل نمی‌تواند حساب خود را مسدود کند", http_status=400)

    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    user.is_active = False
    user.updated_at = datetime.utcnow()

    # ابطال فوری کلیه نشست‌ها (Active API Keys)
    revoked_count = _revoke_all_user_api_keys(db, user_id)

    db.commit()
    db.refresh(user)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="suspend_user",
        description=f"مسدودسازی حساب کاربر {user.id} به علت: {reason or 'ذکر نشده'} و ابطال {revoked_count} نشست فعال",
        entity_type="user",
        entity_id=user.id,
        extra_info={"reason": reason, "revoked_sessions": revoked_count},
        request=request,
    )

    _invalidate_users_cache()
    return {
        "user_id": user.id,
        "is_active": False,
        "revoked_sessions_count": revoked_count,
        "message": "کاربر با موفقیت مسدود شد و تمامی نشست‌های فعال وی باطل گردید.",
    }


def activate_user(
    db: Session,
    admin_id: int,
    user_id: int,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """فعالسازی مجدد حساب کاربر توسط مدیر کل"""
    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    user.is_active = True
    user.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(user)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="activate_user",
        description=f"فعالسازی مجدد حساب کاربر {user.id} توسط مدیر کل",
        entity_type="user",
        entity_id=user.id,
        request=request,
    )

    _invalidate_users_cache()
    return {
        "user_id": user.id,
        "is_active": True,
        "message": "حساب کاربر با موفقیت فعال شد.",
    }


def set_user_password(
    db: Session,
    admin_id: int,
    user_id: int,
    new_password: str,
    revoke_sessions: bool = True,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """تغییر اجباری رمز عبور کاربر بدون نیاز به کد تأیید (مخصوص مدیر کل)"""
    if not new_password or len(new_password) < 6:
        raise ApiError("INVALID_PASSWORD", "رمز عبور باید حداقل ۶ کاراکتر باشد", http_status=400)

    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    user.password_hash = hash_password(new_password)
    user.updated_at = datetime.utcnow()

    revoked_count = 0
    if revoke_sessions:
        revoked_count = _revoke_all_user_api_keys(db, user_id)

    db.commit()
    db.refresh(user)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="set_user_password",
        description=f"تغییر اجباری رمز عبور کاربر {user.id} توسط مدیر کل (ابطال {revoked_count} نشست)",
        entity_type="user",
        entity_id=user.id,
        extra_info={"revoked_sessions": revoked_count},
        request=request,
    )

    return {
        "user_id": user.id,
        "revoked_sessions_count": revoked_count,
        "message": "رمز عبور با موفقیت تغییر کرد.",
    }


def update_user_app_permissions(
    db: Session,
    admin_id: int,
    user_id: int,
    permissions: Dict[str, bool],
    is_general_manager: Optional[bool] = None,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """تخصیص یا سلب دسترسی‌های سیستمی و نقش مدیر کل برای یک کاربر"""
    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    before_permissions = dict(user.app_permissions or {})
    merged_permissions = dict(before_permissions)
    merged_permissions.update(permissions)

    if is_general_manager is True:
        merged_permissions["superadmin"] = True
        merged_permissions["general_manager"] = True
        merged_permissions["مدیر کل"] = True
    elif is_general_manager is False:
        # جلوگیری از سلب دسترسی مدیر کل از خودش اگر کاربر خود مدیر کل است
        if admin_id == user_id:
            raise ApiError("FORBIDDEN", "مدیر کل نمی‌تواند نقش مدیر کل را از خود سلب کند", http_status=400)
        merged_permissions.pop("superadmin", None)
        merged_permissions.pop("general_manager", None)
        merged_permissions.pop("مدیر کل", None)

    user.app_permissions = merged_permissions
    user.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(user)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="update_app_permissions",
        description=f"به‌روزرسانی دسترسی‌های سیستمی کاربر {user.id} توسط مدیر کل",
        entity_type="user",
        entity_id=user.id,
        before_data={"permissions": before_permissions},
        after_data={"permissions": merged_permissions},
        request=request,
    )

    _invalidate_users_cache()
    return {
        "user_id": user.id,
        "app_permissions": user.app_permissions,
        "is_general_manager": bool(
            user.app_permissions.get("superadmin")
            or user.app_permissions.get("general_manager")
            or user.app_permissions.get("مدیر کل")
        ),
        "message": "دسترسی‌های سیستمی کاربر با موفقیت به‌روزرسانی شد.",
    }


def impersonate_user(
    db: Session,
    admin_id: int,
    user_id: int,
    duration_hours: int = 24,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """
    ورود نیابتی به حساب کاربر (Impersonation):
    تولید توکن معتبر موقت برای مشاهده اپلیکیشن دقیقاً از دید آن کاربر، بدون نیاز به دانستن رمز عبور وی.
    """
    target_user = db.get(User, user_id)
    if not target_user:
        raise ApiError("USER_NOT_FOUND", "کاربر هدف یافت نشد", http_status=404)
    if not target_user.is_active:
        raise ApiError("USER_SUSPENDED", "امکان ورود نیابتی به حساب کاربر مسدود شده وجود ندارد", http_status=400)

    duration_hours = max(1, min(duration_hours, 72))
    expires_at = datetime.utcnow() + timedelta(hours=duration_hours)

    key_id, plain_token = create_personal_key(
        db=db,
        user_id=target_user.id,
        name=f"ورود نیابتی مدیر کل (شناسه ادمین {admin_id})",
        scopes="all",
        expires_at=expires_at,
    )

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="impersonate_user",
        description=f"ورود نیابتی مدیر کل {admin_id} به حساب کاربر {target_user.id} ({target_user.mobile or target_user.email})",
        entity_type="user",
        entity_id=target_user.id,
        extra_info={"key_id": key_id, "duration_hours": duration_hours},
        request=request,
    )

    return {
        "impersonated_user": {
            "id": target_user.id,
            "full_name": f"{target_user.first_name or ''} {target_user.last_name or ''}".strip(),
            "mobile": target_user.mobile,
            "email": target_user.email,
        },
        "token": plain_token,
        "key_id": key_id,
        "expires_at": expires_at.isoformat(),
        "message": "توکن ورود نیابتی با موفقیت صادر شد.",
    }


def revoke_single_session(
    db: Session,
    admin_id: int,
    user_id: int,
    key_id: int,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """ابطال یک نشست مشخص کاربر"""
    key = db.get(ApiKey, key_id)
    if not key or key.user_id != user_id:
        raise ApiError("SESSION_NOT_FOUND", "نشست مورد نظر یافت نشد", http_status=404)
    if key.revoked_at is None:
        key.revoked_at = datetime.utcnow()
        db.commit()
    if key.key_hash:
        _invalidate_api_key_caches([key.key_hash])
    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="revoke_session",
        description=f"ابطال نشست #{key_id} کاربر {user_id} توسط مدیر",
        entity_type="api_key",
        entity_id=key_id,
        request=request,
    )
    return {"user_id": user_id, "key_id": key_id, "revoked": True, "message": "نشست با موفقیت باطل شد."}


def terminate_user_sessions(
    db: Session,
    admin_id: int,
    user_id: int,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """خروج اجباری و ابطال تمام نشست‌های کاربر"""
    revoked_count = _revoke_all_user_api_keys(db, user_id)

    db.commit()

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="terminate_sessions",
        description=f"ابطال تمام نشست‌های کاربر {user_id} توسط مدیر کل ({revoked_count} توکن باطل شد)",
        entity_type="user",
        entity_id=user_id,
        extra_info={"revoked_count": revoked_count},
        request=request,
    )

    return {
        "user_id": user_id,
        "revoked_sessions_count": revoked_count,
        "message": f"تعداد {revoked_count} نشست فعال با موفقیت باطل گردید.",
    }


def delete_user(
    db: Session,
    admin_id: int,
    user_id: int,
    force: bool = False,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """حذف امن کاربر توسط مدیر کل با مدیریت کامل کلیدهای خارجی (FK) و حفظ تاریخچه."""
    from sqlalchemy import inspect, text

    if admin_id == user_id:
        raise ApiError("FORBIDDEN", "مدیر کل نمی‌تواند حساب خود را حذف کند", http_status=400)

    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    # بررسی مالکیت کسب‌وکارهای فعال
    owned_count = db.scalar(
        select(func.count(Business.id)).where(Business.owner_id == user.id, Business.deleted_at.is_(None))
    ) or 0

    if owned_count > 0 and not force:
        raise ApiError(
            "USER_OWNS_BUSINESSES",
            f"این کاربر مالک {owned_count} کسب‌وکار فعال است. ابتدا باید مالکیت آن‌ها را انتقال دهید یا گزینه force را فعال نمایید.",
            http_status=400,
        )

    user_info = f"{user.id} ({user.mobile or user.email})"

    # جداول احراز هویت/تنظیمات شخصی/عضویت که با حذف کاربر قابل پاک‌سازی هستند
    safe_delete_tables = {
        "api_keys",
        "business_permissions",
        "permission_workgroup_members",
        "user_passkeys",
        "webauthn_challenges",
        "otp_login_sessions",
        "password_resets",
        "email_verification_tokens",
        "mobile_verification_tokens",
        "user_ui_preferences",
        "business_user_menu_preferences",
        "business_user_quick_links",
        "profile_user_dashboard_layouts",
        "data_table_user_column_settings",
        "bale_link_tokens",
        "messenger_operator_sessions",
    }

    # ابطال توکن‌ها و پاک‌سازی کش نشست‌ها
    _revoke_all_user_api_keys(db, user_id)
    db.flush()

    bind = db.get_bind()
    inspector = inspect(bind)
    blocking_refs: List[str] = []
    nullified_tables: List[Dict[str, Any]] = []
    deleted_tables: List[Dict[str, Any]] = []

    fk_refs: List[Tuple[str, str]] = []
    try:
        for table_name in inspector.get_table_names():
            for fk in inspector.get_foreign_keys(table_name):
                if fk.get("referred_table") == "users" and fk.get("referred_columns") == ["id"]:
                    for col in fk.get("constrained_columns", []):
                        pair = (table_name, col)
                        if pair not in fk_refs:
                            fk_refs.append(pair)
    except Exception:
        from adapters.db.session import Base
        for table in Base.metadata.tables.values():
            for col in table.columns:
                for fk in col.foreign_keys:
                    if fk.column.table.name == "users" and fk.column.name == "id":
                        pair = (table.name, col.name)
                        if pair not in fk_refs:
                            fk_refs.append(pair)

    # نگاشت nullability ستون‌ها برای حفظ تاریخچه
    col_nullable_map: Dict[Tuple[str, str], bool] = {}
    for table_name, col_name in fk_refs:
        try:
            for col_meta in inspector.get_columns(table_name):
                if col_meta.get("name") == col_name:
                    col_nullable_map[(table_name, col_name)] = bool(col_meta.get("nullable", False))
                    break
        except Exception:
            col_nullable_map[(table_name, col_name)] = False

    # بررسی اولیه ارجاعات غیرقابل حذف پیش از هر تغییر مخرب
    for table_name, col_name in fk_refs:
        try:
            cnt = db.execute(
                text(f'SELECT COUNT(*) FROM "{table_name}" WHERE "{col_name}" = :uid'),
                {"uid": user_id},
            ).scalar() or 0
        except Exception:
            continue
        if cnt <= 0:
            continue
        is_nullable = col_nullable_map.get((table_name, col_name), False)
        if table_name not in safe_delete_tables and not is_nullable and not force:
            blocking_refs.append(f"{table_name}.{col_name} ({int(cnt)})")

    if blocking_refs:
        db.rollback()
        raise ApiError(
            "USER_HAS_DEPENDENCIES",
            "این کاربر در بخش‌های دیگر سامانه سابقه دارد و حذف کامل آن ممکن نیست. لطفاً به‌جای حذف، حساب را معلق کنید. وابستگی‌ها: "
            + "، ".join(blocking_refs),
            http_status=409,
        )

    try:
        for table_name, col_name in fk_refs:
            try:
                cnt = db.execute(
                    text(f'SELECT COUNT(*) FROM "{table_name}" WHERE "{col_name}" = :uid'),
                    {"uid": user_id},
                ).scalar() or 0
            except Exception:
                continue
            if cnt <= 0:
                continue
            is_nullable = col_nullable_map.get((table_name, col_name), False)
            if table_name in safe_delete_tables:
                db.execute(
                    text(f'DELETE FROM "{table_name}" WHERE "{col_name}" = :uid'),
                    {"uid": user_id},
                )
                deleted_tables.append({"table": table_name, "column": col_name, "count": int(cnt)})
            elif is_nullable:
                db.execute(
                    text(f'UPDATE "{table_name}" SET "{col_name}" = NULL WHERE "{col_name}" = :uid'),
                    {"uid": user_id},
                )
                nullified_tables.append({"table": table_name, "column": col_name, "count": int(cnt)})
            elif force:
                db.execute(
                    text(f'DELETE FROM "{table_name}" WHERE "{col_name}" = :uid'),
                    {"uid": user_id},
                )
                deleted_tables.append({"table": table_name, "column": col_name, "count": int(cnt)})

        db.execute(User.__table__.delete().where(User.__table__.c.id == user_id))
        db.commit()
        db.expire_all()
    except ApiError:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise ApiError(
            "USER_DELETE_FAILED",
            f"خطا در حذف کاربر به دلیل وابستگی‌های دیتابیس: {exc}",
            http_status=409,
        )

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="delete_user",
        description=f"حذف کامل کاربر {user_info} توسط مدیر کل",
        entity_type="user",
        entity_id=user_id,
        after_data={"deleted_refs": deleted_tables, "nullified_refs": nullified_tables},
        request=request,
    )

    _invalidate_users_cache()
    try:
        get_cache().delete(f"user:{user_id}")
    except Exception:
        pass
    return {
        "deleted_user_id": user_id,
        "deleted_refs": deleted_tables,
        "nullified_refs": nullified_tables,
        "message": "کاربر با موفقیت به طور کامل حذف شد.",
    }


# ==============================================================================
# ۳. مدیریت جامع کسب‌وکارها توسط مدیر کل
# ==============================================================================

def list_businesses(
    db: Session,
    query: Optional[str] = None,
    is_active: Optional[bool] = None,
    owner_id: Optional[int] = None,
    include_deleted: bool = False,
    page: int = 1,
    limit: int = 20,
) -> Dict[str, Any]:
    """دریافت لیست همه کسب‌وکارهای سیستم همراه با مالک، وضعیت تعلیق و تعداد اسناد"""
    page = max(1, page)
    limit = max(1, min(limit, 100))
    offset = (page - 1) * limit

    stmt = select(Business)

    if not include_deleted:
        stmt = stmt.where(Business.deleted_at.is_(None))

    if is_active is not None:
        stmt = stmt.where(Business.is_active == is_active)

    if owner_id is not None:
        stmt = stmt.where(Business.owner_id == owner_id)

    if query:
        like_expr = f"%{query.strip()}%"
        stmt = stmt.where(
            or_(
                Business.name.ilike(like_expr),
                Business.national_id.ilike(like_expr),
                Business.economic_id.ilike(like_expr),
                Business.mobile.ilike(like_expr),
                Business.phone.ilike(like_expr),
            )
        )

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = db.scalar(count_stmt) or 0

    stmt = stmt.order_by(Business.id.desc()).offset(offset).limit(limit)
    businesses = db.execute(stmt).scalars().all()

    items = []
    for b in businesses:
        owner = db.get(User, b.owner_id) if b.owner_id else None
        doc_count = db.scalar(select(func.count(Document.id)).where(Document.business_id == b.id)) or 0
        member_count = db.scalar(select(func.count(BusinessPermission.id)).where(BusinessPermission.business_id == b.id)) or 0

        items.append({
            "id": b.id,
            "name": b.name,
            "business_type": b.business_type.value if hasattr(b.business_type, "value") else str(b.business_type or ""),
            "business_field": b.business_field.value if hasattr(b.business_field, "value") else str(b.business_field or ""),
            "is_active": getattr(b, "is_active", True),
            "suspension_reason": getattr(b, "suspension_reason", None),
            "is_deleted": b.deleted_at is not None,
            "deleted_at": b.deleted_at.isoformat() if b.deleted_at else None,
            "owner": {
                "id": owner.id if owner else None,
                "full_name": f"{owner.first_name or ''} {owner.last_name or ''}".strip() if owner else "نامشخص",
                "mobile": owner.mobile if owner else None,
                "email": owner.email if owner else None,
            } if owner else None,
            "documents_count": doc_count,
            "members_count": member_count,
            "created_at": b.created_at.isoformat() if b.created_at else None,
        })

    return {
        "items": items,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit if total > 0 else 1,
        },
    }


def get_business_detail(db: Session, business_id: int) -> Dict[str, Any]:
    """دریافت جزییات کامل یک کسب‌وکار به همراه مالک، اعضا، دسترسی‌ها و تعداد داده‌ها"""
    business = db.get(Business, business_id)
    if not business:
        raise ApiError("BUSINESS_NOT_FOUND", "کسب‌وکار مورد نظر یافت نشد", http_status=404)

    owner = db.get(User, business.owner_id) if business.owner_id else None

    # اعضای کسب و کار
    perm_repo = BusinessPermissionRepository(db)
    perms = perm_repo.get_business_users(business.id)
    members = []
    for p in perms:
        u = db.get(User, p.user_id)
        if u:
            members.append({
                "user_id": u.id,
                "full_name": f"{u.first_name or ''} {u.last_name or ''}".strip() or "بدون نام",
                "mobile": u.mobile,
                "email": u.email,
                "is_owner": u.id == business.owner_id,
                "permissions": p.business_permissions or {},
                "membership_expires_at": p.membership_expires_at.isoformat() if p.membership_expires_at else None,
            })

    # آمار داده‌ها
    doc_count = db.scalar(select(func.count(Document.id)).where(Document.business_id == business.id)) or 0
    person_count = db.scalar(select(func.count(Person.id)).where(Person.business_id == business.id)) or 0
    account_count = db.scalar(select(func.count(Account.id)).where(Account.business_id == business.id)) or 0

    return {
        "id": business.id,
        "name": business.name,
        "business_type": business.business_type.value if hasattr(business.business_type, "value") else str(business.business_type or ""),
        "business_field": business.business_field.value if hasattr(business.business_field, "value") else str(business.business_field or ""),
        "owner_id": business.owner_id,
        "owner": {
            "id": owner.id if owner else None,
            "full_name": f"{owner.first_name or ''} {owner.last_name or ''}".strip() if owner else "نامشخص",
            "mobile": owner.mobile if owner else None,
            "email": owner.email if owner else None,
        } if owner else None,
        "is_active": getattr(business, "is_active", True),
        "suspension_reason": getattr(business, "suspension_reason", None),
        "deleted_at": business.deleted_at.isoformat() if business.deleted_at else None,
        "address": business.address,
        "phone": business.phone,
        "mobile": business.mobile,
        "national_id": business.national_id,
        "registration_number": business.registration_number,
        "economic_id": business.economic_id,
        "province": business.province,
        "city": business.city,
        "members": members,
        "stats": {
            "documents_count": doc_count,
            "persons_count": person_count,
            "accounts_count": account_count,
        },
        "created_at": business.created_at.isoformat() if business.created_at else None,
        "updated_at": business.updated_at.isoformat() if business.updated_at else None,
    }


def create_business_by_gm(
    db: Session,
    admin_id: int,
    data: Dict[str, Any],
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """ایجاد کسب‌وکار جدید برای خود مدیر کل یا به نام هر کاربر دلخواه"""
    name = data.get("name")
    if not name or not name.strip():
        raise ApiError("INVALID_NAME", "نام کسب و کار الزامی است", http_status=400)

    target_owner_id = data.get("owner_id") or admin_id
    owner = db.get(User, target_owner_id)
    if not owner:
        raise ApiError("OWNER_NOT_FOUND", "کاربر مالک مشخص شده یافت نشد", http_status=404)

    b_type = _normalize_business_type(data.get("business_type"))
    b_field = _normalize_business_field(data.get("business_field"))

    business_repo = BusinessRepository(db)
    created_business = business_repo.create_business(
        name=name.strip(),
        business_type=b_type,
        business_field=b_field,
        owner_id=target_owner_id,
        default_currency_id=data.get("default_currency_id"),
        address=data.get("address"),
        phone=data.get("phone"),
        mobile=data.get("mobile") or owner.mobile,
        national_id=data.get("national_id"),
        registration_number=data.get("registration_number"),
        economic_id=data.get("economic_id"),
        province=data.get("province"),
        city=data.get("city"),
        postal_code=data.get("postal_code"),
    )

    # ایجاد دوره مالی پیش‌فرض برای کسب‌وکار
    fiscal_repo = FiscalYearRepository(db)
    now = datetime.utcnow()
    fiscal_repo.create_fiscal_year(
        business_id=created_business.id,
        title="دوره مالی نخست",
        start_date=now.date(),
        end_date=(now + timedelta(days=365)).date(),
    )

    # ایجاد دسترسی کامل مالک در جدول مجوزها
    perm_repo = BusinessPermissionRepository(db)
    perm_repo.create_or_update(
        user_id=target_owner_id,
        business_id=created_business.id,
        permissions={"join": True},
    )

    db.commit()
    db.refresh(created_business)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="create_business",
        description=f"ایجاد کسب‌وکار '{created_business.name}' (شناسه {created_business.id}) برای مالک {target_owner_id} توسط مدیر کل",
        business_id=created_business.id,
        entity_type="business",
        entity_id=created_business.id,
        request=request,
    )

    return get_business_detail(db, created_business.id)


def suspend_business(
    db: Session,
    admin_id: int,
    business_id: int,
    reason: str,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """تعلیق و مسدودسازی کسب‌وکار (عدم امکان دسترسی کاربران عادی به آن؛ مدیر کل همچنان دسترسی دارد)"""
    business = db.get(Business, business_id)
    if not business:
        raise ApiError("BUSINESS_NOT_FOUND", "کسب‌وکار مورد نظر یافت نشد", http_status=404)

    business.is_active = False
    business.suspension_reason = reason or "مسدود شده توسط مدیر کل"
    business.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(business)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="suspend_business",
        description=f"مسدودسازی کسب‌وکار {business.id} ({business.name}) به علت: {business.suspension_reason}",
        business_id=business.id,
        entity_type="business",
        entity_id=business.id,
        extra_info={"reason": reason},
        request=request,
    )

    return {
        "business_id": business.id,
        "is_active": False,
        "suspension_reason": business.suspension_reason,
        "message": "کسب‌وکار با موفقیت تعلیق و مسدود شد.",
    }


def activate_business(
    db: Session,
    admin_id: int,
    business_id: int,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """رفع تعلیق و فعالسازی مجدد کسب‌وکار توسط مدیر کل"""
    business = db.get(Business, business_id)
    if not business:
        raise ApiError("BUSINESS_NOT_FOUND", "کسب‌وکار مورد نظر یافت نشد", http_status=404)

    business.is_active = True
    business.suspension_reason = None
    business.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(business)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="activate_business",
        description=f"فعالسازی مجدد کسب‌وکار {business.id} ({business.name}) توسط مدیر کل",
        business_id=business.id,
        entity_type="business",
        entity_id=business.id,
        request=request,
    )

    return {
        "business_id": business.id,
        "is_active": True,
        "message": "کسب‌وکار با موفقیت فعال و رفع تعلیق شد.",
    }


def delete_business_by_gm(
    db: Session,
    admin_id: int,
    business_id: int,
    hard: bool = False,
    reason: Optional[str] = None,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """حذف کسب‌وکار (نرم با امکان بازیابی یا سخت به صورت پاکسازی کامل)"""
    business = db.get(Business, business_id)
    if not business:
        raise ApiError("BUSINESS_NOT_FOUND", "کسب‌وکار مورد نظر یافت نشد", http_status=404)

    biz_name = business.name

    if hard:
        # حذف سخت مستقیم برای جلوگیری از خطای کلید خارجی در هوک‌های خودکار
        from sqlalchemy import text
        db.execute(text("DELETE FROM business_permissions WHERE business_id = :bid"), {"bid": business_id})
        db.execute(text("DELETE FROM fiscal_years WHERE business_id = :bid"), {"bid": business_id})
        db.execute(text("DELETE FROM businesses WHERE id = :bid"), {"bid": business_id})
        db.commit()

        log_activity(
            db=db,
            user_id=admin_id,
            category="admin",
            action="hard_delete_business",
            description=f"حذف کامل و دائم کسب‌وکار '{biz_name}' (شناسه {business_id}) توسط مدیر کل",
            entity_type="business",
            entity_id=business_id,
            request=request,
        )
        return {
            "business_id": business_id,
            "deleted": True,
            "hard": True,
            "message": "کسب‌وکار و کلیه داده‌های آن به طور دائم حذف گردید.",
        }
    else:
        # حذف نرم
        now = datetime.utcnow()
        business.deleted_at = now
        business.deletion_reason = reason or "حذف نرم توسط مدیر کل"
        business.auto_delete_at = now + timedelta(days=30)
        db.commit()
        log_activity(
            db=db,
            user_id=admin_id,
            category="admin",
            action="soft_delete_business",
            description=f"حذف نرم کسب‌وکار '{biz_name}' (شناسه {business_id}) به علت: {reason or 'ذکر نشده'}",
            business_id=business_id,
            entity_type="business",
            entity_id=business_id,
            request=request,
        )
        return {
            "business_id": business_id,
            "deleted": True,
            "hard": False,
            "auto_delete_at": business.auto_delete_at.isoformat() if business.auto_delete_at else None,
            "message": "کسب‌وکار به سطل زباله منتقل شد و تا ۳۰ روز دیگر به طور خودکار پاک خواهد شد.",
        }


def restore_business(
    db: Session,
    admin_id: int,
    business_id: int,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """بازیابی کسب‌وکار حذف نرم شده توسط مدیر کل"""
    business = db.get(Business, business_id)
    if not business:
        raise ApiError("BUSINESS_NOT_FOUND", "کسب‌وکار مورد نظر یافت نشد", http_status=404)

    business.deleted_at = None
    business.auto_delete_at = None
    business.deletion_reason = None
    business.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(business)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="restore_business",
        description=f"بازیابی کسب‌وکار '{business.name}' (شناسه {business.id}) از سطل زباله توسط مدیر کل",
        business_id=business.id,
        entity_type="business",
        entity_id=business.id,
        request=request,
    )

    return {
        "business_id": business.id,
        "is_deleted": False,
        "message": "کسب‌وکار با موفقیت بازیابی شد.",
    }


def transfer_business_ownership(
    db: Session,
    admin_id: int,
    business_id: int,
    new_owner_id: int,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """انتقال مالکیت یک کسب‌وکار به کاربری دیگر توسط مدیر کل"""
    business = db.get(Business, business_id)
    if not business:
        raise ApiError("BUSINESS_NOT_FOUND", "کسب‌وکار مورد نظر یافت نشد", http_status=404)

    new_owner = db.get(User, new_owner_id)
    if not new_owner:
        raise ApiError("NEW_OWNER_NOT_FOUND", "کاربر مالک جدید یافت نشد", http_status=404)

    old_owner_id = business.owner_id
    business.owner_id = new_owner_id
    business.updated_at = datetime.utcnow()

    # تضمین ثبت دسترسی کامل مالک جدید
    perm_repo = BusinessPermissionRepository(db)
    perm_repo.create_or_update(
        user_id=new_owner_id,
        business_id=business.id,
        permissions={"join": True},
    )

    db.commit()
    db.refresh(business)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="transfer_business_ownership",
        description=f"انتقال مالکیت کسب‌وکار '{business.name}' ({business.id}) از کاربر {old_owner_id} به کاربر {new_owner_id} توسط مدیر کل",
        business_id=business.id,
        entity_type="business",
        entity_id=business.id,
        extra_info={"old_owner_id": old_owner_id, "new_owner_id": new_owner_id},
        request=request,
    )

    return {
        "business_id": business.id,
        "new_owner_id": new_owner_id,
        "message": f"مالکیت کسب‌وکار با موفقیت به کاربر {new_owner.first_name or ''} {new_owner.last_name or ''} منتقل شد.",
    }


# ==============================================================================
# ۴. مدیریت اعضا و دسترسی‌های درون کسب‌وکارها
# ==============================================================================

def set_business_member_permissions(
    db: Session,
    admin_id: int,
    business_id: int,
    target_user_id: int,
    permissions: Dict[str, Any],
    membership_expires_at: Optional[datetime] = None,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """تنظیم یا محدودسازی دسترسی‌های یک کاربر در یک کسب‌وکار خاص همراه با زمان انقضا اختیاری"""
    business = db.get(Business, business_id)
    if not business:
        raise ApiError("BUSINESS_NOT_FOUND", "کسب‌وکار مورد نظر یافت نشد", http_status=404)

    user = db.get(User, target_user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    perm_repo = BusinessPermissionRepository(db)
    perm_obj = perm_repo.create_or_update(
        user_id=target_user_id,
        business_id=business_id,
        permissions=permissions,
        membership_expires_at=membership_expires_at,
    )

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="update_business_member_permissions",
        description=f"به‌روزرسانی دسترسی‌های کاربر {target_user_id} در کسب‌وکار {business_id} توسط مدیر کل",
        business_id=business_id,
        entity_type="business_permission",
        entity_id=perm_obj.id,
        after_data={"permissions": permissions, "expires_at": membership_expires_at.isoformat() if membership_expires_at else None},
        request=request,
    )

    return {
        "business_id": business_id,
        "user_id": target_user_id,
        "permissions": perm_obj.business_permissions,
        "membership_expires_at": perm_obj.membership_expires_at.isoformat() if perm_obj.membership_expires_at else None,
        "message": "دسترسی‌های عضو کسب‌وکار با موفقیت ذخیره گردید.",
    }


def remove_business_member(
    db: Session,
    admin_id: int,
    business_id: int,
    target_user_id: int,
    request: Optional[Request] = None,
) -> Dict[str, Any]:
    """حذف عضو از یک کسب‌وکار توسط مدیر کل"""
    business = db.get(Business, business_id)
    if not business:
        raise ApiError("BUSINESS_NOT_FOUND", "کسب‌وکار مورد نظر یافت نشد", http_status=404)

    if business.owner_id == target_user_id:
        raise ApiError("FORBIDDEN", "امکان حذف مالک کسب‌وکار وجود ندارد. ابتدا باید مالکیت منتقل شود.", http_status=400)

    perm_repo = BusinessPermissionRepository(db)
    deleted = perm_repo.delete_by_user_and_business(target_user_id, business_id)
    if not deleted:
        raise ApiError("MEMBER_NOT_FOUND", "عضویت کاربر در این کسب‌وکار یافت نشد", http_status=404)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="remove_business_member",
        description=f"حذف کاربر {target_user_id} از اعضای کسب‌وکار {business_id} توسط مدیر کل",
        business_id=business_id,
        entity_type="business_member",
        entity_id=target_user_id,
        request=request,
    )

    return {
        "business_id": business_id,
        "user_id": target_user_id,
        "message": "عضو مورد نظر با موفقیت از کسب‌وکار حذف گردید.",
    }


# ==============================================================================
# ۵. گزارش لاگ‌های نظارتی و عملیات مدیر کل
# ==============================================================================

def list_audit_logs(
    db: Session,
    category: Optional[str] = None,
    action: Optional[str] = None,
    user_id: Optional[int] = None,
    business_id: Optional[int] = None,
    page: int = 1,
    limit: int = 50,
) -> Dict[str, Any]:
    """جستجو و مشاهده لاگ‌های حسابرسی، نظارتی و فعالیت‌های مدیر کل"""
    page = max(1, page)
    limit = max(1, min(limit, 200))
    offset = (page - 1) * limit

    stmt = select(ActivityLog)

    if category:
        stmt = stmt.where(ActivityLog.category == category)
    if action:
        stmt = stmt.where(ActivityLog.action == action)
    if user_id:
        stmt = stmt.where(ActivityLog.user_id == user_id)
    if business_id:
        stmt = stmt.where(ActivityLog.business_id == business_id)

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = db.scalar(count_stmt) or 0

    stmt = stmt.order_by(ActivityLog.created_at.desc()).offset(offset).limit(limit)
    logs = db.execute(stmt).scalars().all()

    items = []
    for l in logs:
        items.append({
            "id": l.id,
            "user_id": l.user_id,
            "business_id": l.business_id,
            "category": l.category,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "description": l.description,
            "before_data": l.before_data,
            "after_data": l.after_data,
            "extra_info": l.extra_info,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        })

    return {
        "items": items,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit if total > 0 else 1,
        },
    }
