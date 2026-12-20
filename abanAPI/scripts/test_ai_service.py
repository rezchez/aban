from adapters.db.session import get_db_session
from app.core.auth_dependency import AuthContext
from app.services.ai.ai_service import AIService
from adapters.db.models.user import User

with get_db_session() as db:
    user = db.query(User).filter(User.id == 6151).first()
    ctx = AuthContext(
        user=user,
        api_key_id=1,
        language="fa",
        business_id=6464,
        db=db
    )
    ai_service = AIService(db, ctx, business_id=6464)
    print("Effective model:", ai_service.get_effective_model_code())
    print("Effective provider:", ai_service.get_effective_provider_type())
    print("Supports tools:", ai_service._provider_supports_tools())
    
    avail = ai_service.check_availability(estimated_tokens=500, user_query="سلام، اسناد امروز رو گزارش بده")
    print("Availability result:", avail)
