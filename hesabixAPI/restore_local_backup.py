import sys
import os
import json
import zipfile
import logging
from sqlalchemy import text, inspect
from adapters.db.session import get_db_session
from adapters.api.v1.business_backups import (
    _discover_scoped_tables,
    _sort_tables_for_insert_by_fks,
    _try_set_session_replication_role_replica,
    _reset_session_replication_role,
    _insert_table_from_backup_zip,
    is_backup_excluded_table,
)
from app.services.business_backup_schema_compat import (
    analyze_schema_diff,
    load_table_column_meta,
)
from app.services.business_backup_financial_policy import (
    finalize_financial_state_after_restore,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("restore_backup")

backup_file = "/tmp/backup.hbx"
if not os.path.exists(backup_file):
    print(f"Error: {backup_file} does not exist")
    sys.exit(1)

with get_db_session() as db:
    with zipfile.ZipFile(backup_file, "r") as zf:
        metadata = json.loads(zf.read("metadata.json").decode("utf-8"))
        print(f"Metadata loaded. Business ID: {metadata.get('business_id')}, Owner ID: {metadata.get('owner_id')}")
        
        # 1. Restore businesses table first
        conn = db.connection()
        replica_role_ok = _try_set_session_replication_role_replica(conn)
        print(f"session_replication_role replica: {replica_role_ok}")
        
        business_id = int(metadata.get("business_id", 6674))
        
        # Read businesses.jsonl
        with zf.open("tables/businesses.jsonl", "r") as f:
            for raw in f:
                if not raw.strip():
                    continue
                biz_row = json.loads(raw.decode("utf-8"))
                biz_id = int(biz_row["id"])
                # Ensure owner_id is 6151
                biz_row["owner_id"] = 6151
                cols = list(biz_row.keys())
                col_names = ", ".join([f'"{c}"' for c in cols])
                placeholders = ", ".join([f":{c}" for c in cols])
                conn.execute(
                    text(f'INSERT INTO businesses ({col_names}) VALUES ({placeholders}) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, owner_id = EXCLUDED.owner_id'),
                    biz_row
                )
                print(f"Inserted/updated business id {biz_id}: {biz_row.get('name')}")
        
        # 2. Scoped tables
        tables_info = _discover_scoped_tables(db)
        target_tables = [
            t for t in tables_info.keys()
            if t != "businesses" and not is_backup_excluded_table(t)
        ]
        target_tables = _sort_tables_for_insert_by_fks(db.get_bind(), target_tables)
        
        schema_inspector = inspect(db.get_bind())
        json_cols_cache = {}
        column_meta_cache = {}
        for t in target_tables:
            column_meta_cache[t] = load_table_column_meta(schema_inspector, t, conn)
            
        analyze_schema_diff(metadata, tables_info, target_tables, column_meta_cache)
        
        restored_counts = {}
        for table in target_tables:
            try:
                zf.getinfo(f"tables/{table}.jsonl")
            except KeyError:
                continue
                
            try:
                _insert_table_from_backup_zip(
                    conn,
                    zf,
                    table=table,
                    metadata=metadata,
                    tables_info=tables_info,
                    schema_inspector=schema_inspector,
                    new_business_id=business_id,
                    mode="replace",
                    json_cols_cache=json_cols_cache,
                    column_meta_cache=column_meta_cache,
                )
                cnt = conn.execute(text(f'SELECT count(*) FROM "{table}" WHERE business_id = :bid'), {"bid": business_id}).scalar()
                if cnt > 0:
                    restored_counts[table] = cnt
                    print(f"  -> Restored {table}: {cnt} rows")
            except Exception as e:
                logger.error(f"Error restoring table {table}: {e}")
                raise
                
        _reset_session_replication_role(conn, replica_role_ok)
        
        # 3. Finalize financial state
        try:
            finalize_financial_state_after_restore(db, business_id)
        except Exception as e:
            print(f"Note: finalize_financial_state warning: {e}")
        
        # 4. Fix sequences for all tables
        seq_query = text("""
            SELECT c.table_name, c.column_name, pg_get_serial_sequence(c.table_name, c.column_name) AS seq
            FROM information_schema.columns c
            WHERE c.table_schema = 'public' 
              AND c.column_default LIKE 'nextval%'
        """)
        seqs = conn.execute(seq_query).fetchall()
        for tbl, col, seq in seqs:
            if seq:
                try:
                    conn.execute(text(f"SELECT setval('{seq}', COALESCE((SELECT MAX({col}) FROM {tbl}), 1))"))
                except Exception as e:
                    pass
                    
        db.commit()
        print("SUCCESS! Backup restored completely.")
        print(f"Summary of restored tables: {restored_counts}")
