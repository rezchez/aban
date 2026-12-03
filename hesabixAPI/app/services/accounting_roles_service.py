# -*- coding: utf-8 -*-
"""سرویس مدیریت نقش‌های مرتبط با حسابداری و سطوح دسترسی پیش‌فرض (Accounting Roles Service)"""

from __future__ import annotations
from datetime import datetime
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import select

from adapters.db.models.accounting_role import AccountingRole
from adapters.db.models.business_permission import BusinessPermission
from adapters.db.models.business import Business
from adapters.db.models.user import User
from app.core.responses import ApiError
from app.services.activity_log_service import log_activity


# ==============================================================================
# الگوهای پیش‌فرض نقش‌های حسابداری
# ==============================================================================

DEFAULT_ACCOUNTING_ROLES = [
    {
        "key": "cfo",
        "title": "رئیس حسابداری و مدیر مالی (CFO)",
        "description": "بالاترین سطح دسترسی مالی؛ نظارت و کنترل کامل بر اسناد دوبل، کدینگ حساب‌ها، ترازها، تجدید ارزیابی، بستن سال مالی، خزانه‌داری، چک‌ها و گزارشات مدیریتی.",
        "icon": "👑",
        "color": "#4F46E5",
        "is_system": True,
        "permissions": {
            "join": True,
            "accounting_documents": {"view": True, "add": True, "edit": True, "delete": True, "draft": True},
            "chart_of_accounts": {"view": True, "add": True, "edit": True, "delete": True},
            "currency_revaluation": {"view": True, "add": True, "edit": True, "delete": True},
            "opening_balance": {"view": True},
            "fiscal_years": {"view": True, "edit": True, "close": True, "rollback": False},
            "reports": {"view": True, "export": True},
            "hscript": {"view": True, "write": True, "export": True, "publish": True, "schedule": True},
            "bank_accounts": {"view": True, "add": True, "edit": True, "delete": True},
            "cash": {"view": True, "add": True, "edit": True, "delete": True},
            "petty_cash": {"view": True, "add": True, "edit": True, "delete": True},
            "checks": {"view": True, "add": True, "edit": True, "delete": True, "collect": True, "transfer": True, "return": True},
            "transfers": {"view": True, "add": True, "edit": True, "delete": True, "draft": True},
            "people": {"view": True, "add": True, "edit": True, "delete": True},
            "people_transactions": {"view": True, "add": True, "edit": True, "delete": True, "draft": True},
            "invoices": {"view": True, "add": True, "edit": True, "delete": True, "draft": True, "export": True, "change_unit_price": True},
            "invoice_types": {"sales": True, "sales_return": True, "purchase": True, "purchase_return": True, "waste": True, "direct_consumption": True, "production": True},
            "pricing": {"sales_price_view": True, "purchase_price_view": True},
            "expenses_income": {"view": True, "add": True, "edit": True, "delete": True, "draft": True},
            "goods_expense_income": {"view": True, "add": True, "edit": True, "delete": True, "submit": True, "allocate": True, "post": True, "cancel": True, "change_unit_cost": True},
            "warehouses": {"view": True, "add": True, "edit": True, "delete": True},
            "warehouse_transfers": {"view": True, "add": True, "edit": True, "delete": True},
            "payroll": {"view": True, "manage": True, "operate": True, "post": True},
            "moadian": {"view": True, "operate": True, "manage_settings": True, "export_reports": True},
        }
    },
    {
        "key": "senior_accountant",
        "title": "حسابدار ارشد (Senior Accountant)",
        "description": "ثبت و اصلاح اسناد حسابداری، تطبیق حساب‌های بانکی و مغایرت‌گیری، کنترل دفاتر روزنامه و کل، صدور اسناد هزینه/درآمد و گزارش‌گیری مالی. فاقد دسترسی به بستن سال مالی.",
        "icon": "📊",
        "color": "#0284C7",
        "is_system": True,
        "permissions": {
            "join": True,
            "accounting_documents": {"view": True, "add": True, "edit": True, "delete": False, "draft": True},
            "chart_of_accounts": {"view": True, "add": True, "edit": True, "delete": False},
            "currency_revaluation": {"view": True, "add": True, "edit": True, "delete": False},
            "opening_balance": {"view": True},
            "fiscal_years": {"view": True, "edit": False, "close": False, "rollback": False},
            "reports": {"view": True, "export": True},
            "hscript": {"view": True, "export": True},
            "bank_accounts": {"view": True, "add": True, "edit": True, "delete": False},
            "cash": {"view": True, "add": True, "edit": True, "delete": False},
            "petty_cash": {"view": True, "add": True, "edit": True, "delete": False},
            "checks": {"view": True, "add": True, "edit": True, "delete": False, "collect": True, "transfer": True, "return": True},
            "transfers": {"view": True, "add": True, "edit": True, "delete": False, "draft": True},
            "people": {"view": True, "add": True, "edit": True, "delete": False},
            "people_transactions": {"view": True, "add": True, "edit": True, "delete": False, "draft": True},
            "invoices": {"view": True, "add": True, "edit": True, "delete": False, "draft": True, "export": True, "change_unit_price": True},
            "invoice_types": {"sales": True, "sales_return": True, "purchase": True, "purchase_return": True, "waste": True, "direct_consumption": True, "production": True},
            "pricing": {"sales_price_view": True, "purchase_price_view": True},
            "expenses_income": {"view": True, "add": True, "edit": True, "delete": False, "draft": True},
            "goods_expense_income": {"view": True, "add": True, "edit": True, "submit": True, "allocate": True, "post": True},
            "warehouses": {"view": True},
            "warehouse_transfers": {"view": True, "add": True, "edit": True},
            "payroll": {"view": True, "operate": True},
            "moadian": {"view": True, "operate": True, "export_reports": True},
        }
    },
    {
        "key": "sales_accountant",
        "title": "حسابدار فروش و مطالبات (Sales & AR)",
        "description": "صدور فاکتورهای فروش و برگشت از فروش، مدیریت پیش‌فاکتورها، تعریف و ویرایش مشتریان، ثبت دریافت وجه و چک‌های مشتریان، کنترل لیست قیمت‌ها و پیگیری بدهکاران.",
        "icon": "🛍️",
        "color": "#059669",
        "is_system": True,
        "permissions": {
            "join": True,
            "invoices": {"view": True, "add": True, "edit": True, "delete": False, "draft": True, "export": True, "change_unit_price": True},
            "invoice_types": {"sales": True, "sales_return": True, "purchase": False, "purchase_return": False, "waste": False, "direct_consumption": False, "production": False},
            "pricing": {"sales_price_view": True, "purchase_price_view": False},
            "price_lists": {"view": True, "add": True, "edit": True, "delete": False},
            "products": {"view": True, "export": True},
            "categories": {"view": True},
            "product_attributes": {"view": True},
            "people": {"view": True, "add": True, "edit": True, "delete": False},
            "people_transactions": {"view": True, "add": True, "edit": True, "delete": False, "draft": True},
            "checks": {"view": True, "add": True, "edit": False, "delete": False, "collect": False, "transfer": False, "return": False},
            "cash": {"view": True},
            "bank_accounts": {"view": True},
            "transfers": {"view": True, "add": True, "draft": True},
            "customer_club": {"view": True, "adjust": True, "redeem": True},
            "reports": {"view": True, "export": True},
            "moadian": {"view": True, "operate": True},
        }
    },
    {
        "key": "purchasing_inventory_accountant",
        "title": "حسابدار خرید و انبار (Purchasing & AP / Inventory)",
        "description": "صدور فاکتورهای خرید، برگشت از خرید، ضایعات و مصرف، رسید و حواله انبار، جابجایی بین انبارها، مدیریت تأمین‌کنندگان، ثبت هزینه‌های مرتبط و کاردکس کالا.",
        "icon": "📦",
        "color": "#D97706",
        "is_system": True,
        "permissions": {
            "join": True,
            "invoices": {"view": True, "add": True, "edit": True, "delete": False, "draft": True, "export": True, "change_unit_price": True},
            "invoice_types": {"sales": False, "sales_return": False, "purchase": True, "purchase_return": True, "waste": True, "direct_consumption": True, "production": True},
            "pricing": {"sales_price_view": True, "purchase_price_view": True},
            "products": {"view": True, "add": True, "edit": True, "delete": False, "export": True},
            "categories": {"view": True, "add": True, "edit": True, "delete": False},
            "product_attributes": {"view": True, "add": True, "edit": True, "delete": False},
            "warehouses": {"view": True, "add": True, "edit": True, "delete": False},
            "warehouse_transfers": {"view": True, "add": True, "edit": True, "delete": False},
            "goods_expense_income": {"view": True, "add": True, "edit": True, "submit": True},
            "people": {"view": True, "add": True, "edit": True, "delete": False},
            "people_transactions": {"view": True, "add": True, "edit": True, "draft": True},
            "expenses_income": {"view": True, "add": True, "edit": True, "draft": True},
            "reports": {"view": True, "export": True},
        }
    },
    {
        "key": "treasurer",
        "title": "خزانه‌دار و مسئول صندوق (Treasury & Cashier)",
        "description": "مدیریت حساب‌های بانکی، صندوق‌ها، تنخواه‌گردان، چک‌های صیادی (دریافت، ثبت، واگذاری، وصول، استرداد)، انتقال بین حساب‌ها و ثبت تراکنش‌های دریافت و پرداخت نقدی.",
        "icon": "💰",
        "color": "#10B981",
        "is_system": True,
        "permissions": {
            "join": True,
            "bank_accounts": {"view": True, "add": True, "edit": True, "delete": False},
            "cash": {"view": True, "add": True, "edit": True, "delete": False},
            "petty_cash": {"view": True, "add": True, "edit": True, "delete": False},
            "checks": {"view": True, "add": True, "edit": True, "delete": False, "collect": True, "transfer": True, "return": True},
            "transfers": {"view": True, "add": True, "edit": True, "delete": False, "draft": True},
            "people": {"view": True},
            "people_transactions": {"view": True, "add": True, "edit": True, "delete": False, "draft": True},
            "wallet": {"view": True, "charge": True},
            "reports": {"view": True, "export": True},
        }
    },
    {
        "key": "payroll_accountant",
        "title": "حسابدار حقوق و دستمزد (Payroll Specialist)",
        "description": "مدیریت احکام کارگزینی، ثبت تردد و کارکرد ماهانه، محاسبه حقوق و مزایا، کسورات بیمه و مالیات، صدور فیش‌های حقوقی و ثبت اسناد شناسایی هزینه حقوق در سیستم.",
        "icon": "👥",
        "color": "#8B5CF6",
        "is_system": True,
        "permissions": {
            "join": True,
            "payroll": {"view": True, "manage": True, "operate": True, "post": True},
            "people": {"view": True, "add": True, "edit": True, "delete": False},
            "expenses_income": {"view": True, "add": True, "edit": True, "draft": True},
            "transfers": {"view": True, "add": True, "draft": True},
            "bank_accounts": {"view": True},
            "reports": {"view": True, "export": True},
        }
    },
    {
        "key": "auditor",
        "title": "حسابرس و ناظر مالی (Auditor - Read Only)",
        "description": "دسترسی نظارتی و بازرسی فقط-خواندنی (Read-Only) به تمام اسناد، فاکتورها، گزارشات، دفاتر کل و معین، انبار و خزانه‌داری بدون امکان ثبت یا تغییر در اطلاعات.",
        "icon": "🔍",
        "color": "#64748B",
        "is_system": True,
        "permissions": {
            "join": True,
            "accounting_documents": {"view": True},
            "chart_of_accounts": {"view": True},
            "currency_revaluation": {"view": True},
            "opening_balance": {"view": True},
            "fiscal_years": {"view": True},
            "reports": {"view": True, "export": True},
            "hscript": {"view": True, "export": True},
            "bank_accounts": {"view": True},
            "cash": {"view": True},
            "petty_cash": {"view": True},
            "checks": {"view": True},
            "transfers": {"view": True},
            "people": {"view": True},
            "people_transactions": {"view": True},
            "invoices": {"view": True, "export": True},
            "invoice_types": {"sales": True, "sales_return": True, "purchase": True, "purchase_return": True, "waste": True, "direct_consumption": True, "production": True},
            "pricing": {"sales_price_view": True, "purchase_price_view": True},
            "expenses_income": {"view": True},
            "goods_expense_income": {"view": True},
            "warehouses": {"view": True},
            "warehouse_transfers": {"view": True},
            "payroll": {"view": True},
            "moadian": {"view": True, "export_reports": True},
        }
    }
]


# ==============================================================================
# سرویس‌های مدیریتی نقش‌ها
# ==============================================================================

def seed_default_roles(db: Session) -> List[AccountingRole]:
    """تضمین وجود نقش‌های استاندارد در پایگاه داده"""
    created_or_found = []
    for item in DEFAULT_ACCOUNTING_ROLES:
        role = db.query(AccountingRole).filter(AccountingRole.key == item["key"]).first()
        if not role:
            role = AccountingRole(
                key=item["key"],
                title=item["title"],
                description=item["description"],
                icon=item["icon"],
                color=item["color"],
                is_system=True,
                permissions=item["permissions"],
            )
            db.add(role)
            db.commit()
            db.refresh(role)
        created_or_found.append(role)
    return created_or_found


def list_roles(db: Session) -> List[Dict[str, Any]]:
    """فهرست تمام نقش‌های حسابداری (سیستمی و سفارشی)"""
    seed_default_roles(db)
    roles = db.query(AccountingRole).order_by(AccountingRole.id.asc()).all()
    return [r.to_dict() for r in roles]


def get_role(db: Session, role_id: int) -> Dict[str, Any]:
    """دریافت جزییات یک نقش با شناسه"""
    role = db.get(AccountingRole, role_id)
    if not role:
        raise ApiError("ROLE_NOT_FOUND", "نقش حسابداری مورد نظر یافت نشد", http_status=404)
    return role.to_dict()


def create_custom_role(
    db: Session,
    admin_id: int,
    data: Dict[str, Any],
    request: Any = None,
) -> Dict[str, Any]:
    """ایجاد نقش حسابداری سفارشی جدید توسط مدیر کل"""
    key = str(data.get("key", "")).strip().lower().replace(" ", "_")
    title = str(data.get("title", "")).strip()

    if not key or not title:
        raise ApiError("VALIDATION_ERROR", "کلید و عنوان نقش الزامی هستند", http_status=400)

    existing = db.query(AccountingRole).filter(AccountingRole.key == key).first()
    if existing:
        raise ApiError("DUPLICATE_ROLE_KEY", f"نقشی با کلید '{key}' قبلاً ثبت شده است", http_status=400)

    role = AccountingRole(
        key=key,
        title=title,
        description=data.get("description"),
        icon=data.get("icon", "💼"),
        color=data.get("color", "#0F4C81"),
        is_system=False,
        permissions=data.get("permissions") or {"join": True},
    )
    db.add(role)
    db.commit()
    db.refresh(role)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="create_accounting_role",
        description=f"ایجاد نقش حسابداری جدید '{role.title}' با کلید '{role.key}' توسط مدیر کل",
        entity_type="accounting_role",
        entity_id=role.id,
        extra_info={"role_key": role.key, "title": role.title},
        request=request,
    )

    return role.to_dict()


def update_role(
    db: Session,
    admin_id: int,
    role_id: int,
    data: Dict[str, Any],
    request: Any = None,
) -> Dict[str, Any]:
    """ویرایش دسترسی‌ها و مشخصات هر نقشی (حتی نقش‌های سیستمی) توسط مدیر کل"""
    role = db.get(AccountingRole, role_id)
    if not role:
        raise ApiError("ROLE_NOT_FOUND", "نقش حسابداری مورد نظر یافت نشد", http_status=404)

    if "title" in data and data["title"]:
        role.title = str(data["title"]).strip()
    if "description" in data:
        role.description = data["description"]
    if "icon" in data and data["icon"]:
        role.icon = str(data["icon"]).strip()
    if "color" in data and data["color"]:
        role.color = str(data["color"]).strip()
    if "permissions" in data and isinstance(data["permissions"], dict):
        # مدیر کل دسترسی‌ها را تغییر می‌دهد
        role.permissions = data["permissions"]

    role.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(role)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="update_accounting_role",
        description=f"به‌روزرسانی دسترسی‌ها و مشخصات نقش '{role.title}' توسط مدیر کل",
        entity_type="accounting_role",
        entity_id=role.id,
        extra_info={"role_key": role.key, "title": role.title},
        request=request,
    )

    return role.to_dict()


def delete_custom_role(
    db: Session,
    admin_id: int,
    role_id: int,
    request: Any = None,
) -> Dict[str, Any]:
    """حذف نقش سفارشی (نقش‌های سیستمی قابل حذف نیستند ولی قابل بازنشانی هستند)"""
    role = db.get(AccountingRole, role_id)
    if not role:
        raise ApiError("ROLE_NOT_FOUND", "نقش حسابداری مورد نظر یافت نشد", http_status=404)

    if role.is_system:
        raise ApiError("FORBIDDEN", "نقش‌های استاندارد و پایه سیستمی قابل حذف نیستند؛ می‌توانید دسترسی‌های آن‌ها را ویرایش کنید", http_status=400)

    title = role.title
    key = role.key
    db.delete(role)
    db.commit()

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="delete_accounting_role",
        description=f"حذف نقش سفارشی '{title}' ({key}) توسط مدیر کل",
        entity_type="accounting_role",
        entity_id=role_id,
        extra_info={"role_key": key},
        request=request,
    )

    return {"message": f"نقش سفارشی '{title}' با موفقیت حذف شد", "id": role_id}


def reset_roles_to_defaults(
    db: Session,
    admin_id: int,
    request: Any = None,
) -> Dict[str, Any]:
    """بازنشانی تمام نقش‌های پایه سیستمی به مقادیر پیش‌فرض استاندارد"""
    count = 0
    for item in DEFAULT_ACCOUNTING_ROLES:
        role = db.query(AccountingRole).filter(AccountingRole.key == item["key"]).first()
        if role:
            role.title = item["title"]
            role.description = item["description"]
            role.icon = item["icon"]
            role.color = item["color"]
            role.permissions = item["permissions"]
            role.updated_at = datetime.utcnow()
            count += 1
        else:
            role = AccountingRole(
                key=item["key"],
                title=item["title"],
                description=item["description"],
                icon=item["icon"],
                color=item["color"],
                is_system=True,
                permissions=item["permissions"],
            )
            db.add(role)
            count += 1
    db.commit()

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="reset_accounting_roles",
        description="بازنشانی تمام نقش‌های پایه حسابداری به الگوهای پیش‌فرض توسط مدیر کل",
        entity_type="accounting_roles",
        request=request,
    )

    return {"message": f"{count} نقش حسابداری به حالت استاندارد بازنشانی شدند"}


def assign_role_to_business_member(
    db: Session,
    admin_id: int,
    business_id: int,
    user_id: int,
    role_key: str,
    custom_overrides: Optional[Dict[str, Any]] = None,
    membership_expires_at: Optional[datetime] = None,
    request: Any = None,
) -> Dict[str, Any]:
    """
    تخصیص نقش حسابداری به یک کاربر در یک کسب‌وکار مشخص:
    دسترسی‌های دقیق آن نقش روی BusinessPermission اعمال می‌شود.
    همچنین مدیر کل می‌تواند در صورت نیاز، دسترسی‌های اختصاصی (overrides) نیز اعمال کند.
    """
    business = db.get(Business, business_id)
    if not business:
        raise ApiError("BUSINESS_NOT_FOUND", "کسب‌وکار مورد نظر یافت نشد", http_status=404)

    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", "کاربر مورد نظر یافت نشد", http_status=404)

    role = db.query(AccountingRole).filter(AccountingRole.key == role_key).first()
    if not role:
        raise ApiError("ROLE_NOT_FOUND", f"نقش حسابداری با کلید '{role_key}' یافت نشد", http_status=404)

    # ادغام دسترسی‌های نقش با دسترسی‌های اختصاصی احتمالی
    final_permissions = dict(role.permissions or {})
    final_permissions["join"] = True
    if custom_overrides and isinstance(custom_overrides, dict):
        for sec, val in custom_overrides.items():
            if isinstance(val, dict) and isinstance(final_permissions.get(sec), dict):
                final_permissions[sec] = {**final_permissions[sec], **val}
            else:
                final_permissions[sec] = val

    # ثبت یا به‌روزرسانی در BusinessPermission
    bp = db.query(BusinessPermission).filter(
        BusinessPermission.business_id == business_id,
        BusinessPermission.user_id == user_id,
    ).first()

    if bp:
        bp.business_permissions = final_permissions
        bp.role_key = role.key
        bp.role_title = role.title
        if membership_expires_at:
            bp.membership_expires_at = membership_expires_at
    else:
        bp = BusinessPermission(
            business_id=business_id,
            user_id=user_id,
            business_permissions=final_permissions,
            role_key=role.key,
            role_title=role.title,
            membership_expires_at=membership_expires_at,
        )
        db.add(bp)

    db.commit()
    db.refresh(bp)

    log_activity(
        db=db,
        user_id=admin_id,
        business_id=business_id,
        category="admin",
        action="assign_accounting_role",
        description=f"تخصیص نقش '{role.title}' به کاربر {user.id} ({user.mobile or user.first_name}) در کسب‌وکار '{business.name}' ({business.id})",
        entity_type="business_permission",
        entity_id=bp.id,
        extra_info={"role_key": role.key, "user_id": user.id, "business_id": business.id},
        request=request,
    )

    return {
        "business_id": business.id,
        "business_name": business.name,
        "user_id": user.id,
        "user_name": f"{user.first_name or ''} {user.last_name or ''}".strip() or user.mobile,
        "role_key": role.key,
        "role_title": role.title,
        "permissions": bp.business_permissions,
        "membership_expires_at": bp.membership_expires_at.isoformat() if bp.membership_expires_at else None,
        "message": f"نقش '{role.title}' با موفقیت به کاربر تخصیص یافت",
    }
