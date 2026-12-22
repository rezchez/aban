from __future__ import annotations

from datetime import date

from app.services.general_ledger_electronic_export_service import (
    ELECTRONIC_GENERAL_LEDGER_HEADERS,
    build_electronic_general_ledger_csv_bytes,
    build_electronic_general_ledger_excel_bytes,
    build_electronic_general_ledger_rows,
    item_to_electronic_general_ledger_row,
)
from app.services.journal_ledger_service import _find_detail_account


def _accounts_map() -> dict:
    return {
        1: {"id": 1, "code": "11", "name": "موجودی نقد", "parent_id": None},
        2: {"id": 2, "code": "1101", "name": "صندوق", "parent_id": 1},
        3: {"id": 3, "code": "110101", "name": "صندوق مرکزی", "parent_id": 2},
        4: {"id": 4, "code": "41", "name": "فروش", "parent_id": None},
    }


def test_find_detail_account_below_subsidiary():
    accounts = _accounts_map()
    subsidiary = accounts[2]
    detail = _find_detail_account(3, accounts, subsidiary)
    assert detail is not None
    assert detail["code"] == "110101"
    assert detail["name"] == "صندوق مرکزی"


def test_find_detail_account_none_at_subsidiary_level():
    accounts = _accounts_map()
    subsidiary = accounts[2]
    assert _find_detail_account(2, accounts, subsidiary) is None


def test_find_detail_account_none_at_general_level():
    accounts = _accounts_map()
    subsidiary = accounts[2]
    assert _find_detail_account(1, accounts, subsidiary) is None


def test_general_ledger_headers_match_tax_template():
    assert len(ELECTRONIC_GENERAL_LEDGER_HEADERS) == 9
    assert ELECTRONIC_GENERAL_LEDGER_HEADERS[-1] == "تاریخ گردش"
    assert ELECTRONIC_GENERAL_LEDGER_HEADERS[6] == "گردش بدهکار (ریال)"


def test_item_to_electronic_general_ledger_row_with_detail():
    row = item_to_electronic_general_ledger_row(
        {
            "document_date": date(2024, 3, 20),
            "general_account_code": "11",
            "general_account_name": "موجودی نقد",
            "subsidiary_account_code": "1101",
            "subsidiary_account_name": "صندوق",
            "detail_account_code": "110101",
            "detail_account_name": "صندوق مرکزی",
            "debit_amount": 500000,
            "credit_amount": 0,
        }
    )
    assert row[0] == "11"
    assert row[4] == "110101"
    assert row[6] == 500000
    assert row[7] is None
    assert row[8] == "1403/01/01"


def test_item_to_electronic_general_ledger_row_credit_only():
    row = item_to_electronic_general_ledger_row(
        {
            "document_date": date(2024, 3, 20),
            "general_account_code": "41",
            "general_account_name": "فروش",
            "subsidiary_account_code": "",
            "subsidiary_account_name": "",
            "detail_account_code": "",
            "detail_account_name": "",
            "debit_amount": 0,
            "credit_amount": 1200000,
        }
    )
    assert row[6] is None
    assert row[7] == 1200000


def test_build_electronic_general_ledger_rows_skips_zero_lines():
    rows = build_electronic_general_ledger_rows(
        [
            {
                "document_date": date(2024, 3, 20),
                "general_account_code": "11",
                "general_account_name": "موجودی نقد",
                "debit_amount": 0,
                "credit_amount": 0,
            }
        ]
    )
    assert rows == []


def test_build_electronic_general_ledger_rows_splits_two_sided_line():
    rows = build_electronic_general_ledger_rows(
        [
            {
                "document_date": date(2024, 3, 20),
                "general_account_code": "11",
                "general_account_name": "موجودی نقد",
                "subsidiary_account_code": "1101",
                "subsidiary_account_name": "صندوق",
                "debit_amount": 1000,
                "credit_amount": 400,
            }
        ],
        mode="detailed",
    )
    assert len(rows) == 2
    assert rows[0][6] == 1000 and rows[0][7] is None
    assert rows[1][6] is None and rows[1][7] == 400


def test_build_electronic_general_ledger_rows_daily_aggregated():
    rows = build_electronic_general_ledger_rows(
        [
            {
                "document_date": date(2024, 3, 20),
                "general_account_code": "11",
                "general_account_name": "موجودی نقد",
                "debit_amount": 1000,
                "credit_amount": 0,
            },
            {
                "document_date": date(2024, 3, 20),
                "general_account_code": "11",
                "general_account_name": "موجودی نقد",
                "debit_amount": 500,
                "credit_amount": 200,
            },
        ],
        mode="daily_aggregated",
    )
    assert len(rows) == 2
    assert rows[0][6] == 1500 and rows[0][7] is None
    assert rows[1][6] is None and rows[1][7] == 200


def test_build_excel_and_csv_outputs():
    items = [
        {
            "document_date": date(2024, 3, 20),
            "general_account_code": "11",
            "general_account_name": "موجودی نقد",
            "subsidiary_account_code": "1101",
            "subsidiary_account_name": "صندوق",
            "detail_account_code": "110101",
            "detail_account_name": "صندوق مرکزی",
            "debit_amount": 1000,
            "credit_amount": 0,
        }
    ]
    rows = build_electronic_general_ledger_rows(items)
    xlsx = build_electronic_general_ledger_excel_bytes(rows)
    csv = build_electronic_general_ledger_csv_bytes(rows)
    assert xlsx[:2] == b"PK"
    assert csv.startswith(b"\xef\xbb\xbf")
    assert "گردش بدهکار (ریال)" in csv.decode("utf-8-sig")
    assert "تاریخ گردش" in csv.decode("utf-8-sig")


def test_validate_electronic_gl_includes_foreign_currency_in_base_rial():
    from decimal import Decimal
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from adapters.db.models.account import Account
    from adapters.db.models.business import Business, BusinessField, BusinessType
    from adapters.db.models.currency import Currency
    from adapters.db.models.document import Document
    from adapters.db.models.document_line import DocumentLine
    from adapters.db.models.fiscal_year import FiscalYear
    from adapters.db.models.user import User
    from adapters.db.session import Base
    from app.services.general_ledger_electronic_export_service import validate_electronic_general_ledger

    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(
        engine,
        tables=[
            User.__table__,
            Currency.__table__,
            Business.__table__,
            FiscalYear.__table__,
            Account.__table__,
            Document.__table__,
            DocumentLine.__table__,
        ],
    )
    db = sessionmaker(bind=engine)()
    try:
        db.add(User(id=1, email="e@example.com", password_hash="x", referral_code="EREF1", is_active=True))
        db.add_all([
            Currency(id=1, code="IRR", name="ریال", title="ریال", symbol="ریال", decimal_places=0),
            Currency(id=2, code="USD", name="دلار", title="دلار", symbol="$", decimal_places=2),
        ])
        db.add(
            Business(
                id=1,
                name="تست ارزی",
                business_type=BusinessType.COMPANY,
                business_field=BusinessField.SERVICE,
                owner_id=1,
                default_currency_id=1,
            )
        )
        db.add(FiscalYear(id=1, business_id=1, title="1405", start_date=date(2026, 3, 21), end_date=date(2027, 3, 20), is_last=True))
        db.add_all([
            Account(id=1, business_id=1, code="1", name="دارایی", account_type="asset"),
            Account(id=2, business_id=1, code="11", name="نقد", account_type="asset", parent_id=1),
            Account(id=3, business_id=1, code="4", name="درآمد", account_type="revenue"),
            Account(id=4, business_id=1, code="41", name="فروش", account_type="revenue", parent_id=3),
        ])
        db.add(
            Document(
                id=1,
                code="1",
                business_id=1,
                fiscal_year_id=1,
                currency_id=2,  # USD document!
                created_by_user_id=1,
                document_date=date(2026, 3, 25),
                document_type="invoice_sales",
                is_proforma=False,
                description="فروش ارزی",
            )
        )
        db.flush()
        db.add_all([
            DocumentLine(document_id=1, account_id=2, debit=Decimal("10.00"), credit=Decimal("0"), debit_base=Decimal("500000"), credit_base=Decimal("0")),
            DocumentLine(document_id=1, account_id=4, debit=Decimal("0"), credit=Decimal("10.00"), debit_base=Decimal("0"), credit_base=Decimal("500000")),
        ])
        db.commit()

        preview = validate_electronic_general_ledger(
            db,
            business_id=1,
            fiscal_year_id=1,
            currency_id=1,  # Even when caller passes IRR explicitly!
            date_from="2026-03-21",
            date_to="2026-03-31",
            mode="detailed",
        )
        assert preview["ready_to_export"] is True
        assert preview["used_base_conversion"] is True
        assert preview["non_rial_doc_count"] == 1
        assert preview["total_debit"] == 500000.0
        assert preview["total_credit"] == 500000.0
        assert preview["row_count"] == 2
    finally:
        db.close()
