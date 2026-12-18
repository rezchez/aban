"use client";

import Link from "next/link";
import { Smartphone, Info } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath } from "@/lib/business-route";

export default function SmsBankSettingsPage() {
  const { businessId } = useBusiness();

  return (
    <DashboardShell pageTitle="دستیار پیامک بانکی">
      <div className="mx-auto max-w-2xl space-y-4" dir="rtl">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">دستیار پیامک بانکی</h1>
              <p className="text-xs text-slate-500">
                تبدیل خودکار پیامک‌های بانکی به پیش‌نویس سند حسابداری
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs leading-6 text-sky-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              این قابلیت فقط در <strong>اپلیکیشن اندروید آبان</strong> فعال است؛ چون به دسترسی
              خواندن پیامک‌های بانکی روی گوشی کاربر نیاز دارد و در نسخهٔ تحت وب قابل تنظیم
              نیست. تنظیمات آن روی هر دستگاه به‌صورت محلی در اپ اندروید نگهداری می‌شود و
              سرور آبان برای این بخش endpoint وب ندارد.
              <div className="mt-2">
                برای استفاده از این قابلیت، اپ اندروید آبان را نصب کرده و از مسیر «تنظیمات
                کسب‌وکار ← دستیار پیامک بانکی» روی گوشی اقدام کنید.
              </div>
            </div>
          </div>

          <div className="mt-4 text-xs text-slate-500">
            برای مدیریت حساب‌های بانکی یا تنظیمات اعلان‌ها می‌توانید از بخش‌های زیر استفاده
            کنید:
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link
              href={buildBusinessPath(businessId, "accounts")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              حساب‌های بانکی
            </Link>
            <Link
              href={buildBusinessPath(businessId, "settings")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              بازگشت به تنظیمات
            </Link>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
