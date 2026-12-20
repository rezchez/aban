from __future__ import annotations

import csv
import hashlib
import io
import json
import logging
import os
import re
import zipfile
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

import jdatetime
from sqlalchemy import select, and_, or_, func, text
from sqlalchemy.orm import Session

from adapters.db.models.account import Account
from adapters.db.models.bank_account import BankAccount
from adapters.db.models.business import Business
from adapters.db.models.business_migration_log import BusinessMigrationLog
from adapters.db.models.cash_register import CashRegister
from adapters.db.models.check import Check, CheckType, CheckStatus
from adapters.db.models.currency import Currency
from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from adapters.db.models.fiscal_year import FiscalYear
from adapters.db.models.invoice_item_line import InvoiceItemLine
from adapters.db.models.person import Person, PersonType
from adapters.db.models.petty_cash import PettyCash
from adapters.db.models.product import Product, ProductItemType
from adapters.db.models.user import User
from app.core.datetime_utils import utc_now_aware
from app.core.responses import ApiError

logger = logging.getLogger(__name__)


def get_migration_profiles() -> List[Dict[str, Any]]:
    """فهرست نرم‌افزارهای مبدأ پشتیبانی‌شده برای مهاجرت اطلاعات."""
    return [
        {
            "id": "universal_excel",
            "name": "پکیج جامع اکسل / CSV (استاندارد حسابداری)",
            "description": "فایل اکسل چندبرگه شامل اشخاص، کالاها، کدینگ، بانک و صندوق، اسناد حسابداری، فاکتورها و چک‌ها به همراه فایل نمونه قابل دانلود.",
            "icon": "table_chart_rounded",
            "badge": "توصیه شده",
            "supported_extensions": [".xlsx", ".xls", ".zip", ".csv"],
            "has_template": True,
        },
        {
            "id": "sepidar",
            "name": "سپیدار سیستم (همکاران سیستم)",
            "description": "استخراج اکسل یا دیتابیس سپیدار شامل فهرست طرف‌حساب‌ها، کالاها، اسناد حسابداری، فاکتورهای فروش/خرید و اسناد دریافت/پرداخت.",
            "icon": "account_balance_wallet_rounded",
            "badge": "رایج",
            "supported_extensions": [".xlsx", ".xls", ".zip", ".xml", ".sql"],
            "has_template": False,
        },
        {
            "id": "holoo",
            "name": "هلو (Holoo)",
            "description": "پشتیبان و خروجی اکسل/اکسس نرم‌افزار هلو شامل اشخاص (C_Ashkhas)، کالاها (C_Kala)، اسناد (Sanad) و فاکتورها (Factor).",
            "icon": "inventory_2_rounded",
            "badge": "رایج",
            "supported_extensions": [".xlsx", ".xls", ".zip", ".csv", ".sql", ".mdb"],
            "has_template": False,
        },
        {
            "id": "parsian",
            "name": "پارسیان (Parsian)",
            "description": "خروجی اکسل یا پشتیبان نرم‌افزار حسابداری پارسیان شامل سرفصل‌ها، اشخاص، کالا، اسناد و فاکتورها.",
            "icon": "receipt_long_rounded",
            "badge": "پشتیبانی شده",
            "supported_extensions": [".xlsx", ".xls", ".zip", ".csv"],
            "has_template": False,
        },
        {
            "id": "shaygan",
            "name": "شایگان سیستم / حسابگر",
            "description": "انتقال اطلاعات از سیستم جامع مالی شایگان سیستم (حسابگر) با تطبیق خودکار سرفصل‌ها و آرتیکل‌های سند.",
            "icon": "domain_rounded",
            "badge": "پشتیبانی شده",
            "supported_extensions": [".xlsx", ".xls", ".zip", ".csv"],
            "has_template": False,
        },
        {
            "id": "mahak",
            "name": "محک (Mahak)",
            "description": "خروجی اکسل یا بکاپ ساختاریافته نرم‌افزار مالی و صندوق مکانیزه محک.",
            "icon": "point_of_sale_rounded",
            "badge": "پشتیبانی شده",
            "supported_extensions": [".xlsx", ".xls", ".zip", ".json"],
            "has_template": False,
        },
        {
            "id": "hamoun",
            "name": "نرم‌افزار مالی هامون (Hamoun)",
            "description": "پشتیبانی مستقیم از فایل‌های بکاپ دیتابیس هامون (.bak) و خروجی‌های اکسل/اکسس شامل سرفصل‌ها، تفصیلی‌ها، بانک‌ها و اسناد مالی.",
            "icon": "account_balance_rounded",
            "badge": "بکاپ BAK / دیتابیس",
            "supported_extensions": [".bak", ".xlsx", ".xls", ".zip", ".sql"],
            "has_template": False,
        },
        {
            "id": "payvast",
            "name": "پیوست (گروه نرم‌افزاری پیوست)",
            "description": "انتقال اطلاعات سیستم جامع مالی پیوست شامل سرفصل‌ها، تفصیلی‌ها، اشخاص، دفاتر روزنامه و دفتر تفصیلی/تفضیل، اسناد حسابداری و خروجی‌های اکسل و دیتابیس پیوست.",
            "icon": "account_tree_rounded",
            "badge": "دفتر تفصیلی / نرم‌افزار سازمانی",
            "supported_extensions": [".xlsx", ".xls", ".zip", ".csv", ".bak", ".sql"],
            "has_template": False,
        },
        {
            "id": "hesabix_delta",
            "name": "آبان (بکاپ قبلی / فایل افزایشی ABN)",
            "description": "استقرار هوشمند و افزایشی بکاپ‌های حسابیکس بدون تکرار داده‌های پیشین (انتقال بین شعب یا تکمیل بکاپ قبلی).",
            "icon": "sync_alt_rounded",
            "badge": "حسابیکس",
            "supported_extensions": [".abn", ".hbx", ".zip", ".json"],
            "has_template": False,
        },
    ]


def _clean_str(val: Any) -> str:
    if val is None:
        return ""
    s = str(val).strip()
    return "" if s.lower() == "none" or s.lower() == "null" else s


def _clean_num(val: Any) -> Decimal:
    if val is None:
        return Decimal("0")
    s = str(val).strip().replace(",", "").replace("،", "").replace(" ", "")
    if not s or s.lower() in ("none", "null", "-"):
        return Decimal("0")
    try:
        return Decimal(s)
    except Exception:
        return Decimal("0")


def _parse_persian_or_gregorian_date(val: Any) -> date:
    """تبدیل تاریخ شمسی یا میلادی یا آبجکت datetime به date پایتون."""
    if isinstance(val, (datetime, date)):
        return val.date() if isinstance(val, datetime) else val
    s = _clean_str(val).replace("-", "/").replace(".", "/")
    if not s:
        return date.today()
    parts = s.split("/")
    if len(parts) == 3:
        try:
            y, m, d = int(parts[0]), int(parts[1]), int(parts[2])
            if y > 1600:
                # میلادی
                return date(y, m, d)
            elif y >= 1300 and y <= 1500:
                # شمسی
                j = jdatetime.date(y, m, d)
                return j.togregorian()
        except Exception:
            pass
    return date.today()


def generate_excel_migration_template() -> bytes:
    """ایجاد فایل اکسل استاندارد مهاجرت به حسابیکس با فرمت‌بندی راست‌به‌چپ و داده‌های نمونه."""
    import openpyxl
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    wb = openpyxl.Workbook()
    # پیش‌فرض: صفحه اول را راهنما می‌گذاریم
    ws_guide = wb.active
    ws_guide.title = "راهنمای_مهاجرت"
    ws_guide.views.sheetView[0].rightToLeft = True

    header_font = Font(name="Tahoma", size=10, bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="1E88E5", end_color="1E88E5", fill_type="solid")
    sub_fill = PatternFill(start_color="3949AB", end_color="3949AB", fill_type="solid")
    accent_fill = PatternFill(start_color="00897B", end_color="00897B", fill_type="solid")
    regular_font = Font(name="Tahoma", size=9)
    bold_font = Font(name="Tahoma", size=10, bold=True)
    thin_border = Border(
        left=Side(style="thin", color="CCCCCC"),
        right=Side(style="thin", color="CCCCCC"),
        top=Side(style="thin", color="CCCCCC"),
        bottom=Side(style="thin", color="CCCCCC"),
    )
    align_center = Alignment(horizontal="center", vertical="center", wrap_text=True)
    align_right = Alignment(horizontal="right", vertical="center")

    # تب راهنما
    ws_guide.append(["راهنمای جامع استقرار و مهاجرت اطلاعات به حسابیکس"])
    ws_guide.append([])
    ws_guide.append(["نکات کلیدی:"])
    ws_guide.append(["۱. این فایل شامل برگه‌های مجزا برای اشخاص، کالاها، حساب‌ها، بانک و صندوق، اسناد، فاکتورها و چک‌ها است."])
    ws_guide.append(["۲. در صورتی که قبلاً بخشی از اطلاعات وارد شده باشد، در حالت «ادامه بکاپ قبل»، موارد تکراری رد شده و فقط رکوردهای جدید اضافه می‌شوند."])
    ws_guide.append(["۳. برای تاریخ‌ها می‌توانید هم از تاریخ شمسی (مثلاً 1403/05/20) و هم از تاریخ میلادی استفاده کنید."])
    ws_guide.append(["۴. شماره سند یا فاکتور مبنای تطبیق و یکتایی اسناد خواهد بود."])
    ws_guide.append(["۵. ستون‌های دارای علامت ستاره (*) اختیاری هستند ولی برای دقت بیشتر توصیه می‌شوند."])

    ws_guide.cell(row=1, column=1).font = Font(name="Tahoma", size=13, bold=True, color="1565C0")
    for r in range(3, 9):
        ws_guide.cell(row=r, column=1).font = regular_font

    sheets_config = [
        (
            "اشخاص",
            sub_fill,
            [
                "کد شخص", "نام و نام خانوادگی / شرکت", "نوع شخص (مشتری/تامین‌کننده/کارمند/همکار)",
                "کد ملی / شناسه ملی", "کد اقتصادی", "تلفن ثابت", "تلفن همراه", "استان", "شهر",
                "آدرس", "کد پستی", "سقف اعتبار (ریال)", "مانده اول دوره (بدهکار مثبت / بستانکار منفی)"
            ],
            [
                ["1001", "شرکت داده‌پرداز نوین", "مشتری", "10103524180", "4113524180", "02188776655", "09121112233", "تهران", "تهران", "خیابان ولیعصر، پلاک ۱۲", "1968712345", "500000000", "150000000"],
                ["1002", "علی احمدی", "تامین‌کننده", "0078945612", "", "02177665544", "09123334455", "تهران", "تهران", "خیابان شریعتی، کوچه بهار", "1912345678", "0", "-45000000"],
            ]
        ),
        (
            "کالاها_و_خدمات",
            accent_fill,
            [
                "کد کالا", "نام کالا یا خدمت", "نوع (کالا/خدمت)", "واحد اصلی", "واحد فرعی",
                "ضریب تبدیل", "بارکد عمومی", "قیمت فروش پایه (ریال)", "قیمت خرید پایه (ریال)",
                "دسته‌بندی", "موجودی اول دوره"
            ],
            [
                ["2001", "لپ‌تاپ لنوو مدل ThinkPad", "کالا", "عدد", "کارتن", "5", "6260123456789", "450000000", "400000000", "سخت‌افزار", "12"],
                ["2002", "خدمات پشتیبانی شبکه و سرور", "خدمت", "ساعت", "", "1", "", "5000000", "0", "خدمات فنی", "0"],
            ]
        ),
        (
            "کدینگ_حسابها",
            header_fill,
            ["کد حساب", "نام حساب", "سطح (کل/معین/تفصیلی)", "کد حساب والد", "ماهیت (بدهکار/بستانکار)"],
            [
                ["11", "موجودی نقد و بانک", "کل", "1", "بدهکار"],
                ["1101", "صندوق مرکزی", "معین", "11", "بدهکار"],
                ["1102", "بانک ملت جاری", "معین", "11", "بدهکار"],
            ]
        ),
        (
            "بانک_و_صندوق",
            sub_fill,
            ["نام حساب یا صندوق", "نوع (بانک/صندوق/تنخواه)", "شماره حساب", "شماره شبا (بدون IR)", "شماره کارت", "نام شعبه", "موجودی اول دوره (ریال)"],
            [
                ["بانک ملت شعبه ونک", "بانک", "4567891234", "120120000000004567891234", "6104337894561234", "ونک کد ۱۲۳", "280000000"],
                ["صندوق فروشگاه مرکزی", "صندوق", "", "", "", "", "35000000"],
            ]
        ),
        (
            "اسناد_حسابداری",
            header_fill,
            ["شماره سند", "تاریخ سند (شمسی)", "شرح سند", "کد حساب", "نام حساب", "کد شخص / تفصیلی", "بدهکار (ریال)", "بستانکار (ریال)", "شرح ردیف آرتیکل"],
            [
                ["1", "1403/01/15", "سند افتتاحیه دوره مالی", "1101", "صندوق مرکزی", "", "35000000", "0", "موجودی نقد اول دوره"],
                ["1", "1403/01/15", "سند افتتاحیه دوره مالی", "1102", "بانک ملت جاری", "", "280000000", "0", "موجودی بانک اول دوره"],
                ["1", "1403/01/15", "سند افتتاحیه دوره مالی", "3101", "سرمایه اولیه", "", "0", "315000000", "سرمایه ثبت شده"],
            ]
        ),
        (
            "فاکتورها",
            accent_fill,
            ["شماره فاکتور", "تاریخ فاکتور (شمسی)", "نوع فاکتور (فروش/خرید/برگشت فروش/برگشت خرید)", "کد طرف‌حساب", "نام طرف‌حساب", "کد کالا", "نام کالا", "تعداد", "قیمت واحد (ریال)", "تخفیف (ریال)", "مالیات و عوارض (ریال)", "توضیحات"],
            [
                ["101", "1403/02/10", "فروش", "1001", "شرکت داده‌پرداز نوین", "2001", "لپ‌تاپ لنوو مدل ThinkPad", "2", "450000000", "10000000", "80000000", "فاکتور رسمی فروش تجهیزات"],
            ]
        ),
        (
            "چکها",
            sub_fill,
            ["شماره چک", "شناسه صیادی (۱۶ رقم)", "تاریخ سررسید (شمسی)", "مبلغ چک (ریال)", "نوع چک (دریافتی/پرداختی)", "وضعیت چک (در دست/وصول شده/برگشتی)", "نام بانک", "نام شعبه", "نام طرف حساب", "توضیحات"],
            [
                ["789456", "1234567890123456", "1403/04/20", "120000000", "دریافتی", "در دست", "ملت", "مرکزی", "شرکت داده‌پرداز نوین", "بابت تسویه فاکتور ۱۰۱"],
            ]
        )
    ]

    for title, fill, headers, sample_rows in sheets_config:
        ws = wb.create_sheet(title=title)
        ws.views.sheetView[0].rightToLeft = True
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.font = header_font
            cell.fill = fill
            cell.alignment = align_center
            cell.border = thin_border

        for r_idx, row in enumerate(sample_rows, start=2):
            ws.append(row)
            for c_idx in range(1, len(row) + 1):
                cell = ws.cell(row=r_idx, column=c_idx)
                cell.font = regular_font
                cell.alignment = align_right
                cell.border = thin_border

        for col in ws.columns:
            max_len = max(len(str(cell.value or "")) for cell in col)
            col_letter = get_column_letter(col[0].column)
            ws.column_dimensions[col_letter].width = max(max_len + 4, 14)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _extract_hamoun_data_from_db(cur: Any, db_name: str, data: Dict[str, List[Dict[str, Any]]]) -> None:
    """استخراج حساب‌ها، تفصیلی‌ها، اشخاص، بانک‌ها و اسناد از جداول پایگاه‌داده هامون."""
    # 1. سرفصل‌های پایه (AccCodeBase)
    acc_base_map: Dict[str, str] = {}
    try:
        cur.execute(f"SELECT AccCode, AccName FROM [{db_name}].dbo.AccCodeBase")
        for r in cur.fetchall():
            code = _clean_str(r[0])
            name = _clean_str(r[1])
            if code and name:
                acc_base_map[code] = name
                data["accounts"].append({
                    "code": code,
                    "name": name,
                    "level": "کل/معین",
                    "parent_code": code[:4] if len(code) > 4 else None,
                    "nature": "",
                })
    except Exception as e:
        logger.warning(f"Error querying AccCodeBase in {db_name}: {e}")

    # 2. حساب‌های تفصیلی و اشخاص و بانک‌ها (AccCodeIndex)
    acc_index_map: Dict[str, str] = {}
    try:
        cur.execute(f"SELECT IndexCode, AccName FROM [{db_name}].dbo.AccCodeIndex")
        for r in cur.fetchall():
            icode = _clean_str(r[0])
            iname = _clean_str(r[1])
            if not icode or not iname:
                continue
            acc_index_map[icode] = iname

            # دسته‌بندی هوشمند کدهای تفصیلی هامون
            if icode.startswith("2") and not icode.endswith("000"):
                # اشخاص / مشتریان / طرف‌های حساب
                data["persons"].append({
                    "code": icode,
                    "name": iname,
                    "person_type": "مشتری / طرف حساب",
                })
            elif icode.startswith("4") and not icode.endswith("000"):
                # بانک‌ها
                acc_num = ""
                for part in iname.split():
                    if part.isdigit() and len(part) >= 6:
                        acc_num = part
                        break
                data["bank_accounts"].append({
                    "code": icode,
                    "name": iname,
                    "account_number": acc_num,
                    "branch": "",
                })
            elif icode.startswith("5") and not icode.endswith("000"):
                # تنخواه‌گردان / صندوق
                data["cash_registers"].append({
                    "code": icode,
                    "name": iname,
                })
    except Exception as e:
        logger.warning(f"Error querying AccCodeIndex in {db_name}: {e}")

    # 3. اطلاعات حساب‌های بانکی (bankinfo)
    try:
        cur.execute(f"SELECT BankNo, AcountNo, BankSection, BankAccCode, AcountName FROM [{db_name}].dbo.bankinfo")
        existing_codes = {b.get("code") for b in data["bank_accounts"] if b.get("code")}
        for r in cur.fetchall():
            acc_no = _clean_str(r[1])
            section = _clean_str(r[2])
            bank_acc_code = _clean_str(r[3])
            acc_name = _clean_str(r[4])
            idx_code = bank_acc_code[10:] if len(bank_acc_code) > 10 else bank_acc_code

            # تکمیل مشخصات بانک‌های تعریف شده در AccCodeIndex
            matched = False
            for b in data["bank_accounts"]:
                if b.get("code") == idx_code or (acc_no and b.get("account_number") == acc_no):
                    matched = True
                    if acc_no and not b.get("account_number"):
                        b["account_number"] = acc_no
                    if section and not b.get("branch"):
                        b["branch"] = section
                    break

            if not matched and acc_name and idx_code not in existing_codes:
                data["bank_accounts"].append({
                    "code": idx_code,
                    "name": acc_name,
                    "account_number": acc_no,
                    "branch": section,
                })
                if idx_code:
                    existing_codes.add(idx_code)
    except Exception as e:
        logger.warning(f"Error querying bankinfo in {db_name}: {e}")

    # 4. اسناد حسابداری و آرتیکل‌ها (SanadHeader & SanadDeital)
    try:
        cur.execute(f"""
            SELECT 
                h.SanadNo,
                h.SanadDate,
                h.shar AS HeaderDesc,
                h.SanadTypeNo,
                d.Radif,
                d.AccCode,
                d.Debit,
                d.Credit,
                d.Discription AS LineDesc,
                d.Code AS PersonCode,
                d.CheckNo,
                d.CheckDate
            FROM [{db_name}].dbo.SanadHeader h
            JOIN [{db_name}].dbo.SanadDeital d ON h.SanadNo = d.SanadNo
            ORDER BY h.SanadNo, d.Radif
        """)
        rows = cur.fetchall()
        for r in rows:
            sanad_no = _clean_str(r[0])
            sanad_date = _clean_str(r[1])
            header_desc = _clean_str(r[2])
            sanad_type_no = r[3]
            acc_code_full = _clean_str(r[5])
            deb = _clean_num(r[6])
            crd = _clean_num(r[7])
            line_desc = _clean_str(r[8])
            person_code_raw = _clean_str(r[9])

            base_code = acc_code_full[:10] if len(acc_code_full) >= 10 else acc_code_full
            index_code = acc_code_full[10:] if len(acc_code_full) > 10 else ""

            base_name = acc_base_map.get(base_code, "")
            index_name = acc_index_map.get(index_code, "")

            if index_name and base_name:
                acc_display_name = f"{base_name} - {index_name}"
            else:
                acc_display_name = index_name or base_name

            p_code = ""
            p_name = ""
            bank_code = ""
            bank_name = ""
            cash_code = ""
            cash_name = ""

            if index_code.startswith("2"):
                p_code = index_code
                p_name = index_name
            elif index_code.startswith("4"):
                bank_code = index_code
                bank_name = index_name
            elif index_code.startswith("5"):
                cash_code = index_code
                cash_name = index_name
            elif person_code_raw:
                p_code = person_code_raw

            doc_desc = header_desc
            if not doc_desc:
                if sanad_type_no == -4:
                    doc_desc = "سند افتتاحیه"
                else:
                    doc_desc = f"سند حسابداری شماره {sanad_no}"

            d_line_desc = line_desc or doc_desc

            data["documents"].append({
                "code": sanad_no,
                "date": sanad_date,
                "description": doc_desc,
                "account_code": base_code,
                "full_account_code": f"{base_code}-{index_code}" if index_code else base_code,
                "account_name": acc_display_name,
                "person_code": p_code,
                "person_name": p_name,
                "bank_code": bank_code,
                "bank_name": bank_name,
                "cash_code": cash_code,
                "cash_name": cash_name,
                "debit": deb,
                "credit": crd,
                "line_description": d_line_desc,
            })
    except Exception as e:
        logger.exception(f"Error querying SanadHeader/SanadDeital in {db_name}: {e}")


def _get_temp_assets_dir() -> str:
    """مسیر دایرکتوری موقت برای فایل‌های مهاجرت با پشتیبانی از کانتینر و هاست محلی."""
    import os
    import tempfile
    if os.path.exists("/app/assets") and os.path.isdir("/app/assets"):
        return "/app/assets"
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    local_assets = os.path.join(base_dir, "assets")
    if os.path.exists(local_assets) and os.path.isdir(local_assets):
        return local_assets
    tmp = tempfile.gettempdir()
    os.makedirs(tmp, exist_ok=True)
    return tmp


def _parse_hamoun_bak_direct(
    file_bytes: bytes,
    data: Dict[str, List[Dict[str, Any]]],
) -> bool:
    """استخراج مستقیم داده‌های هامون از صفحات باینری ۸ کیلوبایتی SQL Server (.bak) بدون نیاز به سرور MSSQL."""
    import struct
    import re
    from decimal import Decimal

    try:
        msda_idx = file_bytes.find(b"MSDA\x00\x00\x00\x00")
        start_off = 7680 if msda_idx == -1 else (msda_idx + 1024)
        total_pages = (len(file_bytes) - start_off) // 8192
        if total_pages <= 0:
            return False

        acc_base_map: Dict[str, str] = {}
        acc_index_map: Dict[str, str] = {}
        headers: Dict[int, Dict[str, Any]] = {}
        deital_lines: List[Tuple[int, int, str, str, int, int]] = []

        encodings = ["windows-1256", "cp1256", "utf-8", "latin1"]

        for p_idx in range(total_pages):
            off = start_off + p_idx * 8192
            page = file_bytes[off : off + 8192]
            if len(page) != 8192 or page[1] != 1:  # فقط صفحات داده (DATA_PAGE)
                continue
            slot_cnt = int.from_bytes(page[22:24], "little")
            for i in range(slot_cnt):
                slot_off = int.from_bytes(page[8192 - 2 * (i + 1) : 8192 - 2 * i], "little")
                if slot_off <= 0 or slot_off >= 8192:
                    continue
                rec = page[slot_off:]
                tagA = rec[0]
                if tagA not in (0x10, 0x30, 0x70):
                    continue
                f_len = int.from_bytes(rec[2:4], "little")
                if f_len >= len(rec) or f_len < 4:
                    continue
                fixed = rec[4:f_len]
                col_cnt = int.from_bytes(rec[f_len : f_len + 2], "little")
                null_bytes = (col_cnt + 7) // 8
                var_off = f_len + 2 + null_bytes
                if var_off + 2 > len(rec):
                    continue
                var_col_cnt = int.from_bytes(rec[var_off : var_off + 2], "little")
                if var_off + 2 + 2 * var_col_cnt > len(rec):
                    continue
                var_ends = [
                    int.from_bytes(rec[var_off + 2 + 2 * j : var_off + 4 + 2 * j], "little")
                    for j in range(var_col_cnt)
                ]
                data_start = var_off + 2 + 2 * var_col_cnt
                cur = data_start
                cols: List[str] = []
                for end_off in var_ends:
                    if end_off > len(rec) or end_off < cur:
                        break
                    val_bytes = rec[cur:end_off]
                    decoded_text = ""
                    for enc in encodings:
                        try:
                            decoded_text = val_bytes.decode(enc)
                            break
                        except Exception:
                            continue
                    if not decoded_text:
                        decoded_text = val_bytes.decode("latin1", errors="replace")
                    cols.append(decoded_text)
                    cur = end_off

                if not cols:
                    continue

                c0 = cols[0].strip()
                # 1. سرفصل‌های پایه هامون (AccCodeBase) - کدینگ ۱۰ رقمی
                if len(cols) >= 2 and re.match(r"^0\d{9}$", c0):
                    c1 = cols[1].strip()
                    if c1 and not c1.isdigit():
                        acc_base_map[c0] = c1
                # 2. حساب‌های تفصیلی و اشخاص و بانک‌ها (AccCodeIndex) - کد ۵ رقمی
                elif len(cols) >= 2 and re.match(r"^\d{5}$", c0) and f_len < 30:
                    c1 = cols[1].strip()
                    if c1 and not c1.isdigit():
                        acc_index_map[c0] = c1
                # 3. هدر اسناد حسابداری (SanadHeader) - تاریخ شمسی
                elif re.match(r"^1[34]\d{2}/\d{2}/\d{2}$", c0) and len(fixed) >= 4:
                    s_no = struct.unpack("<i", fixed[0:4])[0]
                    s_type = struct.unpack("<i", fixed[12:16])[0] if len(fixed) >= 16 else 1
                    desc = ""
                    for c in cols[1:]:
                        if len(c) > len(desc) and not re.match(r"^1[34]\d{2}", c) and not c.isdigit():
                            desc = c
                    if s_no not in headers or len(desc) > len(headers[s_no].get("desc", "")):
                        headers[s_no] = {"date": c0, "desc": desc, "type": s_type}
                # 4. آرتیکل‌های اسناد حسابداری (SanadDeital) - کد حساب ۱۵ رقمی
                elif len(cols) >= 2 and re.match(r"^0\d{9}\d{5}$", c0) and len(fixed) >= 30:
                    s_no = struct.unpack("<i", fixed[0:4])[0]
                    save_type = struct.unpack("<i", fixed[4:8])[0]
                    radif = struct.unpack("<i", fixed[8:12])[0]
                    debit = struct.unpack("<q", fixed[14:22])[0]
                    credit = struct.unpack("<q", fixed[22:30])[0]
                    if s_no > 0 and save_type in (0, 1) and radif > 0 and debit >= 0 and credit >= 0 and (debit > 0 or credit > 0):
                        deital_lines.append((s_no, radif, c0, cols[1].strip(), debit, credit))

        if not acc_base_map and not deital_lines:
            return False

        # اضافه کردن حساب‌ها
        existing_acc_codes = {a.get("code") for a in data["accounts"] if a.get("code")}
        for code, name in sorted(acc_base_map.items()):
            if code not in existing_acc_codes:
                data["accounts"].append({
                    "code": code,
                    "name": name,
                    "level": "معین" if len(code) > 4 else "کل",
                    "parent_code": code[:4] if len(code) > 4 else None,
                    "nature": "",
                })
                existing_acc_codes.add(code)

        # اضافه کردن اشخاص، بانک‌ها و صندوق‌ها از روی IndexCode
        existing_person_codes = {p.get("code") for p in data["persons"] if p.get("code")}
        existing_bank_codes = {b.get("code") for b in data["bank_accounts"] if b.get("code")}
        existing_cash_names = {c.get("name") for c in data["cash_registers"] if c.get("name")}

        for icode, iname in sorted(acc_index_map.items()):
            if icode.startswith("2") and not icode.endswith("000"):
                if icode not in existing_person_codes:
                    data["persons"].append({
                        "code": icode,
                        "name": iname,
                        "person_type": "مشتری / طرف حساب",
                    })
                    existing_person_codes.add(icode)
            elif icode.startswith("4") and not icode.endswith("000"):
                if icode not in existing_bank_codes:
                    acc_num = ""
                    for part in iname.split():
                        if part.isdigit() and len(part) >= 6:
                            acc_num = part
                            break
                    data["bank_accounts"].append({
                        "code": icode,
                        "name": iname,
                        "account_number": acc_num,
                        "branch": "",
                    })
                    existing_bank_codes.add(icode)
            elif icode.startswith("5") and not icode.endswith("000"):
                if iname not in existing_cash_names:
                    data["cash_registers"].append({
                        "code": icode,
                        "name": iname,
                    })
                    existing_cash_names.add(iname)

        # یکتاسازی و ایجاد اسناد حسابداری
        unique_lines: Dict[Tuple[int, int], Tuple[int, int, str, str, int, int]] = {}
        for line in deital_lines:
            s_no, radif, acc, desc, deb, crd = line
            unique_lines[(s_no, radif)] = line

        for (s_no, radif), line in sorted(unique_lines.items()):
            _, _, acc_code_full, line_desc, deb, crd = line
            base_code = acc_code_full[:10] if len(acc_code_full) >= 10 else acc_code_full
            index_code = acc_code_full[10:] if len(acc_code_full) > 10 else ""
            base_name = acc_base_map.get(base_code, "")
            index_name = acc_index_map.get(index_code, "")
            acc_display_name = f"{base_name} - {index_name}" if (index_name and base_name) else (index_name or base_name)

            hdr = headers.get(s_no, {})
            hdr_desc = hdr.get("desc", "") or (f"سند افتتاحیه" if s_no == 1 else f"سند حسابداری شماره {s_no}")
            d_line_desc = line_desc or hdr_desc

            p_code = index_code if index_code.startswith("2") else ""
            p_name = index_name if index_code.startswith("2") else ""
            b_code = index_code if index_code.startswith("4") else ""
            b_name = index_name if index_code.startswith("4") else ""
            c_code = index_code if index_code.startswith("5") else ""
            c_name = index_name if index_code.startswith("5") else ""

            data["documents"].append({
                "code": str(s_no),
                "date": hdr.get("date", ""),
                "description": hdr_desc,
                "account_code": base_code,
                "full_account_code": f"{base_code}-{index_code}" if index_code and index_code != "00000" else base_code,
                "account_name": acc_display_name,
                "person_code": p_code,
                "person_name": p_name,
                "bank_code": b_code,
                "bank_name": b_name,
                "cash_code": c_code,
                "cash_name": c_name,
                "debit": Decimal(deb),
                "credit": Decimal(crd),
                "line_description": d_line_desc,
            })

        logger.info(
            f"Successfully parsed Hamoun .bak directly: {len(acc_base_map)} accounts, "
            f"{len(data['persons'])} persons, {len(data['bank_accounts'])} banks, "
            f"{len(headers)} documents, {len(data['documents'])} lines."
        )
        return True
    except Exception as e:
        logger.exception(f"Error in direct parsing of Hamoun .bak: {e}")
        return False


def _parse_hamoun_backup(
    filename: str,
    file_bytes: bytes,
    data: Dict[str, List[Dict[str, Any]]],
) -> None:
    """استخراج اطلاعات مالی از فایل پشتیبان SQL Server نرم‌افزار هامون (.bak)."""
    # 1. تلاش اولیه برای استخراج مستقیم باینری بدون نیاز به MSSQL
    if _parse_hamoun_bak_direct(file_bytes, data):
        return

    # 2. در صورت عدم استخراج، تلاش برای ریستور در SQL Server
    import os
    import uuid

    try:
        import pytds
    except ImportError:
        logger.error("pytds is not installed. Cannot restore Hamoun .bak directly.")
        return

    temp_id = uuid.uuid4().hex[:8]
    temp_bak_filename = f"hamoun_{temp_id}.bak"
    container_assets_dir = _get_temp_assets_dir()
    container_bak_path = os.path.join(container_assets_dir, temp_bak_filename)

    win_assets_dir = os.environ.get("MSSQL_HOST_ASSETS_PATH", r"C:\Users\X2\source\hesabix\arc\hesabixAPI\assets")
    win_bak_path = f"{win_assets_dir}\\{temp_bak_filename}"

    # ذخیره فایل در مسیر اشتراکی
    try:
        with open(container_bak_path, "wb") as f:
            f.write(file_bytes)
    except Exception as e:
        logger.error(f"Failed to write temp backup file {container_bak_path}: {e}")
        return

    mssql_host = os.environ.get("MSSQL_HOST", "host.docker.internal")
    mssql_port = int(os.environ.get("MSSQL_PORT", "53302"))
    mssql_user = os.environ.get("MSSQL_USER", "hesabix")
    mssql_pass = os.environ.get("MSSQL_PASSWORD", "HesabixMigration2026!")

    db_name = f"HamounMig_{temp_id}"
    conn = None
    try:
        conn = pytds.connect(
            server=mssql_host,
            port=mssql_port,
            user=mssql_user,
            password=mssql_pass,
            autocommit=True,
            timeout=30,
        )
        cur = conn.cursor()

        # خواندن اسامی فایل‌های لاجیکال داخل بکاپ
        cur.execute(f"RESTORE FILELISTONLY FROM DISK = '{win_bak_path}'")
        filelist = cur.fetchall()
        data_logical = None
        log_logical = None
        for row in filelist:
            ftype = str(row[2]).strip().upper()
            fname = str(row[0]).strip()
            if ftype == "D" and not data_logical:
                data_logical = fname
            elif ftype == "L" and not log_logical:
                log_logical = fname

        if not data_logical or not log_logical:
            logger.error(f"Could not identify logical data and log files in {filename}")
            return

        # پیدا کردن مسیر DATA در سرور SQL
        cur.execute("SELECT physical_name FROM sys.master_files WHERE database_id = 1")
        master_phys = cur.fetchone()[0]
        data_dir = master_phys.rsplit('\\', 1)[0]
        mdf_path = f"{data_dir}\\{db_name}.mdf"
        ldf_path = f"{data_dir}\\{db_name}_log.ldf"

        # بازیابی دیتابیس در نام موقت
        cur.execute(f"""
            RESTORE DATABASE [{db_name}]
            FROM DISK = '{win_bak_path}'
            WITH MOVE '{data_logical}' TO '{mdf_path}',
                 MOVE '{log_logical}' TO '{ldf_path}',
                 REPLACE;
        """)
        logger.info(f"Database {db_name} restored successfully for Hamoun backup parsing.")

        _extract_hamoun_data_from_db(cur, db_name, data)

    except Exception as e:
        logger.exception(f"Error restoring/parsing Hamoun backup via SQL Server: {e}")
        # بررسی فال‌بک: اگر دیتابیسی با نام مشابه یا HamounTempDB در SQL Server موجود بود
        if conn:
            try:
                cur = conn.cursor()
                cur.execute("SELECT name FROM sys.databases WHERE name IN ('HamounTempDB', 'HAcount194_1405')")
                existing_dbs = [r[0] for r in cur.fetchall()]
                if existing_dbs:
                    fallback_db = existing_dbs[0]
                    logger.info(f"Using existing database {fallback_db} as fallback for Hamoun migration.")
                    _extract_hamoun_data_from_db(cur, fallback_db, data)
            except Exception as fe:
                logger.warning(f"Fallback check failed: {fe}")
    finally:
        if conn:
            try:
                cur = conn.cursor()
                cur.execute(f"""
                    IF DB_ID('{db_name}') IS NOT NULL
                    BEGIN
                        ALTER DATABASE [{db_name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
                        DROP DATABASE [{db_name}];
                    END
                """)
                conn.close()
            except Exception as e:
                logger.warning(f"Error dropping temporary DB {db_name}: {e}")

        if os.path.exists(container_bak_path):
            try:
                os.remove(container_bak_path)
            except Exception:
                pass




def _extract_payvast_data_from_db(cur: Any, db_name: str, data: Dict[str, List[Dict[str, Any]]]) -> None:
    """استخراج حساب‌ها، تفصیلی‌ها، اشخاص، بانک‌ها و اسناد از پایگاه‌داده پیوست."""
    acc_map: Dict[str, str] = {}
    tafsil_map: Dict[str, str] = {}

    # یافتن جداول موجود در دیتابیس
    tables: List[str] = []
    try:
        cur.execute(f"SELECT TABLE_NAME FROM [{db_name}].INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE'")
        tables = [str(r[0]).strip().lower() for r in cur.fetchall()]
    except Exception as e:
        logger.warning(f"Error querying tables in {db_name}: {e}")

    # 1. سرفصل‌های کدینگ کل و معین
    coding_table = None
    for cand in ["acc_coding", "acccoding", "coding", "acc_accounts", "acccodebase", "accounts"]:
        if cand in tables:
            coding_table = cand
            break

    if coding_table:
        try:
            cur.execute(f"SELECT COLUMN_NAME FROM [{db_name}].INFORMATION_SCHEMA.COLUMNS WHERE LOWER(TABLE_NAME) = '{coding_table}'")
            cols = [str(r[0]).strip() for r in cur.fetchall()]
            code_col = next((c for c in cols if c.lower() in ["code", "acccode", "kolcode", "moeencode", "accountcode"]), cols[0] if cols else "code")
            name_col = next((c for c in cols if c.lower() in ["name", "title", "accname", "kolname", "moeenname", "accountname", "sharh"]), cols[1] if len(cols) > 1 else code_col)
            
            cur.execute(f"SELECT [{code_col}], [{name_col}] FROM [{db_name}].dbo.[{coding_table}]")
            for r in cur.fetchall():
                c_val = _clean_str(r[0])
                n_val = _clean_str(r[1])
                if c_val and n_val:
                    acc_map[c_val] = n_val
                    data["accounts"].append({
                        "code": c_val,
                        "name": n_val,
                        "level": "معین" if len(c_val) > 2 else "کل",
                        "parent_code": c_val[:2] if len(c_val) > 2 else None,
                        "nature": "",
                    })
        except Exception as e:
            logger.warning(f"Error querying {coding_table} in {db_name}: {e}")

    # 2. تفصیلی‌ها و اشخاص پیوست
    tafsil_table = None
    for cand in ["acc_tafsil", "acctafsil", "tafsil", "acc_parties", "parties", "acccodeindex", "persons"]:
        if cand in tables:
            tafsil_table = cand
            break

    if tafsil_table:
        try:
            cur.execute(f"SELECT COLUMN_NAME FROM [{db_name}].INFORMATION_SCHEMA.COLUMNS WHERE LOWER(TABLE_NAME) = '{tafsil_table}'")
            cols = [str(r[0]).strip() for r in cur.fetchall()]
            code_col = next((c for c in cols if c.lower() in ["code", "tafsilcode", "indexcode", "partycode", "id"]), cols[0] if cols else "code")
            name_col = next((c for c in cols if c.lower() in ["name", "title", "tafsilname", "partyname", "accname"]), cols[1] if len(cols) > 1 else code_col)
            nat_col = next((c for c in cols if c.lower() in ["nationalid", "national_id", "nationalcode", "melli"]), None)
            mobile_col = next((c for c in cols if c.lower() in ["mobile", "cell", "tel"]), None)

            extra_cols = []
            if nat_col:
                extra_cols.append(f"[{nat_col}]")
            if mobile_col:
                extra_cols.append(f"[{mobile_col}]")
            
            select_sql = f"SELECT [{code_col}], [{name_col}]" + (", " + ", ".join(extra_cols) if extra_cols else "") + f" FROM [{db_name}].dbo.[{tafsil_table}]"
            cur.execute(select_sql)
            for r in cur.fetchall():
                t_code = _clean_str(r[0])
                t_name = _clean_str(r[1])
                if not t_code or not t_name:
                    continue
                tafsil_map[t_code] = t_name
                nat = _clean_str(r[2]) if nat_col and len(r) > 2 else ""
                mob = _clean_str(r[3 if nat_col else 2]) if mobile_col and len(r) > (3 if nat_col else 2) else ""
                
                data["persons"].append({
                    "code": t_code,
                    "name": t_name,
                    "person_type": "طرف حساب / تفصیلی",
                    "national_id": nat,
                    "mobile": mob,
                })
        except Exception as e:
            logger.warning(f"Error querying {tafsil_table} in {db_name}: {e}")

    # 3. بانک‌ها
    bank_table = next((t for t in tables if any(b in t for b in ["bank", "bankinfo", "acc_bank"])), None)
    if bank_table:
        try:
            cur.execute(f"SELECT COLUMN_NAME FROM [{db_name}].INFORMATION_SCHEMA.COLUMNS WHERE LOWER(TABLE_NAME) = '{bank_table}'")
            cols = [str(r[0]).strip() for r in cur.fetchall()]
            name_col = next((c for c in cols if c.lower() in ["name", "bankname", "acountname", "title"]), None)
            acc_col = next((c for c in cols if c.lower() in ["acountno", "accountno", "account_number", "accno"]), None)
            if name_col:
                q = f"SELECT [{name_col}]" + (f", [{acc_col}]" if acc_col else "") + f" FROM [{db_name}].dbo.[{bank_table}]"
                cur.execute(q)
                for r in cur.fetchall():
                    b_name = _clean_str(r[0])
                    b_acc = _clean_str(r[1]) if acc_col and len(r) > 1 else ""
                    if b_name:
                        data["bank_accounts"].append({
                            "name": b_name,
                            "account_number": b_acc,
                        })
        except Exception as e:
            logger.warning(f"Error querying bank table {bank_table} in {db_name}: {e}")

    # 4. اسناد حسابداری پیوست (Header & Details یا تک جدول)
    doc_tables = [t for t in tables if any(s in t for s in ["sanad", "doc", "voucher", "journal"])]
    detail_table = next((t for t in doc_tables if any(d in t for d in ["detail", "deital", "_d", "item", "artikl", "line"])), None)
    header_table = next((t for t in doc_tables if any(h in t for h in ["header", "_h", "master", "sanadheader", "doc_h"])), None)

    if header_table and detail_table:
        try:
            cur.execute(f"""
                SELECT 
                    h.SanadNo,
                    h.SanadDate,
                    COALESCE(h.shar, h.SanadDesc, '') AS HeaderDesc,
                    d.Radif,
                    d.AccCode,
                    COALESCE(d.Debit, d.Bedehkar, 0) AS Debit,
                    COALESCE(d.Credit, d.Bestankar, 0) AS Credit,
                    COALESCE(d.Discription, d.LineDesc, d.Sharh, '') AS LineDesc,
                    COALESCE(d.Code, d.TafsilCode, '') AS PersonCode
                FROM [{db_name}].dbo.[{header_table}] h
                JOIN [{db_name}].dbo.[{detail_table}] d ON h.SanadNo = d.SanadNo
                ORDER BY h.SanadNo, d.Radif
            """)
            for r in cur.fetchall():
                doc_code = _clean_str(r[0])
                if not doc_code:
                    continue
                acc_code = _clean_str(r[4])
                p_code = _clean_str(r[8])
                data["documents"].append({
                    "code": doc_code,
                    "date": _clean_str(r[1]),
                    "description": _clean_str(r[2]),
                    "account_code": acc_code,
                    "account_name": acc_map.get(acc_code, ""),
                    "person_code": p_code,
                    "person_name": tafsil_map.get(p_code, ""),
                    "debit": _clean_num(r[5]),
                    "credit": _clean_num(r[6]),
                    "line_description": _clean_str(r[7]),
                })
        except Exception as e:
            logger.warning(f"Error querying joined doc tables in {db_name}: {e}")


def _parse_payvast_backup(
    filename: str,
    file_bytes: bytes,
    data: Dict[str, List[Dict[str, Any]]],
) -> None:
    """استخراج اطلاعات مالی از فایل پشتیبان SQL Server نرم‌افزار پیوست (.bak)."""
    import os
    import uuid

    try:
        import pytds
    except ImportError:
        logger.error("pytds is not installed. Cannot restore Payvast .bak directly.")
        return

    temp_id = uuid.uuid4().hex[:8]
    temp_bak_filename = f"payvast_{temp_id}.bak"
    container_assets_dir = _get_temp_assets_dir()
    container_bak_path = os.path.join(container_assets_dir, temp_bak_filename)

    win_assets_dir = os.environ.get("MSSQL_HOST_ASSETS_PATH", r"C:\Users\X2\source\hesabix\arc\hesabixAPI\assets")
    win_bak_path = f"{win_assets_dir}\\{temp_bak_filename}"

    try:
        with open(container_bak_path, "wb") as f:
            f.write(file_bytes)
    except Exception as e:
        logger.error(f"Failed to write temp Payvast backup file {container_bak_path}: {e}")
        return

    mssql_host = os.environ.get("MSSQL_HOST", "host.docker.internal")
    mssql_port = int(os.environ.get("MSSQL_PORT", "53302"))
    mssql_user = os.environ.get("MSSQL_USER", "hesabix")
    mssql_pass = os.environ.get("MSSQL_PASSWORD", "HesabixMigration2026!")

    db_name = f"PayvastMig_{temp_id}"
    conn = None
    try:
        conn = pytds.connect(
            server=mssql_host,
            port=mssql_port,
            user=mssql_user,
            password=mssql_pass,
            autocommit=True,
            timeout=30,
        )
        cur = conn.cursor()

        cur.execute(f"RESTORE FILELISTONLY FROM DISK = '{win_bak_path}'")
        filelist = cur.fetchall()
        data_logical = None
        log_logical = None
        for row in filelist:
            ftype = str(row[2]).strip().upper()
            fname = str(row[0]).strip()
            if ftype == "D" and not data_logical:
                data_logical = fname
            elif ftype == "L" and not log_logical:
                log_logical = fname

        if not data_logical or not log_logical:
            logger.error(f"Could not identify logical data and log files in Payvast backup {filename}")
            return

        cur.execute("SELECT physical_name FROM sys.master_files WHERE database_id = 1")
        master_phys = cur.fetchone()[0]
        data_dir = master_phys.rsplit('\\', 1)[0]
        mdf_path = f"{data_dir}\\{db_name}.mdf"
        ldf_path = f"{data_dir}\\{db_name}_log.ldf"

        cur.execute(f"""
            RESTORE DATABASE [{db_name}]
            FROM DISK = '{win_bak_path}'
            WITH MOVE '{data_logical}' TO '{mdf_path}',
                 MOVE '{log_logical}' TO '{ldf_path}',
                 REPLACE;
        """)
        logger.info(f"Database {db_name} restored successfully for Payvast backup parsing.")
        _extract_payvast_data_from_db(cur, db_name, data)

    except Exception as e:
        logger.exception(f"Error restoring/parsing Payvast backup via SQL Server: {e}")
    finally:
        if conn:
            try:
                cur = conn.cursor()
                cur.execute(f"""
                    IF DB_ID('{db_name}') IS NOT NULL
                    BEGIN
                        ALTER DATABASE [{db_name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
                        DROP DATABASE [{db_name}];
                    END
                """)
                conn.close()
            except Exception as e:
                logger.warning(f"Error dropping temporary Payvast DB {db_name}: {e}")

        if os.path.exists(container_bak_path):
            try:
                os.remove(container_bak_path)
            except Exception:
                pass


def parse_source_file(file_bytes: bytes, filename: str, source_system: str) -> Dict[str, List[Dict[str, Any]]]:
    """پارس کردن انواع فایل‌های اکسل، زیپ، جیسون، HBX، BAK و تبدیل به ساختار واحد."""
    data: Dict[str, List[Dict[str, Any]]] = {
        "persons": [],
        "products": [],
        "accounts": [],
        "bank_accounts": [],
        "cash_registers": [],
        "documents": [],
        "invoices": [],
        "checks": [],
    }

    ext = ("." + filename.rsplit(".", 1)[-1]).lower() if "." in filename else ""

    if ext == ".bak" or source_system in ("hamoun", "payvast"):
        if source_system == "payvast":
            _parse_payvast_backup(filename, file_bytes, data)
        else:
            _parse_hamoun_backup(filename, file_bytes, data)
        if any(data.values()):
            return data

    # ۲. پردازش آرشیوهای HBX و ZIP حسابیکس / آبان
    is_zip = zipfile.is_zipfile(io.BytesIO(file_bytes))
    is_hbx_archive = False
    if is_zip:
        try:
            with zipfile.ZipFile(io.BytesIO(file_bytes), "r") as z:
                names = z.namelist()
                if "metadata.json" in names or any(n.startswith("tables/") or n.endswith(".jsonl") for n in names):
                    is_hbx_archive = True
        except Exception:
            pass

    if ext in (".abn", ".hbx") or is_hbx_archive or (source_system == "hesabix_delta" and is_zip):
        try:
            _parse_hbx_zip_backup(file_bytes, data)
            if any(data.values()):
                return data
        except Exception as e:
            logger.warning(f"Failed to parse HBX backup archive: {e}")

    # ۳. پردازش فایل‌های جیسون (خروجی مستقیم API یا دامپ حسابیکس)
    if ext == ".json" or (source_system == "hesabix_delta" and not is_zip):
        try:
            content = file_bytes.decode("utf-8", errors="replace").strip()
            if content.startswith("{") or content.startswith("["):
                jdata = json.loads(content)
                _merge_json_or_backup_dict(data, jdata)
                if any(data.values()):
                    return data
        except Exception as e:
            logger.warning(f"Failed to parse JSON backup: {e}")

    if ext in (".xlsx", ".xls"):
        import openpyxl
        try:
            wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
            for sheetname in wb.sheetnames:
                ws = wb[sheetname]
                rows = list(ws.iter_rows(values_only=True))
                if not rows or len(rows) < 2:
                    continue

                # پویش هوشمند سطرهای ابتدایی برای یافتن سطر واقعی سرستون‌ها (پشتیبانی از خروجی‌های تفصیلی پیوست)
                header_idx = 0
                headers = []
                for idx, r in enumerate(rows[:25]):
                    r_strs = [_clean_str(c).lower() for c in r if c is not None]
                    matches = sum(1 for c in r_strs if any(k in c for k in [
                        "سند", "تاریخ", "بدهکار", "بستانکار", "شرح", "تفصیل", "تفضیل",
                        "کد", "نام", "عطف", "ردیف", "مانده", "معین", "کل", "debit", "credit"
                    ]))
                    if matches >= 2:
                        header_idx = idx
                        headers = [_clean_str(h) for h in r]
                        break

                if not headers:
                    headers = [_clean_str(h) for h in rows[0]]
                    header_idx = 0

                records = []
                for row_vals in rows[header_idx + 1:]:
                    if not any(row_vals):
                        continue
                    rec = {}
                    for h, val in zip(headers, row_vals):
                        if h:
                            rec[h] = val
                    rec["__raw_row__"] = [v for v in row_vals if v is not None]
                    records.append(rec)

                _map_excel_sheet(sheetname, headers, records, data, source_system)
            return data
        except Exception as e:
            logger.exception(f"Error parsing Excel file {filename}: {e}")

    if ext == ".zip":
        try:
            with zipfile.ZipFile(io.BytesIO(file_bytes), "r") as z:
                for name in z.namelist():
                    if name.endswith(".csv"):
                        csv_bytes = z.read(name)
                        _parse_csv_content(name, csv_bytes, data, source_system)
                    elif name.endswith(".xlsx"):
                        wb = openpyxl.load_workbook(io.BytesIO(z.read(name)), data_only=True)
                        for sheetname in wb.sheetnames:
                            ws = wb[sheetname]
                            rows = list(ws.iter_rows(values_only=True))
                            if not rows or len(rows) < 2:
                                continue
                            headers = [_clean_str(h) for h in rows[0]]
                            records = []
                            for row_vals in rows[1:]:
                                if not any(row_vals):
                                    continue
                                rec = {h: val for h, val in zip(headers, row_vals) if h}
                                records.append(rec)
                            _map_excel_sheet(sheetname, headers, records, data, source_system)
            return data
        except Exception as e:
            logger.exception(f"Error parsing ZIP package {filename}: {e}")

    if ext == ".csv":
        _parse_csv_content(filename, file_bytes, data, source_system)
        return data

    return data


def _parse_csv_content(filename: str, csv_bytes: bytes, data: Dict[str, List[Dict[str, Any]]], source_system: str) -> None:
    encodings = ["utf-8-sig", "utf-8", "cp1256", "windows-1256", "latin1"]
    text_content = ""
    for enc in encodings:
        try:
            text_content = csv_bytes.decode(enc)
            break
        except Exception:
            continue
    if not text_content:
        return

    reader = csv.DictReader(io.StringIO(text_content))
    records = [row for row in reader if any(row.values())]
    if records:
        sheetname = filename.rsplit("/", 1)[-1].rsplit(".", 1)[0]
        headers = list(records[0].keys())
        _map_excel_sheet(sheetname, headers, records, data, source_system)


def _parse_hbx_zip_backup(file_bytes: bytes, data: Dict[str, List[Dict[str, Any]]]) -> None:
    """استخراج اطلاعات از فایل آرشیو بکاپ حسابیکس (.hbx یا .zip شامل جداول jsonl)."""
    with zipfile.ZipFile(io.BytesIO(file_bytes), "r") as z:
        names = z.namelist()
        tables_map: Dict[str, List[Dict[str, Any]]] = {}

        for name in names:
            if name.endswith(".jsonl") and not name.startswith("__"):
                tbl = os.path.basename(name)[:-6]
                try:
                    content = z.read(name).decode("utf-8", errors="replace")
                    rows = []
                    for line in content.splitlines():
                        line = line.strip()
                        if line:
                            try:
                                rows.append(json.loads(line))
                            except Exception:
                                pass
                    if rows:
                        tables_map[tbl] = rows
                except Exception as e:
                    logger.warning(f"Error reading {name} from HBX: {e}")

        _merge_json_or_backup_dict(data, {"tables": tables_map})


def _merge_json_or_backup_dict(data: Dict[str, List[Dict[str, Any]]], jdata: Any) -> None:
    """ادغام داده‌های جیسون یا ساختار بکاپ با پشتیبانی از خروجی مستقیم API، دامپ کامل دیتابیس و آرشیو HBX."""
    if not isinstance(jdata, dict):
        return

    tables = jdata.get("tables")
    if not isinstance(tables, dict):
        tables = jdata

    # ۱. اشخاص
    persons_list = tables.get("persons") or jdata.get("persons") or []
    if isinstance(persons_list, list):
        for p in persons_list:
            if not isinstance(p, dict):
                continue
            name = _clean_str(
                p.get("alias_name")
                or ((_clean_str(p.get("first_name")) + " " + _clean_str(p.get("last_name"))).strip())
                or p.get("company_name")
                or p.get("name")
            )
            if not name and not p.get("code"):
                continue
            data["persons"].append({
                "code": _clean_str(p.get("code")),
                "name": name,
                "national_id": _clean_str(p.get("national_id") or p.get("economic_id")),
                "mobile": _clean_str(p.get("mobile") or p.get("mobile_2") or p.get("mobile_3")),
                "phone": _clean_str(p.get("phone")),
                "address": _clean_str(p.get("address")),
                "credit_limit": _clean_num(p.get("credit_limit")),
                "person_types": p.get("person_types"),
            })

    # ۲. کالاها و خدمات
    products_list = tables.get("products") or jdata.get("products") or []
    if isinstance(products_list, list):
        for pr in products_list:
            if not isinstance(pr, dict):
                continue
            name = _clean_str(pr.get("name"))
            if not name:
                continue
            item_type_raw = str(pr.get("item_type") or pr.get("type") or "").upper()
            item_t = "کالا" if item_type_raw in ("PRODUCT", "کالا") else "خدمت"
            data["products"].append({
                "code": _clean_str(pr.get("code")),
                "name": name,
                "type": item_t,
                "main_unit": _clean_str(pr.get("main_unit") or "عدد"),
                "secondary_unit": _clean_str(pr.get("secondary_unit")),
                "base_sales_price": _clean_num(pr.get("base_sales_price")),
                "base_purchase_price": _clean_num(pr.get("base_purchase_price")),
                "barcode": _clean_str(pr.get("general_barcodes") or pr.get("barcode")),
            })

    # ۳. بانک‌ها
    banks_list = tables.get("bank_accounts") or jdata.get("bank_accounts") or []
    if isinstance(banks_list, list):
        for b in banks_list:
            if not isinstance(b, dict):
                continue
            name = _clean_str(b.get("name"))
            if not name:
                continue
            data["bank_accounts"].append({
                "code": _clean_str(b.get("code")),
                "name": name,
                "account_number": _clean_str(b.get("account_number")),
                "sheba_number": _clean_str(b.get("sheba_number")),
                "card_number": _clean_str(b.get("card_number")),
                "branch": _clean_str(b.get("branch")),
            })

    # ۴. صندوق‌ها
    cash_list = tables.get("cash_registers") or jdata.get("cash_registers") or []
    if isinstance(cash_list, list):
        for c in cash_list:
            if not isinstance(c, dict):
                continue
            name = _clean_str(c.get("name"))
            if not name:
                continue
            data["cash_registers"].append({
                "code": _clean_str(c.get("code")),
                "name": name,
            })

    # ۵. تنخواه‌گردان
    petty_list = tables.get("petty_cash") or jdata.get("petty_cash") or []
    if isinstance(petty_list, list):
        for pc in petty_list:
            if not isinstance(pc, dict):
                continue
            name = _clean_str(pc.get("name"))
            if not name:
                continue
            data.setdefault("petty_cash", []).append({
                "code": _clean_str(pc.get("code")),
                "name": name,
                "description": _clean_str(pc.get("description")),
            })
            data["cash_registers"].append({
                "code": _clean_str(pc.get("code")),
                "name": name,
                "type": "تنخواه",
            })

    # ۶. سرفصل‌ها و کدینگ حساب‌ها
    accounts_list = tables.get("accounts") or jdata.get("accounts") or []
    if isinstance(accounts_list, list):
        for a in accounts_list:
            if not isinstance(a, dict):
                continue
            name = _clean_str(a.get("name"))
            code = _clean_str(a.get("code"))
            if not name or not code:
                continue
            data["accounts"].append({
                "code": code,
                "name": name,
                "account_type": _clean_str(a.get("account_type")),
                "parent_id": a.get("parent_id"),
                "level": _clean_str(a.get("account_type")),
            })

    # ۷. اسناد حسابداری و آرتیکل‌ها
    docs_list = tables.get("documents") or jdata.get("documents") or []
    doc_lines_list = tables.get("document_lines") or jdata.get("document_lines") or []
    doc_lines_by_doc_id: Dict[Any, List[Dict[str, Any]]] = {}
    if isinstance(doc_lines_list, list):
        for l in doc_lines_list:
            if isinstance(l, dict) and "document_id" in l:
                doc_lines_by_doc_id.setdefault(l.get("document_id"), []).append(l)

    if isinstance(docs_list, list):
        for d in docs_list:
            if not isinstance(d, dict):
                continue
            doc_id = d.get("id")
            doc_code = _clean_str(d.get("code"))
            if not doc_code:
                continue
            doc_date = _clean_str(d.get("document_date"))
            doc_type = _clean_str(d.get("document_type"))
            doc_desc = _clean_str(d.get("description"))

            lines = d.get("lines") or doc_lines_by_doc_id.get(doc_id, [])
            if lines:
                for l in lines:
                    data["documents"].append({
                        "code": doc_code,
                        "date": doc_date,
                        "type": doc_type,
                        "description": doc_desc,
                        "debit": _clean_num(l.get("debit")),
                        "credit": _clean_num(l.get("credit")),
                        "line_description": _clean_str(l.get("description")),
                        "account_id": l.get("account_id"),
                        "person_id": l.get("person_id"),
                        "bank_account_id": l.get("bank_account_id"),
                        "cash_register_id": l.get("cash_register_id"),
                        "petty_cash_id": l.get("petty_cash_id"),
                    })
            else:
                data["documents"].append({
                    "code": doc_code,
                    "date": doc_date,
                    "type": doc_type,
                    "description": doc_desc,
                    "debit": _clean_num(d.get("total_debit", 0)),
                    "credit": _clean_num(d.get("total_credit", 0)),
                })

    # ۸. چک‌ها
    checks_list = tables.get("checks") or jdata.get("checks") or []
    if isinstance(checks_list, list):
        for chk in checks_list:
            if not isinstance(chk, dict):
                continue
            chk_num = _clean_str(chk.get("check_number") or chk.get("number"))
            sayad = _clean_str(chk.get("sayad_code") or chk.get("sayad_number") or chk.get("sayad"))
            if not chk_num and not sayad:
                continue
            data["checks"].append({
                "number": chk_num,
                "sayad": sayad,
                "due_date": _clean_str(chk.get("due_date")),
                "issue_date": _clean_str(chk.get("issue_date")),
                "amount": _clean_num(chk.get("amount")),
                "type": _clean_str(chk.get("type") or chk.get("check_type")),
                "status": _clean_str(chk.get("status")),
                "bank_name": _clean_str(chk.get("bank_name")),
                "branch": _clean_str(chk.get("branch_name") or chk.get("branch")),
            })


def _map_excel_sheet(
    sheetname: str,
    headers: List[str],
    records: List[Dict[str, Any]],
    data: Dict[str, List[Dict[str, Any]]],
    source_system: str,
) -> None:
    s_clean = sheetname.strip().lower()
    headers_clean = [h.strip().lower() for h in headers]

    headers_text = " ".join(headers_clean)

    # بررسی اینکه آیا نام برگه حاوی اطلاعات تفصیلی خاصی است (مانند برگه‌های تفکیک‌شده به ازای هر شخص)
    current_tafsil_code, current_tafsil_name = _extract_tafsil_info_from_text(sheetname)
    current_moeen_code = ""
    current_moeen_name = ""

    # تشخیص اسناد حسابداری و دفتر تفصیلی / دفتر تفضیل پیوست
    is_doc_or_ledger = any(k in s_clean for k in [
        "سند", "اسناد", "sanad", "voucher", "acc_vouchers", "sanaddeital", "sanadheader",
        "روزنامه", "دفتر روزنامه", "دفتر_روزنامه", "آرتیکل", "artikl",
        "payvast_sanad", "payvast_doc", "payvast",
        "تفضیل", "تفصیل", "تفصیلی", "تفضيل", "تفصيل", "تفضیلی",
        "دفتر تفصیلی", "دفتر تفضیل", "دفتر تفضیلی", "دفتر تفصیل",
        "گردش تفصیلی", "گردش تفضیل", "ریز تفصیلی", "کاردکس تفصیلی", "ledger"
    ]) or (
        ("بدهکار" in headers_text or "bedehkar" in headers_text or "debit" in headers_text) and
        ("بستانکار" in headers_text or "bestankar" in headers_text or "credit" in headers_text)
    )

    if is_doc_or_ledger:
        for r in records:
            raw_vals = r.get("__raw_row__", [])
            row_str = " ".join(_clean_str(v) for v in raw_vals) if raw_vals else " ".join(_clean_str(v) for v in r.values() if v)

            # 1. بررسی آیا این سطر یک هدر گروه تفصیلی در دفتر تفصیلی پیوست است؟
            is_group_header = any(k in row_str for k in [
                "کد تفصیلی", "کد تفضیل", "کد تفضیلی", "کد تفصیل",
                "حساب تفصیلی", "حساب تفضیل", "حساب تفضیلی",
                "طرف حساب:", "تفصیلی:", "تفضیل:", "تفضیلی :", "تفضیل :"
            ]) and not (
                _clean_num(_find_val(r, ["بدهکار", "bedehkar", "debit"])) > 0 or
                _clean_num(_find_val(r, ["بستانکار", "bestankar", "credit"])) > 0
            )

            if is_group_header:
                g_code, g_name = _extract_tafsil_info_from_text(row_str)
                # همچنین جستجو در خانه‌های مجاور سطر
                if not g_code or not g_name:
                    for vi, v in enumerate(raw_vals):
                        vs = _clean_str(v)
                        if any(k in vs for k in ["کد تفصیلی", "کد تفضیل", "کد تفضیلی", "کد تفصیل"]) and vi + 1 < len(raw_vals):
                            cand_c = _clean_str(raw_vals[vi + 1])
                            if cand_c.isdigit():
                                g_code = cand_c
                        if any(k in vs for k in ["نام تفصیلی", "شرح تفصیلی", "نام تفضیل", "شرح تفضیل", "نام تفضیلی", "شرح تفضیلی"]) and vi + 1 < len(raw_vals):
                            cand_n = _clean_str(raw_vals[vi + 1])
                            if cand_n:
                                g_name = cand_n

                if g_code:
                    current_tafsil_code = g_code
                if g_name:
                    current_tafsil_name = g_name

                # جستجوی کد و شرح معین در سطر هدر
                m_moeen = re.search(r'(?:کد\s*معین|معین)\s*[:=\-]?\s*(\d+)', row_str)
                if m_moeen:
                    current_moeen_code = m_moeen.group(1)

                if current_tafsil_name and not any(p.get("code") == current_tafsil_code or p.get("name") == current_tafsil_name for p in data["persons"]):
                    data["persons"].append({
                        "code": current_tafsil_code,
                        "name": current_tafsil_name,
                        "person_type": "تفصیلی / طرف حساب",
                    })
                continue

            # 2. بررسی سطرهای جمع / خلاصه
            if any(k in row_str for k in ["جمع:", "جمع گردش", "جمع تفصیلی", "جمع تفضیل", "مانده نهایی", "جمع نقل"]):
                continue

            # 3. استخراج آرتیکل سند از سطر
            doc_code = _find_val(r, [
                "شماره سند", "شماره", "کد سند", "voucher_no", "doc_no",
                "sanad_no", "sanadno", "شماره عطف", "عطف", "sanadnum", "atf_no", "atfno"
            ])
            deb = _clean_num(_find_val(r, ["بدهکار", "مبلغ بدهکار", "گردش بدهکار", "debit", "bed", "bedehkar"]))
            crd = _clean_num(_find_val(r, ["بستانکار", "مبلغ بستانکار", "گردش بستانکار", "credit", "bes", "bestankar"]))
            line_desc = _find_val(r, [
                "شرح آرتیکل", "شرح ردیف آرتیکل", "شرح ردیف", "شرح سند", "شرح",
                "line_desc", "comment", "discription", "description", "sharh_radif", "artikl_desc", "sharh"
            ])
            doc_date = _find_val(r, ["تاریخ سند", "تاریخ", "date", "voucher_date", "sanaddate", "tarikh", "tarikh_sanad"])

            # اگر شماره سند خالی بود اما شرح افتتاحیه / مانده از قبل بود
            if not doc_code:
                if any(k in line_desc for k in ["افتتاحیه", "اول دوره", "از قبل", "نقل"]):
                    doc_code = "1"
                elif (deb > 0 or crd > 0) and doc_date:
                    doc_code = f"T-{len(data['documents']) + 1}"
                else:
                    continue

            acc_c = _find_val(r, ["کد معین", "کد کل", "کد حساب", "معین", "کل", "moeencode", "kolcode", "account_code", "acccode"]) or current_moeen_code
            acc_n = _find_val(r, ["نام معین", "شرح معین", "نام کل", "شرح کل", "نام حساب", "شرح حساب", "moeenname", "moeentitle", "kolname", "koltitle", "account_name", "accname"]) or current_moeen_name

            p_c = _find_val(r, [
                "کد تفصیلی", "کد تفضیل", "کد تفضیلی", "کد تفصیل", "کد تفضيل", "کد تفصيل",
                "کد شخص", "کد طرف حساب", "کد طرف‌حساب", "party_code", "tafsilcode", "tafsil_code", "tafsil", "tafzilcode", "tafzil"
            ]) or current_tafsil_code

            p_n = _find_val(r, [
                "نام تفصیلی", "شرح تفصیلی", "عنوان تفصیلی",
                "نام تفضیل", "شرح تفضیل", "عنوان تفضیل",
                "نام تفضیلی", "شرح تفضیلی", "عنوان تفضیلی",
                "نام تفصیل", "شرح تفصیل",
                "نام شخص", "نام طرف حساب", "طرف حساب", "طرف‌حساب",
                "party_name", "tafsilname", "tafsiltitle", "tafsil_name", "tafzilname", "tafzil_name"
            ]) or current_tafsil_name

            data["documents"].append({
                "code": doc_code,
                "date": doc_date,
                "description": _find_val(r, ["شرح سند", "شرح", "description", "header_desc", "shar", "sharh", "sharh_sanad"]) or line_desc,
                "account_code": acc_c,
                "account_name": acc_n,
                "person_code": p_c,
                "person_name": p_n,
                "debit": deb,
                "credit": crd,
                "line_description": line_desc,
            })

            # ثبت شخص در فهرست اشخاص اگر وجود نداشت
            if p_n and not any(p.get("name") == p_n or (p_c and p.get("code") == p_c) for p in data["persons"]):
                data["persons"].append({
                    "code": p_c,
                    "name": p_n,
                    "person_type": "تفصیلی / طرف حساب",
                })

            # ثبت حساب معین در صورت موجود بودن
            if acc_c and acc_n and not any(a.get("code") == acc_c for a in data["accounts"]):
                data["accounts"].append({
                    "code": acc_c,
                    "name": acc_n,
                    "level": "معین",
                    "parent_code": acc_c[:2] if len(acc_c) > 2 else None,
                    "nature": "",
                })
        return

    # تشخیص برگه اشخاص
    if any(k in s_clean for k in ["شخص", "اشخاص", "طرف", "مشتری", "parties", "customer", "ashkhas", "c_ashkhas", "custtomer", "acccodeindex", "تفصیلی", "تفصیل", "tafsil", "tafsili", "payvast_tafsil"]) or \
       (("نام تفصیلی" in headers_text or "کد تفصیلی" in headers_text or "طرف حساب" in headers_text) and not ("بدهکار" in headers_text and "بستانکار" in headers_text)):
        for r in records:
            name = _find_val(r, ["نام و نام خانوادگی / شرکت", "نام", "نام شخص", "نام طرف حساب", "طرف حساب", "نام تفصیلی", "شرح تفصیلی", "title", "name", "customer_name", "party_name", "accname", "custname", "tafsilname", "tafsiltitle", "tafsil_name"])
            if not name:
                continue
            code = _find_val(r, ["کد", "کد شخص", "کد طرف حساب", "کد تفصیلی", "کد تفصیل", "party_code", "code", "id", "custcode", "indexcode", "tafsilcode", "tafsil_code"])
            data["persons"].append({
                "code": code,
                "name": name,
                "person_type": _find_val(r, ["نوع", "نوع شخص", "گروه", "type"]),
                "national_id": _find_val(r, ["کد ملی", "شناسه ملی", "کد ملی / شناسه ملی", "national_code", "national_id"]),
                "economic_id": _find_val(r, ["کد اقتصادی", "شناسه اقتصادی", "economic_code"]),
                "phone": _find_val(r, ["تلفن", "تلفن ثابت", "phone", "tel"]),
                "mobile": _find_val(r, ["موبایل", "تلفن همراه", "mobile", "cell"]),
                "province": _find_val(r, ["استان", "province"]),
                "city": _find_val(r, ["شهر", "شهرستان", "city"]),
                "address": _find_val(r, ["آدرس", "نشانی", "address"]),
                "postal_code": _find_val(r, ["کد پستی", "postal_code"]),
                "credit_limit": _clean_num(_find_val(r, ["سقف اعتبار", "اعتبار", "credit_limit"])),
                "opening_balance": _clean_num(_find_val(r, ["مانده اول دوره", "مانده", "balance", "opening_balance"])),
            })
        return

    # تشخیص برگه کالاها و خدمات
    if any(k in s_clean for k in ["کالا", "خدمت", "اقلام", "اجناس", "items", "product", "goods", "c_kala", "inv_items"]):
        for r in records:
            name = _find_val(r, ["نام کالا یا خدمت", "نام کالا", "نام", "شرح کالا", "item_name", "name", "title"])
            if not name:
                continue
            code = _find_val(r, ["کد کالا", "کد", "کدینگ", "item_code", "code", "id"])
            data["products"].append({
                "code": code,
                "name": name,
                "type": _find_val(r, ["نوع", "نوع (کالا/خدمت)", "item_type"]),
                "main_unit": _find_val(r, ["واحد اصلی", "واحد", "واحد سنجش", "unit", "main_unit"]),
                "secondary_unit": _find_val(r, ["واحد فرعی", "secondary_unit"]),
                "conversion_factor": _clean_num(_find_val(r, ["ضریب تبدیل", "conversion_factor"])),
                "barcode": _find_val(r, ["بارکد", "بارکد عمومی", "barcode"]),
                "sales_price": _clean_num(_find_val(r, ["قیمت فروش پایه", "قیمت فروش", "نرخ فروش", "sales_price", "price"])),
                "purchase_price": _clean_num(_find_val(r, ["قیمت خرید پایه", "قیمت خرید", "نرخ خرید", "purchase_price", "buy_price"])),
                "category": _find_val(r, ["دسته‌بندی", "گروه کالا", "گروه", "category"]),
                "opening_stock": _clean_num(_find_val(r, ["موجودی اول دوره", "موجودی", "stock", "quantity"])),
            })
        return

    # تشخیص برگه بانک و صندوق
    if any(k in s_clean for k in ["بانک", "صندوق", "تنخواه", "bank", "cash", "treasury", "bankinfo"]):
        for r in records:
            name = _find_val(r, ["نام حساب یا صندوق", "نام", "نام بانک", "عنوان", "name", "title", "acountname", "banksection"])
            if not name:
                continue
            item_type = _find_val(r, ["نوع", "نوع (بانک/صندوق/تنخواه)", "type"])
            is_cash = any(c in (item_type + name) for c in ["صندوق", "cash"])
            if is_cash:
                data["cash_registers"].append({
                    "name": name,
                    "code": _find_val(r, ["کد", "کد صندوق", "code"]),
                    "opening_balance": _clean_num(_find_val(r, ["موجودی اول دوره", "مانده", "balance"])),
                })
            else:
                data["bank_accounts"].append({
                    "name": name,
                    "account_number": _find_val(r, ["شماره حساب", "account_number", "acc_no", "acountno"]),
                    "sheba_number": _find_val(r, ["شماره شبا", "شبا", "sheba", "iban"]),
                    "card_number": _find_val(r, ["شماره کارت", "کارت", "card_number"]),
                    "branch": _find_val(r, ["نام شعبه", "شعبه", "branch", "banksection"]),
                    "opening_balance": _clean_num(_find_val(r, ["موجودی اول دوره", "مانده", "balance"])),
                })
        return

    # تشخیص کدینگ حساب‌ها
    if any(k in s_clean for k in ["کدینگ", "سرفصل", "حسابها", "accounts", "chart_of_accounts", "acccodebase", "koding", "payvast_koding", "کل", "معین"]) or (("کد معین" in headers_text or "نام معین" in headers_text) and not ("بدهکار" in headers_text and "بستانکار" in headers_text)):
        for r in records:
            name = _find_val(r, ["نام حساب", "نام", "عنوان حساب", "account_name", "title", "accname"])
            code = _find_val(r, ["کد حساب", "کد", "account_code", "code", "acccode"])
            if not name or not code:
                continue
            data["accounts"].append({
                "code": code,
                "name": name,
                "level": _find_val(r, ["سطح", "level", "level_name"]),
                "parent_code": _find_val(r, ["کد حساب والد", "کد والد", "والد", "parent_code"]),
                "nature": _find_val(r, ["ماهیت", "ماهیت حساب", "nature"]),
            })
        return

    # تشخیص اسناد حسابداری
    if any(k in s_clean for k in ["سند", "اسناد", "sanad", "voucher", "acc_vouchers", "sanaddeital", "sanadheader"]):
        for r in records:
            doc_code = _find_val(r, ["شماره سند", "شماره", "کد سند", "voucher_no", "doc_no", "sanad_no", "sanadno"])
            if not doc_code:
                continue
            data["documents"].append({
                "code": doc_code,
                "date": _find_val(r, ["تاریخ سند", "تاریخ", "date", "voucher_date", "sanaddate"]),
                "description": _find_val(r, ["شرح سند", "شرح", "description", "header_desc", "shar"]),
                "account_code": _find_val(r, ["کد حساب", "کد معین", "account_code", "acccode"]),
                "account_name": _find_val(r, ["نام حساب", "شرح حساب", "account_name", "accname"]),
                "person_code": _find_val(r, ["کد شخص", "کد تفصیلی", "طرف‌حساب", "party_code"]),
                "person_name": _find_val(r, ["نام شخص", "نام تفصیلی", "party_name"]),
                "debit": _clean_num(_find_val(r, ["بدهکار", "مبلغ بدهکار", "debit", "bed"])),
                "credit": _clean_num(_find_val(r, ["بستانکار", "مبلغ بستانکار", "credit", "bes"])),
                "line_description": _find_val(r, ["شرح ردیف آرتیکل", "شرح آرتیکل", "شرح ردیف", "line_desc", "comment", "discription"]),
            })
        return

    # تشخیص فاکتورها
    if any(k in s_clean for k in ["فاکتور", "صورتحساب", "فروش", "خرید", "factor", "invoice", "sls_invoices"]):
        for r in records:
            inv_code = _find_val(r, ["شماره فاکتور", "شماره", "invoice_no", "factor_no"])
            if not inv_code:
                continue
            data["invoices"].append({
                "code": inv_code,
                "date": _find_val(r, ["تاریخ فاکتور", "تاریخ", "date", "invoice_date"]),
                "type": _find_val(r, ["نوع فاکتور", "نوع", "type", "invoice_type"]),
                "person_code": _find_val(r, ["کد طرف‌حساب", "کد شخص", "party_code"]),
                "person_name": _find_val(r, ["نام طرف‌حساب", "نام شخص", "خریدار/فروشنده", "party_name"]),
                "product_code": _find_val(r, ["کد کالا", "item_code", "product_code"]),
                "product_name": _find_val(r, ["نام کالا", "شرح کالا", "product_name"]),
                "quantity": _clean_num(_find_val(r, ["تعداد", "مقدار", "quantity", "count"])),
                "unit_price": _clean_num(_find_val(r, ["قیمت واحد", "نرخ", "فی", "unit_price", "price"])),
                "discount": _clean_num(_find_val(r, ["تخفیف", "discount"])),
                "tax": _clean_num(_find_val(r, ["مالیات و عوارض", "ارزش افزوده", "مالیات", "tax", "vat"])),
                "description": _find_val(r, ["توضیحات", "شرح", "description"]),
            })
        return

    # تشخیص چک‌ها
    if any(k in s_clean for k in ["چک", "اسناد دریافتنی", "اسناد پرداختنی", "check", "cheque", "chk_receipts"]):
        for r in records:
            chk_num = _find_val(r, ["شماره چک", "شماره", "check_no", "number"])
            if not chk_num:
                continue
            data["checks"].append({
                "number": chk_num,
                "sayad": _find_val(r, ["شناسه صیادی", "صیادی", "sayad", "sayad_no"]),
                "due_date": _find_val(r, ["تاریخ سررسید", "سررسید", "due_date"]),
                "amount": _clean_num(_find_val(r, ["مبلغ چک", "مبلغ", "amount"])),
                "type": _find_val(r, ["نوع چک", "نوع", "check_type", "type"]),
                "status": _find_val(r, ["وضعیت چک", "وضعیت", "status"]),
                "bank_name": _find_val(r, ["نام بانک", "بانک", "bank"]),
                "branch": _find_val(r, ["نام شعبه", "شعبه", "branch"]),
                "person_name": _find_val(r, ["نام طرف حساب", "طرف حساب", "واگذارنده/گیرنده", "party_name"]),
                "description": _find_val(r, ["توضیحات", "شرح", "description"]),
            })
        return



def _extract_tafsil_info_from_text(text: str) -> Tuple[str, str]:
    """استخراج کد و نام تفصیلی از متن هدرهای گروه در دفتر تفصیلی پیوست."""
    text = text.strip()
    code = ""
    name = ""
    # الگوهای منطبق با: کد تفصیلی: 20045 یا تفصیلی: 20045 یا کد تفضیل: 20045
    m = re.search(r'(?:کد\s*(?:تفصیلی|تفضیل|تفضیلی|تفصیل)?|تفصیلی|تفضیل|تفضیلی|حساب\s*(?:تفصیلی|تفضیل|تفضیلی)?)\s*[:=\-]?\s*(\d+)', text)
    if m:
        code = m.group(1)

    m_name = re.search(r'(?:نام|شرح|عنوان)\s*(?:تفصیلی|تفضیل|تفضیلی|طرف\s*حساب)?\s*[:=\-]?\s*([^\d\n\r:=-][^\n\r:=-]+)', text)
    if m_name:
        name = m_name.group(1).strip()
    elif code:
        cleaned = re.sub(r'(?:کد|حساب|نام|شرح|عنوان|طرف\s*حساب)?\s*(?:تفصیلی|تفضیل|تفضیلی|تفصیل)?\s*[:=\-]?\s*' + code, '', text)
        cleaned = re.sub(r'^(?:گزارش|گردش|دفتر|حساب)?\s*(?:تفصیلی|تفضیل|تفضیلی|تفصیل)?', '', cleaned).strip()
        cleaned = re.sub(r'^[ :=\-]+', '', cleaned).strip()
        cleaned = re.sub(r'[ :=\-]+$', '', cleaned).strip()
        if cleaned:
            name = cleaned
    return code, name


def _find_val(row: Dict[str, Any], candidate_keys: List[str]) -> str:
    """پیدا کردن مقدار بر اساس کلیدهای متداول فارسی یا انگلیسی."""
    for cand in candidate_keys:
        cand_lower = cand.strip().lower()
        for k, v in row.items():
            k_lower = str(k).strip().lower()
            if k_lower == cand_lower or cand_lower in k_lower:
                val = _clean_str(v)
                if val:
                    return val
    return ""


def analyze_migration(
    db: Session,
    business_id: int,
    fiscal_year_id: int,
    file_bytes: bytes,
    filename: str,
    source_system: str,
) -> Dict[str, Any]:
    """تحلیل هوشمند فایل بکاپ، مقایسه با رکوردهای موجود و محاسبه دلتا و تکراری‌ها."""
    data = parse_source_file(file_bytes, filename, source_system)

    # 1. بارگذاری اطلاعات موجود در دیتابیس برای این کسب‌وکار
    existing_persons = db.query(Person).filter(Person.business_id == business_id).all()
    existing_person_codes = {str(p.code) for p in existing_persons if p.code is not None}
    existing_person_nationals = {str(p.national_id) for p in existing_persons if p.national_id}
    existing_person_names = {p.alias_name.strip() for p in existing_persons if p.alias_name}

    existing_products = db.query(Product).filter(Product.business_id == business_id).all()
    existing_product_codes = {str(pr.code) for pr in existing_products if pr.code}
    existing_product_names = {pr.name.strip() for pr in existing_products if pr.name}

    existing_banks = db.query(BankAccount).filter(BankAccount.business_id == business_id).all()
    existing_bank_names = {b.name.strip() for b in existing_banks}
    existing_bank_accs = {str(b.account_number).strip() for b in existing_banks if b.account_number}

    existing_cash = db.query(CashRegister).filter(CashRegister.business_id == business_id).all()
    existing_cash_names = {c.name.strip() for c in existing_cash}

    existing_docs = (
        db.query(Document.code)
        .filter(Document.business_id == business_id, Document.fiscal_year_id == fiscal_year_id)
        .all()
    )
    existing_doc_codes = {str(d[0]) for d in existing_docs if d[0]}

    existing_checks = db.query(Check).filter(Check.business_id == business_id).all()
    existing_check_sayads = {str(c.sayad_code) for c in existing_checks if getattr(c, "sayad_code", None)}
    existing_check_nums = {str(c.check_number) for c in existing_checks if getattr(c, "check_number", None)}

    existing_accounts = db.query(Account).filter(or_(Account.business_id == business_id, Account.business_id.is_(None))).all()
    existing_acc_codes = {str(a.code).strip() for a in existing_accounts if a.code}
    existing_acc_names = {a.name.strip() for a in existing_accounts if a.name}

    # 2. گروه‌بندی اسناد بر اساس شماره سند
    file_doc_groups: Dict[str, List[Dict[str, Any]]] = {}
    for d_line in data["documents"]:
        c = d_line["code"]
        file_doc_groups.setdefault(c, []).append(d_line)

    # 3. گروه‌بندی فاکتورها بر اساس شماره فاکتور
    file_inv_groups: Dict[str, List[Dict[str, Any]]] = {}
    for i_line in data["invoices"]:
        c = i_line["code"]
        file_inv_groups.setdefault(c, []).append(i_line)

    # 4. محاسبه مقادیر موجود و جدید
    # اشخاص
    total_persons = len(data["persons"])
    existing_persons_count = 0
    new_persons_count = 0
    for p in data["persons"]:
        is_exist = (
            (p.get("code") and p["code"] in existing_person_codes) or
            (p.get("national_id") and p["national_id"] in existing_person_nationals) or
            (p.get("name") and p["name"].strip() in existing_person_names)
        )
        if is_exist:
            existing_persons_count += 1
        else:
            new_persons_count += 1

    # کالاها
    total_products = len(data["products"])
    existing_products_count = 0
    new_products_count = 0
    for pr in data["products"]:
        is_exist = (
            (pr.get("code") and pr["code"] in existing_product_codes) or
            (pr.get("name") and pr["name"].strip() in existing_product_names)
        )
        if is_exist:
            existing_products_count += 1
        else:
            new_products_count += 1

    # بانک و صندوق
    total_banks = len(data["bank_accounts"]) + len(data["cash_registers"])
    existing_banks_count = sum(
        1 for b in data["bank_accounts"]
        if b.get("name").strip() in existing_bank_names or (b.get("account_number") and b["account_number"] in existing_bank_accs)
    ) + sum(1 for c in data["cash_registers"] if c.get("name").strip() in existing_cash_names)
    new_banks_count = total_banks - existing_banks_count

    # اسناد حسابداری
    total_docs = len(file_doc_groups)
    existing_docs_count = sum(1 for c in file_doc_groups.keys() if str(c) in existing_doc_codes)
    new_docs_count = total_docs - existing_docs_count

    # فاکتورها
    total_invoices = len(file_inv_groups)
    existing_invoices_count = sum(1 for c in file_inv_groups.keys() if str(c) in existing_doc_codes)
    new_invoices_count = total_invoices - existing_invoices_count

    # چک‌ها
    total_checks = len(data["checks"])
    existing_checks_count = sum(
        1 for ch in data["checks"]
        if (ch.get("sayad") and ch["sayad"] in existing_check_sayads) or
           (ch.get("number") and ch["number"] in existing_check_nums)
    )
    new_checks_count = total_checks - existing_checks_count

    # سرفصل‌ها و کدینگ حساب‌ها
    total_accounts = len(data["accounts"])
    existing_accounts_count = sum(
        1 for a in data["accounts"]
        if (a.get("code") and str(a["code"]).strip() in existing_acc_codes) or
           (a.get("name") and a["name"].strip() in existing_acc_names)
    )
    new_accounts_count = total_accounts - existing_accounts_count

    warnings = []
    # بررسی تراز اسناد
    for code, lines in file_doc_groups.items():
        sum_deb = sum(l.get("debit", Decimal("0")) for l in lines)
        sum_crd = sum(l.get("credit", Decimal("0")) for l in lines)
        if abs(sum_deb - sum_crd) > Decimal("0.01"):
            warnings.append(f"سند شماره {code} تراز نیست (جمع بدهکار: {sum_deb:,.0f}، جمع بستانکار: {sum_crd:,.0f})")

    file_hash = hashlib.sha256(file_bytes).hexdigest()

    summary = {
        "file_name": filename,
        "file_checksum": file_hash,
        "file_size": len(file_bytes),
        "source_system": source_system,
        "entities": {
            "persons": {
                "title": "اشخاص و مشتریان",
                "total": total_persons,
                "existing": existing_persons_count,
                "new": new_persons_count,
            },
            "products": {
                "title": "کالاها و خدمات",
                "total": total_products,
                "existing": existing_products_count,
                "new": new_products_count,
            },
            "banks_and_cash": {
                "title": "بانک‌ها و صندوق‌ها",
                "total": total_banks,
                "existing": existing_banks_count,
                "new": new_banks_count,
            },
            "documents": {
                "title": "اسناد حسابداری",
                "total": total_docs,
                "existing": existing_docs_count,
                "new": new_docs_count,
                "total_lines": len(data["documents"]),
            },
            "invoices": {
                "title": "فاکتورهای خرید و فروش",
                "total": total_invoices,
                "existing": existing_invoices_count,
                "new": new_invoices_count,
                "total_items": len(data["invoices"]),
            },
            "checks": {
                "title": "چک‌ها و اسناد تجاری",
                "total": total_checks,
                "existing": existing_checks_count,
                "new": new_checks_count,
            },
            "accounts": {
                "title": "سرفصل‌ها و کدینگ حساب‌ها",
                "total": total_accounts,
                "existing": existing_accounts_count,
                "new": new_accounts_count,
            },
        },
        "total_records_in_file": (
            total_persons + total_products + total_banks + total_docs + total_invoices + total_checks + total_accounts
        ),
        "total_new_records_to_import": (
            new_persons_count + new_products_count + new_banks_count + new_docs_count + new_invoices_count + new_checks_count + new_accounts_count
        ),
        "total_existing_records_to_skip": (
            existing_persons_count + existing_products_count + existing_banks_count + existing_docs_count + existing_invoices_count + existing_checks_count + existing_accounts_count
        ),
        "warnings": warnings[:10],
    }
    return summary


def execute_migration(
    db: Session,
    user_id: int,
    business_id: int,
    fiscal_year_id: int,
    file_bytes: bytes,
    filename: str,
    source_system: str,
    is_incremental: bool = True,
    auto_create_opening_balance: bool = False,
) -> Dict[str, Any]:
    """اجرای عملیات استقرار و مهاجرت اطلاعات با پشتیبانی از حالت افزایشی و عدم تکرار داده‌ها."""
    data = parse_source_file(file_bytes, filename, source_system)
    file_hash = hashlib.sha256(file_bytes).hexdigest()

    # اطمینان از وجود سال مالی و ارز
    fy = db.get(FiscalYear, fiscal_year_id)
    if not fy or fy.business_id != business_id:
        raise ApiError("INVALID_FISCAL_YEAR", "سال مالی انتخاب شده معتبر نیست", http_status=400)

    # اطمینان از شناسه کاربر معتبر
    valid_user = db.get(User, user_id) if user_id else None
    if not valid_user:
        first_user = db.query(User).first()
        user_id = first_user.id if first_user else user_id

    # ارز پیش‌فرض
    cur = db.query(Currency).first()
    currency_id = cur.id if cur else 1

    stats = {
        "persons_added": 0,
        "persons_skipped": 0,
        "products_added": 0,
        "products_skipped": 0,
        "banks_added": 0,
        "banks_skipped": 0,
        "documents_added": 0,
        "documents_skipped": 0,
        "invoices_added": 0,
        "invoices_skipped": 0,
        "checks_added": 0,
        "checks_skipped": 0,
    }

    try:
        # نقشه اشخاص موجود
        person_map: Dict[str, int] = {}
        for p in db.query(Person).filter(Person.business_id == business_id).all():
            if p.code is not None:
                person_map[f"code:{p.code}"] = p.id
            if p.national_id:
                person_map[f"nat:{p.national_id}"] = p.id
            if p.alias_name:
                person_map[f"name:{p.alias_name.strip()}"] = p.id

        # 1. پردازش اشخاص
        for p_data in data["persons"]:
            code_str = p_data.get("code") or ""
            nat_id = p_data.get("national_id") or ""
            name = (p_data.get("name") or "").strip()
            if not name:
                continue

            existing_id = (
                person_map.get(f"code:{code_str}") or
                person_map.get(f"nat:{nat_id}") or
                person_map.get(f"name:{name}")
            )

            if existing_id and is_incremental:
                stats["persons_skipped"] += 1
                continue

            # ایجاد شخص جدید
            p_code_int = None
            try:
                p_code_int = int(code_str) if code_str else None
            except Exception:
                pass

            p_type_val = p_data.get("person_type") or "مشتری"
            new_p = Person(
                business_id=business_id,
                code=p_code_int,
                alias_name=name,
                person_types=json.dumps([p_type_val], ensure_ascii=False),
                national_id=nat_id or None,
                economic_id=p_data.get("economic_id") or None,
                phone=p_data.get("phone") or None,
                mobile=p_data.get("mobile") or None,
                province=p_data.get("province") or None,
                city=p_data.get("city") or None,
                address=p_data.get("address") or None,
                postal_code=p_data.get("postal_code") or None,
                credit_limit=p_data.get("credit_limit") or None,
            )
            db.add(new_p)
            db.flush()
            stats["persons_added"] += 1

            if new_p.code:
                person_map[f"code:{new_p.code}"] = new_p.id
            if new_p.national_id:
                person_map[f"nat:{new_p.national_id}"] = new_p.id
            person_map[f"name:{name}"] = new_p.id

        # 2. پردازش کالاها
        product_map: Dict[str, int] = {}
        for pr in db.query(Product).filter(Product.business_id == business_id).all():
            if pr.code:
                product_map[f"code:{pr.code}"] = pr.id
            if pr.name:
                product_map[f"name:{pr.name.strip()}"] = pr.id

        for pr_data in data["products"]:
            pr_code = pr_data.get("code") or ""
            pr_name = (pr_data.get("name") or "").strip()
            if not pr_name:
                continue

            existing_id = product_map.get(f"code:{pr_code}") or product_map.get(f"name:{pr_name}")
            if existing_id and is_incremental:
                stats["products_skipped"] += 1
                continue

            item_type = ProductItemType.SERVICE if "خدمت" in (pr_data.get("type") or "") else ProductItemType.PRODUCT
            new_pr = Product(
                business_id=business_id,
                code=pr_code or str(int(datetime.utcnow().timestamp()) % 1000000),
                name=pr_name,
                item_type=item_type,
                main_unit=pr_data.get("main_unit") or "عدد",
                secondary_unit=pr_data.get("secondary_unit") or None,
                unit_conversion_factor=pr_data.get("conversion_factor") or None,
                general_barcodes=pr_data.get("barcode") or None,
                base_sales_price=pr_data.get("sales_price") or None,
                base_purchase_price=pr_data.get("purchase_price") or None,
            )
            db.add(new_pr)
            db.flush()
            stats["products_added"] += 1
            product_map[f"code:{new_pr.code}"] = new_pr.id
            product_map[f"name:{pr_name}"] = new_pr.id

        # 3. بانک‌ها و صندوق‌ها و تنخواه‌گردان
        bank_map: Dict[str, int] = {}
        for b in db.query(BankAccount).filter(BankAccount.business_id == business_id).all():
            bank_map[b.name.strip()] = b.id
            if b.code:
                bank_map[f"code:{b.code.strip()}"] = b.id
                bank_map[b.code.strip()] = b.id
            if b.account_number:
                bank_map[b.account_number.strip()] = b.id

        for b_data in data["bank_accounts"]:
            b_name = (b_data.get("name") or "").strip()
            if not b_name:
                continue
            acc_no = (b_data.get("account_number") or "").strip()
            b_code = (b_data.get("code") or "").strip()
            existing_id = (
                bank_map.get(f"code:{b_code}") or
                bank_map.get(b_name) or
                (bank_map.get(acc_no) if acc_no else None)
            )
            if existing_id and is_incremental:
                stats["banks_skipped"] += 1
                continue

            new_b = BankAccount(
                business_id=business_id,
                code=b_code or None,
                name=b_name,
                account_number=acc_no or None,
                sheba_number=b_data.get("sheba_number") or None,
                card_number=b_data.get("card_number") or None,
                branch=b_data.get("branch") or None,
                currency_id=currency_id,
            )
            db.add(new_b)
            db.flush()
            stats["banks_added"] += 1
            bank_map[b_name] = new_b.id
            if new_b.code:
                bank_map[f"code:{new_b.code}"] = new_b.id
                bank_map[new_b.code] = new_b.id
            if acc_no:
                bank_map[acc_no] = new_b.id

        # صندوق‌ها
        cash_map: Dict[str, int] = {}
        for c in db.query(CashRegister).filter(CashRegister.business_id == business_id).all():
            cash_map[c.name.strip()] = c.id
            if c.code:
                cash_map[f"code:{c.code.strip()}"] = c.id
                cash_map[c.code.strip()] = c.id

        for c_data in data["cash_registers"]:
            c_name = (c_data.get("name") or "").strip()
            if not c_name:
                continue
            if c_name in cash_map and is_incremental:
                stats["banks_skipped"] += 1
                continue

            new_c = CashRegister(
                business_id=business_id,
                name=c_name,
                currency_id=currency_id,
            )
            db.add(new_c)
            db.flush()
            stats["banks_added"] += 1
            cash_map[c_name] = new_c.id

        # تنخواه‌گردان‌ها
        petty_cash_map: Dict[str, int] = {}
        for pc in db.query(PettyCash).filter(PettyCash.business_id == business_id).all():
            petty_cash_map[pc.name.strip()] = pc.id
            if pc.code:
                petty_cash_map[f"code:{pc.code.strip()}"] = pc.id
                petty_cash_map[pc.code.strip()] = pc.id

        for pc_data in data.get("petty_cash", []):
            pc_name = (pc_data.get("name") or "").strip()
            if not pc_name:
                continue
            pc_code = (pc_data.get("code") or "").strip()
            if (pc_name in petty_cash_map or (pc_code and pc_code in petty_cash_map)) and is_incremental:
                stats["banks_skipped"] += 1
                continue
            new_pc = PettyCash(
                business_id=business_id,
                name=pc_name,
                code=pc_code or None,
                currency_id=currency_id,
            )
            db.add(new_pc)
            db.flush()
            stats["banks_added"] += 1
            petty_cash_map[pc_name] = new_pc.id
            if pc_code:
                petty_cash_map[pc_code] = new_pc.id

        # 4. اسناد حسابداری
        existing_doc_codes = {
            str(d[0]) for d in db.query(Document.code).filter(
                Document.business_id == business_id, Document.fiscal_year_id == fiscal_year_id
            ).all() if d[0]
        }

        # نقشه کدینگ حساب‌ها
        account_map: Dict[str, int] = {}
        for acc in db.query(Account).filter(or_(Account.business_id == business_id, Account.business_id.is_(None))).all():
            if acc.code:
                account_map[acc.code.strip()] = acc.id
            if acc.name:
                account_map[acc.name.strip()] = acc.id

        for a_data in data.get("accounts", []):
            a_code = (a_data.get("code") or "").strip()
            a_name = (a_data.get("name") or "").strip()
            if not a_name or not a_code:
                continue
            if a_code in account_map or a_name in account_map:
                if is_incremental:
                    stats.setdefault("accounts_skipped", 0)
                    stats["accounts_skipped"] += 1
                continue
            acc_type = a_data.get("account_type") or a_data.get("level") or "accounting_document"
            new_acc = Account(
                business_id=business_id,
                code=a_code,
                name=a_name,
                account_type=acc_type,
            )
            db.add(new_acc)
            try:
                db.flush()
                account_map[a_code] = new_acc.id
                account_map[a_name] = new_acc.id
                stats.setdefault("accounts_added", 0)
                stats["accounts_added"] += 1
            except Exception:
                db.rollback()

        file_doc_groups: Dict[str, List[Dict[str, Any]]] = {}
        for d_line in data["documents"]:
            file_doc_groups.setdefault(d_line["code"], []).append(d_line)

        for code_str, lines in file_doc_groups.items():
            if str(code_str) in existing_doc_codes:
                if is_incremental:
                    stats["documents_skipped"] += 1
                    continue
                else:
                    suffix = 1
                    orig_code = str(code_str)
                    while f"{orig_code}-{suffix}" in existing_doc_codes:
                        suffix += 1
                    code_str = f"{orig_code}-{suffix}"

            first_line = lines[0]
            doc_date = _parse_persian_or_gregorian_date(first_line.get("date"))
            desc = first_line.get("description") or f"سند حسابداری شماره {code_str}"

            raw_doc_type = (first_line.get("type") or "").strip()
            if not raw_doc_type or raw_doc_type == "manual":
                if str(code_str).startswith("EXP-"):
                    raw_doc_type = "expense"
                elif str(code_str).startswith("INC-"):
                    raw_doc_type = "income"
                else:
                    raw_doc_type = "manual"

            new_doc = Document(
                business_id=business_id,
                fiscal_year_id=fiscal_year_id,
                currency_id=currency_id,
                created_by_user_id=user_id,
                code=str(code_str),
                document_date=doc_date,
                document_type=raw_doc_type,
                description=desc,
                registered_at=utc_now_aware(),
            )
            db.add(new_doc)
            db.flush()

            for line in lines:
                deb = line.get("debit", Decimal("0"))
                crd = line.get("credit", Decimal("0"))
                acc_code = (line.get("account_code") or "").strip()
                full_acc_code = (line.get("full_account_code") or "").strip()
                acc_name = (line.get("account_name") or "").strip()

                p_code = (line.get("person_code") or "").strip()
                p_name = (line.get("person_name") or "").strip()
                p_id = person_map.get(f"code:{p_code}") or person_map.get(f"name:{p_name}")

                b_code = (line.get("bank_code") or "").strip()
                b_name = (line.get("bank_name") or "").strip()
                b_id = (
                    bank_map.get(f"code:{b_code}") or
                    bank_map.get(b_name) or
                    (bank_map.get(b_code) if b_code else None)
                )

                c_code = (line.get("cash_code") or "").strip()
                c_name = (line.get("cash_name") or "").strip()
                c_id = None
                petty_id = None
                if c_name or c_code:
                    if "تنخواه" in c_name:
                        petty_id = (
                            petty_cash_map.get(c_name) or
                            petty_cash_map.get(f"code:{c_code}") or
                            petty_cash_map.get(c_code)
                        )
                    else:
                        c_id = (
                            cash_map.get(c_name) or
                            cash_map.get(f"code:{c_code}") or
                            cash_map.get(c_code)
                        )

                # تعیین حساب کل/معین/تفصیل
                acc_id = (
                    account_map.get(full_acc_code) or
                    account_map.get(acc_code) or
                    account_map.get(acc_name)
                )
                if not acc_id and b_id:
                    acc_id = account_map.get("0110100005") or account_map.get("10203") or account_map.get("1001")
                if not acc_id and petty_id:
                    acc_id = account_map.get("0110100003") or account_map.get("10201")

                d_line_obj = DocumentLine(
                    document_id=new_doc.id,
                    account_id=acc_id,
                    person_id=p_id,
                    bank_account_id=b_id,
                    cash_register_id=c_id,
                    petty_cash_id=petty_id,
                    debit=deb,
                    credit=crd,
                    description=line.get("line_description") or desc,
                )
                db.add(d_line_obj)

            stats["documents_added"] += 1
            existing_doc_codes.add(str(code_str))

        # 5. فاکتورها
        file_inv_groups: Dict[str, List[Dict[str, Any]]] = {}
        for i_line in data["invoices"]:
            file_inv_groups.setdefault(i_line["code"], []).append(i_line)

        for inv_code, items in file_inv_groups.items():
            if str(inv_code) in existing_doc_codes:
                if is_incremental:
                    stats["invoices_skipped"] += 1
                    continue
                else:
                    suffix = 1
                    orig_code = str(inv_code)
                    while f"{orig_code}-{suffix}" in existing_doc_codes:
                        suffix += 1
                    inv_code = f"{orig_code}-{suffix}"

            first_item = items[0]
            inv_date = _parse_persian_or_gregorian_date(first_item.get("date"))
            inv_type_raw = (first_item.get("type") or "فروش").strip()

            doc_type = "invoice_sales"
            if "خرید" in inv_type_raw and "برگشت" not in inv_type_raw:
                doc_type = "invoice_purchase"
            elif "برگشت" in inv_type_raw and "فروش" in inv_type_raw:
                doc_type = "invoice_sales_return"
            elif "برگشت" in inv_type_raw and "خرید" in inv_type_raw:
                doc_type = "invoice_purchase_return"

            p_code = (first_item.get("person_code") or "").strip()
            p_name = (first_item.get("person_name") or "").strip()
            p_id = person_map.get(f"code:{p_code}") or person_map.get(f"name:{p_name}")

            inv_doc = Document(
                business_id=business_id,
                fiscal_year_id=fiscal_year_id,
                currency_id=currency_id,
                created_by_user_id=user_id,
                code=str(inv_code),
                document_date=inv_date,
                document_type=doc_type,
                description=first_item.get("description") or f"فاکتور شماره {inv_code}",
                registered_at=utc_now_aware(),
            )
            db.add(inv_doc)
            db.flush()

            for item in items:
                pr_code = (item.get("product_code") or "").strip()
                pr_name = (item.get("product_name") or "").strip()
                pr_id = product_map.get(f"code:{pr_code}") or product_map.get(f"name:{pr_name}")
                qty = item.get("quantity") or Decimal("1")
                price = item.get("unit_price") or Decimal("0")
                total_line = (qty * price) - item.get("discount", Decimal("0")) + item.get("tax", Decimal("0"))

                inv_line = InvoiceItemLine(
                    document_id=inv_doc.id,
                    product_id=pr_id or 1,
                    quantity=qty,
                    description=item.get("description") or pr_name,
                )
                db.add(inv_line)

                # ردیف آرتیکل حسابداری فاکتور
                deb = total_line if "sales" in doc_type else Decimal("0")
                crd = Decimal("0") if "sales" in doc_type else total_line
                db.add(DocumentLine(
                    document_id=inv_doc.id,
                    person_id=p_id,
                    product_id=pr_id,
                    quantity=qty,
                    debit=deb,
                    credit=crd,
                    description=f"{pr_name} (تعداد {qty})",
                ))

            stats["invoices_added"] += 1
            existing_doc_codes.add(str(inv_code))

        # 6. چک‌ها
        for chk in data["checks"]:
            sayad = chk.get("sayad") or ""
            num = chk.get("number") or ""
            if not num and not sayad:
                continue

            query = db.query(Check).filter(Check.business_id == business_id)
            if sayad:
                query = query.filter(Check.sayad_code == sayad)
            else:
                query = query.filter(Check.check_number == num)

            if query.first() and is_incremental:
                stats["checks_skipped"] += 1
                continue

            due_d = _parse_persian_or_gregorian_date(chk.get("due_date"))
            issue_d = _parse_persian_or_gregorian_date(chk.get("issue_date")) or due_d or utc_now_aware()
            chk_type_str = chk.get("type") or ""
            c_type = CheckType.TRANSFERRED if "پرداخت" in chk_type_str else CheckType.RECEIVED

            new_chk = Check(
                business_id=business_id,
                check_number=num,
                sayad_code=sayad or None,
                issue_date=issue_d,
                due_date=due_d or issue_d,
                amount=chk.get("amount") or Decimal("0"),
                currency_id=currency_id,
                type=c_type,
                status=CheckStatus.RECEIVED_ON_HAND if c_type == CheckType.RECEIVED else CheckStatus.TRANSFERRED_ISSUED,
                bank_name=chk.get("bank_name") or None,
                branch_name=chk.get("branch") or None,
            )
            db.add(new_chk)
            stats["checks_added"] += 1

        # 7. ثبت لاگ مهاجرت
        migration_log = BusinessMigrationLog(
            business_id=business_id,
            user_id=user_id,
            source_system=source_system,
            file_name=filename,
            file_checksum=file_hash,
            status="completed",
            is_incremental=is_incremental,
            stats=stats,
        )
        db.add(migration_log)
        db.commit()

        return {
            "success": True,
            "message": "استقرار اطلاعات با موفقیت انجام شد",
            "stats": stats,
            "file_name": filename,
            "source_system": source_system,
        }
    except Exception as e:
        db.rollback()
        logger.exception(f"Migration failed: {e}")
        # ثبت لاگ خطا
        try:
            err_log = BusinessMigrationLog(
                business_id=business_id,
                user_id=user_id,
                source_system=source_system,
                file_name=filename,
                file_checksum=file_hash,
                status="failed",
                is_incremental=is_incremental,
                error_message=str(e),
            )
            db.add(err_log)
            db.commit()
        except Exception:
            pass
        raise ApiError("MIGRATION_EXECUTION_FAILED", f"خطا در اجرای استقرار اطلاعات: {str(e)}", http_status=500)
