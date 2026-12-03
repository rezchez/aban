import os
import sys
import json
import zipfile
from datetime import datetime
from sqlalchemy import text, inspect
from adapters.db.session import SessionLocal
from adapters.db.models.business_permission import BusinessPermission

TARGET_USER_ID = 4924
BACKUP_FILES = [
    "/home/hosein/Downloads/all_businesses_backups/backup_business_6464_دبیرستان_نجم.hbx",
    "/home/hosein/Downloads/all_businesses_backups/backup_business_6675_بسکتبال.hbx",
    "/home/hosein/Downloads/all_businesses_backups/backup_business_6677_سرویس.hbx",
    "/home/hosein/Downloads/all_businesses_backups/backup_business_6674_بسکتبال.hbx"
]

db = SessionLocal()
insp = inspect(db.get_bind())
all_db_tables = set(insp.get_table_names())

# Turn off foreign key constraints during import for pure speed and reliability
db.execute(text("SET session_replication_role = 'replica'"))
db.commit()

# Order of precedence for key tables
PRIORITY_TABLES = [
    "businesses", "fiscal_years", "accounts", "person_groups", 
    "persons", "bank_accounts", "petty_cash", "cash_registers", 
    "floating_tafsils", "documents"
]

for fp in BACKUP_FILES:
    if not os.path.exists(fp):
        print(f"Skipping {fp}: not found")
        continue

    print(f"\n=======================================================")
    print(f"IMPORTING: {os.path.basename(fp)}")
    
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

        # 2. Get list of all table files
        table_files = [n for n in zf.namelist() if n.startswith("tables/") and n.endswith(".jsonl")]
        # Sort by priority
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
            if table_name not in all_db_tables:
                print(f"  [SKIP] Table {table_name} does not exist in DB")
                continue
                
            db_cols = {c["name"] for c in insp.get_columns(table_name)}
            
            # Read all rows
            rows = []
            with zf.open(tf) as f:
                for line in f:
                    if not line.strip():
                        continue
                    r = json.loads(line.decode("utf-8"))
                    # Filter only columns existing in DB
                    filtered = {k: v for k, v in r.items() if k in db_cols}
                    # Map dict/list to json string if json column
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
            inserted = 0
            for i in range(0, len(rows), batch_size):
                batch = rows[i:i + batch_size]
                try:
                    res = db.execute(insert_stmt, batch)
                    inserted += len(batch)
                except Exception as e:
                    print(f"  [ERROR] batch {i} on {table_name}: {e}")
                    db.rollback()
                    db.execute(text("SET session_replication_role = 'replica'"))
                    break
                    
            db.commit()
            print(f"  -> {table_name}: processed {len(rows)} rows")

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
        print(f"  -> Permission granted for user {TARGET_USER_ID} on business {biz_id}")

# Re-enable standard foreign key checks
db.execute(text("SET session_replication_role = 'origin'"))
db.commit()

# Reset sequences
print("\nResetting sequences...")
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
print("IMPORT ALL COMPLETE!")
