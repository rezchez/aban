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

def run_migration_1404():
    db = SessionLocal()
    b = db.query(Business).filter(Business.id == BUSINESS_ID).first()
    if not b:
        print(f"Business {BUSINESS_ID} not found!")
        return

    print(f"=== Starting Year 1404 Migration for Business: {b.id} ({b.name}) ===")

    # 1. Load exported data
    with open('/run/media/hosein/92A816A5A81687BD/hesabix/hesabixAPI/assets/husha_export/base_accounts.json', 'r', encoding='utf-8-sig') as f:
        base_accounts_data = {item['code']: item for item in json.load(f)}

    with open('/run/media/hosein/92A816A5A81687BD/hesabix/hesabixAPI/assets/husha_export/index_codes.json', 'r', encoding='utf-8-sig') as f:
        index_codes_data = {item['code']: item for item in json.load(f)}

    with open('/run/media/hosein/92A816A5A81687BD/hesabix/hesabixAPI/assets/husha_export/documents_1404.json', 'r', encoding='utf-8-sig') as f:
        docs_1404 = json.load(f)

    # 2. Existing entities in Hesabix
    accs = db.query(Account).filter(Account.business_id == BUSINESS_ID).all()
    acc_by_code = {a.code: a for a in accs}

    persons = db.query(Person).filter(Person.business_id == BUSINESS_ID).all()
    person_by_alias = {normalize_text(p.alias_name): p for p in persons if p.alias_name}
    existing_person_codes = {p.code for p in persons if p.code}
    next_person_code = max(existing_person_codes or [0]) + 1

    banks = db.query(BankAccount).filter(BankAccount.business_id == BUSINESS_ID).all()
    bank_map = {
        '40001': next((b for b in banks if '95507647' in (b.account_number or b.name)), None),
        '40002': next((b for b in banks if '0112583793007' in (b.account_number or b.name)), None),
        '40003': next((b for b in banks if '0109363026001' in (b.account_number or b.name)), None),
        '40004': next((b for b in banks if '181304217682125001' in (b.account_number or b.name)), None),
        '40005': next((b for b in banks if '116836025' in (b.account_number or b.name)), None),
        '40006': next((b for b in banks if '116837978' in (b.account_number or b.name)), None),
    }

    def get_parent_account(code):
        for length in [8, 6, 4, 2]:
            prefix = code[:length]
            candidate = prefix + '0' * (10 - length)
            if candidate in acc_by_code:
                return acc_by_code[candidate]
            if prefix in acc_by_code:
                return acc_by_code[prefix]
        return None

    # Check missing sub-accounts or accounts specifically referenced in 1404
    created_subs = 0
    for doc in docs_1404:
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
        print(f"Created {created_subs} missing sub-accounts for 1404.")

    # 3. Locate Fiscal Year 1404
    fy = db.query(FiscalYear).filter(
        FiscalYear.business_id == BUSINESS_ID,
        FiscalYear.title.like('%1404%')
    ).first()

    if not fy:
        print("Fiscal year 1404 not found! Creating one...")
        fy = FiscalYear(
            business_id=BUSINESS_ID,
            title='سال مالی 1404',
            start_date=datetime.strptime('2025-03-21', '%Y-%m-%d').date(),
            end_date=datetime.strptime('2026-03-20', '%Y-%m-%d').date(),
            is_last=False,
            inventory_valuation_method='FIFO'
        )
        db.add(fy)
        db.flush()
        db.commit()

    print(f"Target Fiscal Year: ID={fy.id}, Title='{fy.title}'")

    # 4. Clean existing documents in Fiscal Year 1404
    existing_docs = db.query(Document).filter(
        Document.business_id == BUSINESS_ID,
        Document.fiscal_year_id == fy.id
    ).all()
    if existing_docs:
        print(f"Cleaning {len(existing_docs)} existing documents in 1404...")
        doc_ids = [d.id for d in existing_docs]
        db.query(DocumentLine).filter(DocumentLine.document_id.in_(doc_ids)).delete(synchronize_session=False)
        db.query(Document).filter(Document.id.in_(doc_ids)).delete(synchronize_session=False)
        db.commit()
        print("Cleaned existing documents successfully.")

    # 5. Insert documents and lines
    docs_created = 0
    lines_created = 0
    total_debit = Decimal(0)
    total_credit = Decimal(0)

    for d in docs_1404:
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
            extra_info={'legacy_doc_no': sanad_no, 'sanad_date_shamsi': sanad_date_raw, 'source': 'HAcount194_1404'}
        )
        db.add(doc_obj)
        db.flush()
        docs_created += 1

        for l in d.get('lines', []):
            raw_code = l.get('acc_code', '').strip()
            base_code = raw_code[:10] if len(raw_code) >= 10 else raw_code
            suffix = raw_code[10:] if len(raw_code) >= 15 else '00000'
            
            line_desc = l.get('description', '') or desc
            deb = Decimal(str(l.get('debit', 0)))
            crd = Decimal(str(l.get('credit', 0)))
            
            total_debit += deb
            total_credit += crd

            acc_id = None
            p_id = None
            b_id = None

            if suffix != '00000':
                g = suffix[0]
                idx_item = index_codes_data.get(suffix)
                name = idx_item['name'] if idx_item else ''

                if g == '4': # Bank
                    bank_obj = bank_map.get(suffix)
                    if bank_obj:
                        b_id = bank_obj.id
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
    print(f"\n1404 Migration Completed:")
    print(f"  Docs created: {docs_created}")
    print(f"  Lines created: {lines_created}")
    print(f"  Total Debit:  {total_debit:,.0f}")
    print(f"  Total Credit: {total_credit:,.0f}")
    print(f"  Difference:   {(total_debit - total_credit):,.0f}")
    print(f"  Balanced:     {total_debit == total_credit}")

    # 6. Overall Business Status
    print("\n=== All Fiscal Years in Hesabix for Business 6674 ===")
    all_fys = db.query(FiscalYear).filter(FiscalYear.business_id == BUSINESS_ID).order_by(FiscalYear.title).all()
    for f in all_fys:
        d_count = db.query(Document).filter(Document.fiscal_year_id == f.id).count()
        sums = db.query(
            func.coalesce(func.sum(DocumentLine.debit), 0),
            func.coalesce(func.sum(DocumentLine.credit), 0)
        ).join(Document, DocumentLine.document_id == Document.id).filter(Document.fiscal_year_id == f.id).first()
        deb_sum, crd_sum = sums
        bal = "✓ تراز" if deb_sum == crd_sum and deb_sum > 0 else ("(خالی)" if deb_sum == 0 else "✗ ناتراز")
        print(f"  {f.title:<18} (ID: {f.id}): docs={d_count:<5} | بدهکار: {deb_sum:>18,.0f} | بستانکار: {crd_sum:>18,.0f} | {bal}")

    db.close()

if __name__ == '__main__':
    run_migration_1404()
