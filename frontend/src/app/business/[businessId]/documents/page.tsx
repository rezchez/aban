"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { accountingApi, type AccountingDocument } from "@/lib/api/accounting";

export default function DocumentsPage() {
  const businessId = useRequiredBusinessId();
  const [items, setItems] = useState<AccountingDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId == null) return;
    setLoading(true);
    accountingApi
      .listDocuments(businessId)
      .then(setItems)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "خطا در دریافت اسناد حسابداری")
      )
      .finally(() => setLoading(false));
  }, [businessId]);

  if (businessId == null) return null;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">اسناد حسابداری</h1>
          <Link
            href={buildBusinessPath(businessId, "chart-of-accounts")}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
          >
            کدینگ حساب‌ها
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
              سند حسابداری ثبت نشده است.
            </div>
          ) : (
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">شماره سند</th>
                  <th className="px-4 py-3">تاریخ</th>
                  <th className="px-4 py-3">شرح</th>
                  <th className="px-4 py-3">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((doc) => (
                  <tr key={doc.id}>
                    <td className="px-4 py-3 font-medium">
                      {doc.number || `#${doc.id}`}
                    </td>
                    <td className="px-4 py-3">{doc.date || "—"}</td>
                    <td className="px-4 py-3">{doc.description || "—"}</td>
                    <td className="px-4 py-3">{doc.status || "—"}</td>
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
