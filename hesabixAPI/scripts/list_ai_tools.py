from app.services.ai.function_registry import AIFunctionRegistry

reg = AIFunctionRegistry()
funcs = list(reg._functions.values())
print(f"Total registered AI functions: {len(funcs)}")

categories = {}
for f in funcs:
    cat = f.category or "uncategorized"
    categories.setdefault(cat, []).append((f.name, f.description[:60], f.requires_approval, f.is_readonly))

for cat, items in sorted(categories.items()):
    print(f"\n=== Category: {cat} ({len(items)} functions) ===")
    for name, desc, req_app, ro in items:
        status = "READONLY" if ro else ("APPROVAL_REQUIRED" if req_app else "WRITE")
        print(f"  * {name:<35} [{status:<18}] {desc}")
