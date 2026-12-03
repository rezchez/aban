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
from app.core.responses import ApiError
from app.services.activity_log_service import log_activity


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
    }
]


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

    wg = PermissionWorkgroup(
        business_id=business_id,
        name=name,
        slug=slug,
        description=data.get("description"),
        icon=data.get("icon", "👥"),
        color=data.get("color", "#0F4C81"),
        is_active=bool(data.get("is_active", True)),
        permissions=data.get("permissions") or {},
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
        wg.permissions = data["permissions"]

    wg.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(wg)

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

def calculate_user_effective_permissions(
    db: Session, user_id: int, business_id: Optional[int] = None
) -> Dict[str, Any]:
    """
    محاسبه آنی دسترسی مؤثر کاربر:
    تجمیع (Union) هوشمند کلیه دسترسی‌های گروه‌های کاری فعال + دسترسی‌های مستقیم کاربر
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
    for m in memberships:
        if m.expires_at and m.expires_at < now:
            continue  # Expired
        wg = m.workgroup
        if wg and wg.is_active:
            active_workgroups.append({
                "id": wg.id,
                "name": wg.name,
                "slug": wg.slug,
                "icon": wg.icon,
                "color": wg.color,
                "expires_at": m.expires_at.isoformat() if m.expires_at else None,
                "permissions": wg.permissions or {}
            })

    # 5. Merge all permissions into Effective Map with provenance tracking
    effective_permissions: Dict[str, Any] = {"join": True}
    permission_sources: Dict[str, Dict[str, List[str]]] = {}

    def _grant(sec: str, act: str, src_label: str):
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
            if isinstance(sec_val, dict):
                for act, val in sec_val.items():
                    if bool(val):
                        _grant(sec, act, wg_label)
            elif isinstance(sec_val, bool) and sec_val:
                _grant(sec, "enabled", wg_label)

    return {
        "user_id": user_id,
        "business_id": business_id,
        "is_superadmin": is_superadmin,
        "is_owner": is_owner,
        "assigned_role": assigned_role_info,
        "active_workgroups": active_workgroups,
        "workgroups_count": len(active_workgroups),
        "effective_permissions": effective_permissions,
        "permission_sources": permission_sources,
    }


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
