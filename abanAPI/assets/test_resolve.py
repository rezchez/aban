import json
import os
from adapters.db.session import SessionLocal
from adapters.db.models.account import Account
from adapters.db.models.person import Person
from adapters.db.models.bank_account import BankAccount

def test_resolve():
    db = SessionLocal()
    bid = 6674
    
    accs = db.query(Account).filter(Account.business_id == bid).all()
    acc_by_code = {a.code: a for a in accs}
    
    persons = db.query(Person).filter(Person.business_id == bid).all()
    person_by_name = {p.alias_name.strip(): p for p in persons if p.alias_name}
    
    banks = db.query(BankAccount).filter(BankAccount.business_id == bid).all()
    
    with open('/app/assets/husha_export/base_accounts.json', 'r', encoding='utf-8-sig') as f:
        base_accounts = {item['code']: item for item in json.load(f)}
        
    with open('/app/assets/husha_export/index_codes.json', 'r', encoding='utf-8-sig') as f:
        index_codes = {item['code']: item for item in json.load(f)}
        
    years = ['1398', '1399', '1400', '1401', '1402', '1403']
    
    missing_bases = set()
    missing_subaccs = set()
    missing_persons = set()
    
    total_lines = 0
    
    for y in years:
        with open(f'/app/assets/husha_export/documents_{y}.json', 'r', encoding='utf-8-sig') as f:
            docs = json.load(f)
            
        for doc in docs:
            for line in doc.get('lines', []):
                total_lines += 1
                raw_code = line.get('acc_code', '').strip()
                if not raw_code:
                    continue
                base_code = raw_code[:10] if len(raw_code) >= 10 else raw_code
                suffix = raw_code[10:] if len(raw_code) >= 15 else '00000'
                
                if base_code not in acc_by_code:
                    missing_bases.add((base_code, base_accounts.get(base_code, {}).get('name', '')))
                
                if suffix != '00000':
                    g = suffix[0]
                    idx_item = index_codes.get(suffix)
                    name = idx_item['name'] if idx_item else ''
                    
                    if g == '2':
                        if name and name.strip() not in person_by_name:
                            missing_persons.add((suffix, name))
                    elif g in ('1', '3'):
                        full_code = f"{base_code}-{suffix}"
                        if full_code not in acc_by_code:
                            missing_subaccs.add((full_code, base_code, suffix, name))
                            
    print(f"Total lines across 1398-1403: {total_lines}")
    print(f"Missing base accounts in Hesabix: {len(missing_bases)}")
    for b in list(missing_bases)[:15]:
        print("  Missing base:", b)
    print(f"Missing persons in Hesabix: {len(missing_persons)}")
    for p in list(missing_persons)[:15]:
        print("  Missing person:", p)
    print(f"Missing sub-accounts in Hesabix: {len(missing_subaccs)}")
    for s in list(missing_subaccs)[:15]:
        print("  Missing subacc:", s)
        
    db.close()

if __name__ == '__main__':
    test_resolve()
