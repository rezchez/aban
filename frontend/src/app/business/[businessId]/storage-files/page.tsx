"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { integrationsApi, type StorageFileItem } from "@/lib/api/integrations";

export default function StorageFilesPage() {
  const businessId = useRequiredBusinessId();
  const [items, setItems] = useState<StorageFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId == null) return;
    setLoading(true);
    integrationsApi
      .listStorageFiles(businessId)
      .then(setItems)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "خطا در دریافت فایل‌ها")
      )
      .finally(() => setLoading(false));
  }, [businessId]);

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="بایگانی اسناد و فایل‌ها">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">
            بایگانی اسناد و فایل‌ها
          </h1>
          <Link
            href={buildBusinessPath(businessId, "settings")}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
          >
            تنظیمات
          </Link>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              در حال بارگذاری...
            </div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              فایلی ثبت نشده است.
            </div>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3">نام فایل</th>
                    <th className="px-4 py-3">نوع</th>
                    <th className="px-4 py-3">حجم</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((f) => (
                    <tr key={f.id}>
                      <td className="px-4 py-3 font-medium">{f.filename}</td>
                      <td className="px-4 py-3">{f.mime_type || "—"}</td>
                      <td className="px-4 py-3">
                        {f.size != null ? `${Math.round(f.size / 1024)} KB` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
