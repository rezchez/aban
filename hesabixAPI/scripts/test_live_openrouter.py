import os
import sys
from app.services.ai.ai_provider import OpenAIProvider

api_key = os.getenv("OPENROUTER_API_KEY", "")
if not api_key:
    print("ERROR: OPENROUTER_API_KEY environment variable is not set.")
    sys.exit(1)
provider = OpenAIProvider(api_key=api_key, api_base_url="https://openrouter.ai/api/v1")

print("Sending test request to OpenRouter (model=deepseek/deepseek-chat:free)...")
try:
    response = provider.chat_completion(
        messages=[
            {"role": "system", "content": "You are Hesabix AI accounting assistant. Reply in Persian concisely in 1 sentence."},
            {"role": "user", "content": "سلام، آماده اجرای عملیات حسابداری در حسابیکس هستی؟"}
        ],
        model="deepseek/deepseek-chat:free",
        max_tokens=200,
        temperature=0.7
    )
    print("\n--- OpenRouter DeepSeek Response ---")
    print(response["message"]["content"])
    print("\nUsage:", response.get("usage"))
    print("\nSUCCESS! OpenRouter Free DeepSeek is working 100%!")
except Exception as e:
    print(f"\nERROR calling OpenRouter: {e}")
    sys.exit(1)
