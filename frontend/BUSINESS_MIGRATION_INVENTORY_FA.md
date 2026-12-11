# دفتر مسیرها و دستور مهاجرت بخش کسب‌وکار به Next.js

## محدوده و نتیجهٔ بررسی

این دفتر، منوی عملیاتی بعد از انتخاب کسب‌وکار را پوشش می‌دهد؛ تنظیمات مدیر کل در `/user/profile/system-settings` سند جداگانهٔ `SYSTEM_SETTINGS_MIGRATION_10_STEPS_FA.md` را دارد.

منبع منوی Flutter، آرایهٔ `allMenuItems` در `hesabixUI/hesabix_ui/lib/pages/business/business_shell.dart` است. در آن ۶۶ ورودی قابل‌کلیک تعریف شده (یک مورد ارز مشروط به چندارزی بودن کسب‌وکار است و برخی ورودی‌ها با مجوز، افزونه یا ترجیح منو فیلتر می‌شوند). منبع routeها `hesabixUI/hesabix_ui/lib/main.dart` است؛ مسیرهای آن علاوه بر صفحات منو، فرم ایجاد/ویرایش، جزئیات، گزارش‌ها، استودیوها و صفحات فرعی را نیز دارد. `business_nav.dart` می‌سازد و `business_route_paths.dart` قالب مسیر را مشخص می‌کند:

```text
/business/{businessId}/tab{slot}/{route-tail}
```

`slot` می‌تواند یکی از ۲۴ شاخهٔ تب Flutter باشد. برای حفظ deep link در Next.js می‌توان همین قالب را با مسیر `/business/[businessId]/[tab]/...` نگه داشت و مقدار `tab` را با الگوی `^tab\d+$` اعتبارسنجی کرد. اگر تب‌ها در نسخهٔ وب منتقل نمی‌شوند، همهٔ مسیرها باید به یک قالب ثابت با `businessId` تبدیل شوند و این تبدیل در یک نقطه انجام شود.

## فهرست کامل لینک‌های منوی Flutter

مسیرهای زیر، tail هر لینک بعد از پیشوند کسب‌وکار هستند. مسیر واقعی با قالب بالا ساخته می‌شود. `petty-cash-report` یک صفحهٔ مستقل نیست و همان `expense-income` را با query باز می‌کند.

| بخش منو | عنوان | Flutter route-tail |
|---|---|---|
| عمومی | داشبورد مدیریت | `dashboard` |
| اطلاعات پایه | اشخاص و طرف‌حساب‌ها | `persons` |
| کالا و خدمات | کالاها و خدمات | `products` |
| کالا و خدمات | گروه‌بندی کالاها | `categories` |
| کالا و خدمات | ویژگی‌های کالا | `product-attributes` |
| کالا و خدمات | قالب مشخصات تأمین | `catalog-spec-fields` |
| کالا و خدمات | برچسب بارکد | `barcode-labels` |
| بانک، صندوق و تنخواه | حساب‌های بانکی | `accounts` |
| بانک، صندوق و تنخواه | صندوق‌ها | `cash-box` |
| بانک، صندوق و تنخواه | تنخواه‌گردان‌ها | `petty-cash` |
| بانک، صندوق و تنخواه | کیف پول | `wallet` |
| خرید و فروش | فروش سریع | `quick-sales` |
| خرید و فروش | فاکتورهای خرید و فروش | `invoice` |
| انبار | انبارها | `warehouses` |
| انبار | اسناد و حواله‌های انبار | `warehouse-docs` |
| انبار | انبارگردانی | `stock-count` |
| انبار | کالای مصرفی و درآمدی | `goods-expense-income` |
| خزانه‌داری | دریافت و پرداخت | `receipts-payments` |
| خزانه‌داری | مدیریت چک‌ها | `checks` |
| خزانه‌داری | انتقال بین حساب‌ها | `transfers` |
| خزانه‌داری | تسهیلات و اقساط | `loan-facilities` |
| خزانه‌داری | هزینه‌ها و درآمدها | `expense-income` |
| خزانه‌داری | ثبت روکش تنخواه | `expense-income?openAdd=petty_cash` |
| حسابداری | اسناد حسابداری | `documents` |
| حسابداری | تولید پیشرفته | `advanced-production` |
| دفاتر مالی | کدینگ و سرفصل حساب‌ها | `chart-of-accounts` |
| دفاتر مالی | سند افتتاحیه | `opening-balance` |
| دفاتر مالی | بستن سال مالی | `year-end-closing` |
| دفاتر مالی | تسعیر ارز (چندارزی) | `currency-revaluation` |
| گزارش مالی | گزارشات مالی | `reports` |
| گزارش مالی | کاردکس و گردش حساب‌ها | `reports/kardex` |
| دارایی‌ها | اموال و دارایی ثابت | `fixed-assets` |
| سامانه مودیان | کارپوشه سامانه مودیان | `tax-workspace` |
| سامانه مودیان | تنظیمات مالیاتی | `settings/tax` |
| گزارش‌ساز | گزارش‌ساز پیشرفته | `hscript` |
| خدمات | حقوق و دستمزد | `payroll` |
| CRM | داشبورد CRM | `crm/dashboard` |
| CRM | صف کار | `crm/tasks` |
| CRM | سرنخ‌ها | `crm/leads` |
| CRM | فرصت‌های فروش | `crm/deals` |
| CRM | فعالیت‌ها | `crm/activities` |
| CRM | نمای ۳۶۰ مشتری | `crm/customer-360` |
| CRM | چت وب | `crm/web-chat` |
| CRM | تقویم و یادداشت‌ها | `crm/notes-calendar` |
| CRM | گزارشات CRM | `crm/reports` |
| CRM | فرایندها و مراحل قیف | `crm/process-definitions` |
| CRM | توالی‌های خودکار | `crm/sequences` |
| خدمات | اتوماسیون اداری | `office-automation` |
| هوش مصنوعی | دستیار هوشمند | `ai/chat` |
| هوش مصنوعی | اشتراک AI | `ai/subscription` |
| هوش مصنوعی | آمار استفاده | `ai/usage` |
| هوش مصنوعی | فروشگاه مهارت‌ها | `ai/skills/marketplace` |
| هوش مصنوعی | درآمد مهارت‌ها | `ai/skills/publisher` |
| خدمات | گردش‌کارها | `workflows` |
| خدمات | توزیع | `distribution` |
| خدمات | باشگاه مشتریان | `customer-club` |
| خدمات | گارانتی | `warranty` |
| خدمات | تعمیرگاه | `repair-shop` |
| خدمات | مرکز تماس | `telephony` |
| یکپارچه‌سازی | باسلام | `basalam` |
| یکپارچه‌سازی | ووکامرس | `woocommerce` |
| فایل‌ها | بایگانی اسناد و فایل‌ها | `storage-files` |
| یکپارچه‌سازی | استعلامات زحل | `zohal/inquiries` |
| افزونه‌ها | فروشگاه افزونه‌ها | `plugin-marketplace` |
| تنظیمات کسب‌وکار | تنظیمات | `settings` |
| چاپ و خروجی | قالب‌های چاپ و خروجی | `report-templates` |

در منبع Flutter، مسیر `crm/dashboard` هم برای والد گروه CRM و هم برای فرزند داشبورد CRM استفاده شده است؛ هنگام تبدیل منو این را یک مقصد یکتا در نظر بگیرید. فهرست منو تمام مسیرهای برنامه نیست: برای نمونه routeهای `invoice/new`، `invoice/:invoice_id/edit`، `checks/new`، `checks/:check_id/edit`، `warehouses/:warehouse_id/locations`، جزئیات اسناد انبار، ویرایش گردش‌کار، استودیوهای گزارش و زیرگزارش‌های متعدد نیز در `main.dart` ثبت شده‌اند و باید در نقشهٔ route به صفحهٔ والد متصل شوند.

## وضعیت فعلی Next.js

در `frontend/src/components/dashboard/DashboardShell.tsx` فقط این لینک‌های ناوبری دیده می‌شوند: `/`، `/sales`، `/products`، `/persons`، `/banking`، `/reports` و یک «تنظیمات» با `href: "#"` که مقصد واقعی ندارد. صفحه‌های موجود شامل انتخاب کسب‌وکار، داشبورد، اشخاص، کالاها، فروش، گزارش و بانک هستند؛ فرم‌های جدید شخص/کالا/فاکتور هم موجودند. این‌ها معادل کامل ۶۶ مقصد Flutter نیستند و چند صفحه نیز فقط بخشی از قابلیت مقصد را پوشش می‌دهند.

اکنون صفحه‌های عملیاتی شناسهٔ کسب‌وکار را از `localStorage` می‌خوانند و در نبود مقدار به `1` برمی‌گردند؛ نمونه‌ها در داشبورد، اشخاص، کالاها، فروش، بانک و گزارش‌ها دیده می‌شود. این fallback باید حذف شود: اگر business انتخاب نشده است، کاربر به `/businesses` برود؛ اگر انتخاب شده، شناسه از route معتبر گرفته شود. شناسهٔ کسب‌وکار نباید ثابت یا حدس‌زده شود.

## نمونه‌های endpoint که در Next و backend قابل تطبیق‌اند

این‌ها endpointهای تأییدشده برای صفحه‌های موجودند؛ برای مقصدهای دیگر endpoint را از روی slug نسازید. routerهای FastAPI در `hesabixAPI/adapters/api/v1/` مرجع قرارداد هستند و در `hesabixAPI/app/main.py` ثبت می‌شوند.

| قابلیت | endpoint فعلی | منبع Next |
|---|---|---|
| انتخاب کسب‌وکار | `GET /api/v1/businesses/list` | `src/lib/api/auth.ts` |
| داشبورد | `POST /api/v1/business/{businessId}/dashboard` | `src/lib/api/dashboard.ts` |
| سال‌های مالی | `GET /api/v1/business/{businessId}/fiscal-years` و `/current` | `src/lib/api/dashboard.ts` |
| اشخاص | `POST /api/v1/persons/businesses/{businessId}/persons`، ایجاد با `POST .../persons/create` | `src/lib/api/persons.ts` |
| کالاها | جستجو در `/api/v1/products/business/{businessId}/search`، ایجاد در `/api/v1/products/business/{businessId}` | `src/lib/api/products.ts` |
| فاکتورها | جستجو در `/api/v1/invoices/business/{businessId}/search`، ایجاد در `/api/v1/invoices/business/{businessId}` | `src/lib/api/invoices.ts` |
| بانک | `POST /api/v1/checks/businesses/{businessId}/checks` و `POST /api/v1/petty-cash/businesses/{businessId}/petty-cash` | `src/lib/api/banking.ts` |
| گزارش | آمار از `/api/v1/business/{businessId}/statistics` و موجودی از `/api/v1/warehouses/business/{businessId}/stock-report` | `src/lib/api/reports.ts` |

احراز هویت `Authorization: ApiKey ...` با `hesabixAPI/app/core/auth_dependency.py` سازگار است. برای عملیات وابسته به سال مالی، header `X-Fiscal-Year-ID` هم در کلاینت‌های فعلی استفاده می‌شود. پاسخ endpointها را از schema و `success_response` همان router بخوانید؛ همهٔ APIها الزاماً یک شکل داده ندارند.

## دستور اجرای مهاجرت

برای هر route-tail از جدول، یک ردیف مستقل در نقشهٔ پیاده‌سازی ایجاد کنید و این موارد را از نسخهٔ Flutter و backend ثبت کنید:

1. route کامل Flutter، widget مقصد و همهٔ لینک‌های داخلی آن صفحه (افزودن، ویرایش، جزئیات، برگشت و queryها).
2. نام router در `hesabixAPI/app/main.py`، مسیر و روش هر endpoint، schema ورودی/خروجی، headerهای لازم و مجوزهای `require_business_*`.
3. عملیات صفحه: فهرست/جستجو/صفحه‌بندی، خواندن جزئیات، ایجاد، ویرایش، حذف، خروجی/ورودی فایل و عملیات ویژه؛ فقط مواردی که backend واقعاً عرضه می‌کند.
4. وضعیت Next: صفحهٔ موجود، صفحهٔ ناقص، مقصد ناموجود یا قابلیت مشروط به افزونه/مجوز.
5. رفتار خطا و حالت‌ها: loading، خالی، validation، 401، 403، خطای شبکه، موفقیت و بارگذاری مجدد داده از backend.

ترتیب پیشنهادی اجرای ۱۰ مرحله:

1. **دفتر تطبیق routeها:** تکمیل mapping همهٔ ۶۶ لینک منو و مسیرهای فرعی/CRUD از Flutter به widget، مجوز و router واقعی FastAPI.
2. **زیرساخت مشترک:** ساخت یک API client برای base URL/proxy، `ApiKey`، `X-Fiscal-Year-ID`، envelope و خطاها؛ حذف clientهای پراکنده پس از تطبیق.
3. **انتخاب کسب‌وکار و پوسته:** انتقال شناسهٔ کسب‌وکار به route، انتخاب کسب‌وکار، منوی مبتنی بر مجوز و حذف همهٔ fallbackهای `businessId ?? 1`.
4. **داده‌های پایه:** اشخاص، کالاها، دسته‌ها، ویژگی‌ها، قالب مشخصات و بارکدها.
5. **فروش و انبار:** فاکتورها، فروش سریع، انبارها، اسناد انبار، انبارگردانی و گردش کالا.
6. **بانک و خزانه‌داری:** حساب‌ها، صندوق، تنخواه، چک، دریافت/پرداخت، انتقال، تسهیلات، هزینه و درآمد.
7. **حسابداری و گزارش:** اسناد، کدینگ، سال مالی، گزارش‌ها، تسعیر ارز، مالیات، دارایی ثابت و گزارش‌ساز.
8. **ماژول‌های کسب‌وکار:** حقوق، CRM، گردش‌کار، اتوماسیون، توزیع، باشگاه مشتریان، تعمیرگاه، گارانتی و تماس.
9. **یکپارچه‌سازی و تنظیمات کسب‌وکار:** باسلام، ووکامرس، زحل، فایل‌ها، افزونه‌ها، چاپ و تنظیمات کسب‌وکار.
10. **تطبیق و تحویل:** پیمایش همهٔ لینک‌ها و deep linkها با چند کسب‌وکار و نقش مجوز متفاوت؛ تأیید اتصال خواندن/نوشتن به API و باقی ماندن داده پس از refresh.

## معیار Done برای هر لینک

- URL مستقیم و لینک‌های داخلی آن به صفحهٔ درست در Next می‌رسند و businessId معتبر دارند.
- صفحه به endpoint مستند همان قابلیت وصل است؛ endpoint حدس‌زده‌شده یا دادهٔ mock ندارد.
- عملیات و فرم‌ها با schema backend تطبیق دارند و پاسخ/خطا به شکل قابل فهم نمایش داده می‌شود.
- مجوز backend برای خواندن و نوشتن مرجع است؛ پنهان کردن لینک در UI جای کنترل دسترسی API را نمی‌گیرد.
- پس از ذخیره، refresh داده را از backend دوباره می‌خواند؛ برای مسیر دارای سال مالی، `X-Fiscal-Year-ID` درست ارسال می‌شود.

## فایل‌های مرجع

- منو و فیلترهای دسترسی Flutter: `hesabixUI/hesabix_ui/lib/pages/business/business_shell.dart`
- routeها و widgetهای مقصد Flutter: `hesabixUI/hesabix_ui/lib/main.dart`
- ساخت URL کسب‌وکار: `hesabixUI/hesabix_ui/lib/core/business_nav.dart` و `business_route_paths.dart`
- منوی فعلی Next: `frontend/src/components/dashboard/DashboardShell.tsx`
- انتخاب و ذخیره کسب‌وکار Next: `frontend/src/app/businesses/page.tsx` و `frontend/src/lib/auth.ts`
- ثبت routerهای backend: `hesabixAPI/app/main.py`
- احراز هویت و مجوز کسب‌وکار: `hesabixAPI/app/core/auth_dependency.py` و `hesabixAPI/app/core/permissions.py`


## پیوست: فهرست route-tailهای تعریف‌شده در Flutter

این فهرست همهٔ ۱۹۱ مقدار route تعریف‌شده زیر درخت کسب‌وکار در `main.dart` را ثبت می‌کند؛ مسیر نهایی هرکدام با پیشوند کسب‌وکار و شاخهٔ تب ساخته می‌شود. پارامترهای `:name` و مسیرهای دارای `/` باید در routeهای Next به‌صورت dynamic segment/catch-all پیاده شوند.

```text
dashboard
users-permissions
opening-balance
year-end-closing
currency-revaluation
chart-of-accounts
accounts
petty-cash
cash-box
wallet
loan-facilities
ai/chat
ai/chat/:sessionId
ai/subscription
ai/usage
zohal/inquiries
workflows/new
workflows/:workflow_id/edit
warranty
warranty/settings
repair-shop
repair-shop/new
repair-shop/:order_id
repair-shop-technicians
repair-shop-settings
customer-club
payroll
telephony
telephony/calls
telephony/live
telephony/reports
telephony/softphone
settings/telephony
payroll/reports
payroll/new
payroll/:run_id
distribution
basalam
woocommerce
woocommerce/opening-inventory
notification-templates
notification-templates/new
notification-templates/:template_id/edit
workflows
workflows/marketplace
ai/skills/marketplace
ai/skills/publisher
crm
crm/dashboard
crm/process-definitions
crm/leads
crm/leads/:leadId
crm/deals
crm/deals/:dealId
crm/activities
crm/reports
crm/tasks
crm/customer-360
crm/sequences
crm/notes-calendar
crm/web-chat
invoice
tax-workspace
invoice/new
invoice/:invoice_id/edit
reports
reports/kardex
reports/debtors
reports/ar-aging
reports/ap-aging
reports/person-balances-by-currency
reports/cash-flow
reports/fx-revaluation
reports/creditors
reports/people-transactions
reports/item-movements
reports/sales-by-product
reports/inventory-kardex
reports/inventory-stock
reports/stock-count
reports/warehouse-documents-summary
reports/slow-moving-items
reports/critical-stock
reports/inter-warehouse-transfers
reports/adjustment-documents
reports/warehouse-performance
reports/product-movement-history
reports/inventory-valuation
reports/pending-documents
reports/inventory-turnover
reports/bank-accounts-turnover
reports/cash-petty-turnover
reports/distribution-dashboard
reports/daily-sales
reports/daily-purchases
reports/monthly-sales
reports/top-customers
reports/top-suppliers
reports/materials-consumption
reports/production
reports/trial-balance
reports/general-ledger
reports/journal-ledger
reports/detailed-tafsil
reports/cumulative-tafsil
reports/pnl-period
reports/pnl-cumulative
reports/financial-package
reports/balance-sheet
reports/accounts-review
reports/activity-logs
reports/basalam/overview
reports/basalam/synced-invoices
reports/basalam/dead-letter
reports/basalam/product-conflicts
reports/woocommerce/overview
reports/woocommerce/recent-orders
reports/woocommerce/catalog
reports/woocommerce/bridge-health
settings
settings/backup
settings/ftp-backup
settings/ai-provider
settings/restore
settings/migration
settings/delete
settings/fiscal-year-rollback
settings/business
settings/currencies
settings/fx-revaluation
settings/fx-auto-sync
settings/period-end-fx
settings/quick-sales
quick-sales
settings/credit
settings/crm
settings/basalam
settings/woocommerce
settings/customer-club
settings/payroll
settings/document-numbering
settings/tax
settings/fiscal-year
settings/print
settings/invoice-share-payment
settings/installments
settings/sms-bank
document-monetization
product-attributes
catalog-spec-fields
products/bulk-prices-sheet
products
office-automation
fixed-assets
advanced-production
barcode-labels
studio/new
studio/:template_id
printers
price-lists
price-lists/:price_list_id/items
persons
projects
receipts-payments
installments-report
expense-income
transfers
warehouses/:warehouse_id/locations
warehouses
warehouse-docs
warehouse-docs/:doc_id
stock-count
goods-expense-income
documents
storage-files
storage-files/file-manager
report-templates
hscript
hscript/studio/new
hscript/studio/:report_id
hscript/run/:report_id
report-templates/studio/new
report-templates/studio/:template_id
report-templates/html/new
report-templates/html/:template_id/edit
plugin-marketplace
plugin-marketplace/invoices
checks
checks/new
checks/:check_id/edit
checks/reconciliation
```
