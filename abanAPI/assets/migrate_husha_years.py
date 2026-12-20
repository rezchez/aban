import json
import os
import sys
from decimal import Decimal
from datetime import datetime
import jdatetime

from adapters.db.session import SessionLocal
from adapters.db.models.business import Business
from adapters.db.models.fiscal_year import FiscalYear
from adapters.db.models.account import Account
from adapters.db.models.person import Person
from adapters.db.models.bank_account import BankAccount
from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from sqlalchemy import func

BUSINESS_ID = 6674
USER_ID = 4924
CURRENCY_ID = 1

def shamsi_to_gregorian(s):
    if not s:
        return None
    s = s.strip().replace('-', '/')
    parts = s.split('/')
    if len(parts) != 3:
        return None
    try:
        y, m, d = int(parts[0]), int(parts[1]), int(parts[2])
        # Handle leap day edge cases in Shamsi
        if m == 12 and d == 30 and not jdatetime.date(y, 1, 1).isleap():
            d = 29
        return jdatetime.date(y, m, d).togregorian()
    except Exception as e:
        print(f"Date conversion error for '{s}': {e}")
        return None

def normalize_text(s):
    if not s:
        return ""
    return s.strip().replace("ي", "ی").replace("ك", "ک")

def run_migration():
    db = SessionLocal()
    b = db.query(Business).filter(Business.id == BUSINESS_ID).first()
    if not b:
        print(f"Business {BUSINESS_ID} not found!")
        return

    print(f"=== Starting migration for Business: {b.id} ({b.name}) ===")

    # 1. Load exported data
    with open('/run/media/hosein/92A816A5A81687BD/hesabix/hesabixAPI/assets/husha_export/base_accounts.json', 'r', encoding='utf-8-sig') as f:
        base_accounts_data = {item['code']: item for item in json.load(f)}

    with open('/run/media/hosein/92A816A5A81687BD/hesabix/hesabixAPI/assets/husha_export/index_codes.json', 'r', encoding='utf-8-sig') as f:
        index_codes_data = {item['code']: item for item in json.load(f)}

    # 2. Existing entities in Hesabix
    accs = db.query(Account).filter(Account.business_id == BUSINESS_ID).all()
    acc_by_code = {a.code: a for a in accs}
    print(f"Current accounts in Hesabix: {len(accs)}")

    persons = db.query(Person).filter(Person.business_id == BUSINESS_ID).all()
    person_by_alias = {normalize_text(p.alias_name): p for p in persons if p.alias_name}
    existing_person_codes = {p.code for p in persons if p.code}
    next_person_code = max(existing_person_codes or [0]) + 1
    print(f"Current persons in Hesabix: {len(persons)}, next code: {next_person_code}")

    banks = db.query(BankAccount).filter(BankAccount.business_id == BUSINESS_ID).all()
    bank_map = {
        '40001': next((b for b in banks if '95507647' in (b.account_number or b.name)), None),
        '40002': next((b for b in banks if '0112583793007' in (b.account_number or b.name)), None),
        '40003': next((b for b in banks if '0109363026001' in (b.account_number or b.name)), None),
        '40004': next((b for b in banks if '181304217682125001' in (b.account_number or b.name)), None),
        '40005': next((b for b in banks if '116836025' in (b.account_number or b.name)), None),
        '40006': next((b for b in banks if '116837978' in (b.account_number or b.name)), None),
    }
    print("Bank map resolved:", {k: v.id if v else None for k, v in bank_map.items()})

    # 3. Create missing Base Accounts
    def get_parent_account(code):
        for length in [8, 6, 4, 2]:
            prefix = code[:length]
            candidate = prefix + '0' * (10 - length)
            if candidate in acc_by_code:
                return acc_by_code[candidate]
            if prefix in acc_by_code:
                return acc_by_code[prefix]
        return None

    created_base = 0
    for code, item in sorted(base_accounts_data.items()):
        if code not in acc_by_code:
            parent = get_parent_account(code)
            new_acc = Account(
                name=item['name'],
                code=code,
                business_id=BUSINESS_ID,
                account_type='accounting_document',
                parent_id=parent.id if parent else None
            )
            db.add(new_acc)
            db.flush()
            acc_by_code[code] = new_acc
            created_base += 1
    if created_base > 0:
        db.commit()
        print(f"Created {created_base} missing base accounts in Hesabix.")

    # 4. Create missing Persons (Group 2)
    created_persons = 0
    for icode, item in sorted(index_codes_data.items()):
        if icode.startswith('2') and icode != '20000':
            norm_name = normalize_text(item['name'])
            if norm_name and norm_name not in person_by_alias:
                while next_person_code in existing_person_codes:
                    next_person_code += 1
                new_p = Person(
                    business_id=BUSINESS_ID,
                    code=next_person_code,
                    alias_name=item['name'],
                    person_types='["مشتری"]',
                    legal_entity_type='natural',
                )
                db.add(new_p)
                db.flush()
                existing_person_codes.add(next_person_code)
                person_by_alias[norm_name] = new_p
                created_persons += 1
                next_person_code += 1
    if created_persons > 0:
        db.commit()
        print(f"Created {created_persons} missing persons in Hesabix.")

    # 5. Create missing Sub-Accounts (10xxx, 30xxx and used 20xxx)
    # We inspect all documents to see which (base_code, suffix) pairs exist
    years = ['1398', '1399', '1400', '1401', '1402', '1403']
    created_subs = 0
    for y in years:
        with open(f'/run/media/hosein/92A816A5A81687BD/hesabix/hesabixAPI/assets/husha_export/documents_{y}.json', 'r', encoding='utf-8-sig') as f:
            docs = json.load(f)
        for doc in docs:
            for line in doc.get('lines', []):
                raw_code = line.get('acc_code', '').strip()
                if not raw_code:
                    continue
                base_code = raw_code[:10] if len(raw_code) >= 10 else raw_code
                suffix = raw_code[10:] if len(raw_code) >= 15 else '00000'
                if suffix != '00000':
                    g = suffix[0]
                    if g in ('1', '3'):
                        full_code = f"{base_code}-{suffix}"
                        if full_code not in acc_by_code:
                            parent = acc_by_code.get(base_code)
                            idx_item = index_codes_data.get(suffix)
                            name = idx_item['name'] if idx_item else 'تفصیل'
                            new_sub = Account(
                                name=name,
                                code=full_code,
                                business_id=BUSINESS_ID,
                                account_type='accounting_document',
                                parent_id=parent.id if parent else None
                            )
                            db.add(new_sub)
                            db.flush()
                            acc_by_code[full_code] = new_sub
                            created_subs += 1
    if created_subs > 0:
        db.commit()
        print(f"Created {created_subs} missing sub-accounts in Hesabix.")

    # 6. Fiscal Years Creation / Resolution
    fy_specs = {
        '1398': ('سال مالی 1398', '2019-03-21', '2020-03-19'),
        '1399': ('سال مالی 1399', '2020-03-20', '2021-03-20'),
        '1400': ('سال مالی 1400', '2021-03-21', '2022-03-20'),
        '1401': ('سال مالی 1401', '2022-03-21', '2023-03-20'),
        '1402': ('سال مالی 1402', '2023-03-21', '2024-03-19'),
        '1403': ('سال مالی 1403', '2024-03-20', '2025-03-20'),
    }

    fy_map = {}
    for y, (title, sdate, edate) in fy_specs.items():
        fy = db.query(FiscalYear).filter(
            FiscalYear.business_id == BUSINESS_ID,
            FiscalYear.title == title
        ).first()
        if not fy:
            fy = FiscalYear(
                business_id=BUSINESS_ID,
                title=title,
                start_date=datetime.strptime(sdate, '%Y-%m-%d').date(),
                end_date=datetime.strptime(edate, '%Y-%m-%d').date(),
                is_last=False,
                inventory_valuation_method='FIFO'
            )
            db.add(fy)
            db.flush()
            print(f"Created FiscalYear: {title} (ID: {fy.id})")
        else:
            print(f"Found existing FiscalYear: {title} (ID: {fy.id})")
        fy_map[y] = fy
    db.commit()

    # 7. Import Documents & Lines for each year
    for y in years:
        fy = fy_map[y]
        print(f"\n--- Importing Year {y} into FiscalYear {fy.id} ({fy.title}) ---")
        
        # Check existing documents for this fiscal year and clean if needed
        existing_doc_count = db.query(Document).filter(
            Document.business_id == BUSINESS_ID,
            Document.fiscal_year_id == fy.id
        ).count()
        if existing_doc_count > 0:
            print(f"  Cleaning {existing_doc_count} existing documents in fiscal year {fy.id}...")
            doc_ids = [d.id for d in db.query(Document.id).filter(
                Document.business_id == BUSINESS_ID,
                Document.fiscal_year_id == fy.id
            ).all()]
            db.query(DocumentLine).filter(DocumentLine.document_id.in_(doc_ids)).delete(synchronize_session=False)
            db.query(Document).filter(Document.id.in_(doc_ids)).delete(synchronize_session=False)
            db.commit()
            print("  Cleaned successfully.")

        with open(f'/run/media/hosein/92A816A5A81687BD/hesabix/hesabixAPI/assets/husha_export/documents_{y}.json', 'r', encoding='utf-8-sig') as f:
            docs = json.load(f)

        docs_created = 0
        lines_created = 0
        total_debit = Decimal(0)
        total_credit = Decimal(0)

        for d in docs:
            sanad_no = str(d.get('sanad_no', ''))
            sanad_date_raw = d.get('sanad_date', '')
            greg_date = shamsi_to_gregorian(sanad_date_raw)
            if not greg_date:
                greg_date = fy.start_date
                
            desc = d.get('description', '') or f"سند حسابداری شماره {sanad_no}"

            doc_obj = Document(
                business_id=BUSINESS_ID,
                fiscal_year_id=fy.id,
                currency_id=CURRENCY_ID,
                code=sanad_no,
                document_date=greg_date,
                document_type='manual',
                is_proforma=False,
                description=desc,
                created_by_user_id=USER_ID,
                extra_info={'legacy_doc_no': sanad_no, 'sanad_date_shamsi': sanad_date_raw, 'source': 'HAcount194'}
            )
            db.add(doc_obj)
            db.flush()
            docs_created += 1

            for l in d.get('lines', []):
                raw_code = l.get('acc_code', '').strip()
                base_code = raw_code[:10] if len(raw_code) >= 10 else raw_code
                suffix = raw_code[10:] if len(raw_code) >= 15 else '00000'
                
                line_desc = l.get('description', '') or desc
                deb = Decimal(l.get('debit', 0))
                crd = Decimal(l.get('credit', 0))
                
                total_debit += deb
                total_credit += crd

                acc_id = None
                p_id = None
                b_id = None

                # Determine target account and entities
                if suffix != '00000':
                    g = suffix[0]
                    idx_item = index_codes_data.get(suffix)
                    name = idx_item['name'] if idx_item else ''

                    if g == '4': # Bank
                        bank_obj = bank_map.get(suffix)
                        if bank_obj:
                            b_id = bank_obj.id
                        # Account for bank: if base_code-suffix exists, use it, else base_code
                        full_code = f"{base_code}-{suffix}"
                        if full_code in acc_by_code:
                            acc_id = acc_by_code[full_code].id
                        elif base_code in acc_by_code:
                            acc_id = acc_by_code[base_code].id
                    elif g == '2': # Person
                        norm_name = normalize_text(name)
                        if norm_name in person_by_alias:
                            p_id = person_by_alias[norm_name].id
                        full_code = f"{base_code}-{suffix}"
                        if full_code in acc_by_code:
                            acc_id = acc_by_code[full_code].id
                        elif base_code in acc_by_code:
                            acc_id = acc_by_code[base_code].id
                    elif g in ('1', '3'): # Detail
                        full_code = f"{base_code}-{suffix}"
                        if full_code in acc_by_code:
                            acc_id = acc_by_code[full_code].id
                        elif base_code in acc_by_code:
                            acc_id = acc_by_code[base_code].id
                    else: # Group 5 or other
                        full_code = f"{base_code}-{suffix}"
                        if full_code in acc_by_code:
                            acc_id = acc_by_code[full_code].id
                        elif base_code in acc_by_code:
                            acc_id = acc_by_code[base_code].id
                else:
                    if base_code in acc_by_code:
                        acc_id = acc_by_code[base_code].id

                # Fallback if no account resolved
                if not acc_id:
                    parent = get_parent_account(base_code)
                    acc_id = parent.id if parent else None

                line_obj = DocumentLine(
                    document_id=doc_obj.id,
                    account_id=acc_id,
                    person_id=p_id,
                    bank_account_id=b_id,
                    debit=deb,
                    credit=crd,
                    description=line_desc,
                    extra_info={
                        'radif': l.get('radif'),
                        'legacy_acc_code': raw_code,
                        'check_no': l.get('check_no'),
                        'check_date': l.get('check_date')
                    }
                )
                db.add(line_obj)
                lines_created += 1

        db.commit()
        print(f"  Year {y} Summary: docs={docs_created}, lines={lines_created}, Debit={total_debit:,.0f}, Credit={total_credit:,.0f}")
        diff = total_debit - total_credit
        if diff == 0:
            print("  BALANCED: Yes (Debit == Credit)")
        else:
            print(f"  BALANCED: No (Difference: {diff:,.0f})")

    db.close()
    print("\n=== ALL YEARS (1398-1403) SUCCESSFULLY IMPORTED INTO HESABIX! ===")

if __name__ == '__main__':
    run_migration()
