import os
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

api_key = os.getenv("GAPGPT_API_KEY", "")
if not api_key:
    print("ERROR: GAPGPT_API_KEY environment variable is not set.")
    sys.exit(1)
base_url = "https://api.gapgpt.app/v1"

with get_db_session() as db:
    encrypted = encrypt_api_key(api_key)

    # 1. Update AIConfig (Default model: gpt-4o-mini)
    config = db.query(AIConfig).filter(AIConfig.is_active == True).first()
    if not config:
        config = AIConfig(
            provider="openai",
            model_name="gpt-4o-mini",
            api_base_url=base_url,
            api_key=encrypted,
            max_tokens=2000,
            temperature=0.3,
            function_calling_enabled=True,
            is_active=True,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        db.add(config)
    else:
        config.provider = "openai"
        config.model_name = "gpt-4o-mini"
        config.api_base_url = base_url
        config.api_key = encrypted
        config.max_tokens = 2000
        config.temperature = 0.3
        config.function_calling_enabled = True
        config.is_active = True
        config.updated_at = datetime.utcnow()

    # 2. Update AIProviderCredential
    cred = db.query(AIProviderCredential).filter(AIProviderCredential.provider == "openai").first()
    if not cred:
        cred = AIProviderCredential(
            provider="openai",
            display_name="GapGPT API",
            api_base_url=base_url,
            api_key=encrypted,
            is_active=True,
            function_calling_enabled=True,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        db.add(cred)
    else:
        cred.display_name = "GapGPT API"
        cred.api_base_url = base_url
        cred.api_key = encrypted
        cred.is_active = True
        cred.function_calling_enabled = True
        cred.updated_at = datetime.utcnow()

    # 3. Register Models in AIModel catalog
    models_data = [
        {
            "code": "gpt-4o-mini",
            "display_name": "GPT-4o Mini (کم‌مصرف‌ترین و سریع‌ترین)",
            "description": "فوق‌العاده کم‌مصرف و بهینه با کمترین مصرف توکن برای عملیات و اسناد حسابداری",
            "provider": "openai",
            "model_id": "gpt-4o-mini",
            "tier": "standard",
            "supports_tools": True,
            "max_tokens_default": 2000,
            "supports_reasoning": False,
            "reasoning_effort": None,
            "is_active": True,
            "sort_order": 1,
        },
        {
            "code": "deepseek-chat",
            "display_name": "DeepSeek-V3",
            "description": "مدل رسمی دیپ‌سیک V3 برای عملیات پیشرفته حسابداری",
            "provider": "openai",
            "model_id": "deepseek-chat",
            "tier": "standard",
            "supports_tools": True,
            "max_tokens_default": 4000,
            "supports_reasoning": False,
            "reasoning_effort": None,
            "is_active": True,
            "sort_order": 2,
        },
        {
            "code": "deepseek-reasoner",
            "display_name": "DeepSeek-R1 (تحلیلی استدلالی)",
            "description": "مدل استدلالی هوشمند برای تحلیل عمیق مالی و حسابرسی",
            "provider": "openai",
            "model_id": "deepseek-reasoner",
            "tier": "pro",
            "supports_tools": True,
            "max_tokens_default": 6000,
            "supports_reasoning": True,
            "reasoning_effort": "medium",
            "is_active": True,
            "sort_order": 3,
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

    # 4. Plan & Subscriptions
    pricing_config = json.dumps({
        "allowed_models": ["gpt-4o-mini", "deepseek-chat", "deepseek-reasoner"],
        "default_model": "gpt-4o-mini"
    })
    
    plan = db.query(AIPlan).filter(AIPlan.code == "deepseek_unlimited").first()
    if plan:
        plan.name = "پلن هوش مصنوعی حسابیکس (بهینه و کم‌مصرف)"
        plan.pricing_config = pricing_config
        plan.updated_at = datetime.utcnow()

    subs = db.query(UserAISubscription).all()
    for s in subs:
        s.preferred_model_code = "gpt-4o-mini"
        s.updated_at = datetime.utcnow()

    db.commit()
    print("GapGPT configured successfully in DB with gpt-4o-mini as default economical model!")
