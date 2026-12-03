from adapters.db.session import get_db_session
from app.services.ai.ai_model_service import list_models_for_user, get_plan_default_model_code
from adapters.db.models.ai_plan import AIPlan

with get_db_session() as db:
    plan = db.query(AIPlan).filter(AIPlan.code == "deepseek_unlimited").first()
    models = list_models_for_user(db, plan, include_pricing=True, business_id=6464)
    print("Default plan model:", get_plan_default_model_code(plan))
    print(f"Available models ({len(models)}):")
    for m in models:
        print(f"  * Code: {m.get('code')}, Name: {m.get('display_name')}, Provider: {m.get('provider')}, SupportsTools: {m.get('supports_tools')}, Reasoning: {m.get('supports_reasoning')}")
