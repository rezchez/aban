import json
import sys
from sqlalchemy import text
from adapters.db.session import get_db_session

sys.stdout.reconfigure(encoding='utf-8')

# 1. Load cloud accounts to get code -> parent_code mapping
with open('/tmp/cloud_accounts_6464.json', 'r', encoding='utf-8') as f:
    cloud_items = json.load(f)

cloud_by_id = {it['id']: it for it in cloud_items}
code_to_parent_code = {}
for it in cloud_items:
    pid = it.get('parent_id')
    if pid is not None and pid in cloud_by_id:
        code_to_parent_code[it['code']] = cloud_by_id[pid]['code']
    else:
        code_to_parent_code[it['code']] = None

print(f"Loaded {len(code_to_parent_code)} account code relationships from cloud data.")

with get_db_session() as db:
    business_id = 6464
    
    # 2. Get all accounts for business 6464 in local DB
    local_accounts = db.execute(
        text("SELECT id, code, name, parent_id FROM accounts WHERE business_id = :bid"),
        {"bid": business_id}
    ).fetchall()
    print(f"Found {len(local_accounts)} accounts for business {business_id} in local DB.")
    
    local_by_code = {a[1]: a[0] for a in local_accounts}
    
    # 3. Update parent_id for each account
    updated_count = 0
    root_count = 0
    for a in local_accounts:
        acc_id = a[0]
        code = a[1]
        
        target_parent_code = code_to_parent_code.get(code)
        if target_parent_code:
            target_parent_id = local_by_code.get(target_parent_code)
            if target_parent_id:
                db.execute(
                    text("UPDATE accounts SET parent_id = :pid WHERE id = :id"),
                    {"pid": target_parent_id, "id": acc_id}
                )
                updated_count += 1
            else:
                print(f"Warning: Parent code {target_parent_code} for account {code} not found in local DB!")
        else:
            # Root account
            db.execute(
                text("UPDATE accounts SET parent_id = NULL WHERE id = :id"),
                {"id": acc_id}
            )
            root_count += 1
            
    db.commit()
    print(f"Successfully updated {updated_count} accounts with correct parent_id.")
    print(f"Configured {root_count} root accounts (parent_id = NULL).")
    
    # 4. Verification
    # Check tree structure
    roots = db.execute(
        text("SELECT id, code, name FROM accounts WHERE business_id = :bid AND parent_id IS NULL ORDER BY code"),
        {"bid": business_id}
    ).fetchall()
    print(f"\nRoot accounts in DB ({len(roots)}):")
    for r in roots:
        # Count children
        child_count = db.execute(
            text("SELECT count(*) FROM accounts WHERE parent_id = :pid"),
            {"pid": r[0]}
        ).scalar()
        print(f"  Root id={r[0]}, code={r[1]}, name={r[2]} -> {child_count} children")
        
    # Check custom accounts under parent 7
    p7_id = local_by_code.get('7')
    custom_under_7 = db.execute(
        text("SELECT id, code, name FROM accounts WHERE parent_id = :pid AND code LIKE '72%' ORDER BY code"),
        {"pid": p7_id}
    ).fetchall()
    print(f"\nCustom accounts directly under Account 7 ({len(custom_under_7)}):")
    for c in custom_under_7[:5]:
        print(f"  id={c[0]}, code={c[1]}, name={c[2]}")
    print(f"  ... and {len(custom_under_7) - 5} more.")

    # Check custom accounts under 602
    p602_id = local_by_code.get('602')
    custom_under_602 = db.execute(
        text("SELECT id, code, name FROM accounts WHERE parent_id = :pid AND code LIKE '6020%' ORDER BY code"),
        {"pid": p602_id}
    ).fetchall()
    print(f"\nCustom accounts directly under Account 602 ({len(custom_under_602)}):")
    for c in custom_under_602:
        print(f"  id={c[0]}, code={c[1]}, name={c[2]}")
