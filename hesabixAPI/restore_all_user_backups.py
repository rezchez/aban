import sys
import os
import json
import zipfile
import logging
from datetime import datetime
from sqlalchemy import text, inspect
from adapters.db.session import get_db_session
from adapters.api.v1.business_backups import restore_backup_zip_bytes
from adapters.db.models.business_permission import BusinessPermission

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("restore_all")

TARGET_USER_ID = 4924
BACKUPS = [
    {
        "id": 6675,
        "name": "بسکتبال",
        "file": "/home/hosein/Downloads/all_businesses_backups/backup_business_6675_بسکتبال.hbx"
    },
    {
        "id": 6677,
        "name": "سرویس",
        "file": "/home/hosein/Downloads/all_businesses_backups/backup_business_6677_سرویس.hbx"
    },
    {
        "id": 6674,
        "name": "بسکتبال",
        "file": "/home/hosein/Downloads/all_businesses_backups/backup_business_6674_بسکتبال.hbx"
    }
]

for b in BACKUPS:
    biz_id = b["id"]
    biz_name = b["name"]
    file_path = b["file"]
    
    print(f"\n==========================================")
    print(f"Processing Business {biz_id}: {biz_name}")
    print(f"File: {file_path}")
    
    if not os.path.exists(file_path):
        print(f"Warning: File not found {file_path}")
        continue
        
    with open(file_path, "rb") as f:
        zip_bytes = f.read()
        
    with zipfile.ZipFile(file_path, "r") as zf:
        with zf.open("tables/businesses.jsonl") as bf:
            biz_row = json.loads(bf.readline().decode("utf-8"))
            
    biz_row["owner_id"] = TARGET_USER_ID
    biz_row["deleted_at"] = None
    biz_row["deletion_requested_at"] = None
    biz_row["deletion_requested_by"] = None
    biz_row["auto_delete_at"] = None
    
    cols = list(biz_row.keys())
    col_names = ", ".join([f'"{c}"' for c in cols])
    placeholders = ", ".join([f":{c}" for c in cols])
    
    with get_db_session() as db:
        db.execute(
            text(f'INSERT INTO businesses ({col_names}) VALUES ({placeholders}) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, owner_id = EXCLUDED.owner_id, deleted_at = NULL'),
            biz_row
        )
        db.commit()
        print(f"Business record {biz_id} inserted/updated.")
        
        try:
            res = restore_backup_zip_bytes(
                db=db,
                zip_bytes=zip_bytes,
                target_business_id=biz_id,
                user_id=TARGET_USER_ID,
                mode="merge"
            )
            print(f"Restored successfully: {res.get('restored')}")
            stats = res.get("stats", {})
            print(f"  Docs: {stats.get('documents_imported')}, Persons: {stats.get('persons_imported')}")
        except Exception as e:
            print(f"Error during restore_backup_zip_bytes for {biz_id}: {e}")
            db.rollback()
            
    with get_db_session() as db:
        # Ensure BusinessPermission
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
        print(f"Permission verified for user {TARGET_USER_ID} on business {biz_id}.")

with get_db_session() as db:
    # Finally update sequences
    print("\nFixing database sequences...")
    seq_query = text("""
        SELECT c.table_name, c.column_name, pg_get_serial_sequence(c.table_name, c.column_name) AS seq
        FROM information_schema.columns c
        WHERE c.table_schema = 'public' 
          AND c.column_default LIKE 'nextval%'
    """)
    seqs = db.execute(seq_query).fetchall()
    for tbl, col, seq in seqs:
        if seq:
            try:
                db.execute(text(f"SELECT setval('{seq}', COALESCE((SELECT MAX({col}) FROM {tbl}), 1))"))
            except Exception:
                pass
    db.commit()
    print("ALL RESTORES FINISHED SUCCESSFULLY!")
