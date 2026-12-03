from adapters.db.session import get_db_session
from app.services.kardex_service import list_kardex_lines
import traceback

with get_db_session() as db:
    try:
        res = list_kardex_lines(db, 6674, {})
        print("KARDEX SUCCESS: total_count =", res.get("total_count"), "items =", len(res.get("items", [])))
    except Exception as e:
        traceback.print_exc()
