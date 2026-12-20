p = 'C:/Users/X2/source/hesabix/arc/hesabixAPI/app/services/pnl_account_classification.py'
with open(p, 'r', encoding='utf-8') as f:
    c = f.read().replace('\r\n', '\n')

old_inc = '''def is_pnl_other_income_account(code: str | None) -> bool:
    """گروه ۶ — درآمد (عملیاتی و غیرعملیاتی)."""
    code_clean = normalize_account_code(code)
    if not code_clean:
        return False
    return code_clean.startswith("6") or code_clean.startswith("۶")'''

new_inc = '''def is_pnl_other_income_account(code: str | None) -> bool:
    """گروه ۶ و ۰۴ — درآمد (عملیاتی و غیرعملیاتی)."""
    code_clean = normalize_account_code(code)
    if not code_clean:
        return False
    return _starts_with_any(code_clean, ("6", "۶", "04", "۰۴"))'''

old_exp = '''def is_pnl_operating_expense_account(code: str | None) -> bool:
    """گروه ۷ — هزینه‌های عملیاتی (بدون مالیات و غیرعملیاتی)."""
    code_clean = normalize_account_code(code)
    if not code_clean or is_pnl_tax_expense_account(code_clean):
        return False
    if is_pnl_non_operating_expense_account(code_clean):
        return False
    return code_clean.startswith("7") or code_clean.startswith("۷")'''

new_exp = '''def is_pnl_operating_expense_account(code: str | None) -> bool:
    """گروه ۷ و ۰۶ — هزینه‌های عملیاتی (بدون مالیات و غیرعملیاتی)."""
    code_clean = normalize_account_code(code)
    if not code_clean or is_pnl_tax_expense_account(code_clean):
        return False
    if is_pnl_non_operating_expense_account(code_clean):
        return False
    return _starts_with_any(code_clean, ("7", "۷", "06", "۰۶"))'''

assert old_inc in c, 'old_inc not found'
assert old_exp in c, 'old_exp not found'

c = c.replace(old_inc, new_inc).replace(old_exp, new_exp).replace('\n', '\r\n')
with open(p, 'w', encoding='utf-8') as f:
    f.write(c)
print('Updated pnl_account_classification.py successfully!')
