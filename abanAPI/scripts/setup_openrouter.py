import sys
import json
from datetime import datetime, timedelta

from adapters.db.session import get_db_session
from adapters.db.models.ai_config import AIConfig
from adapters.db.models.ai_provider_credential import AIProviderCredential
from adapters.db.models.ai_model import AIModel
from adapters.db.models.ai_plan import AIPlan
from adapters.db.models.ai_subscription import UserAISubscription
from adapters.db.models.user import User
from adapters.db.models.business import Business
from app.services.ai.encryption import encrypt_api_key

def setup_openrouter(api_key: str = "sk-or-v1-placeholder"):
    api_key = api_key.strip()
    with get_db_session() as db:
        encrypted_key = encrypt_api_key(api_key)

        # 1. تنظیمات AIConfig
        config = db.query(AIConfig).filter(AIConfig.is_active == True).first()
        if not config:
            config = AIConfig(
                provider="openai",
                model_name="deepseek/deepseek-chat:free",
                api_base_url="https://openrouter.ai/api/v1",
                api_key=encrypted_key,
                max_tokens=4000,
                temperature=0.7,
                function_calling_enabled=True,
                is_active=True,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            db.add(config)
        else:
            config.provider = "openai"
            config.model_name = "deepseek/deepseek-chat:free"
            config.api_base_url = "https://openrouter.ai/api/v1"
            if api_key != "sk-or-v1-placeholder" or not config.api_key:
                config.api_key = encrypted_key
            config.function_calling_enabled = True
            config.is_active = True
            config.updated_at = datetime.utcnow()

        # 2. اعتبارنامه Provider
        cred = db.query(AIProviderCredential).filter(AIProviderCredential.provider == "openai").first()
        if not cred:
            cred = AIProviderCredential(
                provider="openai",
                display_name="OpenRouter (Free DeepSeek)",
                api_base_url="https://openrouter.ai/api/v1",
                api_key=encrypted_key,
                is_active=True,
                function_calling_enabled=True,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            db.add(cred)
        else:
            cred.display_name = "OpenRouter (Free DeepSeek)"
            cred.api_base_url = "https://openrouter.ai/api/v1"
            if api_key != "sk-or-v1-placeholder" or not cred.api_key:
                cred.api_key = encrypted_key
            cred.is_active = True
            cred.function_calling_enabled = True
            cred.updated_at = datetime.utcnow()

        # 3. مدل‌های رایگان در ai_models
        models_data = [
            {
                "code": "deepseek/deepseek-chat:free",
                "display_name": "DeepSeek-V3 (رایگان)",
                "description": "مدل سریع و دقیق دیپ‌سیک V3 برای کلیه عملیات حسابداری و ثبت فاکتور (ارائه‌دهنده OpenRouter)",
                "provider": "openai",
                "model_id": "deepseek/deepseek-chat:free",
                "tier": "standard",
                "supports_tools": True,
                "max_tokens_default": 4000,
                "supports_reasoning": False,
                "reasoning_effort": None,
                "is_active": True,
                "sort_order": 1,
            },
            {
                "code": "deepseek/deepseek-r1:free",
                "display_name": "DeepSeek-R1 (استدلالی رایگان)",
                "description": "مدل استدلالی عمیق DeepSeek R1 برای تحلیل‌های مالی (ارائه‌دهنده OpenRouter)",
                "provider": "openai",
                "model_id": "deepseek/deepseek-r1:free",
                "tier": "pro",
                "supports_tools": True,
                "max_tokens_default": 8000,
                "supports_reasoning": True,
                "reasoning_effort": "medium",
                "is_active": True,
                "sort_order": 2,
            }
        ]

        for m_data in models_data:
            existing = db.query(AIModel).filter(AIModel.code == m_data["code"]).first()
            if not existing:
                m = AIModel(
                    code=m_data["code"],
                    display_name=m_data["display_name"],
                    description=m_data["description"],
                    provider=m_data["provider"],
                    model_id=m_data["model_id"],
                    tier=m_data["tier"],
                    supports_tools=m_data["supports_tools"],
                    max_tokens_default=m_data["max_tokens_default"],
                    supports_reasoning=m_data["supports_reasoning"],
                    reasoning_effort=m_data["reasoning_effort"],
                    is_active=m_data["is_active"],
                    sort_order=m_data["sort_order"],
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow()
                )
                db.add(m)
            else:
                for k, v in m_data.items():
                    setattr(existing, k, v)
                existing.updated_at = datetime.utcnow()

        # 4. پلن
        pricing_config = json.dumps({
            "allowed_models": [
                "deepseek/deepseek-chat:free",
                "deepseek/deepseek-r1:free"
            ],
            "default_model": "deepseek/deepseek-chat:free"
        })
        
        plan = db.query(AIPlan).filter(AIPlan.code == "deepseek_unlimited").first()
        if plan:
            plan.pricing_config = pricing_config
            plan.name = "پلن هوش مصنوعی دیپ‌سیک (رایگان OpenRouter)"
            plan.updated_at = datetime.utcnow()

        # 5. ترجیح مدل در اشتراک‌ها
        subs = db.query(UserAISubscription).all()
        for s in subs:
            s.preferred_model_code = "deepseek/deepseek-chat:free"
            s.updated_at = datetime.utcnow()

        db.commit()
        print("OpenRouter Free DeepSeek configuration successfully initialized in DB!")

if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "sk-or-v1-placeholder"
    setup_openrouter(k)
