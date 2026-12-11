"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { treasuryApi, type CheckItem } from "@/lib/api/treasury";

export default function ChecksPage() {
  const businessId = useRequiredBusinessId();
  const [items, setItems] = useState<CheckItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId == null) return;
    setLoading(true);
    treasuryApi
      .listChecks(businessId)
      .then(setItems)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "خطا در دریافت چک‌ها")
      )
      .finally(() => setLoading(false));
  }, [businessId]);

  if (businessId == null) return null;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">مدیریت چک‌ها</h1>
          <Link
            href={buildBusinessPath(businessId, "accounts")}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
          >
            حساب‌های بانکی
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
              چکی ثبت نشده است.
            </div>
          ) : (
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">سریال</th>
                  <th className="px-4 py-3">نوع</th>
                  <th className="px-4 py-3">مبلغ</th>
                  <th className="px-4 py-3">سررسید</th>
                  <th className="px-4 py-3">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium">{c.serial || `#${c.id}`}</td>
                    <td className="px-4 py-3">{c.check_type || "—"}</td>
                    <td className="px-4 py-3">
                      {c.amount != null ? c.amount.toLocaleString("fa-IR") : "—"}
                    </td>
                    <td className="px-4 py-3">{c.due_date || "—"}</td>
                    <td className="px-4 py-3">{c.status || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
