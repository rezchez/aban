import csv
import json
import os
import openpyxl
from datetime import datetime
from adapters.db.session import get_db_session
from adapters.db.models.document import Document
from sqlalchemy import text

def run():
    with get_db_session() as db:
        conn = db.connection()
        print("Starting document lines population...")

        # Disable FK checks for bulk insertion
        conn.execute(text("SET session_replication_role = 'replica'"))

        # Clear existing lines if any
        conn.execute(text("DELETE FROM document_lines WHERE document_id IN (SELECT id FROM documents WHERE business_id = 6674)"))
        
        insert_stmt = text("""
            INSERT INTO document_lines 
            (document_id, account_id, person_id, product_id, bank_account_id, cash_register_id, petty_cash_id, check_id, quantity, debit, credit, exchange_rate, debit_base, credit_base, description, created_at, updated_at)
            VALUES 
            (:document_id, :account_id, :person_id, :product_id, :bank_account_id, :cash_register_id, :petty_cash_id, :check_id, :quantity, :debit, :credit, :exchange_rate, :debit_base, :credit_base, :description, :created_at, :updated_at)
        """)

        # 1. 1404 Documents
        doc_1404_map = {}
        for d in db.query(Document).filter(Document.business_id == 6674, Document.fiscal_year_id == 6725).all():
            doc_1404_map[str(d.code).strip()] = d.id

        print(f"Loaded {len(doc_1404_map)} documents for 1404.")
        
        lines_1404 = []
        with open("/tmp/1404.csv", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            for r in reader:
                doc_no = str(r.get("doc_no") or r.get('"doc_no"') or "").strip().strip('"')
                doc_id = doc_1404_map.get(doc_no)
                if not doc_id:
                    continue
                
                acct_id = int(r["hesabix_account_id"]) if r.get("hesabix_account_id") and r["hesabix_account_id"].strip() else None
                person_id = int(r["person_id"]) if r.get("person_id") and r["person_id"].strip() else None
                bank_id = int(r["bank_account_id"]) if r.get("bank_account_id") and r["bank_account_id"].strip() else None
                debit = float(r.get("debit") or 0)
                credit = float(r.get("credit") or 0)
                desc = r.get("line_desc") or r.get("doc_desc") or ""

                lines_1404.append({
                    "document_id": doc_id,
                    "account_id": acct_id,
                    "person_id": person_id,
                    "product_id": None,
                    "bank_account_id": bank_id,
                    "cash_register_id": None,
                    "petty_cash_id": None,
                    "check_id": None,
                    "quantity": None,
                    "debit": debit,
                    "credit": credit,
                    "exchange_rate": 1,
                    "debit_base": debit,
                    "credit_base": credit,
                    "description": desc,
                    "created_at": datetime.utcnow(),
                    "updated_at": datetime.utcnow()
                })

        print(f"Prepared {len(lines_1404)} lines for 1404.")
        if lines_1404:
            conn.execute(insert_stmt, lines_1404)
            print("Inserted 1404 lines.")

        # 2. 1405 Tejarat Bank Statement
        wb = openpyxl.load_workbook("/tmp/tejarat.xlsx", data_only=True)
        ws = wb.active
        
        def num(val):
            if val is None: return 0.0
            s = str(val).strip().replace(',', '').replace('٬', '').replace('،', '')
            try: return float(s)
            except: return 0.0

        excel_rows = []
        for r in range(19, ws.max_row + 1):
            date_val = ws.cell(row=r, column=15).value
            credit_side = num(ws.cell(row=r, column=11).value)
            debit_side = num(ws.cell(row=r, column=12).value)
            if date_val and (credit_side > 0 or debit_side > 0):
                desc = str(ws.cell(row=r, column=8).value or '').strip()
                doc = str(ws.cell(row=r, column=6).value or '').strip()
                excel_rows.append({
                    "bank_debit": credit_side,
                    "bank_credit": debit_side,
                    "desc": desc,
                    "doc": doc
                })

        doc_1405_map = {}
        for d in db.query(Document).filter(Document.business_id == 6674, Document.fiscal_year_id == 6719).all():
            doc_1405_map[str(d.code).strip()] = d.id

        bankAccountId = 4842
        bankLedgerId = 1001
        unknownId = 1353

        lines_1405 = []
        for i, r in enumerate(excel_rows):
            code = f"BS1405-{i+1:04d}"
            doc_id = doc_1405_map.get(code)
            if not doc_id:
                continue
            
            amount = r["bank_debit"] if r["bank_debit"] > 0 else r["bank_credit"]
            desc = r["desc"] if r["desc"] else f"گردش حساب بانک تجارت هدایت - شماره سند {r['doc']}"

            # Bank line
            lines_1405.append({
                "document_id": doc_id,
                "account_id": bankLedgerId,
                "person_id": None,
                "product_id": None,
                "bank_account_id": bankAccountId,
                "cash_register_id": None,
                "petty_cash_id": None,
                "check_id": None,
                "quantity": None,
                "debit": amount if r["bank_debit"] > 0 else 0,
                "credit": amount if r["bank_credit"] > 0 else 0,
                "exchange_rate": 1,
                "debit_base": amount if r["bank_debit"] > 0 else 0,
                "credit_base": amount if r["bank_credit"] > 0 else 0,
                "description": desc,
                "created_at": datetime.utcnow(),
                "updated_at": datetime.utcnow()
            })

            # Counterparty line
            lines_1405.append({
                "document_id": doc_id,
                "account_id": unknownId,
                "person_id": None,
                "product_id": None,
                "bank_account_id": None,
                "cash_register_id": None,
                "petty_cash_id": None,
                "check_id": None,
                "quantity": None,
                "debit": amount if r["bank_credit"] > 0 else 0,
                "credit": amount if r["bank_debit"] > 0 else 0,
                "exchange_rate": 1,
                "debit_base": amount if r["bank_credit"] > 0 else 0,
                "credit_base": amount if r["bank_debit"] > 0 else 0,
                "description": f"طرف حساب - {desc}",
                "created_at": datetime.utcnow(),
                "updated_at": datetime.utcnow()
            })

        print(f"Prepared {len(lines_1405)} lines for 1405 Tejarat bank statement.")
        if lines_1405:
            conn.execute(insert_stmt, lines_1405)
            print("Inserted 1405 Tejarat lines.")

        # 3. 1405 Tenkhah
        if os.path.exists("/tmp/tenkhah.json"):
            with open("/tmp/tenkhah.json", encoding="utf-8") as f:
                tenkhah_data = json.load(f)
            
            petty_row = conn.execute(text("SELECT id FROM petty_cash WHERE business_id = 6674 LIMIT 1")).fetchone()
            petty_id = petty_row[0] if petty_row else None
            petty_acct_row = conn.execute(text("SELECT id FROM accounts WHERE business_id = 6674 AND (code LIKE '011011%' OR name LIKE '%تنخواه%') LIMIT 1")).fetchone()
            petty_acct_id = petty_acct_row[0] if petty_acct_row else 1002

            lines_tn = []
            for form in tenkhah_data:
                code = form.get("code")
                docs = db.query(Document).filter(Document.business_id == 6674, Document.code == code).all()
                for doc in docs:
                    total_amount = 0
                    for row in form.get("rows", []):
                        amt = float(row.get("amount") or 0)
                        total_amount += amt
                        lines_tn.append({
                            "document_id": doc.id,
                            "account_id": row.get("account_id"),
                            "person_id": None,
                            "product_id": None,
                            "bank_account_id": None,
                            "cash_register_id": None,
                            "petty_cash_id": None,
                            "check_id": None,
                            "quantity": None,
                            "debit": amt,
                            "credit": 0,
                            "exchange_rate": 1,
                            "debit_base": amt,
                            "credit_base": 0,
                            "description": row.get("description") or form.get("description") or "",
                            "created_at": datetime.utcnow(),
                            "updated_at": datetime.utcnow()
                        })
                    
                    if total_amount > 0:
                        lines_tn.append({
                            "document_id": doc.id,
                            "account_id": petty_acct_id,
                            "person_id": None,
                            "product_id": None,
                            "bank_account_id": None,
                            "cash_register_id": None,
                            "petty_cash_id": petty_id,
                            "check_id": None,
                            "quantity": None,
                            "debit": 0,
                            "credit": total_amount,
                            "exchange_rate": 1,
                            "debit_base": 0,
                            "credit_base": total_amount,
                            "description": f"بابت فرم تنخواه {code}",
                            "created_at": datetime.utcnow(),
                            "updated_at": datetime.utcnow()
                        })
            print(f"Prepared {len(lines_tn)} lines for 1405 Tenkhah.")
            if lines_tn:
                conn.execute(insert_stmt, lines_tn)
                print("Inserted 1405 Tenkhah lines.")

        # Re-enable FK checks
        conn.execute(text("SET session_replication_role = 'origin'"))

        # Update sequence
        conn.execute(text("SELECT setval(pg_get_serial_sequence('document_lines', 'id'), COALESCE((SELECT MAX(id) FROM document_lines), 1))"))

        db.commit()
        cnt = conn.execute(text("SELECT COUNT(*) FROM document_lines")).scalar()
        print(f"DONE! Total document_lines in database: {cnt}")

if __name__ == "__main__":
    run()
