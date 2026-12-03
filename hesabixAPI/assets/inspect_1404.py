from adapters.db.session import SessionLocal
from adapters.db.models.document import Document
from adapters.db.models.document_line import DocumentLine

db = SessionLocal()
doc = db.query(Document).filter(Document.id == 239583).first()
if doc:
    print(f"Doc 239583: code={doc.code}, fiscal_year_id={doc.fiscal_year_id}, business_id={doc.business_id}, desc={doc.description}")
else:
    print("Doc 239583 not found")

# Let's count how many docs exist in business 6674 with fiscal_year_id 6725
docs_in_6725 = db.query(Document).filter(Document.business_id == 6674, Document.fiscal_year_id == 6725).all()
print(f"Total docs in 6725: {len(docs_in_6725)}")
print("ID range of docs in 6725:", min(d.id for d in docs_in_6725), "to", max(d.id for d in docs_in_6725))

# Check how many have lines
docs_with_lines = db.query(DocumentLine.document_id).filter(DocumentLine.document_id.in_([d.id for d in docs_in_6725])).distinct().all()
print(f"Docs in 6725 with lines: {len(docs_with_lines)}")

# Let's see which docs don't have lines
no_line_doc_ids = [d.id for d in docs_in_6725 if d.id not in [x[0] for x in docs_with_lines]]
print(f"Docs in 6725 with NO lines: {len(no_line_doc_ids)}, sample: {no_line_doc_ids[:10]}")
db.close()
