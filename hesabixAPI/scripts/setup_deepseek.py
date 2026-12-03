"""
اسکریپت تنظیم و راه‌اندازی DeepSeek در دیتابیس حسابیکس
"""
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

def setup_deepseek(api_key: str = "sk-placeholder-deepseek"):
    with get_db_session() as db:
        encrypted_key = encrypt_api_key(api_key)

        # 1. تنظیمات عمومی AI (ai_configs)
        config = db.query(AIConfig).filter(AIConfig.is_active == True).first()
        if not config:
            config = AIConfig(
                provider="openai",
                model_name="deepseek-chat",
                api_base_url="https://api.deepseek.com",
                api_key=encrypted_key,
                max_tokens=4000,
                temperature=0.7,
                function_calling_enabled=True,
                is_active=True,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            db.add(config)
            print("Created AIConfig for DeepSeek")
        else:
            config.provider = "openai"
            config.model_name = "deepseek-chat"
            config.api_base_url = "https://api.deepseek.com"
            if api_key != "sk-placeholder-deepseek" or not config.api_key:
                config.api_key = encrypted_key
            config.function_calling_enabled = True
            config.is_active = True
            config.updated_at = datetime.utcnow()
            print("Updated existing AIConfig for DeepSeek")

        # 2. اعتبارنامه Provider (ai_provider_credentials)
        cred = db.query(AIProviderCredential).filter(AIProviderCredential.provider == "openai").first()
        if not cred:
            cred = AIProviderCredential(
                provider="openai",
                display_name="DeepSeek API",
                api_base_url="https://api.deepseek.com",
                api_key=encrypted_key,
                is_active=True,
                function_calling_enabled=True,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            db.add(cred)
            print("Created AIProviderCredential for DeepSeek")
        else:
            cred.display_name = "DeepSeek API"
            cred.api_base_url = "https://api.deepseek.com"
            if api_key != "sk-placeholder-deepseek" or not cred.api_key:
                cred.api_key = encrypted_key
            cred.is_active = True
            cred.function_calling_enabled = True
            cred.updated_at = datetime.utcnow()
            print("Updated existing AIProviderCredential for DeepSeek")

        # 3. مدل‌های DeepSeek در کاتالوگ (ai_models)
        models_data = [
            {
                "code": "deepseek-chat",
                "display_name": "DeepSeek-V3 (عملیاتی)",
                "description": "مدل سریع و دقیق دیپ‌سیک V3 برای کلیه عملیات حسابداری، ثبت فاکتور و گزارش‌گیری",
                "provider": "openai",
                "model_id": "deepseek-chat",
                "tier": "standard",
                "supports_tools": True,
                "max_tokens_default": 4000,
                "supports_reasoning": False,
                "reasoning_effort": None,
                "is_active": True,
                "sort_order": 1,
            },
            {
                "code": "deepseek-reasoner",
                "display_name": "DeepSeek-R1 (استدلالی)",
                "description": "مدل استدلالی هوشمند DeepSeek R1 با تحلیل عمیق و تفکر گام‌به‌گام برای مسائل پیچیده مالی",
                "provider": "openai",
                "model_id": "deepseek-reasoner",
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
            existing_model = db.query(AIModel).filter(AIModel.code == m_data["code"]).first()
            if not existing_model:
                model = AIModel(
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
                db.add(model)
                print(f"Created AIModel: {m_data['code']}")
            else:
                for k, v in m_data.items():
                    setattr(existing_model, k, v)
                existing_model.updated_at = datetime.utcnow()
                print(f"Updated AIModel: {m_data['code']}")

        # 4. پلن اشتراک نامحدود (ai_plans)
        pricing_config = json.dumps({
            "allowed_models": ["deepseek-chat", "deepseek-reasoner"],
            "default_model": "deepseek-chat"
        })
        
        plan = db.query(AIPlan).filter(AIPlan.code == "deepseek_unlimited").first()
        if not plan:
            plan = AIPlan(
                code="deepseek_unlimited",
                name="پلن هوش مصنوعی دیپ‌سیک (نامحدود)",
                description="پلن کامل هوش مصنوعی دیپ‌سیک جهت عملیات حسابداری و تحلیل مالی",
                plan_type="subscription",
                pricing_config=pricing_config,
                tokens_limit=100000000,
                monthly_tokens_limit=100000000,
                is_active=True,
                auto_renew=True,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            db.add(plan)
            db.flush()
            print("Created AIPlan: deepseek_unlimited")
        else:
            plan.pricing_config = pricing_config
            plan.is_active = True
            plan.tokens_limit = 100000000
            plan.monthly_tokens_limit = 100000000
            plan.updated_at = datetime.utcnow()
            print("Updated AIPlan: deepseek_unlimited")

        # 5. اشتراک فعال برای کاربران و کسب‌وکارها (user_ai_subscriptions)
        users = db.query(User).all()
        businesses = db.query(Business).all()

        for user in users:
            # اشتراک سراسری برای کاربر
            sub = db.query(UserAISubscription).filter(
                UserAISubscription.user_id == user.id,
                UserAISubscription.business_id == None
            ).first()
            if not sub:
                sub = UserAISubscription(
                    user_id=user.id,
                    business_id=None,
                    plan_id=plan.id,
                    subscription_type="subscription",
                    tokens_used=0,
                    tokens_limit=100000000,
                    period_start=datetime.utcnow(),
                    period_end=datetime.utcnow() + timedelta(days=3650),
                    expires_at=datetime.utcnow() + timedelta(days=3650),
                    is_active=True,
                    auto_renew=True,
                    preferred_model_code="deepseek-chat",
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow()
                )
                db.add(sub)
                print(f"Created Global Subscription for User {user.id}")

            # اشتراک برای هر کسب‌وکار
            for b in businesses:
                sub_b = db.query(UserAISubscription).filter(
                    UserAISubscription.user_id == user.id,
                    UserAISubscription.business_id == b.id
                ).first()
                if not sub_b:
                    sub_b = UserAISubscription(
                        user_id=user.id,
                        business_id=b.id,
                        plan_id=plan.id,
                        subscription_type="subscription",
                        tokens_used=0,
                        tokens_limit=100000000,
                        period_start=datetime.utcnow(),
                        period_end=datetime.utcnow() + timedelta(days=3650),
                        expires_at=datetime.utcnow() + timedelta(days=3650),
                        is_active=True,
                        auto_renew=True,
                        preferred_model_code="deepseek-chat",
                        created_at=datetime.utcnow(),
                        updated_at=datetime.utcnow()
                    )
                    db.add(sub_b)
                    print(f"Created Business Subscription for User {user.id}, Business {b.id} ({b.name})")

        db.commit()
        print("\nAll DeepSeek configurations successfully initialized in DB!")

if __name__ == "__main__":
    key = sys.argv[1] if len(sys.argv) > 1 else "sk-placeholder-deepseek"
    setup_deepseek(key)
