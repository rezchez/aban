import os
import sys
import json
import zipfile
from datetime import datetime
from sqlalchemy import text, inspect
from adapters.db.session import SessionLocal
from app.core.security import hash_password
from adapters.db.models.business_permission import BusinessPermission

TARGET_USER_ID = 4924
MIRROR_USER_ID = 6151

BACKUP_FILES = [
    "/home/hosein/Downloads/all_businesses_backups/backup_business_6464_دبیرستان_نجم.hbx",
    "/home/hosein/Downloads/all_businesses_backups/backup_business_6675_بسکتبال.hbx",
    "/home/hosein/Downloads/all_businesses_backups/backup_business_6677_سرویس.hbx",
    "/home/hosein/Downloads/all_businesses_backups/backup_business_6674_بسکتبال.hbx"
]

db = SessionLocal()
insp = inspect(db.get_bind())
all_tables = insp.get_table_names()

system_tables = {
    'alembic_version', 'users', 'currencies', 'system_settings', 
    'tax_types', 'tax_units', 'tax_product_codes', 'api_keys'
}

business_tables = [t for t in all_tables if t not in system_tables]

print("=======================================================")
print(f"STEP 1: TRUNCATING {len(business_tables)} BUSINESS TABLES (RAW/CLEAN DB)...")
db.execute(text("SET session_replication_role = 'replica'"))
db.commit()

for tbl in business_tables:
    try:
        db.execute(text(f'TRUNCATE TABLE "{tbl}" CASCADE'))
    except Exception as e:
        print(f"  Note on truncate {tbl}: {e}")
db.commit()
print("All business tables cleanly truncated!")

print("\n=======================================================")
print("STEP 2: ENSURING USERS (4924 and 6151)...")
# User 4924
pwd_hash = hash_password("12345678")
u4924 = db.execute(text("SELECT id FROM users WHERE id = :uid"), {"uid": TARGET_USER_ID}).first()
if not u4924:
    db.execute(text("""
        INSERT INTO users (id, mobile, email, first_name, last_name, is_active, password_hash, email_verified, mobile_verified, referral_code, app_permissions, created_at, updated_at)
        VALUES (:uid, '+989120248407', '09120248407@hesabix.local', 'کاربر', 'حسابیکس', true, :pwd, true, true, 'ref4924', '{"superadmin": true}', NOW(), NOW())
    """), {"uid": TARGET_USER_ID, "pwd": pwd_hash})
else:
    db.execute(text("""
        UPDATE users SET password_hash = :pwd, is_active = true, app_permissions = '{"superadmin": true}' WHERE id = :uid
    """), {"uid": TARGET_USER_ID, "pwd": pwd_hash})

# User 6151 (for FK references from backups)
u6151 = db.execute(text("SELECT id FROM users WHERE id = :uid"), {"uid": MIRROR_USER_ID}).first()
if not u6151:
    db.execute(text("""
        INSERT INTO users (id, mobile, email, first_name, last_name, is_active, password_hash, email_verified, mobile_verified, referral_code, app_permissions, created_at, updated_at)
        VALUES (:uid, '09120248407_old', 'old_user@hesabix.local', 'کاربر', 'حسابیکس', true, :pwd, true, true, 'ref6151', '{"superadmin": true}', NOW(), NOW())
    """), {"uid": MIRROR_USER_ID, "pwd": pwd_hash})
else:
    db.execute(text("""
        UPDATE users SET password_hash = :pwd, is_active = true, app_permissions = '{"superadmin": true}' WHERE id = :uid
    """), {"uid": MIRROR_USER_ID, "pwd": pwd_hash})

db.commit()
print("Users verified!")

print("\n=======================================================")
print("STEP 3: RESTORING 4 BACKUP FILES...")

PRIORITY_TABLES = [
    "businesses", "fiscal_years", "accounts", "person_groups", 
    "persons", "bank_accounts", "petty_cash", "cash_registers", 
    "floating_tafsils", "documents"
]

all_db_tables_set = set(all_tables)

for fp in BACKUP_FILES:
    if not os.path.exists(fp):
        print(f"Skipping {fp}: not found")
        continue

    print(f"\n--- Processing backup: {os.path.basename(fp)} ---")
    
    with zipfile.ZipFile(fp, "r") as zf:
        # 1. Business row
        if "tables/businesses.jsonl" in zf.namelist():
            with zf.open("tables/businesses.jsonl") as bf:
                biz_row = json.loads(bf.readline().decode("utf-8"))
            
            biz_id = int(biz_row["id"])
            biz_name = biz_row.get("name")
            print(f"Business: ID={biz_id}, Name='{biz_name}'")
            
            biz_row["owner_id"] = TARGET_USER_ID
            biz_row["deleted_at"] = None
            biz_row["deletion_requested_at"] = None
            biz_row["deletion_requested_by"] = None
            biz_row["auto_delete_at"] = None
            
            cols = list(biz_row.keys())
            col_names = ", ".join([f'"{c}"' for c in cols])
            placeholders = ", ".join([f":{c}" for c in cols])
            db.execute(
                text(f'INSERT INTO businesses ({col_names}) VALUES ({placeholders}) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, owner_id = EXCLUDED.owner_id, deleted_at = NULL'),
                biz_row
            )
            db.commit()

        # 2. Table files
        table_files = [n for n in zf.namelist() if n.startswith("tables/") and n.endswith(".jsonl")]
        
        def table_sort_key(name):
            t_name = name.replace("tables/", "").replace(".jsonl", "")
            if t_name in PRIORITY_TABLES:
                return (0, PRIORITY_TABLES.index(t_name))
            return (1, t_name)
            
        table_files.sort(key=table_sort_key)
        
        for tf in table_files:
            table_name = tf.replace("tables/", "").replace(".jsonl", "")
            if table_name == "businesses":
                continue
            if table_name not in all_db_tables_set:
                continue
                
            db_cols = {c["name"] for c in insp.get_columns(table_name)}
            
            rows = []
            with zf.open(tf) as f:
                for line in f:
                    if not line.strip():
                        continue
                    r = json.loads(line.decode("utf-8"))
                    filtered = {k: v for k, v in r.items() if k in db_cols}
                    for k, v in filtered.items():
                        if isinstance(v, (dict, list)):
                            filtered[k] = json.dumps(v, ensure_ascii=False)
                    rows.append(filtered)
                    
            if not rows:
                continue
                
            cols = list(rows[0].keys())
            col_names = ", ".join([f'"{c}"' for c in cols])
            placeholders = ", ".join([f":{c}" for c in cols])
            insert_stmt = text(f'INSERT INTO "{table_name}" ({col_names}) VALUES ({placeholders}) ON CONFLICT DO NOTHING')
            
            batch_size = 500
            for i in range(0, len(rows), batch_size):
                batch = rows[i:i + batch_size]
                try:
                    db.execute(insert_stmt, batch)
                except Exception as e:
                    print(f"  [ERROR] batch {i} on {table_name}: {e}")
                    db.rollback()
                    db.execute(text("SET session_replication_role = 'replica'"))
                    break
                    
            db.commit()
            print(f"  -> {table_name}: {len(rows)} rows")

        # 3. Ensure permissions
        perm = db.query(BusinessPermission).filter(
            BusinessPermission.business_id == biz_id,
            BusinessPermission.user_id == TARGET_USER_ID
        ).first()
        if not perm:
            perm = BusinessPermission(
                business_id=biz_id,
                user_id=TARGET_USER_ID,
                business_permissions={"owner": True, "admin": True},
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            db.add(perm)
        else:
            perm.business_permissions = {"owner": True, "admin": True}
            perm.updated_at = datetime.utcnow()
        db.commit()
        print(f"  -> Owner permission set for user {TARGET_USER_ID} on {biz_name} ({biz_id})")

# Re-enable foreign key constraints
db.execute(text("SET session_replication_role = 'origin'"))
db.commit()

# Reset all sequences
print("\n=======================================================")
print("STEP 4: RESETTING POSTGRES SEQUENCES...")
seq_query = text("""
    SELECT c.table_name, c.column_name, pg_get_serial_sequence('"' || c.table_name || '"', c.column_name) AS seq
    FROM information_schema.columns c
    WHERE c.table_schema = 'public' 
      AND c.column_default LIKE 'nextval%'
""")
seqs = db.execute(seq_query).fetchall()
for tbl, col, seq in seqs:
    if seq:
        try:
            db.execute(text(f"SELECT setval('{seq}', COALESCE((SELECT MAX({col}) FROM \"{tbl}\"), 1))"))
        except Exception:
            pass
db.commit()
print("All sequences updated!")

print("\n=======================================================")
print("VERIFICATION SUMMARY:")
for b in db.execute(text("SELECT id, name FROM businesses ORDER BY id")).fetchall():
    b_id, b_name = b[0], b[1]
    d_count = db.execute(text("SELECT count(*) FROM documents WHERE business_id = :bid"), {"bid": b_id}).scalar()
    p_count = db.execute(text("SELECT count(*) FROM persons WHERE business_id = :bid"), {"bid": b_id}).scalar()
    a_count = db.execute(text("SELECT count(*) FROM accounts WHERE business_id = :bid"), {"bid": b_id}).scalar()
    fy = db.execute(text("SELECT count(*) FROM fiscal_years WHERE business_id = :bid"), {"bid": b_id}).scalar()
    print(f"  Business {b_id}: {b_name} | Docs: {d_count} | Fiscal Years: {fy} | Persons: {p_count} | Accounts: {a_count}")

print("DONE!")
