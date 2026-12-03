import os
import sys
import json
import zipfile
import time
from datetime import datetime
from sqlalchemy import text, inspect
from adapters.db.session import SessionLocal, engine
from app.core.security import hash_password
from adapters.db.models.business_permission import BusinessPermission

TARGET_USER_ID = 4924
MIRROR_USER_ID = 6151

BACKUP_FILES = [
    "/home/hosein/Downloads/all_businesses_backups_complete/backup_business_6464_دبیرستان_نجم.hbx",
    "/home/hosein/Downloads/all_businesses_backups_complete/backup_business_6674_بسکتبال.hbx",
    "/home/hosein/Downloads/all_businesses_backups_complete/backup_business_6677_سرویس.hbx",
]

t0 = time.time()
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

with engine.connect() as conn:
    conn.execute(text("SET session_replication_role = 'replica'"))
    for tbl in business_tables:
        try:
            conn.execute(text(f'TRUNCATE TABLE "{tbl}" CASCADE'))
        except Exception as e:
            print(f"  Note on truncate {tbl}: {e}")
    conn.commit()
    conn.execute(text("SET session_replication_role = 'origin'"))
    conn.commit()

print("All business tables cleanly truncated!")

print("\n=======================================================")
print("STEP 2: ENSURING USERS (4924 and 6151)...")
pwd_hash = hash_password("12345678")

with engine.connect() as conn:
    # User 4924
    u4924 = conn.execute(text("SELECT id FROM users WHERE id = :uid"), {"uid": TARGET_USER_ID}).first()
    if not u4924:
        conn.execute(text("""
            INSERT INTO users (id, mobile, email, first_name, last_name, is_active, password_hash, email_verified, mobile_verified, referral_code, app_permissions, created_at, updated_at)
            VALUES (:uid, '+989120248407', '09120248407@hesabix.local', 'کاربر', 'حسابیکس', true, :pwd, true, true, 'ref4924', '{"superadmin": true}', NOW(), NOW())
        """), {"uid": TARGET_USER_ID, "pwd": pwd_hash})
    else:
        conn.execute(text("""
            UPDATE users SET password_hash = :pwd, is_active = true, app_permissions = '{"superadmin": true}' WHERE id = :uid
        """), {"uid": TARGET_USER_ID, "pwd": pwd_hash})

    # User 6151 (for FK references from backups)
    u6151 = conn.execute(text("SELECT id FROM users WHERE id = :uid"), {"uid": MIRROR_USER_ID}).first()
    if not u6151:
        conn.execute(text("""
            INSERT INTO users (id, mobile, email, first_name, last_name, is_active, password_hash, email_verified, mobile_verified, referral_code, app_permissions, created_at, updated_at)
            VALUES (:uid, '09120248407_old', 'old_user@hesabix.local', 'کاربر', 'حسابیکس', true, :pwd, true, true, 'ref6151', '{"superadmin": true}', NOW(), NOW())
        """), {"uid": MIRROR_USER_ID, "pwd": pwd_hash})
    else:
        conn.execute(text("""
            UPDATE users SET password_hash = :pwd, is_active = true, app_permissions = '{"superadmin": true}' WHERE id = :uid
        """), {"uid": MIRROR_USER_ID, "pwd": pwd_hash})

    conn.commit()
print("Users verified!")

print("\n=======================================================")
print("STEP 3: RESTORING 3 COMPLETE BACKUP FILES...")

PRIORITY_TABLES = [
    "businesses", "fiscal_years", "accounts", "person_groups", 
    "persons", "floating_tafsils", "bank_accounts", "petty_cash", 
    "cash_registers", "documents", "document_lines"
]

all_db_tables_set = set(all_tables)

for fp in BACKUP_FILES:
    if not os.path.exists(fp):
        print(f"Skipping {fp}: not found")
        continue

    print(f"\n--- Processing complete backup: {os.path.basename(fp)} ---")
    
    with zipfile.ZipFile(fp, "r") as zf:
        # 1. Business row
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
        
        with engine.connect() as conn:
            conn.execute(
                text(f'INSERT INTO businesses ({col_names}) VALUES ({placeholders}) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, owner_id = EXCLUDED.owner_id, deleted_at = NULL'),
                biz_row
            )
            conn.commit()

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
                print(f"  [SKIP] Table {table_name} not in DB schema")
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
            
            # Special sort for accounts to avoid parent_id self-ref issue if replication_role isn't active
            if table_name == "accounts":
                rows_none = [r for r in rows if r.get('parent_id') is None]
                rows_has = [r for r in rows if r.get('parent_id') is not None]
                rows = rows_none + rows_has

            batch_size = 2000
            t_start = time.time()
            with engine.connect() as conn:
                conn.execute(text("SET session_replication_role = 'replica'"))
                for i in range(0, len(rows), batch_size):
                    batch = rows[i:i + batch_size]
                    try:
                        conn.execute(insert_stmt, batch)
                    except Exception as e:
                        print(f"  [ERROR] batch {i} on {table_name}: {e}")
                        conn.rollback()
                        conn.execute(text("SET session_replication_role = 'replica'"))
                        break
                conn.commit()
                conn.execute(text("SET session_replication_role = 'origin'"))
                conn.commit()
                
            elapsed = time.time() - t_start
            print(f"  -> {table_name}: {len(rows):,} rows inserted ({elapsed:.2f}s)")

        # 3. Ensure permissions
        db_perm = SessionLocal()
        perm = db_perm.query(BusinessPermission).filter(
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
            db_perm.add(perm)
        else:
            perm.business_permissions = {"owner": True, "admin": True}
            perm.updated_at = datetime.utcnow()
        db_perm.commit()
        db_perm.close()
        print(f"  -> Owner permission set for user {TARGET_USER_ID} on {biz_name} ({biz_id})")

# Reset all sequences
print("\n=======================================================")
print("STEP 4: RESETTING POSTGRES SEQUENCES...")
seq_query = text("""
    SELECT c.table_name, c.column_name, pg_get_serial_sequence('"' || c.table_name || '"', c.column_name) AS seq
    FROM information_schema.columns c
    WHERE c.table_schema = 'public' 
      AND c.column_default LIKE 'nextval%'
""")
with engine.connect() as conn:
    seqs = conn.execute(seq_query).fetchall()
    for tbl, col, seq in seqs:
        if seq:
            try:
                conn.execute(text(f"SELECT setval('{seq}', COALESCE((SELECT MAX({col}) FROM \"{tbl}\"), 1))"))
            except Exception:
                pass
    conn.commit()
print("All sequences updated!")

print("\n=======================================================")
print("STEP 5: VERIFICATION SUMMARY:")
with engine.connect() as conn:
    for b in conn.execute(text("SELECT id, name FROM businesses ORDER BY id")).fetchall():
        b_id, b_name = b[0], b[1]
        d_count = conn.execute(text("SELECT count(*) FROM documents WHERE business_id = :bid"), {"bid": b_id}).scalar()
        l_count = conn.execute(text("SELECT count(*) FROM document_lines dl JOIN documents d ON dl.document_id = d.id WHERE d.business_id = :bid"), {"bid": b_id}).scalar()
        p_count = conn.execute(text("SELECT count(*) FROM persons WHERE business_id = :bid"), {"bid": b_id}).scalar()
        a_count = conn.execute(text("SELECT count(*) FROM accounts WHERE business_id = :bid"), {"bid": b_id}).scalar()
        fy = conn.execute(text("SELECT count(*) FROM fiscal_years WHERE business_id = :bid"), {"bid": b_id}).scalar()
        print(f"  Business {b_id}: {b_name:20} | Docs: {d_count:6,} | Lines: {l_count:8,} | FY: {fy} | Persons: {p_count:6,} | Accounts: {a_count:5,}")

total_time = time.time() - t0
print(f"\nALL 3 COMPLETE BACKUPS RESTORED IN {total_time:.2f}s!")
