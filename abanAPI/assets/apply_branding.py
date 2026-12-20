import os
import sys

sys.stdout.reconfigure(encoding='utf-8')

ui_root = 'C:/Users/X2/source/hesabix/arc/hesabixUI/hesabix_ui'

# 1. Update web/index.html
index_path = os.path.join(ui_root, 'web', 'index.html')
with open(index_path, 'r', encoding='utf-8') as f:
    c = f.read()

c = c.replace('<meta name="description" content="Hesabix - سیستم مدیریت مالی">', '<meta name="description" content="آبان - سیستم مدیریت مالی">')
c = c.replace('<meta name="apple-mobile-web-app-title" content="Hesabix">', '<meta name="apple-mobile-web-app-title" content="آبان">')
c = c.replace('<title>Hesabix</title>', '<title>آبان</title>')
c = c.replace('alt="Hesabix"', 'alt="آبان"')
c = c.replace('<h1 class="loader-title" id="loader-title">حسابیکس</h1>', '<h1 class="loader-title" id="loader-title">آبان</h1>')
c = c.replace('نسخه جدید حسابیکس در حال اعمال است', 'نسخه جدید آبان در حال اعمال است')

with open(index_path, 'w', encoding='utf-8') as f:
    f.write(c)
print('Updated web/index.html')

# 2. Update web/manifest.json
manifest_path = os.path.join(ui_root, 'web', 'manifest.json')
with open(manifest_path, 'r', encoding='utf-8') as f:
    c = f.read()

c = c.replace('"name": "Hesabix"', '"name": "آبان"')
c = c.replace('"short_name": "Hesabix"', '"short_name": "آبان"')
c = c.replace('"description": "Hesabix - سیستم مدیریت مالی"', '"description": "آبان - سیستم مدیریت مالی"')

with open(manifest_path, 'w', encoding='utf-8') as f:
    f.write(c)
print('Updated web/manifest.json')

# 3. Update lib/l10n/app_fa.arb
arb_fa = os.path.join(ui_root, 'lib', 'l10n', 'app_fa.arb')
with open(arb_fa, 'r', encoding='utf-8') as f:
    c = f.read()
c = c.replace('حسابیکس', 'آبان').replace('حساب‌یکس', 'آبان')
with open(arb_fa, 'w', encoding='utf-8') as f:
    f.write(c)
print('Updated lib/l10n/app_fa.arb')

# 4. Update lib/l10n/app_localizations_fa.dart
loc_fa = os.path.join(ui_root, 'lib', 'l10n', 'app_localizations_fa.dart')
with open(loc_fa, 'r', encoding='utf-8') as f:
    c = f.read()
c = c.replace('حسابیکس', 'آبان').replace('حساب‌یکس', 'آبان')
with open(loc_fa, 'w', encoding='utf-8') as f:
    f.write(c)
print('Updated lib/l10n/app_localizations_fa.dart')

# 5. Update lib/l10n/app_localizations.dart
loc_main = os.path.join(ui_root, 'lib', 'l10n', 'app_localizations.dart')
with open(loc_main, 'r', encoding='utf-8') as f:
    c = f.read()
c = c.replace('حسابیکس', 'آبان').replace('حساب‌یکس', 'آبان')
with open(loc_main, 'w', encoding='utf-8') as f:
    f.write(c)
print('Updated lib/l10n/app_localizations.dart')

# 6. Update lib/l10n/app_en.arb
arb_en = os.path.join(ui_root, 'lib', 'l10n', 'app_en.arb')
with open(arb_en, 'r', encoding='utf-8') as f:
    c = f.read()
c = c.replace('Hesabix', 'Aban')
with open(arb_en, 'w', encoding='utf-8') as f:
    f.write(c)
print('Updated lib/l10n/app_en.arb')

# 7. Update lib/l10n/app_localizations_en.dart
loc_en = os.path.join(ui_root, 'lib', 'l10n', 'app_localizations_en.dart')
with open(loc_en, 'r', encoding='utf-8') as f:
    c = f.read()
c = c.replace('Hesabix', 'Aban')
with open(loc_en, 'w', encoding='utf-8') as f:
    f.write(c)
print('Updated lib/l10n/app_localizations_en.dart')
