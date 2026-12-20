from adapters.db.session import SessionLocal
from adapters.db.models.account import Account

db = SessionLocal()

def matches_expense(a):
    t = (a.account_type or '').lower()
    if 'expense' in t or 'cost' in t: return True
    c = a.code.replace('-', '').strip()
    if c.startswith(('7', '07', '06', '8', '08')): return True
    n = a.name.replace('ي', 'ی').replace('ك', 'ک')
    if 'هزینه' in n: return True
    return False

def matches_income(a):
    t = (a.account_type or '').lower()
    if 'income' in t or 'revenue' in t or 'sale' in t: return True
    c = a.code.replace('-', '').strip()
    if c.startswith(('6', '04', '4', '05', '5')): return True
    n = a.name.replace('ي', 'ی').replace('ك', 'ک')
    if 'درآمد' in n or 'فروش' in n: return True
    return False

for biz_id in [6674, 6675]:
    accs = db.query(Account).filter(Account.business_id == biz_id).all()
    exp_count = 0
    inc_count = 0
    for a in accs:
        # Only adjust generic accounting_document accounts
        if a.account_type in ('accounting_document', None):
            if matches_expense(a):
                a.account_type = 'expense'
                exp_count += 1
            elif matches_income(a):
                a.account_type = 'income'
                inc_count += 1
    db.commit()
    print(f"Business {biz_id}: Updated {exp_count} accounts to 'expense', {inc_count} accounts to 'income'.")

db.close()
