import os
from app.services.ai.ai_provider import OpenAIProvider

provider = OpenAIProvider(
    api_key=os.getenv("GAPGPT_API_KEY", ""),
    api_base_url="https://api.gapgpt.app/v1"
)

tools = [{
    "type": "function",
    "function": {
        "name": "search_invoices",
        "description": "جستجوی فاکتورهای فروش یا خرید بر اساس بازه تاریخ یا نام طرف حساب",
        "parameters": {
            "type": "object",
            "properties": {
                "invoice_type": {"type": "string", "enum": ["sell", "buy"]},
                "search_query": {"type": "string", "description": "نام طرف حساب یا شرح"}
            },
            "required": ["invoice_type"]
        }
    }
}]

resp = provider.chat_completion(
    messages=[
        {"role": "system", "content": "شما دستیار هوشمند حسابداری حسابیکس هستید. برای پاسخ به درخواست‌های کاربر از ابزارها استفاده کنید."},
        {"role": "user", "content": "فاکتورهای فروش آقای چگینی رو جستجو کن."}
    ],
    model="deepseek-chat",
    max_tokens=300,
    temperature=0.2,
    tools=tools
)

print("Function Calls:", resp["message"].get("function_calls"))
print("Content:", resp["message"].get("content"))
