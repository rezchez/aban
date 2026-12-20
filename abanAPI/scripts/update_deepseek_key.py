import sys
from adapters.db.session import get_db_session
from adapters.db.models.ai_config import AIConfig
from adapters.db.models.ai_provider_credential import AIProviderCredential
from app.services.ai.encryption import encrypt_api_key

api_key = sys.argv[1].strip()
print(f"Setting DeepSeek API key (len={len(api_key)}, prefix={api_key[:6]}...)")

with get_db_session() as db:
    encrypted = encrypt_api_key(api_key)
    
    # 1. Update AIConfig
    configs = db.query(AIConfig).all()
    for c in configs:
        c.api_key = encrypted
        c.api_base_url = "https://api.deepseek.com"
        c.provider = "openai"
        c.model_name = "deepseek-chat"
        c.is_active = True
        c.function_calling_enabled = True
        print(f"Updated AIConfig id={c.id}")
        
    # 2. Update AIProviderCredential
    creds = db.query(AIProviderCredential).all()
    for cr in creds:
        cr.api_key = encrypted
        cr.api_base_url = "https://api.deepseek.com"
        cr.provider = "openai"
        cr.is_active = True
        cr.function_calling_enabled = True
        print(f"Updated AIProviderCredential id={cr.id}")
        
    db.commit()
    print("Database updated successfully with encrypted DeepSeek API key!")
