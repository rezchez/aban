# -*- coding: utf-8 -*-
"""روتر اختصاصی اختیارات و دسترسی‌های کامل «مدیر کل» (General Manager / Superadmin)
مسیر پایه: /admin/general-manager
شامل تمامی امکانات کنترلی، نظارتی، مدیریتی و اجرایی کل سامانه.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, Query, Path, Body, Request, Response
from sqlalchemy.orm import Session

from adapters.db.session import get_db
from app.core.auth_dependency import get_current_user, AuthContext
from app.core.permissions import require_superadmin, require_any_app_permission
from app.core.responses import success_response, ApiError
from app.services import general_manager_service as gm_service


router = APIRouter(
    prefix="/admin/general-manager",
    tags=["مدیر کل (سوپرادمین) - اختیارات و راهبری"],
)


# ==============================================================================
# Pydantic Schemas
# ==============================================================================

class CreateUserSchema(BaseModel):
    full_name: Optional[str] = Field(None, description="نام کامل")
    first_name: Optional[str] = Field(None, description="نام")
    last_name: Optional[str] = Field(None, description="نام خانوادگی")
    mobile: Optional[str] = Field(None, description="شماره موبایل")
    email: Optional[str] = Field(None, description="آدرس ایمیل")
    password: str = Field(..., min_length=6, description="رمز عبور")
    is_active: bool = Field(True, description="فعال بودن حساب کاربری")
    email_verified: Optional[bool] = Field(None, description="تایید ایمیل")
    mobile_verified: Optional[bool] = Field(None, description="تایید موبایل")
    telegram_chat_id: Optional[int] = Field(None, description="شناسه عددی تلگرام")
    bale_chat_id: Optional[int] = Field(None, description="شناسه عددی بله")
    is_general_manager: bool = Field(False, description="آیا دسترسی مدیر کل به این کاربر داده شود؟")
    app_permissions: Optional[Dict[str, bool]] = Field(default_factory=dict, description="سایر دسترسی‌های سیستمی")


class UpdateUserSchema(BaseModel):
    full_name: Optional[str] = Field(None, description="نام کامل")
    first_name: Optional[str] = Field(None, description="نام")
    last_name: Optional[str] = Field(None, description="نام خانوادگی")
    mobile: Optional[str] = Field(None, description="شماره موبایل")
    email: Optional[str] = Field(None, description="آدرس ایمیل")
    is_active: Optional[bool] = Field(None, description="وضعیت فعال بودن")
    email_verified: Optional[bool] = Field(None, description="وضعیت تایید ایمیل")
    mobile_verified: Optional[bool] = Field(None, description="وضعیت تایید موبایل")
    referral_code: Optional[str] = Field(None, description="کد معرف یکتا")
    telegram_chat_id: Optional[int] = Field(None, description="شناسه تلگرام")
    bale_chat_id: Optional[int] = Field(None, description="شناسه بله")
    password: Optional[str] = Field(None, description="تغییر اختیاری رمز عبور")
    revoke_existing_sessions: bool = Field(True, description="ابطال نشست‌های قبلی هنگام تغییر رمز")


class ChangeUserIdSchema(BaseModel):
    new_id: int = Field(..., gt=0, description="شناسه عددی جدید کاربر (باید بزرگ‌تر از صفر و غیرتکراری باشد)")
    reason: Optional[str] = Field(None, max_length=500, description="علت اختیاری تغییر شناسه")
    dry_run: bool = Field(False, description="پیش‌بررسی تعداد رکوردهای وابسته بدون اعمال تغییر")


class SuspendUserSchema(BaseModel):
    reason: Optional[str] = Field("مسدودسازی توسط مدیر کل", description="دلیل مسدودسازی")


class SetPasswordSchema(BaseModel):
    new_password: str = Field(..., min_length=6, description="رمز عبور جدید")
    revoke_existing_sessions: bool = Field(True, description="آیا تمامی نشست‌های جاری کاربر باطل شوند؟")


class UpdateAppPermissionsSchema(BaseModel):
    permissions: Dict[str, bool] = Field(default_factory=dict, description="دسترسی‌های سیستمی")
    is_general_manager: Optional[bool] = Field(None, description="تغییر وضعیت نقش مدیر کل")


class ImpersonateSchema(BaseModel):
    duration_hours: int = Field(24, ge=1, le=72, description="مدت اعتبار توکن نیابتی به ساعت")


class CreateBusinessSchema(BaseModel):
    name: str = Field(..., description="نام کسب و کار")
    business_type: str = Field("فروشگاهی", description="نوع کسب و کار")
    business_field: str = Field("سایر", description="صنف یا زمینه فعالیت")
    owner_id: Optional[int] = Field(None, description="شناسه کاربر مالک (در صورت خالی بودن، مدیر کل مالک می‌شود)")
    default_currency_id: Optional[int] = Field(None, description="شناسه ارز پیش‌فرض")
    address: Optional[str] = Field(None, description="آدرس")
    phone: Optional[str] = Field(None, description="تلفن ثابت")
    mobile: Optional[str] = Field(None, description="شماره همراه کسب و کار")
    national_id: Optional[str] = Field(None, description="شناسه ملی")
    registration_number: Optional[str] = Field(None, description="شماره ثبت")
    economic_id: Optional[str] = Field(None, description="کد اقتصادی")
    province: Optional[str] = Field(None, description="استان")
    city: Optional[str] = Field(None, description="شهر")
    postal_code: Optional[str] = Field(None, description="کد پستی")


class SuspendBusinessSchema(BaseModel):
    reason: str = Field(..., description="دلیل تعلیق یا مسدودسازی کسب و کار")


class TransferOwnershipSchema(BaseModel):
    new_owner_id: int = Field(..., description="شناسه کاربر مالک جدید")


class BusinessMemberPermissionsSchema(BaseModel):
    permissions: Dict[str, Any] = Field(..., description="دسترسی‌های درون کسب‌وکار")
    membership_expires_at: Optional[datetime] = Field(None, description="تاریخ انقضای عضویت کاربر")


class CreateAccountingRoleSchema(BaseModel):
    key: str = Field(..., min_length=2, max_length=64, description="شناسه انگلیسی یکتا برای نقش")
    title: str = Field(..., min_length=2, max_length=128, description="عنوان فارسی نقش حسابداری")
    description: Optional[str] = Field(None, description="توضیحات و شرح اختیارات نقش")
    icon: Optional[str] = Field("💼", description="آیکون یا ایموجی نقش")
    color: Optional[str] = Field("#0F4C81", description="کد رنگ نقش")
    permissions: Dict[str, Any] = Field(default_factory=dict, description="ماتریس دسترسی‌های نقش")


class UpdateAccountingRoleSchema(BaseModel):
    title: Optional[str] = Field(None, description="عنوان فارسی نقش حسابداری")
    description: Optional[str] = Field(None, description="توضیحات نقش")
    icon: Optional[str] = Field(None, description="آیکون نقش")
    color: Optional[str] = Field(None, description="کد رنگ نقش")
    permissions: Optional[Dict[str, Any]] = Field(None, description="ماتریس دسترسی‌های نقش")


class AssignAccountingRoleSchema(BaseModel):
    role_key: str = Field(..., description="کلید نقش حسابداری (مانند cfo, senior_accountant, sales_accountant, ...)")
    custom_overrides: Optional[Dict[str, Any]] = Field(None, description="دسترسی‌های اختصاصی مازاد بر نقش")
    membership_expires_at: Optional[datetime] = Field(None, description="تاریخ انقضای دسترسی")


class ManagerLoginSchema(BaseModel):
    identifier: str = Field(..., description="شماره موبایل یا ایمیل مدیر کل")
    password: str = Field(..., description="رمز عبور مدیر کل")


class CreateWorkgroupSchema(BaseModel):
    name: str = Field(..., description="نام گروه کاری")
    slug: str = Field(..., description="شناسه یکتای گروه (انگلیسی)")
    description: Optional[str] = Field(None, description="شرح وظایف گروه")
    icon: str = Field("👥", description="آیکون گروه")
    color: str = Field("#0F4C81", description="رنگ اختصاصی گروه")
    business_id: Optional[int] = Field(None, description="شناسه کسب‌وکار؛ خالی برای سراسری")
    is_active: bool = Field(True, description="وضعیت فعال بودن")
    permissions: Dict[str, Any] = Field(default_factory=dict, description="ماتریس ریزدسترسی‌ها")
    app_permissions: Optional[Dict[str, bool]] = Field(None, description="دسترسی‌های سطح اپلیکیشن گروه")


class UpdateWorkgroupSchema(BaseModel):
    name: Optional[str] = Field(None, description="نام گروه کاری")
    description: Optional[str] = Field(None, description="شرح وظایف گروه")
    icon: Optional[str] = Field(None, description="آیکون گروه")
    color: Optional[str] = Field(None, description="رنگ گروه")
    is_active: Optional[bool] = Field(None, description="وضعیت فعال بودن")
    permissions: Optional[Dict[str, Any]] = Field(None, description="ماتریس ریزدسترسی‌ها")
    app_permissions: Optional[Dict[str, bool]] = Field(None, description="دسترسی‌های سطح اپلیکیشن گروه")


class SyncUserWorkgroupsSchema(BaseModel):
    assignments: List[Dict[str, Any]] = Field(default_factory=list, description="لیست گروه‌های کاری و تاریخ انقضای اختیاری")
    business_id: Optional[int] = Field(None, description="شناسه کسب‌وکار (خالی برای گروه‌های سراسری)")


class CloneWorkgroupSchema(BaseModel):
    new_name: Optional[str] = Field(None, description="نام جدید برای گروه کاری رونوشت‌شده")


class AddWorkgroupMemberSchema(BaseModel):
    user_id: int = Field(..., description="شناسه کاربر")
    business_id: Optional[int] = Field(None, description="شناسه کسب‌وکار (اختیاری؛ برای دسترسی گروه در کسب‌وکار مشخص)")
    expires_at: Optional[datetime] = Field(None, description="تاریخ انقضای دسترسی مدت‌دار")
    notes: Optional[str] = Field(None, description="یادداشت تخصیص")


class UpdateWorkgroupMemberSchema(BaseModel):
    is_active: Optional[bool] = Field(None, description="وضعیت فعال بودن عضویت")
    expires_at: Optional[datetime] = Field(None, description="تاریخ انقضای جدید")
    notes: Optional[str] = Field(None, description="یادداشت")


class UpdateDirectPermissionsSchema(BaseModel):
    permissions: Dict[str, Any] = Field(..., description="ماتریس مستقیم دسترسی‌ها")
    role_key: Optional[str] = Field(None, description="کلید نقش پایه (اختیاری)")
    role_title: Optional[str] = Field(None, description="عنوان نقش پایه (اختیاری)")


# ==============================================================================
# ۰. احراز هویت و ورود اختصاصی مدیر کل به سامانه
# ==============================================================================

@router.post("/login", summary="ورود اختصاصی مدیر کل به پنل مدیریت")
def general_manager_login(
    payload: ManagerLoginSchema,
    request: Request,
    db: Session = Depends(get_db),
):
    """ورود مستقیم مدیر کل به سامانه بدون نیاز به کپچا با اعتبارسنجی سطح دسترسی و رمز عبور"""
    from app.core.security import verify_password, generate_api_key
    from adapters.db.repositories.user_repo import UserRepository
    from adapters.db.repositories.api_key_repo import ApiKeyRepository
    from app.core.rate_limiter import get_client_ip
    from app.core.responses import ApiError
    from adapters.db.models.user import User
    from sqlalchemy import or_

    def to_eng_digits(s: str) -> str:
        if not s:
            return s
        p = "۰۱۲۳۴۵۶۷۸۹"
        a = "٠١٢٣٤٥٦٧٨٩"
        for i in range(10):
            s = s.replace(p[i], str(i)).replace(a[i], str(i))
        return s.strip()

    raw_ident = to_eng_digits(payload.identifier.strip())
    raw_pass = payload.password.strip()
    norm_pass = to_eng_digits(raw_pass)

    norm_mobile = raw_ident
    if norm_mobile.startswith("0") and len(norm_mobile) == 11:
        norm_mobile = "+98" + norm_mobile[1:]
    elif norm_mobile.startswith("98") and len(norm_mobile) == 12:
        norm_mobile = "+" + norm_mobile
    elif not norm_mobile.startswith("+") and len(norm_mobile) == 10:
        norm_mobile = "+98" + norm_mobile

    conds = [
        User.mobile == raw_ident,
        User.mobile == norm_mobile,
        User.email == raw_ident.lower(),
    ]
    if raw_ident.isdigit():
        conds.append(User.id == int(raw_ident))

    user = db.query(User).filter(or_(*conds)).first()

    if not user:
        raise ApiError("INVALID_CREDENTIALS", "شماره موبایل، ایمیل یا رمز عبور نامعتبر است", http_status=401)

    valid_pass = verify_password(raw_pass, user.password_hash) or verify_password(norm_pass, user.password_hash)
    if not valid_pass:
        raise ApiError("INVALID_CREDENTIALS", "شماره موبایل، ایمیل یا رمز عبور نامعتبر است", http_status=401)

    if not user.is_active:
        raise ApiError("USER_SUSPENDED", "این حساب کاربری مسدود شده است", http_status=403)

    app_perms = user.app_permissions or {}
    is_gm = bool(
        app_perms.get("general_manager")
        or app_perms.get("superadmin")
        or app_perms.get("مدیر کل")
    )
    if not is_gm:
        raise ApiError("FORBIDDEN", "این حساب کاربری دسترسی مدیر کل ندارد", http_status=403)

    api_key, key_hash = generate_api_key()
    api_repo = ApiKeyRepository(db)
    ip = get_client_ip(request)
    user_agent = request.headers.get("User-Agent")

    api_repo.create_session_key(
        user_id=user.id,
        key_hash=key_hash,
        device_id=None,
        user_agent=user_agent,
        ip=ip,
        expires_at=None,
    )

    try:
        from app.services.activity_log_service import log_activity
        log_activity(
            db=db,
            user_id=user.id,
            category="admin",
            action="gm_login",
            description=f"ورود موفق مدیر کل به سامانه مدیریت کلان",
            entity_type="user",
            entity_id=user.id,
            extra_info={"ip": ip, "user_agent": user_agent},
            request=request,
        )
    except Exception:
        pass

    user_dict = UserRepository(db).to_dict(user)

    return success_response(
        data={"api_key": api_key, "user": user_dict},
        message="ورود مدیر کل با موفقیت انجام شد",
    )


# ==============================================================================
# ۱. داشبورد و شاخص‌های کلان سیستم برای مدیر کل
# ==============================================================================

@router.get("/dashboard", summary="داشبورد کلان و زنده سیستم (مخصوص مدیر کل)")
@require_superadmin()
def get_dashboard(
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """مشاهده آمار کامل کاربران، کسب‌وکارها، وضعیت مالی، اسناد و آخرین رخدادهای سیستم"""
    data = gm_service.get_dashboard_metrics(db)
    return success_response(data=data, message="اطلاعات داشبورد مدیر کل با موفقیت دریافت شد")


# ==============================================================================
# ۲. مدیریت جامع کاربران
# ==============================================================================

@router.get("/users", summary="لیست کاربران سامانه")
@require_any_app_permission("superadmin", "user_management", "system_settings")
def list_users(
    q: Optional[str] = Query(None, description="جستجو در نام، ایمیل یا موبایل"),
    is_active: Optional[bool] = Query(None, description="فیلتر وضعیت فعال یا مسدود"),
    role: Optional[str] = Query(None, description="فیلتر نقش مانند general_manager یا support_operator"),
    sort_by: Optional[str] = Query("id", description="مرتب‌سازی بر اساس: id, name, created_at, last_activity_at"),
    sort_desc: bool = Query(True, description="ترتیب نزولی"),
    created_from: Optional[str] = Query(None, description="تاریخ شروع ثبت‌نام (YYYY-MM-DD)"),
    created_to: Optional[str] = Query(None, description="تاریخ پایان ثبت‌نام (YYYY-MM-DD)"),
    page: int = Query(1, ge=1, description="شماره صفحه"),
    limit: int = Query(20, ge=1, le=100, description="تعداد در هر صفحه"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """مشاهده لیست کاربران همراه با وضعیت، نقش و تعداد کسب‌وکارها"""
    res = gm_service.list_users(
        db=db,
        query=q,
        is_active=is_active,
        role=role,
        sort_by=sort_by,
        sort_desc=sort_desc,
        created_from=created_from,
        created_to=created_to,
        page=page,
        limit=limit,
    )
    return success_response(data=res, message="لیست کاربران با موفقیت دریافت شد")


@router.post("/users", summary="ایجاد کاربر جدید توسط مدیر کل")
@require_any_app_permission("superadmin", "user_create")
def create_user(
    body: CreateUserSchema,
    request: Request,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """ایجاد مستقیم کاربر با رمز عبور و دسترسی‌های دلخواه بدون نیاز به کد تأیید"""
    if (body.is_general_manager or (body.app_permissions or {}).get("superadmin")) and not current_user.is_superadmin():
        raise ApiError("FORBIDDEN", "فقط مدیر کل (سوپرادمین) می‌تواند کاربر با نقش سوپرادمین تعریف کند", http_status=403)
    res = gm_service.create_user_by_gm(
        db=db,
        admin_id=current_user.user.id,
        data=body.model_dump(),
        request=request,
    )
    return success_response(data=res, message="کاربر جدید با موفقیت ایجاد شد")


@router.get("/users/{user_id}", summary="مشاهده جزییات کامل کاربر")
@require_any_app_permission("superadmin", "user_management", "system_settings")
def get_user_detail(
    user_id: int = Path(..., description="شناسه کاربر"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """دریافت جزییات، کسب‌وکارهای متصل و نشست‌های فعال کاربر"""
    res = gm_service.get_user_detail(db=db, user_id=user_id)
    return success_response(data=res, message="اطلاعات کاربر با موفقیت دریافت شد")


@router.put("/users/{user_id}", summary="ویرایش اطلاعات کاربر")
@require_any_app_permission("superadmin", "user_edit")
def update_user(
    user_id: int = Path(..., description="شناسه کاربر"),
    body: UpdateUserSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """به‌روزرسانی مشخصات فردی، وضعیت، تاییدیه‌ها و پیام‌رسان‌های کاربر"""
    res = gm_service.update_user_by_gm(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        data=body.model_dump(exclude_unset=True),
        request=request,
    )
    return success_response(data=res, message="اطلاعات کاربر با موفقیت ویرایش شد")


@router.post("/users/{user_id}/change-id", summary="تغییر امن شناسه عددی کاربر (مخصوص مدیر کل)")
@require_superadmin()
def change_user_id(
    user_id: int = Path(..., gt=0, description="شناسه فعلی کاربر"),
    body: ChangeUserIdSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تغییر مستقیم شناسه عددی کاربر همراه با پیش‌بررسی (dry_run)، به‌روزرسانی کلیدهای خارجی، ابطال نشست‌ها و ثبت در لاگ ممیزی"""
    res = gm_service.change_user_id_by_gm(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        new_id=body.new_id,
        reason=body.reason,
        dry_run=body.dry_run,
        request=request,
    )
    msg = "پیش‌بررسی تغییر شناسه انجام شد" if body.dry_run else res.get("message", "شناسه کاربر با موفقیت تغییر یافت")
    return success_response(data=res, message=msg)


@router.post("/users/{user_id}/suspend", summary="مسدودسازی کاربر و اخراج فوری از سامانه")
@require_any_app_permission("superadmin", "user_status")
def suspend_user(
    user_id: int = Path(..., description="شناسه کاربر"),
    body: SuspendUserSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """مسدود کردن حساب کاربر و باطل کردن آنی تمام توکن‌ها و نشست‌های او"""
    res = gm_service.suspend_user(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        reason=body.reason,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.post("/users/{user_id}/activate", summary="فعالسازی مجدد حساب کاربر")
@require_any_app_permission("superadmin", "user_status")
def activate_user(
    user_id: int = Path(..., description="شناسه کاربر"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """رفع مسدودی و فعالسازی مجدد کاربر"""
    res = gm_service.activate_user(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.post("/users/{user_id}/set-password", summary="تغییر اجباری رمز عبور کاربر")
@require_any_app_permission("superadmin", "user_password")
def set_user_password(
    user_id: int = Path(..., description="شناسه کاربر"),
    body: SetPasswordSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تنظیم رمز عبور دلخواه برای کاربر بدون نیاز به رمز قبلی یا پیامک"""
    res = gm_service.set_user_password(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        new_password=body.new_password,
        revoke_sessions=body.revoke_existing_sessions,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.put("/users/{user_id}/permissions", summary="تنظیم دسترسی‌های سیستمی و نقش مدیر کل")
@require_any_app_permission("superadmin", "user_permissions")
def update_user_permissions(
    user_id: int = Path(..., description="شناسه کاربر"),
    body: UpdateAppPermissionsSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """اعطا یا سلب نقش مدیر کل و دسترسی‌های سیستمی برای کاربر"""
    if (
        body.is_general_manager is not None
        or any(k in (body.permissions or {}) for k in ("superadmin", "general_manager", "مدیر کل"))
    ) and not current_user.is_superadmin():
        raise ApiError("FORBIDDEN", "تغییر وضعیت نقش مدیر کل (سوپرادمین) فقط توسط مدیر کل مجاز است", http_status=403)
    res = gm_service.update_user_app_permissions(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        permissions=body.permissions,
        is_general_manager=body.is_general_manager,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.post("/users/{user_id}/impersonate", summary="ورود نیابتی به حساب کاربر (Impersonate)")
@require_any_app_permission("superadmin", "user_impersonate")
def impersonate_user(
    user_id: int = Path(..., description="شناسه کاربر"),
    body: ImpersonateSchema = Body(...),
    request: Request = None,
    response: Response = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تولید توکن موقت ورود نیابتی برای بررسی مشکلات و دیدن سیستم از زاویه کاربر"""
    res = gm_service.impersonate_user(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        duration_hours=body.duration_hours,
        request=request,
    )
    impersonated_token = (
        res.get("api_key") or res.get("token") or res.get("access_token")
        if isinstance(res, dict)
        else None
    )
    if impersonated_token and response is not None and request is not None:
        from adapters.api.v1.auth import _set_auth_cookies
        _set_auth_cookies(response, request, str(impersonated_token))
    return success_response(data=res, message=res["message"])


@router.post("/users/{user_id}/terminate-sessions", summary="خروج اجباری کاربر از تمامی دستگاه‌ها")
@require_any_app_permission("superadmin", "user_status")
def terminate_user_sessions(
    user_id: int = Path(..., description="شناسه کاربر"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """باطل کردن کلیه نشست‌ها و توکن‌های فعال کاربر"""
    res = gm_service.terminate_user_sessions(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.post("/users/{user_id}/sessions/{key_id}/revoke", summary="ابطال یک نشست مشخص کاربر")
@require_any_app_permission("superadmin", "user_status")
def revoke_single_user_session(
    user_id: int = Path(..., description="شناسه کاربر"),
    key_id: int = Path(..., description="شناسه نشست"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """باطل کردن یک نشست خاص از دستگاه‌های کاربر"""
    res = gm_service.revoke_single_session(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        key_id=key_id,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.delete("/users/{user_id}", summary="حذف کاربر توسط مدیر کل")
@require_any_app_permission("superadmin", "user_delete")
def delete_user(
    user_id: int = Path(..., description="شناسه کاربر"),
    force: bool = Query(False, description="حذف حتی در صورت داشتن کسب‌وکار فعال"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """حذف کاربر و ابطال تمام نشست‌ها"""
    res = gm_service.delete_user(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        force=force,
        request=request,
    )
    return success_response(data=res, message=res["message"])


# ==============================================================================
# ۳. مدیریت جامع کسب‌وکارها
# ==============================================================================

@router.get("/businesses", summary="لیست تمام کسب‌وکارهای سامانه")
@require_superadmin()
def list_businesses(
    q: Optional[str] = Query(None, description="جستجو در نام، شناسه اقتصادی، موبایل"),
    is_active: Optional[bool] = Query(None, description="فیلتر فعال یا مسدود"),
    owner_id: Optional[int] = Query(None, description="فیلتر بر اساس شناسه مالک"),
    include_deleted: bool = Query(False, description="شامل کسب‌وکارهای حذف شده"),
    page: int = Query(1, ge=1, description="شماره صفحه"),
    limit: int = Query(20, ge=1, le=100, description="تعداد در صفحه"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """مشاهده لیست کلیه کسب‌وکارها، وضعیت فعالیت، اسناد و مالکان"""
    res = gm_service.list_businesses(
        db=db,
        query=q,
        is_active=is_active,
        owner_id=owner_id,
        include_deleted=include_deleted,
        page=page,
        limit=limit,
    )
    return success_response(data=res, message="لیست کسب‌وکارها با موفقیت دریافت شد")


@router.post("/businesses", summary="ایجاد کسب‌وکار جدید برای هر کاربر")
@require_superadmin()
def create_business(
    body: CreateBusinessSchema,
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """ایجاد کسب‌وکار جدید برای کاربر مشخص یا خود مدیر کل"""
    res = gm_service.create_business_by_gm(
        db=db,
        admin_id=current_user.user.id,
        data=body.model_dump(),
        request=request,
    )
    return success_response(data=res, message="کسب‌وکار با موفقیت ایجاد گردید")


@router.get("/businesses/{business_id}", summary="مشاهده جزییات کامل کسب‌وکار")
@require_superadmin()
def get_business_detail(
    business_id: int = Path(..., description="شناسه کسب و کار"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """جزییات کسب‌وکار، اعضا، دسترسی‌ها و تعداد اسناد و حساب‌ها"""
    res = gm_service.get_business_detail(db=db, business_id=business_id)
    return success_response(data=res, message="اطلاعات کسب‌وکار با موفقیت دریافت شد")


@router.post("/businesses/{business_id}/suspend", summary="تعلیق و مسدودسازی کسب‌وکار")
@require_superadmin()
def suspend_business(
    business_id: int = Path(..., description="شناسه کسب و کار"),
    body: SuspendBusinessSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """مسدودسازی دسترسی تمامی کاربران عادی به این کسب‌وکار با ثبت علت"""
    res = gm_service.suspend_business(
        db=db,
        admin_id=current_user.user.id,
        business_id=business_id,
        reason=body.reason,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.post("/businesses/{business_id}/activate", summary="فعالسازی و رفع مسدودی کسب‌وکار")
@require_superadmin()
def activate_business(
    business_id: int = Path(..., description="شناسه کسب و کار"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """رفع تعلیق و اجازه مجدد به کاربران برای استفاده از کسب‌وکار"""
    res = gm_service.activate_business(
        db=db,
        admin_id=current_user.user.id,
        business_id=business_id,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.delete("/businesses/{business_id}", summary="حذف کسب‌وکار")
@require_superadmin()
def delete_business(
    business_id: int = Path(..., description="شناسه کسب و کار"),
    hard: bool = Query(False, description="حذف سخت و قطعی تمام داده‌ها؟"),
    reason: Optional[str] = Query(None, description="علت حذف"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """انتقال به سطل زباله (حذف نرم) یا حذف قطعی و کامل (حذف سخت)"""
    res = gm_service.delete_business_by_gm(
        db=db,
        admin_id=current_user.user.id,
        business_id=business_id,
        hard=hard,
        reason=reason,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.post("/businesses/{business_id}/restore", summary="بازیابی کسب‌وکار حذف شده")
@require_superadmin()
def restore_business(
    business_id: int = Path(..., description="شناسه کسب و کار"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """خارج کردن کسب‌وکار از سطل زباله و بازگردانی به حالت فعال"""
    res = gm_service.restore_business(
        db=db,
        admin_id=current_user.user.id,
        business_id=business_id,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.post("/businesses/{business_id}/transfer-ownership", summary="انتقال مالکیت کسب‌وکار")
@require_superadmin()
def transfer_business_ownership(
    business_id: int = Path(..., description="شناسه کسب و کار"),
    body: TransferOwnershipSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """واگذاری و انتقال کامل مالکیت کسب‌وکار به کاربری دیگر"""
    res = gm_service.transfer_business_ownership(
        db=db,
        admin_id=current_user.user.id,
        business_id=business_id,
        new_owner_id=body.new_owner_id,
        request=request,
    )
    return success_response(data=res, message=res["message"])


# ==============================================================================
# ۴. مدیریت اعضا و دسترسی‌های درون کسب‌وکار
# ==============================================================================

@router.put("/businesses/{business_id}/members/{user_id}/permissions", summary="تنظیم یا محدودسازی دسترسی عضو در کسب‌وکار")
@require_superadmin()
def set_business_member_permissions(
    business_id: int = Path(..., description="شناسه کسب و کار"),
    user_id: int = Path(..., description="شناسه کاربر"),
    body: BusinessMemberPermissionsSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تعیین دسترسی‌های دقیق (مانند حسابداری، انبارداری، فاکتورها) یا محدودسازی و تعیین زمان انقضا"""
    res = gm_service.set_business_member_permissions(
        db=db,
        admin_id=current_user.user.id,
        business_id=business_id,
        target_user_id=user_id,
        permissions=body.permissions,
        membership_expires_at=body.membership_expires_at,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.delete("/businesses/{business_id}/members/{user_id}", summary="حذف عضو از کسب‌وکار")
@require_superadmin()
def remove_business_member(
    business_id: int = Path(..., description="شناسه کسب و کار"),
    user_id: int = Path(..., description="شناسه کاربر"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """قطع دسترسی و اخراج کاربر از کسب‌وکار مورد نظر"""
    res = gm_service.remove_business_member(
        db=db,
        admin_id=current_user.user.id,
        business_id=business_id,
        target_user_id=user_id,
        request=request,
    )
    return success_response(data=res, message=res["message"])


# ==============================================================================
# ۵. لاگ‌های نظارتی و حسابرسی عملیات
# ==============================================================================

@router.get("/audit-logs", summary="لاگ‌های نظارتی و عملیاتی مدیر کل")
@require_any_app_permission("superadmin", "system_settings.audit_reports", "user_management")
def list_audit_logs(
    category: Optional[str] = Query(None, description="دسته‌بندی (مثلاً admin)"),
    action: Optional[str] = Query(None, description="نوع اقدام (مثلاً suspend_user)"),
    user_id: Optional[int] = Query(None, description="شناسه کاربر انجام‌دهنده"),
    business_id: Optional[int] = Query(None, description="شناسه کسب و کار"),
    page: int = Query(1, ge=1, description="شماره صفحه"),
    limit: int = Query(50, ge=1, le=200, description="تعداد در هر صفحه"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """گزارش شفاف و کامل از تمام اقدامات امنیتی، تغییر رمزها، مسدودسازی‌ها و دسترسی‌های تغییر یافته"""
    res = gm_service.list_audit_logs(
        db=db,
        category=category,
        action=action,
        user_id=user_id,
        business_id=business_id,
        page=page,
        limit=limit,
    )
    return success_response(data=res, message="لاگ‌های نظارتی با موفقیت دریافت شد")


# ==============================================================================
# ۶. نقش‌های حسابداری و سطوح دسترسی پیش‌فرض و سفارشی
# ==============================================================================

@router.get("/roles", summary="فهرست تمام نقش‌های حسابداری")
@require_any_app_permission("superadmin", "workgroups_view", "workgroups_manage", "roles_manage")
def get_accounting_roles(
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """مشاهده لیست کلیه نقش‌های پیش‌فرض و سفارشی به همراه ماتریس دسترسی‌ها"""
    from app.services import accounting_roles_service as roles_service
    roles = roles_service.list_roles(db)
    return success_response(data=roles, message="نقش‌های حسابداری با موفقیت دریافت شدند")


@router.post("/roles", summary="ایجاد نقش حسابداری جدید توسط مدیر کل")
@require_any_app_permission("superadmin", "roles_manage", "workgroups_manage")
def create_accounting_role(
    body: CreateAccountingRoleSchema,
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تعریف نقش حسابداری جدید با ماتریس دسترسی‌های سفارشی"""
    from app.services import accounting_roles_service as roles_service
    role = roles_service.create_custom_role(
        db=db,
        admin_id=current_user.user.id,
        data=body.model_dump(),
        request=request,
    )
    return success_response(data=role, message=f"نقش حسابداری '{role['title']}' با موفقیت ایجاد شد")


@router.get("/roles/{role_id}", summary="مشاهده جزییات یک نقش حسابداری")
@require_superadmin()
def get_accounting_role(
    role_id: int = Path(..., description="شناسه نقش"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """دریافت جزییات کامل و دسترسی‌های یک نقش حسابداری"""
    from app.services import accounting_roles_service as roles_service
    role = roles_service.get_role(db, role_id)
    return success_response(data=role)


@router.put("/roles/{role_id}", summary="ویرایش مشخصات و ماتریس دسترسی نقش توسط مدیر کل")
@require_any_app_permission("superadmin", "roles_manage", "workgroups_manage")
def update_accounting_role(
    role_id: int = Path(..., description="شناسه نقش"),
    body: UpdateAccountingRoleSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تغییر عنوان، توضیحات، آیکون و دسترسی‌های دقیق هر نقشی (حتی نقش‌های پایه) توسط مدیر کل"""
    from app.services import accounting_roles_service as roles_service
    role = roles_service.update_role(
        db=db,
        admin_id=current_user.user.id,
        role_id=role_id,
        data=body.model_dump(exclude_unset=True),
        request=request,
    )
    return success_response(data=role, message=f"نقش حسابداری '{role['title']}' با موفقیت به‌روزرسانی شد")


@router.delete("/roles/{role_id}", summary="حذف نقش حسابداری سفارشی")
@require_any_app_permission("superadmin", "roles_manage", "workgroups_manage")
def delete_accounting_role(
    role_id: int = Path(..., description="شناسه نقش"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """حذف نقش سفارشی ایجاد شده (نقش‌های پایه قابل حذف نیستند اما قابل ویرایش هستند)"""
    from app.services import accounting_roles_service as roles_service
    res = roles_service.delete_custom_role(
        db=db,
        admin_id=current_user.user.id,
        role_id=role_id,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.post("/roles/reset-defaults", summary="بازنشانی نقش‌های پایه به الگوهای استاندارد")
@require_superadmin()
def reset_accounting_roles_to_defaults(
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """بازگردانی تمام نقش‌های پیش‌فرض به ماتریس دسترسی‌های استاندارد کارخانه"""
    from app.services import accounting_roles_service as roles_service
    res = roles_service.reset_roles_to_defaults(
        db=db,
        admin_id=current_user.user.id,
        request=request,
    )
    return success_response(data=res, message=res["message"])


@router.post("/businesses/{business_id}/members/{user_id}/assign-role", summary="تخصیص نقش حسابداری به عضو کسب‌وکار")
@require_superadmin()
def assign_accounting_role_to_member(
    business_id: int = Path(..., description="شناسه کسب و کار"),
    user_id: int = Path(..., description="شناسه کاربر"),
    body: AssignAccountingRoleSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """اعمال آنی دسترسی‌های یک نقش حسابداری بر روی کاربر در یک کسب‌وکار خاص با یک کلیک"""
    from app.services import accounting_roles_service as roles_service
    res = roles_service.assign_role_to_business_member(
        db=db,
        admin_id=current_user.user.id,
        business_id=business_id,
        user_id=user_id,
        role_key=body.role_key,
        custom_overrides=body.custom_overrides,
        membership_expires_at=body.membership_expires_at,
        request=request,
    )
    return success_response(data=res, message=res["message"])


# ==============================================================================
# ۶. مدیریت گروه‌های کاری و دسترسی‌های فوق‌العاده ریز (Workgroups & Micro-Permissions)
# ==============================================================================

@router.get("/permissions-catalog", summary="دریافت کاتالوگ جامع کلیه ریزدسترسی‌های سیستم")
@require_any_app_permission("superadmin", "workgroups_view", "workgroups_manage", "user_permissions", "user_management")
def get_permissions_catalog(
    current_user: AuthContext = Depends(get_current_user),
):
    """کاتالوگ تفصیلی کلیه بخش‌ها و اکشن‌های فوق‌العاده ریز سیستم همراه با توضیحات فارسی"""
    from app.services import workgroups_service
    return success_response(data=workgroups_service.get_permissions_catalog())


@router.get("/full-permissions-catalog", summary="کاتالوگ کامل دسترسی‌های اپلیکیشن، کسب‌وکار و نقش‌های شغلی")
@require_any_app_permission("superadmin", "workgroups_view", "workgroups_manage", "user_permissions", "user_management")
def get_full_permissions_catalog(
    current_user: AuthContext = Depends(get_current_user),
):
    """کاتالوگ یکپارچه شامل ریزدسترسی‌های اپلیکیشن، کسب‌وکار و الگوهای استاندارد شغلی"""
    from app.services import workgroups_service
    return success_response(data={
        "app_categories": workgroups_service.get_app_permissions_catalog(),
        "business_categories": workgroups_service.get_permissions_catalog(),
        "role_presets": workgroups_service.get_system_role_presets(),
    })


@router.get("/workgroups", summary="فهرست گروه‌های کاری و دسترسی‌های تیمی")
@require_any_app_permission("superadmin", "workgroups_view", "workgroups_manage", "user_management")
def list_workgroups(
    business_id: Optional[int] = Query(None, description="شناسه کسب‌وکار؛ خالی = همه گروه‌ها"),
    include_members: bool = Query(False, description="آیا اعضای گروه‌ها نیز واکشی شوند؟"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """فهرست تمام گروه‌های کاری تعریف‌شده به همراه تعداد اعضا و خلاصه دسترسی‌ها"""
    from app.services import workgroups_service
    groups = workgroups_service.list_workgroups(db, business_id=business_id, include_members=include_members)
    return success_response(data=groups)


@router.post("/workgroups", summary="ایجاد گروه کاری جدید")
@require_any_app_permission("superadmin", "workgroups_manage")
def create_workgroup(
    body: CreateWorkgroupSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """ایجاد یک گروه کاری سفارشی جدید با ماتریس دسترسی به ریزترین جزییات"""
    from app.services import workgroups_service
    wg = workgroups_service.create_workgroup(
        db=db,
        admin_id=current_user.user.id,
        data=body.model_dump(),
        request=request,
    )
    return success_response(data=wg, message=f"گروه کاری '{wg['name']}' با موفقیت تعریف گردید")


@router.get("/workgroups/{workgroup_id}", summary="دریافت جزییات گروه کاری و اعضای آن")
@require_any_app_permission("superadmin", "workgroups_view", "workgroups_manage", "user_management")
def get_workgroup_details(
    workgroup_id: int = Path(..., description="شناسه گروه کاری"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """مشاهده مشخصات کامل، ماتریس دسترسی و اسامی اعضای فعال این گروه"""
    from app.services import workgroups_service
    wg = workgroups_service.get_workgroup(db, workgroup_id)
    return success_response(data=wg)


@router.put("/workgroups/{workgroup_id}", summary="ویرایش مشخصات و ماتریس دسترسی گروه کاری")
@require_any_app_permission("superadmin", "workgroups_manage")
def update_workgroup(
    workgroup_id: int = Path(..., description="شناسه گروه کاری"),
    body: UpdateWorkgroupSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تغییر نام، آیکون، رنگ، وضعیت فعال/معلق و ماتریس ریزدسترسی‌های گروه کاری"""
    from app.services import workgroups_service
    wg = workgroups_service.update_workgroup(
        db=db,
        admin_id=current_user.user.id,
        workgroup_id=workgroup_id,
        data=body.model_dump(exclude_unset=True),
        request=request,
    )
    return success_response(data=wg, message=f"تغییرات گروه کاری '{wg['name']}' با موفقیت ثبت شد")


@router.delete("/workgroups/{workgroup_id}", summary="حذف گروه کاری")
@require_any_app_permission("superadmin", "workgroups_manage")
def delete_workgroup(
    workgroup_id: int = Path(..., description="شناسه گروه کاری"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """حذف قطعی یک گروه کاری و لغو دسترسی‌های اعضای منتسب به آن"""
    from app.services import workgroups_service
    res = workgroups_service.delete_workgroup(
        db=db,
        admin_id=current_user.user.id,
        workgroup_id=workgroup_id,
        request=request,
    )
    return success_response(data=res, message=f"گروه کاری '{res['name']}' با موفقیت حذف گردید")


@router.post("/workgroups/{workgroup_id}/clone", summary="تکثیر سریع گروه کاری (Clone)")
@require_any_app_permission("superadmin", "workgroups_manage")
def clone_workgroup(
    workgroup_id: int = Path(..., description="شناسه گروه مبدا"),
    body: CloneWorkgroupSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """ساخت یک گروه کاری جدید با کپی تمامی اختیارات و تنظیمات از گروه موجود"""
    from app.services import workgroups_service
    cloned = workgroups_service.clone_workgroup(
        db=db,
        admin_id=current_user.user.id,
        workgroup_id=workgroup_id,
        new_name=body.new_name,
        request=request,
    )
    return success_response(data=cloned, message=f"گروه کاری '{cloned['name']}' با موفقیت تکثیر شد")


@router.post("/workgroups/{workgroup_id}/members", summary="افزودن کاربر به گروه کاری")
@require_any_app_permission("superadmin", "workgroups_manage", "user_permissions")
def add_workgroup_member(
    workgroup_id: int = Path(..., description="شناسه گروه کاری"),
    body: AddWorkgroupMemberSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """عضو کردن یک کاربر در گروه کاری (با امکان تعیین تاریخ انقضا برای دسترسی مدت‌دار)"""
    from app.services import workgroups_service
    member = workgroups_service.add_member_to_workgroup(
        db=db,
        admin_id=current_user.user.id,
        workgroup_id=workgroup_id,
        user_id=body.user_id,
        business_id=body.business_id,
        expires_at=body.expires_at,
        notes=body.notes,
        request=request,
    )
    return success_response(data=member, message="کاربر با موفقیت به گروه کاری ملحق شد و دسترسی‌های گروه برای وی فعال گردید")


@router.delete("/workgroups/members/{membership_id}", summary="حذف کاربر از گروه کاری")
@require_any_app_permission("superadmin", "workgroups_manage", "user_permissions")
def remove_workgroup_member(
    membership_id: int = Path(..., description="شناسه ردیف عضویت"),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """لغو عضویت کاربر در گروه کاری و سلب دسترسی‌های مرتبط"""
    from app.services import workgroups_service
    res = workgroups_service.remove_member_from_workgroup(
        db=db,
        admin_id=current_user.user.id,
        membership_id=membership_id,
        request=request,
    )
    return success_response(data=res, message="عضویت کاربر در گروه کاری لغو گردید")


@router.put("/workgroups/members/{membership_id}", summary="تغییر وضعیت یا تمدید عضویت در گروه")
@require_any_app_permission("superadmin", "workgroups_manage", "user_permissions")
def update_workgroup_member_status(
    membership_id: int = Path(..., description="شناسه ردیف عضویت"),
    body: UpdateWorkgroupMemberSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تعلیق موقت، فعالسازی مجدد یا ویرایش تاریخ انقضای دسترسی مدت‌دار عضو گروه"""
    from app.services import workgroups_service
    member = workgroups_service.update_member_status(
        db=db,
        admin_id=current_user.user.id,
        membership_id=membership_id,
        is_active=body.is_active,
        expires_at=body.expires_at,
        notes=body.notes,
        request=request,
    )
    return success_response(data=member, message="وضعیت عضویت با موفقیت به‌روزرسانی شد")


@router.get("/users/{user_id}/effective-app-permissions", summary="آنالیزور دسترسی‌های سیستمی کاربر")
@require_any_app_permission("superadmin", "user_management", "user_permissions", "workgroups_view")
def get_user_effective_app_permissions_endpoint(
    user_id: int = Path(..., description="شناسه کاربر"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """دریافت دسترسی‌های مؤثر سطح اپلیکیشن کاربر به همراه منبع هر مجوز"""
    from app.services import workgroups_service
    return success_response(data=workgroups_service.calculate_user_effective_app_permissions(db, user_id))


@router.post("/users/{user_id}/workgroups", summary="همگام‌سازی گروه‌های کاری کاربر")
@require_any_app_permission("superadmin", "workgroups_manage", "user_permissions")
def sync_user_workgroups_endpoint(
    user_id: int = Path(..., description="شناسه کاربر"),
    body: SyncUserWorkgroupsSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تنظیم یک‌جا عضویت‌های کاربر در گروه‌های کاری سراسری یا کسب‌وکار مشخص"""
    from app.services import workgroups_service
    res = workgroups_service.sync_user_workgroups(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        assignments=body.assignments,
        business_id=body.business_id,
        request=request,
    )
    return success_response(data=res, message="گروه‌های کاری کاربر با موفقیت به‌روزرسانی شدند")


@router.get("/users/{user_id}/businesses/{business_id}/effective-permissions", summary="آنالیزور دسترسی‌های مؤثر و تجمیعی کاربر")
@require_any_app_permission("superadmin", "user_management", "user_permissions", "workgroups_view")
def get_user_effective_permissions(
    user_id: int = Path(..., description="شناسه کاربر"),
    business_id: int = Path(..., description="شناسه کسب‌وکار"),
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """محاسبه آنی دسترسی نهایی کاربر حاصل از ادغام گروه‌های کاری، نقش پایه و دسترسی مستقیم همراه با گزارش منبع هر دسترسی"""
    from app.services import workgroups_service
    res = workgroups_service.calculate_user_effective_permissions(
        db=db,
        user_id=user_id,
        business_id=business_id,
    )
    return success_response(data=res)


@router.put("/users/{user_id}/businesses/{business_id}/direct-permissions", summary="تنظیم مستقیم ریزدسترسی‌های اختصاصی کاربر")
@require_any_app_permission("superadmin", "user_permissions", "workgroups_manage")
def update_user_direct_permissions(
    user_id: int = Path(..., description="شناسه کاربر"),
    business_id: int = Path(..., description="شناسه کسب‌وکار"),
    body: UpdateDirectPermissionsSchema = Body(...),
    request: Request = None,
    current_user: AuthContext = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """تعیین مستقیم ماتریس ریزدسترسی‌های کاربر در این کسب‌وکار که با گروه‌های کاری وی ادغام می‌شود"""
    from app.services import workgroups_service
    res = workgroups_service.update_user_direct_permissions(
        db=db,
        admin_id=current_user.user.id,
        user_id=user_id,
        business_id=business_id,
        permissions=body.permissions,
        role_key=body.role_key,
        role_title=body.role_title,
        request=request,
    )
    return success_response(data=res, message="دسترسی‌های مستقیم کاربر با موفقیت اعمال و ماتریس مؤثر مجدداً محاسبه گردید")

