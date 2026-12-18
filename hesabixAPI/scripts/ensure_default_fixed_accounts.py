"""
اطمینان از وجود حساب‌های ثابت سراسری (business_id IS NULL) مورد نیاز فاکتورها.

برخی کسب‌وکارها چارت اختصاصی (مثل چارت واردشده از هلو) دارند و حساب‌های ثابت
سراسری با کدهای پیش‌فرض سیستم (50001، 50002، ...) در دیتابیس ساخته نشده‌اند.
سرویس فاکتور برای صدور سند حسابداری فاکتور قطعی این حساب‌ها را با
`_get_fixed_account_by_code` از روی کد و business_id=NULL پیدا می‌کند؛ نبود آن‌ها
باعث خطای ACCOUNT_NOT_FOUND می‌شود.

اجرا:
    python scripts/ensure_default_fixed_accounts.py
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import create_engine, text  # noqa: E402
from app.core.settings import get_settings  # noqa: E402


DEFAULT_FIXED_ACCOUNTS: list[tuple[str, str, str]] = [
    # code, name, account_type
    ("10102", "موجودی کالا", "asset"),
    ("10104", "مالیات بر ارزش افزوده ورودی", "asset"),
    ("10106", "موجودی کالای در جریان ساخت", "asset"),
    ("10107", "GRNI - کالای دریافت‌شده تحویل‌نشده", "liability"),
    ("10405", "سود تحقق‌نیافته فروش اقساطی", "asset"),
    ("20101", "مالیات بر ارزش افزوده خروجی", "liability"),
    ("40001", "بهای تمام‌شده کالای فروخته‌شده", "expense"),
    ("40003", "تخفیفات خرید", "expense"),
    ("50001", "درآمد فروش کالا و خدمات", "income"),
    ("50002", "برگشت از فروش", "income"),
    ("50003", "تخفیفات فروش", "income"),
    ("60205", "درآمد مالی تسهیلات اقساطی", "income"),
    ("70406", "هزینه ملزومات مصرفی", "expense"),
    ("70407", "هزینه کسری و ضایعات کالا", "expense"),
    ("70408", "هزینه سربار تولید", "expense"),
    # حساب‌های مورد نیاز بستن سال مالی
    ("20302", "مالیات بر درآمد پرداختنی", "liability"),
    ("30106", "سود (زیان) انباشته", "equity"),
    ("50101", "هزینه مالیات بر درآمد", "expense"),
    ("80301", "خلاصه سود و زیان", "equity"),
]


def main() -> int:
    settings = get_settings()
    engine = create_engine(settings.postgresql_dsn)
    inserted = 0
    with engine.begin() as conn:
        for code, name, account_type in DEFAULT_FIXED_ACCOUNTS:
            exists = conn.execute(
                text(
                    "SELECT id FROM accounts WHERE business_id IS NULL AND code = :code LIMIT 1"
                ),
                {"code": code},
            ).first()
            if exists:
                continue
            conn.execute(
                text(
                    "INSERT INTO accounts (name, business_id, account_type, code, created_at, updated_at) "
                    "VALUES (:name, NULL, :account_type, :code, now(), now())"
                ),
                {"name": name, "account_type": account_type, "code": code},
            )
            inserted += 1
            print(f"inserted {code} - {name}")
    print(f"done. inserted={inserted}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
