# -*- coding: utf-8 -*-
"""سرویس مدیریت گروه‌های کاری و دسترسی‌های فوق‌العاده ریز و دانه‌ای (Workgroups & Fine-Grained Permissions Service)"""

from __future__ import annotations
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import select, and_, or_

from adapters.db.models.permission_workgroup import PermissionWorkgroup, PermissionWorkgroupMember
from adapters.db.models.business_permission import BusinessPermission
from adapters.db.models.business import Business
from adapters.db.models.user import User
from app.core.cache import get_cache
from app.core.responses import ApiError

def _invalidate_users_cache() -> None:
    try:
        get_cache().invalidate("users_list:*")
    except Exception:
        pass
from app.services.activity_log_service import log_activity as _raw_log_activity


def log_activity(*args: Any, **kwargs: Any) -> Any:
    """ثبت لاگ ممیزی تغییرات دسترسی/گروه‌های کاری بر اساس تنظیم audit_permission_changes."""
    db = kwargs.get("db") if "db" in kwargs else (args[0] if args else None)
    if db is not None:
        try:
            from app.services.system_settings_service import is_audit_permission_changes_enabled
            if not is_audit_permission_changes_enabled(db):
                return None
        except Exception:
            pass
    return _raw_log_activity(*args, **kwargs)


def _should_enforce_workgroup_expiry(db: Session) -> bool:
    try:
        from app.services.system_settings_service import is_enforce_workgroup_expiry_enabled
        return is_enforce_workgroup_expiry_enabled(db)
    except Exception:
        return True


# ==============================================================================
# ۱. کاتالوگ جامع و فوق‌العاده ریز کلیه دسترسی‌های سیستم (Ultra-Fine-Grained Catalog)
# ==============================================================================

ULTRA_FINE_GRAINED_PERMISSIONS_CATALOG = [
    {
        "category_key": "accounting_documents",
        "category_title": "اسناد دوبل و عملیات حسابداری",
        "icon": "📑",
        "description": "کنترل دقیق ثبت، ویرایش، تایید، حذف و وضعیت‌های اسناد مالی",
        "actions": [
            {"key": "view", "title": "مشاهده اسناد حسابداری", "default": False},
            {"key": "add", "title": "ثبت سند حسابداری جدید", "default": False},
            {"key": "edit", "title": "ویرایش اسناد موقت / پیش‌نویس", "default": False},
            {"key": "delete", "title": "حذف اسناد حسابداری", "default": False},
            {"key": "draft", "title": "ثبت به عنوان پیش‌نویس", "default": False},
            {"key": "approve", "title": "تأیید نهایی و قطعی‌سازی سند", "default": False},
            {"key": "edit_locked", "title": "ویرایش اسناد قفل‌شده یا تاییدشده", "default": False},
            {"key": "view_all_users", "title": "مشاهده اسناد ثبت‌شده توسط سایر کاربران", "default": False},
            {"key": "print_export", "title": "چاپ و خروجی فایل اکسل/PDF اسناد", "default": False},
        ]
    },
    {
        "category_key": "chart_of_accounts",
        "category_title": "کدینگ و سرفصل حساب‌ها",
        "icon": "🗂️",
        "description": "مدیریت ساختار درختی حساب‌ها (گروه، کل، معین و تفصیلی)",
        "actions": [
            {"key": "view", "title": "مشاهده درخت کدینگ حساب‌ها", "default": False},
            {"key": "add", "title": "تعریف حساب‌های جدید (کل، معین، تفصیلی)", "default": False},
            {"key": "edit", "title": "ویرایش نام و خصوصیات سرفصل‌ها", "default": False},
            {"key": "delete", "title": "حذف حساب‌های بدون گردش", "default": False},
            {"key": "change_nature", "title": "تغییر ماهیت و ویژگی‌های کنترلی حساب", "default": False},
        ]
    },
    {
        "category_key": "fiscal_years_closing",
        "category_title": "دوره‌ها، سال مالی و پایان دوره",
        "icon": "⏳",
        "description": "سند افتتاحیه، بستن سال مالی، اختتامیه و تسعیر ارز",
        "actions": [
            {"key": "view", "title": "مشاهده لیست سال‌ها و دوره‌های مالی", "default": False},
            {"key": "edit_fiscal_year", "title": "تعریف و ویرایش مشخصات سال مالی", "default": False},
            {"key": "opening_balance", "title": "ثبت و اصلاح سند افتتاحیه", "default": False},
            {"key": "close_fiscal_year", "title": "بستن سال مالی و صدور سند اختتامیه", "default": False},
            {"key": "rollback_closing", "title": "برگشت از بستن سال مالی", "default": False},
            {"key": "currency_revaluation", "title": "محاسبه و صدور سند تسعیر ارز", "default": False},
        ]
    },
    {
        "category_key": "bank_and_cash",
        "category_title": "بانک‌ها، صندوق‌ها و نقدینگی",
        "icon": "🏦",
        "description": "مدیریت حساب‌های بانکی، صندوق نقدی، تنخواه‌گردان و انتقالات",
        "actions": [
            {"key": "view", "title": "مشاهده حساب‌های بانکی و صندوق‌ها", "default": False},
            {"key": "manage_accounts", "title": "تعریف، ویرایش و حذف حساب بانکی / صندوق", "default": False},
            {"key": "view_balance", "title": "مشاهده مانده موجودی واقعی بانک و صندوق", "default": False},
            {"key": "petty_cash_manage", "title": "تعریف و تسویه تنخواه‌گردان", "default": False},
            {"key": "transfers_add", "title": "ثبت انتقال وجه بین حساب‌ها/صندوق‌ها", "default": False},
            {"key": "transfers_edit_delete", "title": "ویرایش یا حذف انتقالات بانکی", "default": False},
            {"key": "wallet_operate", "title": "مدیریت و شارژ کیف پول اعتباری", "default": False},
        ]
    },
    {
        "category_key": "checks_management",
        "category_title": "چک‌های صیادی و تجاری",
        "icon": "💵",
        "description": "چرخه کامل چک‌های دریافتی، پرداختی، وصول، واگذاری و استرداد",
        "actions": [
            {"key": "view", "title": "مشاهده کارتابل چک‌های دریافتی و پرداختی", "default": False},
            {"key": "add", "title": "ثبت چک صیادی دریافتی یا پرداختی", "default": False},
            {"key": "edit", "title": "ویرایش مشخصات چک قبل از اقدام", "default": False},
            {"key": "collect", "title": "وصول چک و خواباندن به حساب", "default": False},
            {"key": "transfer", "title": "واگذاری و خرج چک به اشخاص ثالث", "default": False},
            {"key": "return", "title": "برگشت زدن چک صیادی", "default": False},
            {"key": "cancel_delete", "title": "ابطال یا حذف چک", "default": False},
            {"key": "batch_operations", "title": "عملیات گروهی و دسته‌جمعی روی چک‌ها", "default": False},
        ]
    },
    {
        "category_key": "sales_operations",
        "category_title": "فاکتورها، فروش و بازرگانی",
        "icon": "🛍️",
        "description": "صدور فاکتور، تخفیفات، تغییر فی، سقف تخفیف، پیش‌فاکتور و فروش",
        "actions": [
            {"key": "view", "title": "مشاهده لیست فاکتورهای فروش", "default": False},
            {"key": "add", "title": "صدور فاکتور فروش رسمی و غیررسمی", "default": False},
            {"key": "edit", "title": "ویرایش فاکتورهای فروش", "default": False},
            {"key": "delete", "title": "حذف فاکتور فروش", "default": False},
            {"key": "cancel", "title": "ابطال فاکتور بدون حذف سابقه", "default": False},
            {"key": "sales_return", "title": "صدور فاکتور برگشت از فروش", "default": False},
            {"key": "proforma", "title": "صدور و مدیریت پیش‌فاکتورها", "default": False},
            {"key": "change_unit_price", "title": "تغییر قیمت فی کالا هنگام صدور فاکتور", "default": False},
            {"key": "apply_discount", "title": "اعمال تخفیف ریالی یا درصدی روی فاکتور", "default": False},
            {"key": "sell_below_cost", "title": "مجوز فروش زیر قیمت تمام‌شده کالا", "default": False},
            {"key": "print_export", "title": "چاپ فاکتور و خروجی فایل اکسل/PDF", "default": False},
        ]
    },
    {
        "category_key": "purchase_operations",
        "category_title": "خرید و تدارکات",
        "icon": "🛒",
        "description": "فاکتورهای خرید، برگشت از خرید، هزینه‌های سربار و بهای تمام‌شده",
        "actions": [
            {"key": "view", "title": "مشاهده فاکتورهای خرید کالا و خدمات", "default": False},
            {"key": "add", "title": "صدور فاکتور خرید", "default": False},
            {"key": "edit", "title": "ویرایش فاکتور خرید", "default": False},
            {"key": "delete", "title": "حذف فاکتور خرید", "default": False},
            {"key": "purchase_return", "title": "صدور برگشت از خرید به تأمین‌کننده", "default": False},
            {"key": "view_cost_prices", "title": "مشاهده قیمت‌های خرید و بهای تمام‌شده", "default": False},
        ]
    },
    {
        "category_key": "warehousing_inventory",
        "category_title": "انبارداری، حواله‌ها و موجودی کالا",
        "icon": "📦",
        "description": "حواله انبار، رسید، انبارگردانی، کاردکس و انتقال بین انبارها",
        "actions": [
            {"key": "view", "title": "مشاهده انبارها و موجودی لحظه‌ای", "default": False},
            {"key": "manage_warehouses", "title": "تعریف، ویرایش و تفکیک فیزیکی انبارها", "default": False},
            {"key": "view_stock_quantity", "title": "مشاهده موجودی تعدادی کالاها", "default": False},
            {"key": "view_stock_value", "title": "مشاهده ارزش ریالی و بهای موجودی انبار", "default": False},
            {"key": "transfer_between", "title": "صدور حواله انتقال بین انبارها", "default": False},
            {"key": "waste_consumption", "title": "ثبت ضایعات کالا و مصرف مستقیم", "default": False},
            {"key": "negative_stock_allow", "title": "مجوز صدور حواله با موجودی منفی", "default": False},
            {"key": "stocktaking", "title": "انبارگردانی و ثبت سند مغایرت کسر و اضافات", "default": False},
            {"key": "goods_expense_income", "title": "ثبت و تخصیص هزینه‌ها/درآمدهای مرتبط با کالا", "default": False},
        ]
    },
    {
        "category_key": "products_services",
        "category_title": "کالاها، خدمات و نرخ‌گذاری",
        "icon": "🏷️",
        "description": "تعریف کالا، خدمات، گروه‌بندی، واحدهای سنجش و لیست‌های قیمت",
        "actions": [
            {"key": "view", "title": "مشاهده لیست کالاها، خدمات و کاردکس", "default": False},
            {"key": "add", "title": "تعریف کالا و خدمات جدید", "default": False},
            {"key": "edit", "title": "ویرایش مشخصات، بارکد و واحدهای کالا", "default": False},
            {"key": "delete", "title": "حذف کالاهای بدون گردش مالی", "default": False},
            {"key": "manage_categories", "title": "تعریف و ویرایش دسته‌بندی‌ها و ویژگی‌ها", "default": False},
            {"key": "price_lists", "title": "مدیریت لیست‌های قیمت دوره‌ای و فصلی", "default": False},
            {"key": "barcode_label", "title": "طراحی و چاپ برچسب بارکد و لیبل قیمت", "default": False},
        ]
    },
    {
        "category_key": "contacts_crm",
        "category_title": "اشخاص، مشتریان و کنترل اعتبار",
        "icon": "👥",
        "description": "مدیریت طرف‌حساب‌ها، سقف اعتبار، مانده‌حساب و باشگاه مشتریان",
        "actions": [
            {"key": "view", "title": "مشاهده لیست اشخاص و طرف‌حساب‌ها", "default": False},
            {"key": "add", "title": "تعریف شخص / مشتری / تأمین‌کننده جدید", "default": False},
            {"key": "edit", "title": "ویرایش اطلاعات شناسنامه‌ای و بانکی اشخاص", "default": False},
            {"key": "delete", "title": "حذف طرف‌حساب‌های بدون سند", "default": False},
            {"key": "view_financial_balance", "title": "مشاهده گردش حساب و مانده بدهکاری/بستانکاری", "default": False},
            {"key": "set_credit_limit", "title": "تعیین سقف اعتبار مالی و چک برای مشتری", "default": False},
            {"key": "bypass_credit_limit", "title": "مجوز فروش به مشتری بالاتر از سقف اعتبار یا بدحساب", "default": False},
            {"key": "view_contact_info", "title": "مشاهده اطلاعات تماس محرمانه و آدرس‌ها", "default": False},
            {"key": "customer_club", "title": "مدیریت امتیازات و پاداش باشگاه مشتریان", "default": False},
        ]
    },
    {
        "category_key": "hr_payroll",
        "category_title": "حقوق، دستمزد و امور پرسنلی",
        "icon": "👔",
        "description": "احکام کارگزینی، ثبت کارکرد، محاسبه حقوق و صدور فیش",
        "actions": [
            {"key": "view", "title": "مشاهده لیست پرسنل و خلاصه حقوق", "default": False},
            {"key": "manage_contracts", "title": "تعریف و ویرایش احکام کارگزینی و قراردادها", "default": False},
            {"key": "attendance_records", "title": "ثبت کارکرد، اضافه کاری، مرخصی و کسر کار", "default": False},
            {"key": "calculate_salaries", "title": "محاسبه ماهانه حقوق، بیمه و مالیات حقوق", "default": False},
            {"key": "post_vouchers", "title": "صدور سند اتوماتیک هزینه حقوق در حسابداری", "default": False},
            {"key": "view_all_salaries", "title": "مشاهده فیش حقوقی و دریافتی سایر پرسنل", "default": False},
        ]
    },
    {
        "category_key": "moadian_tax",
        "category_title": "سامانه مودیان و قوانین مالیاتی",
        "icon": "⚖️",
        "description": "ارسال صورتحساب الکترونیکی، استعلام کارپوشه و تنظیمات حافظه مالیاتی",
        "actions": [
            {"key": "view", "title": "مشاهده وضعیت فاکتورها در کارپوشه مودیان", "default": False},
            {"key": "send_invoices", "title": "ارسال مستقیم صورتحساب الکترونیکی به سازمان امور مالیاتی", "default": False},
            {"key": "inquire_cancel", "title": "استعلام وضعیت، ابطال و اصلاح فاکتور مودیان", "default": False},
            {"key": "manage_settings", "title": "مدیریت کلیدهای عمومی/خصوصی و شناسه حافظه مالیاتی", "default": False},
        ]
    },
    {
        "category_key": "reports_analytics",
        "category_title": "ترازها، گزارشات مالی و داشبوردها",
        "icon": "📊",
        "description": "تراز آزمایشی، سود و زیان، ترازنامه، دفاتر کل، کاردکس و خروجی",
        "actions": [
            {"key": "trial_balance", "title": "مشاهده تراز آزمایشی (۴، ۶ و ۸ ستونی)", "default": False},
            {"key": "financial_statements", "title": "مشاهده ترازنامه و صورت سود و زیان", "default": False},
            {"key": "journals_ledgers", "title": "مشاهده دفاتر روزنامه، کل، معین و تفصیلی", "default": False},
            {"key": "cardex_reports", "title": "گزارشات کاردکس مقداری و ریالی کالا", "default": False},
            {"key": "aging_reports", "title": "گزارش سن بدهی بدهکاران و بستانکاران", "default": False},
            {"key": "export_excel_pdf", "title": "دریافت خروجی فایل اکسل و PDF از گزارشات", "default": False},
            {"key": "dashboard_bi", "title": "مشاهده نمودارها و داشبوردهای تحلیلی مدیران", "default": False},
            {"key": "hscript_operate", "title": "طراحی و اجرای گزارشات سفارشی HScript", "default": False},
        ]
    },
    {
        "category_key": "system_security",
        "category_title": "امنیت، اعضا، بکاپ و تنظیمات کسب‌وکار",
        "icon": "🔒",
        "description": "مدیریت کاربران، بکاپ، ریستور، لاگ ممیزی و تنظیمات پایه",
        "actions": [
            {"key": "manage_members", "title": "مدیریت اعضای کسب‌وکار و تخصیص گروه‌ها", "default": False},
            {"key": "backup_download", "title": "تهیه و دانلود فایل پشتیبان (بکاپ) کسب‌وکار", "default": False},
            {"key": "restore_backup", "title": "بازیابی اطلاعات از فایل بکاپ", "default": False},
            {"key": "audit_logs_view", "title": "مشاهده تاریخچه و لاگ‌های ممیزی تغییرات", "default": False},
            {"key": "general_settings", "title": "ویرایش تنظیمات اصلی کسب‌وکار و ارز پایه", "default": False},
        ]
    }
]


# ==============================================================================
# ۲. الگوهای گروه‌های کاری پیش‌فرض سیستم (Default Workgroups)
# ==============================================================================

DEFAULT_WORKGROUPS = [
    {
        "name": "گروه فروش و کارشناسان بازرگانی",
        "slug": "sales_commercial",
        "description": "مخصوص پرسنل فروش و بازاریابی؛ صدور فاکتورهای فروش، پیش‌فاکتور، دریافت چک و نقدینگی مشتریان، رویت مانده حساب مشتری و کالاها بدون دسترسی به اسناد دوبل و فاکتور خرید.",
        "icon": "🛍️",
        "color": "#059669",
        "permissions": {
            "sales_operations": {
                "view": True, "add": True, "edit": True, "delete": False, "cancel": True,
                "sales_return": True, "proforma": True, "change_unit_price": True,
                "apply_discount": True, "sell_below_cost": False, "print_export": True
            },
            "products_services": {
                "view": True, "add": False, "edit": False, "delete": False,
                "manage_categories": False, "price_lists": True, "barcode_label": True
            },
            "contacts_crm": {
                "view": True, "add": True, "edit": True, "delete": False,
                "view_financial_balance": True, "set_credit_limit": False,
                "bypass_credit_limit": False, "view_contact_info": True, "customer_club": True
            },
            "checks_management": {
                "view": True, "add": True, "edit": False, "collect": False,
                "transfer": False, "return": False, "cancel_delete": False, "batch_operations": False
            },
            "bank_and_cash": {
                "view": True, "manage_accounts": False, "view_balance": False,
                "petty_cash_manage": False, "transfers_add": True, "transfers_edit_delete": False, "wallet_operate": False
            },
            "warehousing_inventory": {
                "view": True, "manage_warehouses": False, "view_stock_quantity": True,
                "view_stock_value": False, "transfer_between": False, "waste_consumption": False,
                "negative_stock_allow": False, "stocktaking": False, "goods_expense_income": False
            },
            "reports_analytics": {
                "trial_balance": False, "financial_statements": False, "journals_ledgers": False,
                "cardex_reports": True, "aging_reports": True, "export_excel_pdf": True,
                "dashboard_bi": True, "hscript_operate": False
            }
        }
    },
    {
        "name": "گروه انبارداری و تدارکات",
        "slug": "supply_inventory",
        "description": "مدیریت ورود و خروج اقلام، رسید و حواله انبار، جابجایی بین انبارها، فاکتورهای خرید، انبارگردانی و مغایرت‌گیری کالا بدون دسترسی به اسناد مالی دوبل و سود و زیان.",
        "icon": "📦",
        "color": "#D97706",
        "permissions": {
            "purchase_operations": {
                "view": True, "add": True, "edit": True, "delete": False,
                "purchase_return": True, "view_cost_prices": True
            },
            "warehousing_inventory": {
                "view": True, "manage_warehouses": True, "view_stock_quantity": True,
                "view_stock_value": True, "transfer_between": True, "waste_consumption": True,
                "negative_stock_allow": False, "stocktaking": True, "goods_expense_income": True
            },
            "products_services": {
                "view": True, "add": True, "edit": True, "delete": False,
                "manage_categories": True, "price_lists": False, "barcode_label": True
            },
            "contacts_crm": {
                "view": True, "add": True, "edit": True, "delete": False,
                "view_financial_balance": False, "set_credit_limit": False,
                "bypass_credit_limit": False, "view_contact_info": True, "customer_club": False
            },
            "reports_analytics": {
                "trial_balance": False, "financial_statements": False, "journals_ledgers": False,
                "cardex_reports": True, "aging_reports": False, "export_excel_pdf": True,
                "dashboard_bi": False, "hscript_operate": False
            }
        }
    },
    {
        "name": "گروه خزانه‌داری، بانک و نقدینگی",
        "slug": "treasury_cash",
        "description": "کنترل کامل بر حساب‌های بانکی، صندوق‌ها، تنخواه‌گردان، تمامی مراحل چک‌های صیادی (دریافت، وصول، واگذاری، استرداد)، ثبت و مغایرت‌گیری نقدینگی.",
        "icon": "💰",
        "color": "#10B981",
        "permissions": {
            "bank_and_cash": {
                "view": True, "manage_accounts": True, "view_balance": True,
                "petty_cash_manage": True, "transfers_add": True, "transfers_edit_delete": True, "wallet_operate": True
            },
            "checks_management": {
                "view": True, "add": True, "edit": True, "collect": True,
                "transfer": True, "return": True, "cancel_delete": True, "batch_operations": True
            },
            "contacts_crm": {
                "view": True, "add": False, "edit": False, "delete": False,
                "view_financial_balance": True, "set_credit_limit": False,
                "bypass_credit_limit": False, "view_contact_info": True, "customer_club": False
            },
            "reports_analytics": {
                "trial_balance": False, "financial_statements": False, "journals_ledgers": True,
                "cardex_reports": False, "aging_reports": True, "export_excel_pdf": True,
                "dashboard_bi": True, "hscript_operate": False
            }
        }
    },
    {
        "name": "گروه حسابداری مالی و دفاتر کل",
        "slug": "financial_accounting",
        "description": "ثبت و تایید اسناد دوبل حسابداری، تعریف کدینگ، کنترل دفاتر کل و معین، تراز آزمایشی، تسعیر ارز و صدور گزارشات جامع مالی با نظارت بالا.",
        "icon": "📑",
        "color": "#4F46E5",
        "permissions": {
            "accounting_documents": {
                "view": True, "add": True, "edit": True, "delete": False, "draft": True,
                "approve": True, "edit_locked": False, "view_all_users": True, "print_export": True
            },
            "chart_of_accounts": {
                "view": True, "add": True, "edit": True, "delete": False, "change_nature": True
            },
            "fiscal_years_closing": {
                "view": True, "edit_fiscal_year": False, "opening_balance": True,
                "close_fiscal_year": False, "rollback_closing": False, "currency_revaluation": True
            },
            "bank_and_cash": {
                "view": True, "manage_accounts": True, "view_balance": True,
                "petty_cash_manage": True, "transfers_add": True, "transfers_edit_delete": True, "wallet_operate": True
            },
            "checks_management": {
                "view": True, "add": True, "edit": True, "collect": True,
                "transfer": True, "return": True, "cancel_delete": False, "batch_operations": True
            },
            "reports_analytics": {
                "trial_balance": True, "financial_statements": True, "journals_ledgers": True,
                "cardex_reports": True, "aging_reports": True, "export_excel_pdf": True,
                "dashboard_bi": True, "hscript_operate": True
            },
            "moadian_tax": {
                "view": True, "send_invoices": True, "inquire_cancel": True, "manage_settings": False
            }
        }
    },
    {
        "name": "گروه بازرسان مالی و حسابرسی (نظارت کامل)",
        "slug": "internal_audit_inspection",
        "description": "دسترسی نظارتی و بازرسی فقط-خواندنی (Read-Only) به تمام دفاتر، ترازها، کاردکس‌ها، فاکتورها، مانده اشخاص و لاگ‌های ممیزی بدون امکان ثبت، دستکاری یا حذف هیچ داده‌ای.",
        "icon": "🔍",
        "color": "#64748B",
        "permissions": {
            "accounting_documents": {
                "view": True, "add": False, "edit": False, "delete": False, "draft": False,
                "approve": False, "edit_locked": False, "view_all_users": True, "print_export": True
            },
            "chart_of_accounts": {
                "view": True, "add": False, "edit": False, "delete": False, "change_nature": False
            },
            "fiscal_years_closing": {
                "view": True, "edit_fiscal_year": False, "opening_balance": False,
                "close_fiscal_year": False, "rollback_closing": False, "currency_revaluation": False
            },
            "bank_and_cash": {
                "view": True, "manage_accounts": False, "view_balance": True,
                "petty_cash_manage": False, "transfers_add": False, "transfers_edit_delete": False, "wallet_operate": False
            },
            "checks_management": {
                "view": True, "add": False, "edit": False, "collect": False,
                "transfer": False, "return": False, "cancel_delete": False, "batch_operations": False
            },
            "sales_operations": {
                "view": True, "add": False, "edit": False, "delete": False, "cancel": False,
                "sales_return": False, "proforma": False, "change_unit_price": False,
                "apply_discount": False, "sell_below_cost": False, "print_export": True
            },
            "purchase_operations": {
                "view": True, "add": False, "edit": False, "delete": False,
                "purchase_return": False, "view_cost_prices": True
            },
            "warehousing_inventory": {
                "view": True, "manage_warehouses": False, "view_stock_quantity": True,
                "view_stock_value": True, "transfer_between": False, "waste_consumption": False,
                "negative_stock_allow": False, "stocktaking": False, "goods_expense_income": False
            },
            "products_services": {
                "view": True, "add": False, "edit": False, "delete": False,
                "manage_categories": False, "price_lists": True, "barcode_label": False
            },
            "contacts_crm": {
                "view": True, "add": False, "edit": False, "delete": False,
                "view_financial_balance": True, "set_credit_limit": False,
                "bypass_credit_limit": False, "view_contact_info": True, "customer_club": True
            },
            "hr_payroll": {
                "view": True, "manage_contracts": False, "attendance_records": False,
                "calculate_salaries": False, "post_vouchers": False, "view_all_salaries": True
            },
            "moadian_tax": {
                "view": True, "send_invoices": False, "inquire_cancel": False, "manage_settings": False
            },
            "reports_analytics": {
                "trial_balance": True, "financial_statements": True, "journals_ledgers": True,
                "cardex_reports": True, "aging_reports": True, "export_excel_pdf": True,
                "dashboard_bi": True, "hscript_operate": True
            },
            "system_security": {
                "manage_members": False, "backup_download": False, "restore_backup": False,
                "audit_logs_view": True, "general_settings": False
            }
        }
    },
    {
        "name": "گروه منابع انسانی و کارگزینی",
        "slug": "hr_payroll_team",
        "description": "تعریف احکام پرسنلی، ثبت تردد و مرخصی، محاسبه ماهانه حقوق و دستمزد و صدور سند اتوماتیک حسابداری مربوط به حقوق.",
        "icon": "👔",
        "color": "#8B5CF6",
        "permissions": {
            "hr_payroll": {
                "view": True, "manage_contracts": True, "attendance_records": True,
                "calculate_salaries": True, "post_vouchers": True, "view_all_salaries": True
            },
            "contacts_crm": {
                "view": True, "add": True, "edit": True, "delete": False,
                "view_financial_balance": False, "set_credit_limit": False,
                "bypass_credit_limit": False, "view_contact_info": True, "customer_club": False
            },
            "reports_analytics": {
                "trial_balance": False, "financial_statements": False, "journals_ledgers": False,
                "cardex_reports": False, "aging_reports": False, "export_excel_pdf": True,
                "dashboard_bi": True, "hscript_operate": False
            }
        }
    },
    {
        "name": "گروه صندوقداران و فروش سریع (POS)",
        "slug": "cashier_pos",
        "description": "مخصوص صندوقدار شعبه و فروشگاهی؛ صدور فاکتور فروش سریع، دریافت نقد و کارتخوان و چک مشتری بدون امکان حذف فاکتور، تغییر قیمت زیر خرید یا مشاهده تراز سود و زیان.",
        "icon": "🧾",
        "color": "#0EA5E9",
        "permissions": {
            "sales_operations": {
                "view": True, "add": True, "edit": False, "delete": False, "cancel": False,
                "sales_return": True, "proforma": True, "change_unit_price": False,
                "apply_discount": True, "sell_below_cost": False, "print_export": True
            },
            "bank_and_cash": {
                "view": True, "manage_accounts": False, "view_balance": False,
                "petty_cash_manage": False, "transfers_add": True, "transfers_edit_delete": False, "wallet_operate": False
            },
            "checks_management": {
                "view": True, "add": True, "edit": False, "collect": False,
                "transfer": False, "return": False, "cancel_delete": False, "batch_operations": False
            },
            "products_services": {
                "view": True, "add": False, "edit": False, "delete": False,
                "manage_categories": False, "price_lists": True, "barcode_label": True
            },
            "contacts_crm": {
                "view": True, "add": True, "edit": False, "delete": False,
                "view_financial_balance": False, "set_credit_limit": False,
                "bypass_credit_limit": False, "view_contact_info": True, "customer_club": True
            }
        }
    },
    {
        "name": "گروه امور مالیاتی و سامانه مودیان",
        "slug": "tax_moadian_specialist",
        "description": "ارسال صورتحساب‌های الکترونیکی به سامانه مودیان، پیگیری وضعیت کارپوشه، اصلاح/ابطال و دریافت گزارشات فروش و ارزش افزوده.",
        "icon": "⚖️",
        "color": "#B45309",
        "permissions": {
            "moadian_tax": {
                "view": True, "send_invoices": True, "inquire_cancel": True, "manage_settings": True
            },
            "sales_operations": {
                "view": True, "add": False, "edit": False, "delete": False, "cancel": False,
                "sales_return": False, "proforma": False, "change_unit_price": False,
                "apply_discount": False, "sell_below_cost": False, "print_export": True
            },
            "purchase_operations": {
                "view": True, "add": False, "edit": False, "delete": False,
                "purchase_return": False, "view_cost_prices": True
            },
            "reports_analytics": {
                "trial_balance": True, "financial_statements": True, "journals_ledgers": True,
                "cardex_reports": False, "aging_reports": False, "export_excel_pdf": True,
                "dashboard_bi": False, "hscript_operate": False
            }
        }
    },
    {
        "name": "گروه مدیران ارشد سیستم و پشتیبانی",
        "slug": "system_operators_senior",
        "description": "گروه سطح سامانه برای راهبری کاربران، مشاهده گزارشات، پشتیبانی تیکت‌ها و تنظیمات پیکربندی بدون اعطای نقش کامل سوپرادمین.",
        "icon": "🛡️",
        "color": "#DC2626",
        "permissions": {
            "_app_permissions": {
                "user_management": True,
                "user_create": True,
                "user_edit": True,
                "user_status": True,
                "workgroups_view": True,
                "business_management": True,
                "support_operator": True,
                "system_settings.configuration": True,
                "system_settings.audit_reports": True,
            },
            "system_security": {
                "manage_members": True, "backup_download": True, "restore_backup": False,
                "audit_logs_view": True, "general_settings": True
            },
            "reports_analytics": {
                "trial_balance": True, "financial_statements": True, "journals_ledgers": True,
                "cardex_reports": True, "aging_reports": True, "export_excel_pdf": True,
                "dashboard_bi": True, "hscript_operate": True
            }
        }
    }
]


# ==============================================================================
# ۲.۵. کاتالوگ ریزدسترسی‌های سطح اپلیکیشن/سیستم و الگوهای نقش شغلی
# ==============================================================================

APP_PERMISSIONS_CATALOG = [
    {
        "category_key": "superadmin_root",
        "category_title": "مدیریت کل و راهبری سامانه (SuperAdmin)",
        "icon": "👑",
        "description": "اختیارات نامحدود در سراسر پلتفرم، همه تنظیمات، تمام کاربران و کلیه کسب‌وکارها",
        "actions": [
            {"key": "superadmin", "title": "دسترسی کامل مدیر کل / سوپرادمین (عبور از تمامی محدودیت‌ها)", "default": False, "critical": True},
        ],
    },
    {
        "category_key": "users_access",
        "category_title": "مدیریت کاربران، هویت و نشست‌ها",
        "icon": "👤",
        "description": "کنترل ساخت، ویرایش پروفایل، شماره تماس، رمز عبور، مسدودسازی و ورود نیابتی کاربران",
        "actions": [
            {"key": "user_management", "title": "مشاهده فهرست و جزئیات کامل کاربران", "default": False},
            {"key": "user_create", "title": "تعریف کاربر جدید با رمز و نقش دلخواه", "default": False},
            {"key": "user_edit", "title": "ویرایش نام، موبایل، ایمیل، کد معرف و وضعیت تایید", "default": False},
            {"key": "user_password", "title": "تغییر اجباری و بازنشانی رمز عبور کاربران", "default": False},
            {"key": "user_status", "title": "فعال‌سازی، تعلیق حساب و ابطال نشست‌های کاربر", "default": False},
            {"key": "user_permissions", "title": "تغییر سطوح دسترسی و عضویت در گروه‌های کاری", "default": False, "critical": True},
            {"key": "user_impersonate", "title": "ورود نیابتی به حساب کاربران (Impersonate)", "default": False, "critical": True},
            {"key": "user_delete", "title": "حذف کامل حساب کاربری", "default": False, "critical": True},
        ],
    },
    {
        "category_key": "workgroups_roles",
        "category_title": "گروه‌های کاری و نقش‌های شغلی (RBAC)",
        "icon": "👥",
        "description": "تعریف گروه‌های کاری، ماتریس دسترسی شغلی و انتساب اعضا با تاریخ انقضا",
        "actions": [
            {"key": "workgroups_view", "title": "مشاهده گروه‌های کاری، نقش‌ها و آنالیزور دسترسی", "default": False},
            {"key": "workgroups_manage", "title": "ایجاد، ویرایش، تکثیر و حذف گروه‌های کاری و اعضا", "default": False, "critical": True},
            {"key": "roles_manage", "title": "تعریف و ویرایش الگوهای استاندارد نقش‌های حسابداری", "default": False},
        ],
    },
    {
        "category_key": "businesses_platform",
        "category_title": "مدیریت کلان کسب‌وکارها",
        "icon": "🏢",
        "description": "نظارت، ایجاد، تعلیق، انتقال مالکیت و مدیریت اعضای کسب‌وکارها",
        "actions": [
            {"key": "business_management", "title": "مشاهده و مدیریت کلی کسب‌وکارها", "default": False},
            {"key": "business_create", "title": "ایجاد کسب‌وکار جدید برای کاربران", "default": False},
            {"key": "business_suspend", "title": "تعلیق و فعال‌سازی مجدد کسب‌وکار", "default": False},
            {"key": "business_transfer_owner", "title": "انتقال مالکیت کسب‌وکار به کاربر دیگر", "default": False, "critical": True},
            {"key": "business_delete_restore", "title": "حذف و بازیابی کسب‌وکارها", "default": False, "critical": True},
        ],
    },
    {
        "category_key": "system_settings_modules",
        "category_title": "تنظیمات سیستم (کنترل ریز ماژول‌به‌ماژول)",
        "icon": "⚙️",
        "description": "تفکیک دسترسی به تنظیمات پایه، امنیت، فایروال، مالی، ایمیل/پیامک، هوش مصنوعی و پشتیبان‌گیری",
        "actions": [
            {"key": "system_settings", "title": "دسترسی کامل به همه بخش‌های تنظیمات سیستم", "default": False, "critical": True},
            {"key": "system_settings.configuration", "title": "پیکربندی عمومی، برندینگ و منطقه زمانی", "default": False},
            {"key": "system_settings.security_auth", "title": "سیاست‌های رمز عبور، نشست، کپچا و نرخ ورود", "default": False},
            {"key": "system_settings.firewall", "title": "مدیریت فایروال، لیست سیاه و مسدودسازی IP", "default": False},
            {"key": "system_settings.cache_services", "title": "تنظیمات Redis، سرویس‌ها، مانیتورینگ و لاگ سرویس", "default": False},
            {"key": "system_settings.communications", "title": "ایمیل، پیامک، تلگرام/بله، اطلاعیه‌ها و قالب‌ها", "default": False},
            {"key": "system_settings.financial_wallet", "title": "کیف‌پول، ارزها، درگاه‌های پرداخت و تسویه حساب", "default": False},
            {"key": "system_settings.ai_platform", "title": "تنظیمات، مدل‌ها، کلیدها، پلن‌ها و پرامپت‌های هوش مصنوعی", "default": False},
            {"key": "system_settings.storage_backup", "title": "فایل‌ها، بکاپ و بازیابی دیتابیس، اسکریپت‌ها و ایمپورت", "default": False, "critical": True},
            {"key": "system_settings.audit_reports", "title": "گزارشات کلان سیستم و لاگ‌های ممیزی", "default": False},
        ],
    },
    {
        "category_key": "support_operations",
        "category_title": "پشتیبانی، تیکت و اپراتوری",
        "icon": "🎧",
        "description": "پاسخگویی به تیکت‌ها، مدیریت اپراتورها و پلن‌های پشتیبانی",
        "actions": [
            {"key": "support_operator", "title": "اپراتور پشتیبانی و پاسخگویی به تیکت‌ها", "default": False},
            {"key": "support_operators_manage", "title": "مدیریت لیست اپراتورها و صف پشتیبانی", "default": False},
            {"key": "support_plans_billing", "title": "مدیریت پلن‌ها و صورت‌حساب پشتیبانی", "default": False},
        ],
    },
]


SYSTEM_ROLE_PRESETS = [
    {
        "key": "root_superadmin",
        "title": "مدیر کل / سوپرادمین (SuperAdmin)",
        "description": "دسترسی نامحدود به تمام بخش‌های سیستم، کاربران، گروه‌ها، تنظیمات و تمام کسب‌وکارها.",
        "icon": "👑",
        "color": "#7C3AED",
        "app_permissions": {
            "superadmin": True,
            "general_manager": True,
            "مدیر کل": True,
            "user_management": True,
            "system_settings": True,
            "business_management": True,
            "support_operator": True,
        },
        "recommended_workgroup_slugs": [],
    },
    {
        "key": "security_and_users_admin",
        "title": "مدیر امنیت، کاربران و گروه‌های کاری",
        "description": "مدیریت کامل کاربران، تعریف گروه‌های کاری، تنظیم سیاست‌های رمز عبور، کپچا، فایروال و مشاهده لاگ ممیزی (بدون دسترسی مالی).",
        "icon": "🛡️",
        "color": "#DC2626",
        "app_permissions": {
            "user_management": True,
            "user_create": True,
            "user_edit": True,
            "user_password": True,
            "user_status": True,
            "user_permissions": True,
            "workgroups_view": True,
            "workgroups_manage": True,
            "roles_manage": True,
            "system_settings.security_auth": True,
            "system_settings.firewall": True,
            "system_settings.audit_reports": True,
        },
        "recommended_workgroup_slugs": ["internal_audit_inspection"],
    },
    {
        "key": "system_operator_supervisor",
        "title": "ناظر و راهبر کل تنظیمات سیستم",
        "description": "مدیریت پیکربندی عمومی، ارتباطات، هوش مصنوعی، مانیتورینگ و مشاهده کاربران و کسب‌وکارها بدون حق حذف کاربر یا تغییر سوپرادمین.",
        "icon": "🎛️",
        "color": "#0F4C81",
        "app_permissions": {
            "user_management": True,
            "user_edit": True,
            "workgroups_view": True,
            "business_management": True,
            "system_settings.configuration": True,
            "system_settings.cache_services": True,
            "system_settings.communications": True,
            "system_settings.ai_platform": True,
            "system_settings.audit_reports": True,
            "support_operator": True,
        },
        "recommended_workgroup_slugs": [],
    },
    {
        "key": "support_lead",
        "title": "سرپرست و اپراتور ارشد پشتیبانی",
        "description": "پاسخگویی به تیکت‌ها، مدیریت اپراتورها، مشاهده کاربران و تغییر رمز/رفع مسدودی فوری برای رسیدگی به درخواست‌ها.",
        "icon": "🎧",
        "color": "#059669",
        "app_permissions": {
            "support_operator": True,
            "support_operators_manage": True,
            "user_management": True,
            "user_password": True,
            "user_status": True,
            "business_management": True,
        },
        "recommended_workgroup_slugs": [],
    },
    {
        "key": "standard_business_staff",
        "title": "کاربر عملیاتی استاندارد (بدون دسترسی پنل کل)",
        "description": "فقط دسترسی در سطح کسب‌وکار بر اساس گروه کاری شغلی (فروش، انبار، حسابداری، خزانه، صندوق و...) بدون دسترسی ادمین سیستم.",
        "icon": "💼",
        "color": "#475569",
        "app_permissions": {},
        "recommended_workgroup_slugs": ["sales_commercial"],
    },
]


def get_app_permissions_catalog() -> List[Dict[str, Any]]:
    """کاتالوگ ریزدسترسی‌های سطح پلتفرم/سیستم"""
    return APP_PERMISSIONS_CATALOG


def get_system_role_presets() -> List[Dict[str, Any]]:
    """الگوهای استاندارد شغلی در سطح سیستم"""
    return SYSTEM_ROLE_PRESETS


# ==============================================================================
# ۳. توابع اصلی مدیریت گروه‌های کاری و اعضا
# ==============================================================================

def get_permissions_catalog() -> List[Dict[str, Any]]:
    """کاتالوگ کامل و دسته‌بندی‌شده کلیه ریزدسترسی‌ها"""
    return ULTRA_FINE_GRAINED_PERMISSIONS_CATALOG


def seed_default_workgroups(db: Session) -> List[PermissionWorkgroup]:
    """تضمین وجود گروه‌های کاری استاندارد در پایگاه داده"""
    created_or_found = []
    for item in DEFAULT_WORKGROUPS:
        wg = db.query(PermissionWorkgroup).filter(
            PermissionWorkgroup.slug == item["slug"],
            PermissionWorkgroup.business_id == None
        ).first()
        if not wg:
            wg = PermissionWorkgroup(
                business_id=None,
                name=item["name"],
                slug=item["slug"],
                description=item["description"],
                icon=item["icon"],
                color=item["color"],
                is_active=True,
                permissions=item["permissions"]
            )
            db.add(wg)
            db.commit()
            db.refresh(wg)
        created_or_found.append(wg)
    return created_or_found


def list_workgroups(
    db: Session, business_id: Optional[int] = None, include_members: bool = False
) -> List[Dict[str, Any]]:
    """فهرست تمام گروه‌های کاری (سراسری یا مختص یک کسب‌وکار)"""
    seed_default_workgroups(db)
    
    query = db.query(PermissionWorkgroup)
    if business_id is not None:
        query = query.filter(
            or_(
                PermissionWorkgroup.business_id == business_id,
                PermissionWorkgroup.business_id == None
            )
        )
    
    workgroups = query.order_by(PermissionWorkgroup.id.asc()).all()
    return [wg.to_dict(include_members=include_members) for wg in workgroups]


def get_workgroup(db: Session, workgroup_id: int) -> Dict[str, Any]:
    """دریافت جزییات یک گروه کاری به همراه اعضای فعال آن"""
    wg = db.get(PermissionWorkgroup, workgroup_id)
    if not wg:
        raise ApiError("WORKGROUP_NOT_FOUND", "گروه کاری مورد نظر یافت نشد", http_status=404)
    
    data = wg.to_dict(include_members=True)
    
    # Enrich members with user details
    enriched_members = []
    for m in wg.members:
        user = db.get(User, m.user_id)
        m_dict = m.to_dict()
        m_dict["user"] = {
            "id": user.id if user else m.user_id,
            "full_name": f"{user.first_name or ''} {user.last_name or ''}".strip() if user else "نامشخص",
            "mobile": user.mobile if user else None,
            "email": user.email if user else None,
        }
        if m.business_id:
            biz = db.get(Business, m.business_id)
            m_dict["business_name"] = biz.name if biz else f"شناسه {m.business_id}"
        else:
            m_dict["business_name"] = "سراسری / تمام کسب‌وکارها"
        enriched_members.append(m_dict)
    
    data["members"] = enriched_members
    return data


def create_workgroup(
    db: Session, admin_id: int, data: Dict[str, Any], request: Any = None
) -> Dict[str, Any]:
    """ایجاد گروه کاری جدید توسط مدیر کل"""
    name = str(data.get("name", "")).strip()
    slug = str(data.get("slug", "")).strip().lower().replace(" ", "_")
    business_id = data.get("business_id")
    if business_id:
        business_id = int(business_id)
    else:
        business_id = None

    if not name or not slug:
        raise ApiError("VALIDATION_ERROR", "نام و شناسه یکتای گروه (slug) الزامی هستند", http_status=400)

    # Check duplicate slug
    existing = db.query(PermissionWorkgroup).filter(
        PermissionWorkgroup.slug == slug,
        PermissionWorkgroup.business_id == business_id
    ).first()
    if existing:
        raise ApiError("DUPLICATE_WORKGROUP", f"گروهی با شناسه '{slug}' قبلاً در این محدوده ثبت شده است", http_status=400)

    perms = dict(data.get("permissions") or {})
    if isinstance(data.get("app_permissions"), dict):
        perms["_app_permissions"] = dict(data["app_permissions"])

    wg = PermissionWorkgroup(
        business_id=business_id,
        name=name,
        slug=slug,
        description=data.get("description"),
        icon=data.get("icon", "👥"),
        color=data.get("color", "#0F4C81"),
        is_active=bool(data.get("is_active", True)),
        permissions=perms,
        created_by_user_id=admin_id,
    )
    db.add(wg)
    db.commit()
    db.refresh(wg)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="create_workgroup",
        description=f"ایجاد گروه کاری جدید '{wg.name}' با شناسه '{wg.slug}' توسط مدیر کل",
        entity_type="workgroup",
        entity_id=wg.id,
        extra_info={"slug": wg.slug, "business_id": business_id},
        request=request,
    )

    return wg.to_dict()


def update_workgroup(
    db: Session, admin_id: int, workgroup_id: int, data: Dict[str, Any], request: Any = None
) -> Dict[str, Any]:
    """ویرایش نام، آیکون، رنگ، وضعیت و ماتریس دسترسی گروه کاری"""
    wg = db.get(PermissionWorkgroup, workgroup_id)
    if not wg:
        raise ApiError("WORKGROUP_NOT_FOUND", "گروه کاری مورد نظر یافت نشد", http_status=404)

    if "name" in data and str(data["name"]).strip():
        wg.name = str(data["name"]).strip()
    if "description" in data:
        wg.description = data["description"]
    if "icon" in data and str(data["icon"]).strip():
        wg.icon = str(data["icon"]).strip()
    if "color" in data and str(data["color"]).strip():
        wg.color = str(data["color"]).strip()
    if "is_active" in data:
        wg.is_active = bool(data["is_active"])
    if "permissions" in data and isinstance(data["permissions"], dict):
        next_perms = dict(data["permissions"])
        if "app_permissions" in data and isinstance(data["app_permissions"], dict):
            next_perms["_app_permissions"] = dict(data["app_permissions"])
        elif "_app_permissions" not in next_perms and isinstance((wg.permissions or {}).get("_app_permissions"), dict):
            next_perms["_app_permissions"] = dict((wg.permissions or {}).get("_app_permissions") or {})
        wg.permissions = next_perms
    elif "app_permissions" in data and isinstance(data["app_permissions"], dict):
        cur_perms = dict(wg.permissions or {})
        cur_perms["_app_permissions"] = dict(data["app_permissions"])
        wg.permissions = cur_perms

    wg.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(wg)
    _invalidate_users_cache()

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="update_workgroup",
        description=f"به‌روزرسانی مشخصات و ماتریس دسترسی گروه کاری '{wg.name}' توسط مدیر کل",
        entity_type="workgroup",
        entity_id=wg.id,
        request=request,
    )

    return wg.to_dict()


def delete_workgroup(
    db: Session, admin_id: int, workgroup_id: int, request: Any = None
) -> Dict[str, Any]:
    """حذف گروه کاری و سلب دسترسی اعضای آن"""
    wg = db.get(PermissionWorkgroup, workgroup_id)
    if not wg:
        raise ApiError("WORKGROUP_NOT_FOUND", "گروه کاری مورد نظر یافت نشد", http_status=404)

    name = wg.name
    slug = wg.slug
    db.delete(wg)
    db.commit()
    _invalidate_users_cache()

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="delete_workgroup",
        description=f"حذف قطعی گروه کاری '{name}' ({slug}) توسط مدیر کل",
        entity_type="workgroup",
        entity_id=workgroup_id,
        request=request,
    )

    return {"deleted": True, "id": workgroup_id, "name": name}


def clone_workgroup(
    db: Session, admin_id: int, workgroup_id: int, new_name: Optional[str] = None, request: Any = None
) -> Dict[str, Any]:
    """تکثیر سریع یک گروه کاری موجود همراه با تمامی تنظیمات و ماتریس دسترسی"""
    source = db.get(PermissionWorkgroup, workgroup_id)
    if not source:
        raise ApiError("WORKGROUP_NOT_FOUND", "گروه مبدا جهت تکثیر یافت نشد", http_status=404)

    cloned_name = new_name or f"کپی {source.name}"
    cloned_slug = f"{source.slug}_copy_{int(datetime.utcnow().timestamp())}"

    cloned = PermissionWorkgroup(
        business_id=source.business_id,
        name=cloned_name,
        slug=cloned_slug,
        description=f"رونوشت گرفته شده از گروه '{source.name}'",
        icon=source.icon,
        color=source.color,
        is_active=True,
        permissions=dict(source.permissions or {}),
        created_by_user_id=admin_id,
    )
    db.add(cloned)
    db.commit()
    db.refresh(cloned)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="clone_workgroup",
        description=f"تکثیر گروه کاری '{source.name}' به عنوان گروه جدید '{cloned.name}'",
        entity_type="workgroup",
        entity_id=cloned.id,
        request=request,
    )

    return cloned.to_dict()


# ==============================================================================
# ۴. مدیریت اعضای گروه کاری (افزودن، حذف، دسترسی مدت‌دار)
# ==============================================================================

def add_member_to_workgroup(
    db: Session,
    admin_id: int,
    workgroup_id: int,
    user_id: int,
    business_id: Optional[int] = None,
    expires_at: Optional[datetime] = None,
    notes: Optional[str] = None,
    request: Any = None,
) -> Dict[str, Any]:
    """افزودن کاربر به گروه کاری (با پشتیبانی از تاریخ انقضا و تفکیک کسب‌وکار)"""
    wg = db.get(PermissionWorkgroup, workgroup_id)
    if not wg:
        raise ApiError("WORKGROUP_NOT_FOUND", "گروه کاری مورد نظر یافت نشد", http_status=404)

    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", f"کاربر شناسه {user_id} یافت نشد", http_status=404)

    if business_id:
        biz = db.get(Business, business_id)
        if not biz:
            raise ApiError("BUSINESS_NOT_FOUND", f"کسب‌وکار شناسه {business_id} یافت نشد", http_status=404)

    # Check if membership already exists
    member = db.query(PermissionWorkgroupMember).filter(
        PermissionWorkgroupMember.workgroup_id == workgroup_id,
        PermissionWorkgroupMember.user_id == user_id,
        PermissionWorkgroupMember.business_id == business_id
    ).first()

    if member:
        member.is_active = True
        member.expires_at = expires_at
        member.notes = notes or member.notes
        member.assigned_by_user_id = admin_id
        member.updated_at = datetime.utcnow()
    else:
        member = PermissionWorkgroupMember(
            workgroup_id=workgroup_id,
            user_id=user_id,
            business_id=business_id,
            is_active=True,
            expires_at=expires_at,
            assigned_by_user_id=admin_id,
            notes=notes,
        )
        db.add(member)

    # Also ensure user has a BusinessPermission row for this business so they can join
    if business_id:
        bp = db.query(BusinessPermission).filter(
            BusinessPermission.user_id == user_id,
            BusinessPermission.business_id == business_id
        ).first()
        if not bp:
            bp = BusinessPermission(
                user_id=user_id,
                business_id=business_id,
                business_permissions={"join": True},
                role_key=wg.slug,
                role_title=wg.name,
            )
            db.add(bp)
        elif not bp.business_permissions:
            bp.business_permissions = {"join": True}

    db.commit()
    db.refresh(member)
    _invalidate_users_cache()

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="add_workgroup_member",
        description=f"افزودن کاربر '{user.first_name or ''} {user.last_name or ''}' (شناسه {user.id}) به گروه کاری '{wg.name}'",
        entity_type="workgroup_member",
        entity_id=member.id,
        extra_info={"workgroup_slug": wg.slug, "business_id": business_id, "expires_at": str(expires_at)},
        request=request,
    )

    return member.to_dict()


def remove_member_from_workgroup(
    db: Session, admin_id: int, membership_id: int, request: Any = None
) -> Dict[str, Any]:
    """حذف عضویت کاربر از گروه کاری"""
    member = db.get(PermissionWorkgroupMember, membership_id)
    if not member:
        raise ApiError("MEMBERSHIP_NOT_FOUND", "عضویت مورد نظر یافت نشد", http_status=404)

    wg_id = member.workgroup_id
    user_id = member.user_id
    db.delete(member)
    db.commit()
    _invalidate_users_cache()

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="remove_workgroup_member",
        description=f"حذف کاربر شناسه {user_id} از گروه کاری شناسه {wg_id}",
        entity_type="workgroup_member",
        entity_id=membership_id,
        request=request,
    )

    return {"deleted": True, "membership_id": membership_id}


def update_member_status(
    db: Session,
    admin_id: int,
    membership_id: int,
    is_active: Optional[bool] = None,
    expires_at: Optional[datetime] = None,
    notes: Optional[str] = None,
    request: Any = None,
) -> Dict[str, Any]:
    """تعلیق، فعال‌سازی مجدد یا تمدید تاریخ انقضای عضویت در گروه کاری"""
    member = db.get(PermissionWorkgroupMember, membership_id)
    if not member:
        raise ApiError("MEMBERSHIP_NOT_FOUND", "عضویت مورد نظر یافت نشد", http_status=404)

    if is_active is not None:
        member.is_active = bool(is_active)
    if expires_at is not None:
        member.expires_at = expires_at
    if notes is not None:
        member.notes = notes

    member.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(member)
    _invalidate_users_cache()

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="update_workgroup_member",
        description=f"به‌روزرسانی وضعیت عضویت کاربر شناسه {member.user_id} در گروه کاری شناسه {member.workgroup_id}",
        entity_type="workgroup_member",
        entity_id=member.id,
        request=request,
    )

    return member.to_dict()


# ==============================================================================
# ۵. موتور محاسبه دسترسی‌های مؤثر و تجمیعی کاربر (Effective Permissions Engine)
# ==============================================================================

def _sync_legacy_business_sections(
    effective_permissions: Dict[str, Any],
    denied_map: Dict[str, Any],
) -> None:
    """
    پل همگام‌سازی بین بخش‌های فوق‌العاده ریز کاتالوگ (sales_operations, bank_and_cash, ...)
    و کلیدهای بخش‌های API موجود (invoices, bank_accounts, checks, people, ...).
    """
    def _is_denied(sec: str, act: str) -> bool:
        d = denied_map.get(sec)
        return isinstance(d, dict) and bool(d.get(act))

    def _set_if_allowed(sec: str, act: str) -> None:
        if _is_denied(sec, act):
            return
        bucket = effective_permissions.get(sec)
        if not isinstance(bucket, dict):
            bucket = {}
            effective_permissions[sec] = bucket
        bucket.setdefault(act, True)

    def _has_cat(cat: str, *acts: str) -> bool:
        sec = effective_permissions.get(cat)
        if not isinstance(sec, dict):
            return False
        return any(bool(sec.get(a)) for a in acts)

    # 1. accounting_documents -> accounting & accounting_documents
    if _has_cat("accounting_documents", "view"):
        _set_if_allowed("accounting", "view")
    if _has_cat("accounting_documents", "add", "edit", "draft", "approve"):
        _set_if_allowed("accounting", "write")
    if _has_cat("accounting_documents", "delete"):
        _set_if_allowed("accounting", "delete")

    # 2. chart_of_accounts / fiscal_years_closing -> fiscal_years, opening_balance, currency_revaluation
    if _has_cat("fiscal_years_closing", "view"):
        _set_if_allowed("fiscal_years", "view")
    if _has_cat("fiscal_years_closing", "edit_fiscal_year"):
        _set_if_allowed("fiscal_years", "edit")
    if _has_cat("fiscal_years_closing", "close_fiscal_year"):
        _set_if_allowed("fiscal_years", "close")
    if _has_cat("fiscal_years_closing", "rollback_closing"):
        _set_if_allowed("fiscal_years", "rollback")
    if _has_cat("fiscal_years_closing", "opening_balance"):
        _set_if_allowed("opening_balance", "view")
        _set_if_allowed("opening_balance", "edit")
    if _has_cat("fiscal_years_closing", "currency_revaluation"):
        _set_if_allowed("currency_revaluation", "view")
        _set_if_allowed("currency_revaluation", "add")

    # 3. bank_and_cash -> bank_accounts, cash, petty_cash, transfers, wallet
    if _has_cat("bank_and_cash", "view", "view_balance"):
        _set_if_allowed("bank_accounts", "view")
        _set_if_allowed("cash", "view")
        _set_if_allowed("petty_cash", "view")
        _set_if_allowed("transfers", "view")
    if _has_cat("bank_and_cash", "manage_accounts"):
        for s in ("bank_accounts", "cash"):
            for a in ("add", "edit", "delete"):
                _set_if_allowed(s, a)
    if _has_cat("bank_and_cash", "petty_cash_manage"):
        for a in ("view", "add", "edit"):
            _set_if_allowed("petty_cash", a)
    if _has_cat("bank_and_cash", "transfers_add"):
        _set_if_allowed("transfers", "add")
        _set_if_allowed("transfers", "draft")
    if _has_cat("bank_and_cash", "transfers_edit_delete"):
        _set_if_allowed("transfers", "edit")
        _set_if_allowed("transfers", "delete")
    if _has_cat("bank_and_cash", "wallet_operate"):
        _set_if_allowed("wallet", "view")
        _set_if_allowed("wallet", "charge")

    # 4. checks_management -> checks
    if isinstance(effective_permissions.get("checks_management"), dict):
        cm = effective_permissions["checks_management"]
        for act in ("view", "add", "edit", "collect", "transfer", "return"):
            if cm.get(act):
                _set_if_allowed("checks", act)
        if cm.get("cancel_delete"):
            _set_if_allowed("checks", "delete")

    # 5. sales_operations & purchase_operations -> invoices, invoice_types, pricing
    if isinstance(effective_permissions.get("sales_operations"), dict):
        so = effective_permissions["sales_operations"]
        if so.get("view"):
            _set_if_allowed("invoices", "view")
            _set_if_allowed("invoice_types", "sales")
            _set_if_allowed("pricing", "sales_price_view")
        if so.get("add"):
            _set_if_allowed("invoices", "add")
            _set_if_allowed("invoices", "draft")
            _set_if_allowed("sales", "write")
        if so.get("edit"):
            _set_if_allowed("invoices", "edit")
            _set_if_allowed("sales", "write")
        if so.get("delete") or so.get("cancel"):
            _set_if_allowed("invoices", "delete")
            _set_if_allowed("sales", "delete")
        if so.get("sales_return"):
            _set_if_allowed("invoice_types", "sales_return")
        if so.get("change_unit_price"):
            _set_if_allowed("invoices", "change_unit_price")
        if so.get("print_export"):
            _set_if_allowed("invoices", "export")

    if isinstance(effective_permissions.get("purchase_operations"), dict):
        po = effective_permissions["purchase_operations"]
        if po.get("view"):
            _set_if_allowed("invoices", "view")
            _set_if_allowed("invoice_types", "purchase")
        if po.get("add"):
            _set_if_allowed("invoices", "add")
            _set_if_allowed("invoices", "draft")
            _set_if_allowed("purchases", "write")
        if po.get("edit"):
            _set_if_allowed("invoices", "edit")
            _set_if_allowed("purchases", "write")
        if po.get("delete"):
            _set_if_allowed("invoices", "delete")
        if po.get("purchase_return"):
            _set_if_allowed("invoice_types", "purchase_return")
        if po.get("view_cost_prices"):
            _set_if_allowed("pricing", "purchase_price_view")

    # 6. warehousing_inventory -> warehouses, warehouse_transfers, goods_expense_income, inventory
    if isinstance(effective_permissions.get("warehousing_inventory"), dict):
        wi = effective_permissions["warehousing_inventory"]
        if wi.get("view") or wi.get("view_stock_quantity"):
            _set_if_allowed("warehouses", "view")
            _set_if_allowed("warehouse_transfers", "view")
            _set_if_allowed("inventory", "read")
        if wi.get("manage_warehouses"):
            for a in ("view", "add", "edit", "delete"):
                _set_if_allowed("warehouses", a)
        if wi.get("transfer_between"):
            for a in ("view", "add", "edit"):
                _set_if_allowed("warehouse_transfers", a)
            _set_if_allowed("inventory", "write")
        if wi.get("waste_consumption"):
            _set_if_allowed("invoice_types", "waste")
            _set_if_allowed("invoice_types", "direct_consumption")
        if wi.get("goods_expense_income"):
            for a in ("view", "add", "edit", "submit"):
                _set_if_allowed("goods_expense_income", a)

    # 7. products_services -> products, categories, price_lists
    if isinstance(effective_permissions.get("products_services"), dict):
        ps = effective_permissions["products_services"]
        for a in ("view", "add", "edit", "delete"):
            if ps.get(a):
                _set_if_allowed("products", a)
        if ps.get("manage_categories"):
            for a in ("view", "add", "edit", "delete"):
                _set_if_allowed("categories", a)
                _set_if_allowed("product_attributes", a)
        if ps.get("price_lists"):
            for a in ("view", "add", "edit"):
                _set_if_allowed("price_lists", a)

    # 8. contacts_crm -> people, people_transactions, customer_club
    if isinstance(effective_permissions.get("contacts_crm"), dict):
        cc = effective_permissions["contacts_crm"]
        for a in ("view", "add", "edit", "delete"):
            if cc.get(a):
                _set_if_allowed("people", a)
                _set_if_allowed("people_transactions", a)
        if cc.get("customer_club"):
            _set_if_allowed("customer_club", "view")
            _set_if_allowed("customer_club", "adjust")
            _set_if_allowed("customer_club", "redeem")

    # 9. hr_payroll -> payroll
    if isinstance(effective_permissions.get("hr_payroll"), dict):
        hp = effective_permissions["hr_payroll"]
        if hp.get("view") or hp.get("view_all_salaries"):
            _set_if_allowed("payroll", "view")
        if hp.get("manage_contracts"):
            _set_if_allowed("payroll", "manage")
        if hp.get("attendance_records") or hp.get("calculate_salaries"):
            _set_if_allowed("payroll", "operate")
        if hp.get("post_vouchers"):
            _set_if_allowed("payroll", "post")

    # 10. moadian_tax -> moadian
    if isinstance(effective_permissions.get("moadian_tax"), dict):
        mt = effective_permissions["moadian_tax"]
        if mt.get("view"):
            _set_if_allowed("moadian", "view")
        if mt.get("send_invoices") or mt.get("inquire_cancel"):
            _set_if_allowed("moadian", "operate")
        if mt.get("manage_settings"):
            _set_if_allowed("moadian", "manage_settings")

    # 11. reports_analytics -> reports, hscript
    if isinstance(effective_permissions.get("reports_analytics"), dict):
        ra = effective_permissions["reports_analytics"]
        if any(ra.get(k) for k in ("trial_balance", "financial_statements", "journals_ledgers", "cardex_reports", "aging_reports", "dashboard_bi")):
            _set_if_allowed("reports", "view")
        if ra.get("export_excel_pdf"):
            _set_if_allowed("reports", "export")
        if ra.get("hscript_operate"):
            for a in ("view", "write", "export"):
                _set_if_allowed("hscript", a)

    # 12. system_security -> settings
    if isinstance(effective_permissions.get("system_security"), dict):
        ss = effective_permissions["system_security"]
        if ss.get("manage_members"):
            _set_if_allowed("settings", "users")
            _set_if_allowed("settings", "manage_users")
        if ss.get("general_settings"):
            _set_if_allowed("settings", "view")
            _set_if_allowed("settings", "edit")


def calculate_user_effective_permissions(
    db: Session, user_id: int, business_id: Optional[int] = None
) -> Dict[str, Any]:
    """
    محاسبه آنی دسترسی مؤثر کاربر:
    تجمیع (Union) هوشمند کلیه دسترسی‌های گروه‌های کاری فعال + دسترسی‌های مستقیم کاربر + اعمال محدودیت‌های صریح (_denied)
    همراه با گزارش دقیق منبع هر دسترسی جهت نمایش در ممیزی
    """
    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", f"کاربر شناسه {user_id} یافت نشد", http_status=404)

    # 1. SuperAdmin / General Manager check
    app_perms = user.app_permissions or {}
    is_superadmin = bool(
        app_perms.get("superadmin") or app_perms.get("general_manager") or app_perms.get("مدیر کل")
    )

    # 2. Business Owner check
    is_owner = False
    if business_id:
        biz = db.get(Business, business_id)
        if biz and biz.owner_id == user_id:
            is_owner = True

    # 3. Direct business permission row
    bp = None
    direct_permissions = {}
    assigned_role_info = None
    if business_id:
        bp = db.query(BusinessPermission).filter(
            BusinessPermission.user_id == user_id,
            BusinessPermission.business_id == business_id
        ).first()
        if bp:
            direct_permissions = dict(bp.business_permissions or {})
            if bp.role_key:
                assigned_role_info = {
                    "role_key": bp.role_key,
                    "role_title": bp.role_title
                }

    # 4. Fetch active workgroup memberships of this user
    memberships_query = db.query(PermissionWorkgroupMember).filter(
        PermissionWorkgroupMember.user_id == user_id,
        PermissionWorkgroupMember.is_active == True,
    )
    if business_id:
        memberships_query = memberships_query.filter(
            or_(
                PermissionWorkgroupMember.business_id == business_id,
                PermissionWorkgroupMember.business_id == None
            )
        )
    memberships = memberships_query.all()

    active_workgroups = []
    now = datetime.utcnow()
    enforce_expiry = _should_enforce_workgroup_expiry(db)
    for m in memberships:
        if enforce_expiry and m.expires_at and m.expires_at < now:
            continue  # Expired
        wg = m.workgroup
        if wg and wg.is_active:
            active_workgroups.append({
                "id": wg.id,
                "membership_id": m.id,
                "name": wg.name,
                "slug": wg.slug,
                "icon": wg.icon,
                "color": wg.color,
                "business_id": m.business_id,
                "expires_at": m.expires_at.isoformat() if m.expires_at else None,
                "notes": m.notes,
                "permissions": wg.permissions or {}
            })

    # 5. Merge all permissions into Effective Map with provenance tracking + explicit deny
    effective_permissions: Dict[str, Any] = {"join": True}
    permission_sources: Dict[str, Dict[str, List[str]]] = {}
    denied_map = direct_permissions.get("_denied") if isinstance(direct_permissions.get("_denied"), dict) else {}

    def _grant(sec: str, act: str, src_label: str):
        if sec.startswith("_"):
            return
        if sec == "join":
            effective_permissions["join"] = True
            return
        if sec not in effective_permissions or not isinstance(effective_permissions[sec], dict):
            effective_permissions[sec] = {}
        if sec not in permission_sources:
            permission_sources[sec] = {}
        if act not in permission_sources[sec]:
            permission_sources[sec][act] = []

        effective_permissions[sec][act] = True
        if src_label not in permission_sources[sec][act]:
            permission_sources[sec][act].append(src_label)

    # A) Direct permissions
    for sec, sec_val in direct_permissions.items():
        if str(sec).startswith("_"):
            continue
        if isinstance(sec_val, dict):
            for act, val in sec_val.items():
                if bool(val):
                    _grant(sec, act, "دسترسی مستقیم کاربر")
        elif isinstance(sec_val, bool) and sec_val:
            _grant(sec, "enabled", "دسترسی مستقیم کاربر")

    # B) Workgroup permissions
    for wg in active_workgroups:
        wg_label = f"گروه کاری: {wg['name']}"
        wg_perms = wg["permissions"]
        for sec, sec_val in wg_perms.items():
            if str(sec).startswith("_"):
                continue
            if isinstance(sec_val, dict):
                for act, val in sec_val.items():
                    if bool(val):
                        _grant(sec, act, wg_label)
            elif isinstance(sec_val, bool) and sec_val:
                _grant(sec, "enabled", wg_label)

    # C) Apply explicit DENY overrides
    for sec, sec_val in denied_map.items():
        if isinstance(sec_val, dict):
            for act, denied in sec_val.items():
                if denied is True:
                    if isinstance(effective_permissions.get(sec), dict):
                        effective_permissions[sec][act] = False
                    permission_sources.setdefault(sec, {})[act] = ["مسدودسازی صریح مدیر"]

    # D) Bridge modern catalog permissions to legacy API keys
    _sync_legacy_business_sections(effective_permissions, denied_map)

    return {
        "user_id": user_id,
        "business_id": business_id,
        "is_superadmin": is_superadmin,
        "is_owner": is_owner,
        "assigned_role": assigned_role_info,
        "active_workgroups": active_workgroups,
        "workgroups_count": len(active_workgroups),
        "direct_permissions": direct_permissions,
        "denied_permissions": denied_map,
        "effective_permissions": effective_permissions,
        "permission_sources": permission_sources,
    }


def calculate_user_effective_app_permissions(db: Session, user_id: int) -> Dict[str, Any]:
    """محاسبه دسترسی‌های مؤثر سطح اپلیکیشن/سیستم کاربر (دسترسی مستقیم + گروه‌های کاری سراسری)."""
    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", f"کاربر شناسه {user_id} یافت نشد", http_status=404)

    direct_app = dict(user.app_permissions or {})
    is_superadmin = bool(
        direct_app.get("superadmin")
        or direct_app.get("general_manager")
        or direct_app.get("مدیر کل")
    )

    now = datetime.utcnow()
    memberships = db.query(PermissionWorkgroupMember).filter(
        PermissionWorkgroupMember.user_id == user_id,
        PermissionWorkgroupMember.business_id == None,
        PermissionWorkgroupMember.is_active == True,
    ).all()

    effective_app: Dict[str, bool] = {}
    sources: Dict[str, List[str]] = {}
    workgroups_summary: List[Dict[str, Any]] = []
    enforce_expiry = _should_enforce_workgroup_expiry(db)

    for m in memberships:
        if enforce_expiry and m.expires_at and m.expires_at < now:
            continue
        wg = m.workgroup
        if not wg or not wg.is_active:
            continue
        wg_perms = wg.permissions or {}
        wg_app = wg_perms.get("_app_permissions") if isinstance(wg_perms.get("_app_permissions"), dict) else {}
        workgroups_summary.append({
            "id": wg.id,
            "membership_id": m.id,
            "name": wg.name,
            "slug": wg.slug,
            "icon": wg.icon,
            "color": wg.color,
            "expires_at": m.expires_at.isoformat() if m.expires_at else None,
            "notes": m.notes,
            "app_permissions": wg_app,
        })
        for key, val in wg_app.items():
            if val is True:
                effective_app[key] = True
                sources.setdefault(key, []).append(f"گروه کاری: {wg.name}")

    # Direct user app_permissions override workgroups (True = grant, False = explicit deny)
    for key, val in direct_app.items():
        if val is True:
            effective_app[key] = True
            sources.setdefault(key, []).append("دسترسی مستقیم کاربر")
        elif val is False:
            effective_app[key] = False
            sources[key] = ["مسدودسازی صریح مدیر"]

    return {
        "user_id": user_id,
        "is_superadmin": is_superadmin,
        "direct_app_permissions": direct_app,
        "effective_app_permissions": effective_app,
        "permission_sources": sources,
        "global_workgroups": workgroups_summary,
    }


def sync_user_workgroups(
    db: Session,
    admin_id: int,
    user_id: int,
    assignments: List[Dict[str, Any]],
    business_id: Optional[int] = None,
    request: Any = None,
) -> Dict[str, Any]:
    """همگام‌سازی کامل عضویت‌های کاربر در گروه‌های کاری (سراسری یا مختص کسب‌وکار)."""
    user = db.get(User, user_id)
    if not user:
        raise ApiError("USER_NOT_FOUND", f"کاربر شناسه {user_id} یافت نشد", http_status=404)

    existing = db.query(PermissionWorkgroupMember).filter(
        PermissionWorkgroupMember.user_id == user_id,
        PermissionWorkgroupMember.business_id == business_id,
    ).all()

    by_wg_id = {m.workgroup_id: m for m in existing}
    target_ids = set()

    for item in assignments:
        wg_id = int(item["workgroup_id"])
        wg = db.get(PermissionWorkgroup, wg_id)
        if not wg:
            raise ApiError("WORKGROUP_NOT_FOUND", f"گروه کاری شناسه {wg_id} یافت نشد", http_status=404)
        target_ids.add(wg_id)
        expires_at = item.get("expires_at")
        if isinstance(expires_at, str) and expires_at.strip():
            expires_at = datetime.fromisoformat(expires_at.replace("Z", "+00:00")).replace(tzinfo=None)
        elif not isinstance(expires_at, datetime):
            expires_at = None
        is_active = bool(item.get("is_active", True))
        notes = item.get("notes")

        if wg_id in by_wg_id:
            m = by_wg_id[wg_id]
            m.is_active = is_active
            m.expires_at = expires_at
            m.notes = notes
            m.assigned_by_user_id = admin_id
            m.updated_at = datetime.utcnow()
        else:
            db.add(
                PermissionWorkgroupMember(
                    workgroup_id=wg_id,
                    user_id=user_id,
                    business_id=business_id,
                    is_active=is_active,
                    expires_at=expires_at,
                    assigned_by_user_id=admin_id,
                    notes=notes,
                )
            )

    for wg_id, m in by_wg_id.items():
        if wg_id not in target_ids:
            db.delete(m)

    if business_id and target_ids:
        bp = db.query(BusinessPermission).filter(
            BusinessPermission.user_id == user_id,
            BusinessPermission.business_id == business_id,
        ).first()
        if not bp:
            db.add(
                BusinessPermission(
                    user_id=user_id,
                    business_id=business_id,
                    business_permissions={"join": True},
                )
            )

    db.commit()
    _invalidate_users_cache()

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="sync_user_workgroups",
        description=f"به‌روزرسانی گروه‌های کاری کاربر شناسه {user_id} ({len(target_ids)} گروه فعال)",
        entity_type="user",
        entity_id=user_id,
        extra_info={"workgroup_ids": sorted(target_ids), "business_id": business_id},
        request=request,
    )

    if business_id:
        return calculate_user_effective_permissions(db, user_id, business_id)
    return calculate_user_effective_app_permissions(db, user_id)


def update_user_direct_permissions(
    db: Session,
    admin_id: int,
    user_id: int,
    business_id: int,
    permissions: Dict[str, Any],
    role_key: Optional[str] = None,
    role_title: Optional[str] = None,
    request: Any = None,
) -> Dict[str, Any]:
    """به‌روزرسانی مستقیم دسترسی‌های ریز و سفارشی کاربر در یک کسب‌وکار خاص"""
    bp = db.query(BusinessPermission).filter(
        BusinessPermission.user_id == user_id,
        BusinessPermission.business_id == business_id
    ).first()

    if not bp:
        bp = BusinessPermission(
            user_id=user_id,
            business_id=business_id,
            business_permissions=permissions or {"join": True},
            role_key=role_key,
            role_title=role_title,
        )
        db.add(bp)
    else:
        bp.business_permissions = permissions or {"join": True}
        if role_key is not None:
            bp.role_key = role_key
        if role_title is not None:
            bp.role_title = role_title

    bp.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(bp)

    log_activity(
        db=db,
        user_id=admin_id,
        category="admin",
        action="update_direct_permissions",
        description=f"به‌روزرسانی مستقیم ماتریس دسترسی‌های کاربر شناسه {user_id} در کسب‌وکار شناسه {business_id}",
        entity_type="business_permission",
        entity_id=bp.id,
        request=request,
    )

    return calculate_user_effective_permissions(db, user_id, business_id)
