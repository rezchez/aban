from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from adapters.db.models.account import Account
from adapters.db.models.business import Business, BusinessField, BusinessType
from adapters.db.models.currency import Currency
from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from adapters.db.models.fiscal_year import FiscalYear
from adapters.db.models.person import Person
from adapters.db.models.user import User
from adapters.db.session import Base
from app.services.account_hierarchy import (
    collect_descendant_account_ids,
    compute_branch_max_depths,
    resolve_account_levels,
)
from app.services.general_ledger_service import (
    _get_document_type_name,
    _matches_search,
    get_general_ledger_report,
)


def _four_level_accounts_map() -> dict:
    return {
        1: {"id": 1, "code": "1", "name": "دارایی‌ها", "parent_id": None},
        2: {"id": 2, "code": "11", "name": "موجودی نقد و بانک", "parent_id": 1},
        3: {"id": 3, "code": "1101", "name": "بانک‌ها", "parent_id": 2},
        4: {"id": 4, "code": "110101", "name": "بانک ملت", "parent_id": 3},
        5: {"id": 5, "code": "3", "name": "حقوق صاحبان سهام", "parent_id": None},
        6: {"id": 6, "code": "31", "name": "سرمایه", "parent_id": 5},
    }


def test_document_type_name_includes_manual_expense_income():
    assert _get_document_type_name("manual") == "سند دستی"
    assert _get_document_type_name("manual_document") == "سند دستی"
    assert _get_document_type_name("expense") == "هزینه"
    assert _get_document_type_name("income") == "درآمد"
    assert _get_document_type_name("opening_balance") == "تراز افتتاحیه"


def test_collect_descendant_account_ids_expands_general_account():
    accounts = _four_level_accounts_map()
    expanded = collect_descendant_account_ids([2], accounts)
    assert expanded == [2, 3, 4]


def test_resolve_account_levels_four_level():
    accounts = _four_level_accounts_map()
    depths = compute_branch_max_depths(accounts)
    levels = resolve_account_levels(4, accounts, depths)
    assert levels["general_account_code"] == "11"
    assert levels["subsidiary_account_code"] == "1101"
    assert levels["detail_account_code"] == "110101"


def test_matches_search_checks_code_desc_and_counterpart():
    item = {
        "document_code": "105",
        "document_type_name": "سند دستی",
        "description": "پرداخت اجاره سالن",
        "account_code": "110101",
        "account_name": "بانک ملت",
        "general_account_code": "11",
        "general_account_name": "موجودی نقد و بانک",
        "subsidiary_account_code": "1101",
        "subsidiary_account_name": "بانک‌ها",
        "detail_account_code": "110101",
        "detail_account_name": "بانک ملت",
        "counterpart_name": "آقای رضایی",
        "counterpart_code": "P-1",
    }
    assert _matches_search(item, "اجاره") is True
    assert _matches_search(item, "105") is True
    assert _matches_search(item, "رضایی") is True
    assert _matches_search(item, "ناموجود") is False


def test_general_ledger_service_opening_balance_and_hierarchy():
    engine = create_engine("sqlite:///:memory:")
    # Create only the tables needed for general ledger tests
    tables = [
        User.__table__,
        Currency.__table__,
        Business.__table__,
        FiscalYear.__table__,
        Account.__table__,
        Person.__table__,
        Document.__table__,
        DocumentLine.__table__,
    ]
    Base.metadata.create_all(engine, tables=tables)
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()

    try:
        user = User(
            id=1,
            email="test@example.com",
            password_hash="x",
            referral_code="TESTREF1",
            is_active=True,
        )
        cur = Currency(id=1, code="IRR", name="ریال", title="ریال", symbol="ریال")
        biz = Business(
            id=1,
            name="تست حسابداری",
            business_type=BusinessType.COMPANY,
            business_field=BusinessField.SERVICE,
            owner_id=1,
        )
        fy = FiscalYear(
            id=1,
            business_id=1,
            title="سال مالی 1405",
            start_date=date(2026, 3, 21),
            end_date=date(2027, 3, 20),
            is_last=True,
        )
        # 4-level chart: Group -> General -> Subsidiary -> Detail
        g_asset = Account(id=1, business_id=1, code="1", name="دارایی‌ها", account_type="asset")
        kl_cash = Account(id=2, business_id=1, code="11", name="موجودی نقد و بانک", account_type="asset", parent_id=1)
        mo_bank = Account(id=3, business_id=1, code="1101", name="بانک‌ها", account_type="asset", parent_id=2)
        tf_mellat = Account(id=4, business_id=1, code="110101", name="بانک ملت", account_type="asset", parent_id=3)
        g_eq = Account(id=5, business_id=1, code="3", name="حقوق صاحبان سهام", account_type="equity")
        kl_cap = Account(id=6, business_id=1, code="31", name="سرمایه", account_type="equity", parent_id=5)
        mo_cap = Account(id=7, business_id=1, code="3101", name="سرمایه اولیه", account_type="equity", parent_id=6)
        tf_cap = Account(id=8, business_id=1, code="310101", name="سرمایه نقدی", account_type="equity", parent_id=7)
        person = Person(id=1, business_id=1, code=1001, alias_name="مشتری نمونه", person_types='["customer"]')

        db.add_all([user, cur, biz, fy, g_asset, kl_cash, mo_bank, tf_mellat, g_eq, kl_cap, mo_cap, tf_cap, person])
        db.flush()

        # Opening balance document on fiscal year start date
        ob_doc = Document(
            id=1,
            code="1",
            business_id=1,
            fiscal_year_id=1,
            currency_id=1,
            created_by_user_id=1,
            document_date=date(2026, 3, 21),
            document_type="opening_balance",
            is_proforma=False,
            description="تراز افتتاحیه",
        )
        db.add(ob_doc)
        db.flush()
        db.add_all([
            DocumentLine(document_id=1, account_id=4, debit=Decimal("1000"), credit=Decimal("0"), debit_base=Decimal("1000"), credit_base=Decimal("0"), description="مانده اول دوره بانک"),
            DocumentLine(document_id=1, account_id=6, debit=Decimal("0"), credit=Decimal("1000"), debit_base=Decimal("0"), credit_base=Decimal("1000"), description="سرمایه اول دوره"),
        ])

        # Regular manual document
        doc2 = Document(
            id=2,
            code="2",
            business_id=1,
            fiscal_year_id=1,
            currency_id=1,
            created_by_user_id=1,
            document_date=date(2026, 3, 25),
            document_type="manual",
            is_proforma=False,
            description="افزایش سرمایه نقدی",
        )
        db.add(doc2)
        db.flush()
        db.add_all([
            DocumentLine(document_id=2, account_id=4, person_id=1, debit=Decimal("500"), credit=Decimal("0"), debit_base=Decimal("500"), credit_base=Decimal("0"), description="واریز به بانک"),
            DocumentLine(document_id=2, account_id=6, debit=Decimal("0"), credit=Decimal("500"), debit_base=Decimal("0"), credit_base=Decimal("500"), description="ثبت سرمایه"),
        ])

        # Draft/proforma document (should only appear when include_proforma=True)
        doc3 = Document(
            id=3,
            code="3",
            business_id=1,
            fiscal_year_id=1,
            currency_id=1,
            created_by_user_id=1,
            document_date=date(2026, 3, 26),
            document_type="payment",
            is_proforma=True,
            description="پیش‌نویس پرداخت",
        )
        db.add(doc3)
        db.flush()
        db.add_all([
            DocumentLine(document_id=3, account_id=4, debit=Decimal("0"), credit=Decimal("200"), debit_base=Decimal("0"), credit_base=Decimal("200"), description="پیش‌نویس"),
            DocumentLine(document_id=3, account_id=6, debit=Decimal("200"), credit=Decimal("0"), debit_base=Decimal("200"), credit_base=Decimal("0"), description="پیش‌نویس"),
        ])
        db.commit()

        # 1) Select General Account 11 (should expand to 1101 -> 110101) and verify NO double-counting!
        res = get_general_ledger_report(
            db=db,
            business_id=1,
            account_ids=[2],
            fiscal_year_id=1,
            date_from="2026-03-21",
            date_to="2026-03-31",
            include_descendants=True,
            separate_opening_entry=True,
        )
        assert res["summary"]["opening_balance"] == 1000.0
        assert res["summary"]["opening_balance_type"] == "debit"
        assert res["summary"]["total_debit"] == 500.0
        assert res["summary"]["total_credit"] == 0.0
        assert res["summary"]["closing_balance"] == 1500.0
        assert len(res["items"]) == 1
        assert res["items"][0]["document_type_name"] == "سند دستی"
        assert res["items"][0]["general_account_code"] == "11"
        assert res["items"][0]["subsidiary_account_code"] == "1101"
        assert res["items"][0]["detail_account_code"] == "110101"
        assert res["items"][0]["balance"] == 1500.0

        # 2) include_proforma=True brings in doc 3
        res_pf = get_general_ledger_report(
            db=db,
            business_id=1,
            account_ids=[2],
            fiscal_year_id=1,
            date_from="2026-03-21",
            date_to="2026-03-31",
            include_proforma=True,
        )
        assert len(res_pf["items"]) == 2
        assert res_pf["summary"]["closing_balance"] == 1300.0

        # 3) all_accounts + group_by_general verifies balance_valid=True and independent group balances
        res_all = get_general_ledger_report(
            db=db,
            business_id=1,
            all_accounts=True,
            fiscal_year_id=1,
            date_from="2026-03-21",
            date_to="2026-03-31",
            group_by_general=True,
        )
        assert res_all["summary"]["balance_valid"] is True
        assert res_all["summary"]["balance_diff"] == 0.0
        assert len(res_all["groups"]) == 2
        g11 = next(g for g in res_all["groups"] if g["general_account_code"] == "11")
        g31 = next(g for g in res_all["groups"] if g["general_account_code"] == "31")
        assert g11["opening_balance"] == 1000.0
        assert g11["closing_balance"] == 1500.0
        assert g31["opening_balance"] == -1000.0
        assert g31["closing_balance"] == -1500.0

        # 4) search filter works
        res_search = get_general_ledger_report(
            db=db,
            business_id=1,
            all_accounts=True,
            fiscal_year_id=1,
            search="واریز به بانک",
        )
        assert len(res_search["items"]) == 1
        assert res_search["items"][0]["description"] == "واریز به بانک"
    finally:
        db.close()
