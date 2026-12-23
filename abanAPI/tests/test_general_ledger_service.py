from __future__ import annotations

from datetime import date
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
from adapters.db.models.floating_tafsil import FloatingTafsil
from adapters.db.models.person import Person
from adapters.db.models.user import User
from adapters.db.session import Base
from app.services.account_hierarchy import (
    account_sort_key,
    collect_descendant_account_ids,
    compute_branch_max_depths,
    natural_sort_key,
    resolve_account_levels,
)
from app.services.general_ledger_export_service import (
    build_general_ledger_csv_bytes,
    build_general_ledger_excel_bytes,
    build_general_ledger_pdf_html_and_css,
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


def test_document_type_name_includes_manual_expense_income_and_closing():
    assert _get_document_type_name("manual") == "سند دستی"
    assert _get_document_type_name("manual_document") == "سند دستی"
    assert _get_document_type_name("expense") == "هزینه"
    assert _get_document_type_name("income") == "درآمد"
    assert _get_document_type_name("opening_balance") == "تراز افتتاحیه"
    assert _get_document_type_name("year_end_closing") == "بستن حساب‌ها / اختتامیه"


def test_natural_sort_key_orders_numeric_document_codes():
    codes = ["100", "2", "10", "1", "20"]
    assert sorted(codes, key=natural_sort_key) == ["1", "2", "10", "20", "100"]
    assert account_sort_key("2", "ب") < account_sort_key("10", "الف")


def test_collect_descendant_account_ids_expands_general_account():
    accounts = _four_level_accounts_map()
    expanded = collect_descendant_account_ids([2], accounts)
    assert expanded == [2, 3, 4]


def test_resolve_account_levels_four_level_and_mixed_depth_branch():
    accounts = _four_level_accounts_map()
    depths = compute_branch_max_depths(accounts)
    levels = resolve_account_levels(4, accounts, depths)
    assert levels["group_account_code"] == "1"
    assert levels["general_account_code"] == "11"
    assert levels["subsidiary_account_code"] == "1101"
    assert levels["detail_account_code"] == "110101"

    # Mixed-depth branch (5 -> 6 only depth 2) must NOT promote group 5 to general!
    eq_levels = resolve_account_levels(6, accounts, depths)
    assert eq_levels["group_account_code"] == "3"
    assert eq_levels["general_account_code"] == "31"
    assert eq_levels["subsidiary_account_code"] == ""


def test_matches_search_checks_code_desc_and_counterpart():
    item = {
        "document_code": "105",
        "reference_code": "REF-99",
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
        "tafsil2_name": "مرکز تهران",
        "check_number": "123456",
    }
    assert _matches_search(item, "اجاره") is True
    assert _matches_search(item, "105") is True
    assert _matches_search(item, "رضایی") is True
    assert _matches_search(item, "مرکز تهران") is True
    assert _matches_search(item, "123456") is True
    assert _matches_search(item, "ناموجود") is False


def _seed_ledger_db():
    engine = create_engine("sqlite:///:memory:")
    tables = [
        User.__table__,
        Currency.__table__,
        Business.__table__,
        FiscalYear.__table__,
        Account.__table__,
        Person.__table__,
        FloatingTafsil.__table__,
        Document.__table__,
        DocumentLine.__table__,
    ]
    Base.metadata.create_all(engine, tables=tables)
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()

    user = User(
        id=1,
        email="test@example.com",
        password_hash="x",
        referral_code="TESTREF1",
        is_active=True,
    )
    cur = Currency(id=1, code="IRR", name="ریال", title="ریال", symbol="ریال", decimal_places=0)
    cur_usd = Currency(id=2, code="USD", name="دلار", title="دلار", symbol="$", decimal_places=2)
    biz = Business(
        id=1,
        name="تست حسابداری",
        business_type=BusinessType.COMPANY,
        business_field=BusinessField.SERVICE,
        owner_id=1,
        default_currency_id=1,
    )
    fy = FiscalYear(
        id=1,
        business_id=1,
        title="سال مالی 1405",
        start_date=date(2026, 3, 21),
        end_date=date(2027, 3, 20),
        is_last=True,
    )
    # 4-level chart where branch 3 -> 31 intentionally has NO depth-4 child (tests mixed-depth fix!)
    g_asset = Account(id=1, business_id=1, code="1", name="دارایی‌ها", account_type="asset")
    kl_cash = Account(id=2, business_id=1, code="11", name="موجودی نقد و بانک", account_type="asset", parent_id=1)
    mo_bank = Account(id=3, business_id=1, code="1101", name="بانک‌ها", account_type="asset", parent_id=2)
    tf_mellat = Account(id=4, business_id=1, code="110101", name="بانک ملت", account_type="asset", parent_id=3)
    g_eq = Account(id=5, business_id=1, code="3", name="حقوق صاحبان سهام", account_type="equity")
    kl_cap = Account(id=6, business_id=1, code="31", name="سرمایه", account_type="equity", parent_id=5)
    person = Person(id=1, business_id=1, code=1001, alias_name="مشتری نمونه", person_types='["customer"]')
    t2 = FloatingTafsil(id=1, business_id=1, level=2, code="C01", name="شعبه مرکزی")

    db.add_all([user, cur, cur_usd, biz, fy, g_asset, kl_cash, mo_bank, tf_mellat, g_eq, kl_cap, person, t2])
    db.flush()

    # Opening balance document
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

    # Document code "10" and "2" on same date to verify numeric sorting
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
    doc10 = Document(
        id=3,
        code="10",
        business_id=1,
        fiscal_year_id=1,
        currency_id=1,
        created_by_user_id=1,
        document_date=date(2026, 3, 25),
        document_type="payment",
        is_proforma=False,
        description="برداشت دوخطی از بانک",
    )
    doc_pf = Document(
        id=4,
        code="11",
        business_id=1,
        fiscal_year_id=1,
        currency_id=1,
        created_by_user_id=1,
        document_date=date(2026, 3, 26),
        document_type="payment",
        is_proforma=True,
        description="پیش‌نویس پرداخت",
    )
    doc_close = Document(
        id=5,
        code="12",
        business_id=1,
        fiscal_year_id=1,
        currency_id=1,
        created_by_user_id=1,
        document_date=date(2026, 3, 30),
        document_type="year_end_closing",
        is_proforma=False,
        description="سند اختتامیه",
    )
    db.add_all([doc2, doc10, doc_pf, doc_close])
    db.flush()
    db.add_all([
        DocumentLine(document_id=2, account_id=4, person_id=1, tafsil2_id=1, debit=Decimal("500"), credit=Decimal("0"), debit_base=Decimal("500"), credit_base=Decimal("0"), description="واریز به بانک"),
        DocumentLine(document_id=2, account_id=6, debit=Decimal("0"), credit=Decimal("500"), debit_base=Decimal("0"), credit_base=Decimal("500"), description="ثبت سرمایه"),
        # Two lines for same general account in doc 10 (tests Holoo aggregate_by_doc_account + abnormal balance!)
        DocumentLine(document_id=3, account_id=4, debit=Decimal("0"), credit=Decimal("1000"), debit_base=Decimal("0"), credit_base=Decimal("1000"), description="برداشت ۱"),
        DocumentLine(document_id=3, account_id=4, debit=Decimal("0"), credit=Decimal("800"), debit_base=Decimal("0"), credit_base=Decimal("800"), description="برداشت ۲"),
        DocumentLine(document_id=3, account_id=6, debit=Decimal("1800"), credit=Decimal("0"), debit_base=Decimal("1800"), credit_base=Decimal("0"), description="کاهش سرمایه"),
        DocumentLine(document_id=4, account_id=4, debit=Decimal("0"), credit=Decimal("200"), debit_base=Decimal("0"), credit_base=Decimal("200"), description="پیش‌نویس"),
        DocumentLine(document_id=4, account_id=6, debit=Decimal("200"), credit=Decimal("0"), debit_base=Decimal("200"), credit_base=Decimal("0"), description="پیش‌نویس"),
        DocumentLine(document_id=5, account_id=4, debit=Decimal("300"), credit=Decimal("0"), debit_base=Decimal("300"), credit_base=Decimal("0"), description="بستن بانک"),
        DocumentLine(document_id=5, account_id=6, debit=Decimal("0"), credit=Decimal("300"), debit_base=Decimal("0"), credit_base=Decimal("300"), description="بستن سرمایه"),
    ])
    db.commit()
    return db


def test_general_ledger_service_opening_balance_and_hierarchy():
    db = _seed_ledger_db()
    try:
        # Exclude closing entry to inspect operational movements
        res = get_general_ledger_report(
            db=db,
            business_id=1,
            account_ids=[2],
            fiscal_year_id=1,
            date_from="2026-03-21",
            date_to="2026-03-31",
            include_descendants=True,
            separate_opening_entry=True,
            include_closing_entry=False,
        )
        assert res["summary"]["opening_balance"] == 1000.0
        assert res["summary"]["opening_balance_type"] == "debit"
        assert res["summary"]["total_debit"] == 500.0
        assert res["summary"]["total_credit"] == 1800.0
        assert res["summary"]["closing_balance"] == -300.0
        # Single-account mode must NOT falsely claim unbalanced ledger
        assert res["summary"]["balance_applicable"] is False
        assert res["summary"]["balance_valid"] is True
        # Natural sort: doc "2" comes before doc "10"
        assert [it["document_code"] for it in res["items"]] == ["2", "10", "10"]
        assert res["items"][0]["tafsil2_code"] == "C01"
        assert res["items"][0]["tafsil2_name"] == "شعبه مرکزی"
        # Intra-period abnormal balance detected on bank credit balance (-300)
        assert res["items"][-1]["is_abnormal_at_row"] is True

        # Holoo aggregate_by_doc_account merges the two bank lines of doc "10"
        res_agg = get_general_ledger_report(
            db=db,
            business_id=1,
            account_ids=[2],
            fiscal_year_id=1,
            date_from="2026-03-21",
            date_to="2026-03-31",
            include_closing_entry=False,
            aggregate_by_doc_account=True,
        )
        assert len(res_agg["items"]) == 2
        doc10_item = next(it for it in res_agg["items"] if it["document_code"] == "10")
        assert doc10_item["credit"] == 1800.0
        assert doc10_item["aggregated_line_count"] == 2

        # include_proforma=True brings in doc 11
        res_pf = get_general_ledger_report(
            db=db,
            business_id=1,
            account_ids=[2],
            fiscal_year_id=1,
            date_from="2026-03-21",
            date_to="2026-03-31",
            include_closing_entry=False,
            include_proforma=True,
        )
        assert len(res_pf["items"]) == 4
        assert res_pf["summary"]["closing_balance"] == -500.0

        # all_accounts + mixed-depth branch verifies group 3 is NOT treated as general!
        res_all = get_general_ledger_report(
            db=db,
            business_id=1,
            all_accounts=True,
            fiscal_year_id=1,
            date_from="2026-03-21",
            date_to="2026-03-31",
            include_closing_entry=False,
            group_by_general=True,
        )
        assert res_all["summary"]["balance_applicable"] is True
        assert res_all["summary"]["balance_valid"] is True
        assert res_all["summary"]["balance_diff"] == 0.0
        g11 = next(g for g in res_all["groups"] if g["general_account_code"] == "11")
        g31 = next(g for g in res_all["groups"] if g["general_account_code"] == "31")
        assert g11["opening_balance"] == 1000.0
        assert g11["closing_balance"] == -300.0
        assert g11["abnormal_balance"] is True
        assert g31["closing_balance"] == 300.0
        assert g31["abnormal_balance"] is True

        # search filter switches to safe filtered view (no fake running balance!)
        res_search = get_general_ledger_report(
            db=db,
            business_id=1,
            all_accounts=True,
            fiscal_year_id=1,
            search="واریز به بانک",
        )
        assert res_search["summary"]["is_filtered_view"] is True
        assert res_search["summary"]["balance_applicable"] is False
        assert len(res_search["items"]) == 1
        assert res_search["items"][0]["balance"] is None
        assert res_search["items"][0]["balance_type"] == "filtered"

        # Group pagination
        res_gpag = get_general_ledger_report(
            db=db,
            business_id=1,
            all_accounts=True,
            fiscal_year_id=1,
            include_group_items=False,
            group_page=1,
            group_per_page=1,
        )
        assert len(res_gpag["groups"]) == 1
        assert res_gpag["group_pagination"]["total"] == 2
        assert res_gpag["group_pagination"]["total_pages"] == 2
        assert "items" not in res_gpag["groups"][0]

        # Standard Excel, CSV, and PDF HTML builders work crash-free (incl. all_accounts + English!)
        xlsx = build_general_ledger_excel_bytes(
            res_all, business_name="تست", all_accounts=True, is_fa=True
        )
        assert xlsx[:2] == b"PK"
        csv_b = build_general_ledger_csv_bytes(res_all, all_accounts=True, is_fa=True)
        assert csv_b.startswith(b"\xef\xbb\xbf")
        html_fa, css_fa = build_general_ledger_pdf_html_and_css(
            res_all,
            business_name="تست",
            filters=[("حساب‌ها", "همه حساب‌ها")],
            is_fa=True,
            calendar_type="jalali",
            now_str="1405/01/05",
            font_face_css="",
            preferred_stack="Tahoma",
            all_accounts=True,
        )
        assert "خلاصه مرور حساب‌ها" in html_fa
        assert "تنظیم‌کننده" in html_fa
        assert "landscape" in css_fa

        html_en, _css_en = build_general_ledger_pdf_html_and_css(
            res_all,
            business_name="Test",
            filters=[("Accounts", "All Accounts")],
            is_fa=False,
            calendar_type="gregorian",
            now_str="2026-03-25",
            font_face_css="",
            preferred_stack="Arial",
            all_accounts=True,
        )
        assert "dir=\"ltr\"" in html_en
        assert "Accounts Summary" in html_en
    finally:
        db.close()


def test_review_level_propagation_in_pdf_and_excel():
    import io
    from openpyxl import load_workbook

    db = _seed_ledger_db()
    try:
        # Add a petty cash (تنخواه) subsidiary + detail account under general account 11
        mo_petty = Account(id=7, business_id=1, code="1102", name="تنخواه‌گردان‌ها", account_type="asset", parent_id=2)
        tf_petty = Account(id=8, business_id=1, code="110201", name="تنخواه آقای رضایی", account_type="asset", parent_id=7)
        doc_petty = Document(
            id=6,
            code="13",
            business_id=1,
            fiscal_year_id=1,
            currency_id=1,
            created_by_user_id=1,
            document_date=date(2026, 3, 27),
            document_type="transfer",
            is_proforma=False,
            description="شارژ تنخواه",
        )
        db.add_all([mo_petty, tf_petty, doc_petty])
        db.flush()
        db.add_all([
            DocumentLine(document_id=6, account_id=8, debit=Decimal("250"), credit=Decimal("0"), debit_base=Decimal("250"), credit_base=Decimal("0"), description="واریز به تنخواه رضایی"),
            DocumentLine(document_id=6, account_id=4, debit=Decimal("0"), credit=Decimal("250"), debit_base=Decimal("0"), credit_base=Decimal("250"), description="برداشت از بانک برای تنخواه"),
        ])
        db.commit()

        # 1) Subsidiary level (معین): تنخواه must appear separately from بانک‌ها
        res_sub = get_general_ledger_report(
            db=db,
            business_id=1,
            all_accounts=True,
            fiscal_year_id=1,
            review_level="subsidiary",
            include_closing_entry=False,
            disable_pagination=True,
            disable_group_pagination=True,
        )
        assert res_sub["filters_meta"]["review_level"] == "subsidiary"
        assert res_sub["summary"]["review_level"] == "subsidiary"
        assert all("group_key" in g for g in res_sub["groups"])
        assert all("group_key" in it for it in res_sub["items"])
        sub_codes = {g["account_code"] for g in res_sub["groups"]}
        assert "1101" in sub_codes
        assert "1102" in sub_codes

        # Simulate legacy payload where review_level only exists in filters_meta
        legacy_sub = dict(res_sub)
        legacy_sub["summary"] = {k: v for k, v in res_sub["summary"].items() if k != "review_level"}
        html_sub, _ = build_general_ledger_pdf_html_and_css(
            legacy_sub,
            business_name="تست",
            filters=[("سطح مرور", "معین")],
            is_fa=True,
            calendar_type="jalali",
            now_str="1405/01/07",
            font_face_css="",
            preferred_stack="Tahoma",
            all_accounts=True,
        )
        assert "سطح معین" in html_sub
        assert "کد معین" in html_sub
        assert "تنخواه‌گردان‌ها" in html_sub
        assert "1102" in html_sub
        assert "سطح کل" not in html_sub

        xlsx_sub = build_general_ledger_excel_bytes(res_sub, business_name="تست", all_accounts=True, is_fa=True)
        wb_sub = load_workbook(io.BytesIO(xlsx_sub))
        assert "سطح مرور: معین" in str(wb_sub.worksheets[0]["A2"].value)
        assert "مرور حساب‌ها (معین)" in wb_sub.sheetnames
        ws_sum_sub = wb_sub["مرور حساب‌ها (معین)"]
        assert ws_sum_sub["A2"].value == "کد معین"

        # 2) Detail level (تفصیلی): تنخواه آقای رضایی must have its own section
        res_det = get_general_ledger_report(
            db=db,
            business_id=1,
            all_accounts=True,
            fiscal_year_id=1,
            review_level="detail",
            include_closing_entry=False,
            disable_pagination=True,
            disable_group_pagination=True,
        )
        det_codes = {g["account_code"] for g in res_det["groups"]}
        assert "110101" in det_codes
        assert "110201" in det_codes
        html_det, _ = build_general_ledger_pdf_html_and_css(
            res_det,
            business_name="تست",
            filters=[("سطح مرور", "تفصیلی")],
            is_fa=True,
            calendar_type="jalali",
            now_str="1405/01/07",
            font_face_css="",
            preferred_stack="Tahoma",
            all_accounts=True,
        )
        assert "سطح تفصیلی" in html_det
        assert "کد تفصیلی" in html_det
        assert "تنخواه آقای رضایی" in html_det
        assert "110201" in html_det

        xlsx_det = build_general_ledger_excel_bytes(res_det, business_name="تست", all_accounts=True, is_fa=True)
        wb_det = load_workbook(io.BytesIO(xlsx_det))
        assert "مرور حساب‌ها (تفصیلی)" in wb_det.sheetnames
        assert wb_det["مرور حساب‌ها (تفصیلی)"]["A2"].value == "کد تفصیلی"

        # 3) Floating tafsil level (تفصیلی شناور)
        res_ft = get_general_ledger_report(
            db=db,
            business_id=1,
            all_accounts=True,
            fiscal_year_id=1,
            review_level="floating_tafsil",
            include_closing_entry=False,
            disable_pagination=True,
            disable_group_pagination=True,
        )
        html_ft, _ = build_general_ledger_pdf_html_and_css(
            res_ft,
            business_name="تست",
            filters=[("سطح مرور", "تفصیلی شناور")],
            is_fa=True,
            calendar_type="jalali",
            now_str="1405/01/07",
            font_face_css="",
            preferred_stack="Tahoma",
            all_accounts=True,
        )
        assert "سطح تفصیلی شناور" in html_ft
        assert "کد تفصیلی شناور" in html_ft
    finally:
        db.close()


def test_detail_level_pdf_splits_by_floating_tafsil_counterpart():
    # Exact user scenario: when review_level == "detail" and rows carry floating tafsil / counterpart,
    # PDF must render a separate table for each one (even when filtered to a single parent account).
    result = {
        "filters_meta": {"review_level": "detail"},
        "summary": {
            "review_level": "detail",
            "total_debit": 600.0,
            "total_credit": 100.0,
            "closing_balance": 500.0,
            "closing_balance_type": "debit",
            "base_currency_decimal_places": 0,
            "base_currency_symbol": "ریال",
            "is_filtered_view": False,
        },
        "groups": [
            {
                "group_key": "acc:7",
                "account_code": "1102",
                "account_name": "تنخواه‌گردان‌ها",
                "opening_debit": 0.0,
                "opening_credit": 0.0,
                "total_debit": 600.0,
                "total_credit": 100.0,
                "closing_debit": 500.0,
                "closing_credit": 0.0,
            }
        ],
        "items": [
            {
                "document_date": "2026-03-21",
                "document_code": "1",
                "account_code": "1102",
                "account_name": "تنخواه‌گردان‌ها",
                "subsidiary_account_code": "1102",
                "subsidiary_account_name": "تنخواه‌گردان‌ها",
                "floating_tafsil_type": "petty_cash",
                "floating_tafsil_code": "101",
                "floating_tafsil_name": "تنخواه مدیریتی",
                "counterpart_name": "تنخواه مدیریتی",
                "description": "شارژ تنخواه مدیریتی",
                "debit": 100.0,
                "credit": 0.0,
                "account_balance": 100.0,
                "account_balance_type": "debit",
            },
            {
                "document_date": "2026-03-22",
                "document_code": "2",
                "account_code": "1102",
                "account_name": "تنخواه‌گردان‌ها",
                "subsidiary_account_code": "1102",
                "subsidiary_account_name": "تنخواه‌گردان‌ها",
                "floating_tafsil_type": "petty_cash",
                "floating_tafsil_code": "102",
                "floating_tafsil_name": "تنخواه‌گردان آقای محمود اردستانی",
                "counterpart_name": "تنخواه‌گردان آقای محمود اردستانی",
                "description": "شارژ تنخواه اردستانی",
                "debit": 300.0,
                "credit": 0.0,
                "account_balance": 300.0,
                "account_balance_type": "debit",
            },
            {
                "document_date": "2026-03-23",
                "document_code": "3",
                "account_code": "1102",
                "account_name": "تنخواه‌گردان‌ها",
                "subsidiary_account_code": "1102",
                "subsidiary_account_name": "تنخواه‌گردان‌ها",
                "floating_tafsil_type": "petty_cash",
                "floating_tafsil_code": "103",
                "floating_tafsil_name": "سرپرست هیات",
                "counterpart_name": "سرپرست هیات",
                "description": "تنخواه سرپرست هیات",
                "debit": 200.0,
                "credit": 100.0,
                "account_balance": 100.0,
                "account_balance_type": "debit",
            },
        ],
    }

    for all_acc in (True, False):
        html, _ = build_general_ledger_pdf_html_and_css(
            result,
            business_name="تست",
            filters=[("سطح مرور", "تفصیلی")],
            is_fa=True,
            calendar_type="jalali",
            now_str="1405/01/07",
            font_face_css="",
            preferred_stack="Tahoma",
            all_accounts=all_acc,
        )
        assert html.count('class="account-section"') == 3
        assert "تنخواه مدیریتی" in html
        assert "تنخواه‌گردان آقای محمود اردستانی" in html
        assert "سرپرست هیات" in html
        assert "طرف حساب / شناور" in html


def test_excel_persian_floating_split_autofilter_sum_and_imbalance():
    import io
    from openpyxl import load_workbook

    result = {
        "filters_meta": {"review_level": "detail"},
        "summary": {
            "review_level": "detail",
            "total_debit": 600.0,
            "total_credit": 100.0,
            "closing_balance": 500.0,
            "closing_balance_type": "debit",
            "base_currency_decimal_places": 0,
            "base_currency_symbol": "ریال",
            "is_filtered_view": False,
        },
        "groups": [
            {
                "group_key": "acc:7",
                "account_code": "1102",
                "account_name": "تنخواه‌گردان‌ها",
                "opening_debit": 0.0,
                "opening_credit": 0.0,
                "total_debit": 600.0,
                "total_credit": 100.0,
                "closing_debit": 500.0,
                "closing_credit": 0.0,
                "row_count": 3,
            }
        ],
        "items": [
            {
                "document_date": "2026-03-21",
                "document_code": "1",
                "account_code": "1102",
                "account_name": "تنخواه‌گردان‌ها",
                "subsidiary_account_code": "1102",
                "subsidiary_account_name": "تنخواه‌گردان‌ها",
                "floating_tafsil_type": "petty_cash",
                "floating_tafsil_code": "101",
                "floating_tafsil_name": "تنخواه مدیریتی",
                "counterpart_name": "تنخواه مدیریتی",
                "description": "شارژ تنخواه مدیریتی",
                "debit": 100.0,
                "credit": 0.0,
                "account_balance": 100.0,
                "account_balance_type": "debit",
            },
            {
                "document_date": "2026-03-22",
                "document_code": "2",
                "account_code": "1102",
                "account_name": "تنخواه‌گردان‌ها",
                "subsidiary_account_code": "1102",
                "subsidiary_account_name": "تنخواه‌گردان‌ها",
                "floating_tafsil_type": "petty_cash",
                "floating_tafsil_code": "102",
                "floating_tafsil_name": "تنخواه‌گردان آقای محمود اردستانی",
                "counterpart_name": "تنخواه‌گردان آقای محمود اردستانی",
                "description": "شارژ تنخواه اردستانی",
                "debit": 300.0,
                "credit": 0.0,
                "account_balance": 300.0,
                "account_balance_type": "debit",
            },
            {
                "document_date": "2026-03-23",
                "document_code": "3",
                "account_code": "1102",
                "account_name": "تنخواه‌گردان‌ها",
                "subsidiary_account_code": "1102",
                "subsidiary_account_name": "تنخواه‌گردان‌ها",
                "floating_tafsil_type": "petty_cash",
                "floating_tafsil_code": "103",
                "floating_tafsil_name": "سرپرست هیات",
                "counterpart_name": "سرپرست هیات",
                "description": "تنخواه سرپرست هیات",
                "debit": 200.0,
                "credit": 100.0,
                "account_balance": 100.0,
                "account_balance_type": "debit",
            },
        ],
    }

    for all_acc in (True, False):
        xlsx = build_general_ledger_excel_bytes(
            result,
            business_name="بسکتبال",
            all_accounts=all_acc,
            is_fa=True,
        )
        wb = load_workbook(io.BytesIO(xlsx))
        assert wb.sheetnames == ["دفتر کل", "مرور حساب‌ها (تفصیلی)"]

        ws = wb["دفتر کل"]
        assert ws.sheet_view.rightToLeft is True
        assert ws.auto_filter.ref and ws.auto_filter.ref.startswith("A3:")
        headers = [ws.cell(row=3, column=c).value for c in range(1, ws.max_column + 1)]
        assert "بدهکار" in headers
        assert "بستانکار" in headers
        assert any(h in headers for h in ("طرف حساب / شناور", "تفصیلی / طرف حساب"))
        assert "تشخیص" in headers

        if all_acc:
            assert "عدم تراز" in str(ws["A2"].value)
            total_row_vals = " ".join(
                str(ws.cell(row=ws.max_row, column=c).value or "")
                for c in range(1, ws.max_column + 1)
            )
            assert "اختلاف تراز" in total_row_vals

        ws_sum = wb["مرور حساب‌ها (تفصیلی)"]
        assert ws_sum.sheet_view.rightToLeft is True
        assert ws_sum.auto_filter.ref == "A2:J2"
        assert ws_sum["A2"].value == "کد تفصیلی"
        names = [ws_sum.cell(row=r, column=2).value for r in range(3, 6)]
        assert set(names) == {
            "تنخواه مدیریتی",
            "تنخواه‌گردان آقای محمود اردستانی",
            "سرپرست هیات",
        }
        assert ws_sum.cell(row=3, column=9).value == "عادی"
        # Row 6 must be the SUM total row
        assert ws_sum.cell(row=6, column=2).value == "جمع کل"
        assert ws_sum.cell(row=6, column=5).value == "=SUM(E3:E5)"
        assert ws_sum.cell(row=6, column=6).value == "=SUM(F3:F5)"
        assert ws_sum.cell(row=6, column=10).value == "=SUM(J3:J5)"


def test_resolve_gl_export_locale_defaults_fa_for_jalali():
    from types import SimpleNamespace
    from adapters.api.v1.documents import _resolve_gl_export_locale

    req_en_browser_jalali = SimpleNamespace(
        headers={"Accept-Language": "en-US,en;q=0.9", "X-Calendar-Type": "jalali"}
    )
    assert _resolve_gl_export_locale(req_en_browser_jalali, {}) == "fa"
    assert _resolve_gl_export_locale(req_en_browser_jalali, {"lang": "en"}) == "en"
    assert _resolve_gl_export_locale(req_en_browser_jalali, {"locale": "fa"}) == "fa"

    req_greg = SimpleNamespace(
        headers={"Accept-Language": "en-US", "X-Calendar-Type": "gregorian"}
    )
    assert _resolve_gl_export_locale(req_greg, {}) == "en"
