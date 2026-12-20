---
description: جلوگیری از اسکرول صفحه زیرین هنگام باز بودن مودال‌ها (Modal Body Scroll Lock)
---

# قوانین قفل اسکرول صفحه زیرین در مودال‌ها (Modal Scroll Lock)

هر مودال، دیالوگ، شیت (Drawer/BottomSheet) یا پنجره بازشو در فرانت‌اند (`frontend/`) **باید** به‌گونه‌ای پیاده‌سازی شود که هنگام باز بودن آن، صفحه زیرین (`body` و `documentElement`) هیچ‌گونه اسکرولی نداشته باشد.

## الزامات فنی

1. **قفل کردن اسکرول صفحه زیرین هنگام باز شدن مودال:**
   - وقتی مودال باز است، اسکرول صفحه زیرین باید با `overflow: hidden` روی `document.body` (و در صورت نیاز `document.documentElement`) متوقف شود.
   - برای جلوگیری از پرش افقی صفحه (layout shift) در دسکتاپ، در صورت وجود اسکرول‌بار عمودی می‌توانید `paddingRight` معادل عرض اسکرول‌بار را موقتاً اضافه کرده و هنگام بستن بازگردانید.

2. **پشتیبانی از مودال‌های تودرتو (Nested Modals):**
   - اگر چند مودال هم‌زمان باز می‌شوند، نباید با بستن مودال دوم اسکرول صفحه زیرین آزاد شود. استفاده از یک شمارنده مرجع (reference counter) یا یک هوک مشترک مثل `useBodyScrollLock(isOpen)` توصیه می‌شود تا فقط با بسته شدن آخرین مودال، `overflow` به حالت اولیه برگردد.

3. **بازگردانی قطعی در Cleanup:**
   - وضعیت قبلی `overflow` باید در تابع cleanup مربوط به `useEffect` بازگردانده شود تا در صورت unmount ناگهانی یا تغییر مسیر (route change)، صفحه قفل باقی نماند.

4. **مدیریت اسکرول داخلی مودال:**
   - لایه backdrop مودال باید `fixed inset-0` باشد و در صورت طولانی بودن محتوای مودال، تنها بخش بدنه داخلی مودال اسکرول شود:
     - روی container اصلی مودال: `flex flex-col max-h-[90vh] overflow-hidden` (یا `max-h-[92vh]`)
     - روی بدنه اسکرول‌شونده مودال: `flex-1 overflow-y-auto overscroll-contain`
   - از `overscroll-contain` برای جلوگیری از انتقال اسکرول (scroll chaining) به صفحه زیرین استفاده کنید.

5. **ممنوعیت:**
   - ایجاد مودال جدید بدون قفل اسکرول صفحه زیرین مجاز نیست.
   - دستکاری مستقیم `document.body.style.overflow = "hidden"` بدون ذخیره و بازگردانی مقدار قبلی و بدون cleanup مجاز نیست.

## الگوی پیشنهادی (Hook)

```ts
import { useEffect } from "react";

let lockCount = 0;
let previousOverflow = "";

export function useBodyScrollLock(isOpen: boolean) {
  useEffect(() => {
    if (!isOpen) return;

    if (lockCount === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    lockCount += 1;

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = previousOverflow;
      }
    };
  }, [isOpen]);
}
```
