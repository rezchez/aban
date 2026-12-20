# قوانین جدول دیتادار و هدر چسبان (Sticky Table Rules)

برای تمام جدول‌های جدید و تبدیل جدول‌های قدیمی، از الگوی صفحه اشخاص (`frontend/src/app/business/[businessId]/persons/page.tsx`) و کامپوننت استاندارد `DataTable` (`frontend/src/components/common/DataTable.tsx`) پیروی کنید:

## ۱. استفاده از `DataTable`
- به جای `<table>` دستی، از کامپوننت `@/components/common/DataTable` استفاده کنید.
- برای هر ستون قابل مرتب‌سازی، `sortValue` را مشخص کنید.
- برای صفحه‌بندی سمت سرور، `page`، `pageSize`، `total`، `onPageChange`، `onPageSizeChange` و `pageSizeOptions={[10, 25, 50, 100]}` را پاس دهید.

## ۲. قوانین چسبان بودن هدر جدول (`position: sticky`)
1. **عدم استفاده از `overflow-hidden` یا `overflow-x-auto` روی والد جدول**:
   - کانتینرهای والد جدول باید از `overflow-x-clip` استفاده کنند (نه `overflow-hidden` و نه `overflow-x-auto`)، زیرا `overflow-x-auto` یا `overflow-hidden` مانع کارکرد `position: sticky` در اسکرول صفحه می‌شوند.
2. **استایل `<thead>`**:
   - سرستون‌ها باید کلاس‌های زیر را داشته باشند:
     ```tsx
     [&_th]:sticky [&_th]:z-10 [&_th]:bg-slate-50/95 [&_th]:backdrop-blur
     ```
3. **هماهنگی با نوار بالای صفحه (`useTopBarSticky`)**:
   - با استفاده از هوک `useTopBarSticky()` از `@/lib/use-topbar-sticky` (که به `aban_topbar_sticky` در `localStorage` و رویداد `aban-topbar-sticky-change` گوش می‌دهد):
     - اگر `topBarSticky === true` باشد: `[&_th]:top-16`
     - اگر `topBarSticky === false` باشد: `[&_th]:top-0`

## ۳. منوی عملیات سطر (سه‌نقطه)
- برای منوی سه‌نقطه عملیات در سطرها، از موقعیت `fixed` (محاسبه‌شده با `getBoundingClientRect()`) و `z-50` استفاده کنید تا درون جدول بریده نشود.

## ۴. دکمه تنظیمات ستون‌ها و نمایش وضعیت داده
- در نوار فیلترها/ابزار جدول، دکمه **«تنظیمات ستون‌ها»** (با آیکون `Columns3`) قرار دهید.
- در مودال تنظیمات ستون‌ها:
  - امکان فعال/غیرفعال کردن هر ستون با چک‌باکس و ذخیره در `localStorage` (به ازای هر کسب‌وکار) وجود داشته باشد.
  - برای هر ستون، وضعیت **«دارای داده»** یا **«بدون داده»** بر اساس داده‌های فعلی جدول (`items`) با نشانگر رنگی نمایش داده شود. در محاسبه `hasData` باید دقیقاً همان فیلدها و فالبک‌های رندر ستون بررسی شوند و شرط غیرخالی بودن (`val !== null && val !== undefined && String(val).trim() !== ""`) ملاک باشد (نه `Boolean(val)` یا `> 0` تا مقادیر معتبر `0` و `false` اشتباهاً «بدون داده» نشان داده نشوند).
  - دکمه **«نمایش همه»** برای بازنشانی ستون‌ها قرار داده شود.

## ۵. دکمه متعادل‌سازی ستون‌ها (Auto-fit)
- در کنار دکمه **«تنظیمات ستون‌ها»**، دکمه **«متعادل‌سازی ستون‌ها»** قرار دهید.
- نحوه پیاده‌سازی در `DataTable`: یک state عددی (مانند `const [autoFitKey, setAutoFitKey] = useState(0)`) تعریف کنید، با کلیک روی دکمه مقدار آن را افزایش دهید (`setAutoFitKey((k) => k + 1)`) و پراپ `autoFitKey={autoFitKey}` را به `<DataTable>` پاس دهید (پراپ `autoFit` وجود ندارد).
- عملکرد: با افزایش `autoFitKey`، `DataTable` تمام عرض‌های دستی/ثابت ستون‌ها (`colWidths`) را پاک کرده و چیدمان جدول را به حالت خودکار (`table-auto`) بر اساس محتوای واقعی هر ستون تغییر می‌دهد.
