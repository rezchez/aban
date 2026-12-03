import os
import sys
from app.services.ai.ai_provider import OpenAIProvider

api_key = os.getenv("DEEPSEEK_API_KEY", "")
if not api_key:
    print("ERROR: DEEPSEEK_API_KEY environment variable is not set.")
    sys.exit(1)
provider = OpenAIProvider(api_key=api_key, api_base_url="https://api.deepseek.com")

print("Sending test request to DeepSeek API (model=deepseek-chat)...")
try:
    response = provider.chat_completion(
        messages=[
            {"role": "system", "content": "You are Hesabix AI accounting assistant. Reply in Persian concisely."},
            {"role": "user", "content": "سلام، آماده اجرای عملیات حسابداری حسابیکس هستی؟"}
        ],
        model="deepseek-chat",
        max_tokens=200,
        temperature=0.7
    )
    print("\n--- DeepSeek Response ---")
    print(response["message"]["content"])
    print("\nUsage:", response.get("usage"))
    print("\nSUCCESS! DeepSeek API is working perfectly!")
except Exception as e:
    print(f"\nERROR calling DeepSeek API: {e}")
    sys.exit(1)
