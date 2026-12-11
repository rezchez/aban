"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { integrationsApi, type BusinessSettings } from "@/lib/api/integrations";

export default function BusinessSettingsPage() {
  const businessId = useRequiredBusinessId();
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId == null) return;
    setLoading(true);
    integrationsApi
      .getBusinessSettings(businessId)
      .then(setSettings)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "خطا در دریافت تنظیمات کسب‌وکار")
      )
      .finally(() => setLoading(false));
  }, [businessId]);

  if (businessId == null) return null;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">تنظیمات کسب‌وکار</h1>
          <div className="flex gap-2">
            <Link
              href={buildBusinessPath(businessId, "storage-files")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              بایگانی فایل‌ها
            </Link>
            <Link
              href={buildBusinessPath(businessId, "dashboard")}
              className="rounded-lg bg-slate-200 px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-300"
            >
              داشبورد
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {loading ? (
            <div className="text-center text-sm text-slate-500">
              در حال بارگذاری...
            </div>
          ) : settings ? (
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
              <div>
                <dt className="text-slate-500">نام کسب‌وکار</dt>
                <dd className="mt-1 font-medium text-slate-900">{settings.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">نام قانونی</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {settings.legal_name || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">کد اقتصادی</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {settings.economic_code || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">ارز پایه</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {settings.currency_code || "IRR"}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="text-center text-sm text-slate-500">
              اطلاعاتی یافت نشد.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
