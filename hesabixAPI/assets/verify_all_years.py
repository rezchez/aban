from adapters.db.session import SessionLocal
from adapters.db.models.fiscal_year import FiscalYear
from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine
from sqlalchemy import func

db = SessionLocal()
fys_6674 = db.query(FiscalYear).filter(FiscalYear.business_id == 6674).order_by(FiscalYear.title).all()
print("Fiscal years belonging to Business 6674:")
for f in fys_6674:
    d_count = db.query(Document).filter(Document.business_id == 6674, Document.fiscal_year_id == f.id).count()
    sums = db.query(
        func.coalesce(func.sum(DocumentLine.debit), 0),
        func.coalesce(func.sum(DocumentLine.credit), 0)
    ).join(Document, DocumentLine.document_id == Document.id).filter(
        Document.business_id == 6674,
        Document.fiscal_year_id == f.id
    ).first()
    deb_sum, crd_sum = sums
    bal = "✓ تراز" if deb_sum == crd_sum and deb_sum > 0 else ("(خالی)" if deb_sum == 0 else "✗ ناتراز")
    print(f"  {f.title:<18} (ID: {f.id}): docs={d_count:<5} | بدهکار: {deb_sum:>18,.0f} | بستانکار: {crd_sum:>18,.0f} | {bal}")

# Also check who owns FiscalYear 6725
fy_6725 = db.query(FiscalYear).filter(FiscalYear.id == 6725).first()
if fy_6725:
    print(f"\nFiscalYear 6725 owner business_id: {fy_6725.business_id}, title: {fy_6725.title}")

db.close()
