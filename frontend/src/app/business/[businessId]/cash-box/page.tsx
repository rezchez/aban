"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { treasuryApi, type TreasuryAccount } from "@/lib/api/treasury";

export default function CashBoxPage() {
  const businessId = useRequiredBusinessId();
  const [items, setItems] = useState<TreasuryAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId == null) return;
    setLoading(true);
    treasuryApi
      .listCashBoxes(businessId)
      .then(setItems)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "خطا در دریافت صندوق‌ها")
      )
      .finally(() => setLoading(false));
  }, [businessId]);

  if (businessId == null) return null;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">صندوق‌ها</h1>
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
              صندوقی ثبت نشده است.
            </div>
          ) : (
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">کد</th>
                  <th className="px-4 py-3">نام صندوق</th>
                  <th className="px-4 py-3">موجودی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((box) => (
                  <tr key={box.id}>
                    <td className="px-4 py-3 text-slate-600">{box.code || "—"}</td>
                    <td className="px-4 py-3 font-medium">{box.name}</td>
                    <td className="px-4 py-3">
                      {box.balance != null ? box.balance.toLocaleString("fa-IR") : "—"}
                    </td>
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
