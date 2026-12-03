from adapters.db.session import get_db_session
from adapters.db.models.ai_config import AIConfig
from adapters.db.models.ai_provider_credential import AIProviderCredential
from adapters.db.models.ai_model import AIModel
from adapters.db.models.ai_plan import AIPlan
from adapters.db.models.ai_subscription import UserAISubscription
from adapters.db.models.business import Business
from adapters.db.models.user import User

with get_db_session() as db:
    print('Configs count:', db.query(AIConfig).count())
    for c in db.query(AIConfig).all():
        print(f'  Config: id={c.id}, provider={c.provider}, model={c.model_name}, base_url={c.api_base_url}, active={c.is_active}')
    
    print('Credentials count:', db.query(AIProviderCredential).count())
    for cr in db.query(AIProviderCredential).all():
        print(f'  Cred: id={cr.id}, provider={cr.provider}, base_url={cr.api_base_url}, active={cr.is_active}')
        
    print('Models count:', db.query(AIModel).count())
    for m in db.query(AIModel).all():
        print(f'  Model: id={m.id}, code={m.code}, provider={m.provider}, model_id={m.model_id}, supports_tools={m.supports_tools}, active={m.is_active}')
        
    print('Plans count:', db.query(AIPlan).count())
    for p in db.query(AIPlan).all():
        print(f'  Plan: id={p.id}, code={p.code}, name={p.name}, type={p.plan_type}, active={p.is_active}')
        
    print('Subscriptions count:', db.query(UserAISubscription).count())
    for s in db.query(UserAISubscription).all():
        print(f'  Sub: id={s.id}, user_id={s.user_id}, business_id={s.business_id}, plan_id={s.plan_id}, type={s.subscription_type}, active={s.is_active}')
        
    print('Businesses:', [(b.id, b.name) for b in db.query(Business).all()])
    print('Users:', [(u.id, u.email, u.mobile) for u in db.query(User).all()])
