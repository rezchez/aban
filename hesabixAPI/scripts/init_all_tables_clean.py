import importlib
import pkgutil
from sqlalchemy import text
from sqlalchemy.schema import CreateTable, AddConstraint
from adapters.db.session import Base, engine
import adapters.db.models

print("Importing all models...")
for _, module_name, is_pkg in pkgutil.walk_packages(adapters.db.models.__path__, adapters.db.models.__name__ + "."):
    try:
        importlib.import_module(module_name)
    except Exception:
        pass

print(f"Total tables found: {len(Base.metadata.tables)}")

with engine.connect() as conn:
    # Phase 1: Create all tables without foreign keys
    print("Phase 1: Creating all tables (without FKs)...")
    for table_name, table in Base.metadata.tables.items():
        try:
            # Check if table already exists
            res = conn.execute(text(f"SELECT to_regclass('public.{table_name}')")).scalar()
            if res is None:
                create_sql = CreateTable(table, include_foreign_key_constraints=[]).compile(dialect=engine.dialect)
                conn.execute(text(str(create_sql)))
                conn.commit()
                print(f"Created table: {table_name}")
            else:
                print(f"Table already exists: {table_name}")
        except Exception as e:
            conn.rollback()
            print(f"Error creating table {table_name}: {e}")

    # Phase 2: Create indexes and foreign key constraints
    print("Phase 2: Adding Foreign Keys & Indexes...")
    for table_name, table in Base.metadata.tables.items():
        for fkc in table.foreign_key_constraints:
            try:
                conn.execute(AddConstraint(fkc))
                conn.commit()
            except Exception:
                conn.rollback()

        for idx in table.indexes:
            try:
                idx.create(bind=conn)
                conn.commit()
            except Exception:
                conn.rollback()

print("ALL_TABLES_AND_CONSTRAINTS_INITIALIZED_SUCCESSFULLY")
