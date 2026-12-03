import os
import sys
import logging
import openpyxl
import jdatetime
from decimal import Decimal
from datetime import datetime, date
from sqlalchemy import text
from adapters.db.session import SessionLocal
from adapters.db.models.business import Business, BusinessType, BusinessField
from adapters.db.models.currency import BusinessCurrency
from adapters.db.models.fiscal_year import FiscalYear
from adapters.db.models.account import Account
from adapters.db.models.bank_account import BankAccount
from adapters.db.models.person import Person
from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("import_service")

EXCEL_PATH = "/run/media/hosein/92A816A5A81687BD/hesabix/hesabixAPI/assets/tafzili_kol_servise.xlsx"
OWNER_ID = 4924

def parse_jalali_to_gregorian(d_str: str) -> date:
    if not d_str or d_str == "_____":
        return date.today()
    parts = str(d_str).strip().split("/")
    if len(parts) == 3:
        try:
            y, m, d = int(parts[0]), int(parts[1]), int(parts[2])
            return jdatetime.date(y, m, d).togregorian()
        except Exception:
            pass
    return date.today()

def run_import():
    db = SessionLocal()
    try:
        # Check if business 'سرویس' already exists
        biz = db.query(Business).filter(Business.name == "سرویس").first()
        if not biz:
            logger.info("Creating business 'سرویس'...")
            biz = Business(
                name="سرویس",
                business_type=BusinessType.INSTITUTE,
                business_field=BusinessField.OTHER,
                owner_id=OWNER_ID,
                default_currency_id=1,
            )
            db.add(biz)
            db.commit()
            db.refresh(biz)
            logger.info(f"Business created with ID: {biz.id}")
            
            # Associate currency
            bc = BusinessCurrency(business_id=biz.id, currency_id=1)
            db.add(bc)
            db.commit()
        else:
            logger.info(f"Business 'سرویس' already exists with ID: {biz.id}")

        business_id = biz.id

        # Fiscal Years: 1403, 1404, 1405
        fy_map = {} # year_str -> fiscal_year_id
        existing_fys = db.query(FiscalYear).filter(FiscalYear.business_id == business_id).all()
        for fy in existing_fys:
            for y in ["1403", "1404", "1405"]:
                if y in fy.title:
                    fy_map[y] = fy.id

        fys_to_create = [
            ("سال مالی 1403", "1403", date(2024, 3, 20), date(2025, 3, 20), False),
            ("سال مالی 1404", "1404", date(2025, 3, 21), date(2026, 3, 20), False),
            ("سال مالی 1405", "1405", date(2026, 3, 21), date(2027, 3, 20), True),
        ]
        for title, y_str, s_date, e_date, is_last in fys_to_create:
            if y_str not in fy_map:
                fy = FiscalYear(
                    business_id=business_id,
                    title=title,
                    start_date=s_date,
                    end_date=e_date,
                    is_last=is_last,
                )
                db.add(fy)
                db.commit()
                db.refresh(fy)
                fy_map[y_str] = fy.id
                logger.info(f"Fiscal year {title} created (ID: {fy.id})")

        # Step 2: Create Chart of Accounts
        logger.info("Setting up Chart of Accounts...")
        account_map = {} # code_str -> account_id

        # Load existing accounts for this business
        for acc in db.query(Account).filter(Account.business_id == business_id).all():
            account_map[acc.code] = acc.id

        # Define Groups
        groups_def = [
            ("2", "دارایی‌های جاری", "asset"),
            ("3", "حقوق صاحبان سهام", "equity"),
            ("5", "بدهی‌های جاری", "liability"),
            ("6", "درآمدها", "income"),
            ("7", "هزینه‌ها", "expense"),
        ]
        for code, name, acc_type in groups_def:
            if code not in account_map:
                a = Account(business_id=business_id, code=code, name=name, account_type=acc_type, parent_id=None)
                db.add(a)
                db.commit()
                db.refresh(a)
                account_map[code] = a.id

        # Define Kols
        kols_def = [
            ("23", "حسابهای دریافتنی تجاری", "asset", "2"),
            ("24", "سایر حسابهای دریافتنی", "asset", "2"),
            ("26", "موجودی نقد و بانک", "asset", "2"),
            ("37", "سود و زیان انباشته", "equity", "3"),
            ("51", "حسابهای پرداختنی تجاری", "liability", "5"),
            ("52", "سایر حسابهای پرداختنی", "liability", "5"),
            ("61", "درآمدهای عملیاتی", "income", "6"),
            ("62", "سایر درآمدها", "income", "6"),
            ("71", "هزینه‌های حقوق و دستمزد", "expense", "7"),
            ("72", "هزینه‌های اداری، عمومی و توزیع", "expense", "7"),
            ("76", "هزینه‌های مالی و بانکی", "expense", "7"),
        ]
        for code, name, acc_type, parent_code in kols_def:
            if code not in account_map:
                a = Account(business_id=business_id, code=code, name=name, account_type=acc_type, parent_id=account_map[parent_code])
                db.add(a)
                db.commit()
                db.refresh(a)
                account_map[code] = a.id

        # Define Moeens (from the Excel file)
        moeens_def = [
            ("2309", "حسابهاي دريافتني تجاري-شهريه سرويس", "asset", "23"),
            ("2401", "حسابهاي دريافتني غير تجاري", "asset", "24"),
            ("2601", "موجودي نزد بانكها", "asset", "26"),
            ("3701", "سودوزيان انباشته", "equity", "37"),
            ("5102", "حسابهاي پرداختني تجاري", "liability", "51"),
            ("5201", "حسابهاي پرداختني غير تجاري", "liability", "52"),
            ("5205", "جاري شركاء/سهامداران", "liability", "52"),
            ("6105", "درآمد حاصل از خدمات-سرويس", "income", "61"),
            ("6202", "سود سپرده بانكي", "income", "62"),
            ("7101", "حقوق پايه", "expense", "71"),
            ("7111", "مزاياي پايان خدمت كاركنان (سنوات پايان خدمت )", "expense", "71"),
            ("7224", "حق عضويت", "expense", "72"),
            ("7239", "جوايز و هدايا", "expense", "72"),
            ("7245", "هزينه‌ پيمانكاران اياب و ذهاب", "expense", "72"),
            ("7605", "كارمزد وهزينه هاي بانكي", "expense", "76"),
        ]
        for code, name, acc_type, parent_code in moeens_def:
            if code not in account_map:
                a = Account(business_id=business_id, code=code, name=name, account_type=acc_type, parent_id=account_map[parent_code])
                db.add(a)
                db.commit()
                db.refresh(a)
                account_map[code] = a.id
        logger.info(f"Chart of accounts created/verified. Total accounts: {len(account_map)}")

        # Step 3: Bank Accounts
        logger.info("Setting up Bank Accounts...")
        bank_map = {} # code_str -> bank_account_id
        for b in db.query(BankAccount).filter(BankAccount.business_id == business_id).all():
            if b.code:
                bank_map[b.code] = b.id

        banks_def = [
            ("040337", "درگاه واسط پي پينگ 1 (توكن سرويس مدرسه سلام)"),
            ("040542", "درگاه واسط پي پينگ 2 (توكن سرويس مدرسه سلام)"),
        ]
        for b_code, b_name in banks_def:
            if b_code not in bank_map:
                b = BankAccount(
                    business_id=business_id,
                    code=b_code,
                    name=b_name,
                    currency_id=1,
                    is_active=True,
                )
                db.add(b)
                db.commit()
                db.refresh(b)
                bank_map[b_code] = b.id
                logger.info(f"Bank created: {b_name} (ID: {b.id})")

        # Step 4: Scan Excel and Extract Tafsil 1 (Persons) & Document Rows
        logger.info(f"Loading Excel file: {EXCEL_PATH}...")
        wb = openpyxl.load_workbook(EXCEL_PATH, read_only=True)
        ws = wb.worksheets[0]

        # First pass: collect distinct Tafsil 1 items & group document rows
        # Tafsil 1 codes that are NOT banks or 0
        person_items = {} # t1_code -> (t1_name, person_type)
        docs_groups = {} # (doc_no, year_str) -> list of row dicts

        row_index = 0
        for row in ws.iter_rows(min_row=2, values_only=True):
            row_index += 1
            doc_no = row[0]
            if doc_no is None or doc_no == 0:
                continue

            doc_date_str = str(row[1]).strip() if row[1] is not None else ""
            if not doc_date_str or doc_date_str == "_____":
                continue

            year_str = doc_date_str[:4]
            if year_str not in fy_map:
                continue

            acc_code = str(row[2]).strip() if row[2] is not None else ""
            t1_code = str(row[4]).strip() if row[4] is not None else ""
            t1_name = str(row[5]).strip() if row[5] is not None else ""
            t2_code = str(row[6]).strip() if row[6] is not None else ""
            t2_name = str(row[7]).strip() if row[7] is not None else ""
            t3_code = str(row[8]).strip() if row[8] is not None else ""
            t3_name = str(row[9]).strip() if row[9] is not None else ""
            line_desc = str(row[10]).strip() if row[10] is not None else ""
            debit = Decimal(str(row[11] or 0))
            credit = Decimal(str(row[12] or 0))
            center = row[14] if len(row) > 14 else None

            # Collect Tafsil 1 if not a bank
            if t1_code and t1_code not in ("0", "None", "") and t1_name and t1_name not in ("0", "None", ""):
                if t1_code not in bank_map:
                    # Decide person type
                    if acc_code in ("2309", "6105"):
                        ptype = "مشتری"
                    elif acc_code in ("5102", "7245"):
                        ptype = "تامین‌کننده"
                    elif acc_code == "5205":
                        ptype = "سهامدار"
                    else:
                        ptype = "همکار"
                    if t1_code not in person_items:
                        person_items[t1_code] = (t1_name, ptype)

            key = (int(doc_no), year_str)
            if key not in docs_groups:
                docs_groups[key] = {
                    "doc_no": int(doc_no),
                    "year_str": year_str,
                    "doc_date_str": doc_date_str,
                    "lines": [],
                }
            docs_groups[key]["lines"].append({
                "acc_code": acc_code,
                "t1_code": t1_code,
                "t1_name": t1_name,
                "t2_code": t2_code,
                "t2_name": t2_name,
                "t3_code": t3_code,
                "t3_name": t3_name,
                "description": line_desc,
                "debit": debit,
                "credit": credit,
                "financial_center": center,
            })

        logger.info(f"Excel scanned. Found {len(person_items)} distinct persons and {len(docs_groups)} documents.")

        # Step 5: Insert Persons in Bulk
        person_map = {} # t1_code -> person_id
        for p in db.query(Person.id, Person.code, Person.alias_name).filter(Person.business_id == business_id).all():
            if p.code:
                person_map[str(p.code)] = p.id
            if p.alias_name:
                person_map[p.alias_name] = p.id

        persons_to_insert = []
        name_to_codestr = {}
        seq_code = 0
        for code_str, (name, ptype) in person_items.items():
            if code_str in person_map or name in person_map:
                continue
            seq_code += 1
            name_to_codestr[name] = code_str
            legal_type = "legal" if ("شرکت" in name or "شركت" in name) else "natural"
            persons_to_insert.append({
                "business_id": business_id,
                "code": seq_code,
                "alias_name": name,
                "person_types": f'["{ptype}"]',
                "legal_entity_type": legal_type,
                "created_at": datetime.utcnow(),
                "updated_at": datetime.utcnow(),
            })

        if persons_to_insert:
            logger.info(f"Inserting {len(persons_to_insert)} persons...")
            # Insert in chunks of 500 to avoid huge statements
            for i in range(0, len(persons_to_insert), 500):
                chunk = persons_to_insert[i:i+500]
                db.bulk_insert_mappings(Person, chunk)
                db.commit()
            logger.info("Persons inserted successfully.")

            # Refresh person_map
            for p in db.query(Person.id, Person.code, Person.alias_name).filter(Person.business_id == business_id).all():
                if p.alias_name:
                    person_map[p.alias_name] = p.id
                    if p.alias_name in name_to_codestr:
                        person_map[name_to_codestr[p.alias_name]] = p.id
                if p.code:
                    person_map[str(p.code)] = p.id

        # Step 6: Create Documents & Document Lines
        logger.info(f"Creating {len(docs_groups)} documents and their lines...")
        # Sort documents chronologically by (year_str, doc_date_str, doc_no)
        sorted_doc_keys = sorted(docs_groups.keys(), key=lambda k: (docs_groups[k]["year_str"], docs_groups[k]["doc_date_str"], docs_groups[k]["doc_no"]))

        total_lines_inserted = 0
        total_docs_inserted = 0
        all_lines_to_insert = []

        for key in sorted_doc_keys:
            d_info = docs_groups[key]
            doc_no = d_info["doc_no"]
            year_str = d_info["year_str"]
            doc_date_str = d_info["doc_date_str"]
            lines = d_info["lines"]

            greg_date = parse_jalali_to_gregorian(doc_date_str)
            fiscal_year_id = fy_map[year_str]

            first_line_desc = lines[0]["description"] if lines else ""
            is_opening = (doc_no == 230 and "افتتاح" in first_line_desc) or ("افتتاح" in first_line_desc)
            doc_type = "opening_balance" if is_opening else "manual"
            doc_desc = first_line_desc or f"سند حسابداری شماره {doc_no}"

            doc = Document(
                code=str(doc_no),
                business_id=business_id,
                fiscal_year_id=fiscal_year_id,
                currency_id=1,
                created_by_user_id=OWNER_ID,
                registered_at=datetime.utcnow(),
                document_date=greg_date,
                document_type=doc_type,
                is_proforma=False,
                description=doc_desc,
            )
            db.add(doc)
            db.flush() # get doc.id

            total_docs_inserted += 1

            for line in lines:
                acc_code = line["acc_code"]
                acc_id = account_map.get(acc_code)
                t1_code = line["t1_code"]
                t1_name = line["t1_name"]
                
                # Bank account id
                bank_id = None
                if acc_code == "2601" and t1_code in bank_map:
                    bank_id = bank_map[t1_code]

                # Person id
                p_id = None
                if t1_code and t1_code in person_map:
                    p_id = person_map[t1_code]
                elif t1_name and t1_name in person_map:
                    p_id = person_map[t1_name]

                extra_info = {
                    "tafsil1_code": t1_code,
                    "tafsil1_name": t1_name,
                    "tafsil2_code": line["t2_code"],
                    "tafsil2_name": line["t2_name"],
                    "tafsil3_code": line["t3_code"],
                    "tafsil3_name": line["t3_name"],
                    "financial_center": line["financial_center"],
                    "shamsi_date": doc_date_str,
                }

                all_lines_to_insert.append({
                    "document_id": doc.id,
                    "account_id": acc_id,
                    "person_id": p_id,
                    "bank_account_id": bank_id,
                    "debit": line["debit"],
                    "credit": line["credit"],
                    "description": line["description"],
                    "extra_info": extra_info,
                    "created_at": datetime.utcnow(),
                    "updated_at": datetime.utcnow(),
                })

            if len(all_lines_to_insert) >= 5000:
                db.bulk_insert_mappings(DocumentLine, all_lines_to_insert)
                db.commit()
                total_lines_inserted += len(all_lines_to_insert)
                logger.info(f"Inserted {total_lines_inserted} lines ({total_docs_inserted}/{len(sorted_doc_keys)} documents)...")
                all_lines_to_insert = []

        if all_lines_to_insert:
            db.bulk_insert_mappings(DocumentLine, all_lines_to_insert)
            db.commit()
            total_lines_inserted += len(all_lines_to_insert)

        logger.info(f"=== Migration Finished Successfully! ===")
        logger.info(f"Business: سرویس (ID: {business_id})")
        logger.info(f"Total Documents: {total_docs_inserted}")
        logger.info(f"Total Lines: {total_lines_inserted}")
        logger.info(f"Total Persons: {len(person_items)}")
        logger.info(f"Total Bank Accounts: {len(banks_def)}")

    except Exception as e:
        db.rollback()
        logger.exception(f"Error during migration: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    run_import()
