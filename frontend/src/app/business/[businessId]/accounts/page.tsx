"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { treasuryApi, type TreasuryAccount } from "@/lib/api/treasury";

export default function BankAccountsPage() {
  const businessId = useRequiredBusinessId();
  const [items, setItems] = useState<TreasuryAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId == null) return;
    setLoading(true);
    treasuryApi
      .listBankAccounts(businessId)
      .then(setItems)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "خطا در دریافت حساب‌های بانکی")
      )
      .finally(() => setLoading(false));
  }, [businessId]);

  if (businessId == null) return null;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">حساب‌های بانکی</h1>
          <div className="flex gap-2">
            <Link
              href={buildBusinessPath(businessId, "cash-box")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              صندوق‌ها
            </Link>
            <Link
              href={buildBusinessPath(businessId, "petty-cash")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              تنخواه‌گردان‌ها
            </Link>
            <Link
              href={buildBusinessPath(businessId, "checks")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              چک‌ها
            </Link>
          </div>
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
              حساب بانکی ثبت نشده است.
            </div>
          ) : (
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">نام حساب</th>
                  <th className="px-4 py-3">بانک</th>
                  <th className="px-4 py-3">شماره حساب</th>
                  <th className="px-4 py-3">موجودی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((acc) => (
                  <tr key={acc.id}>
                    <td className="px-4 py-3 font-medium">{acc.name}</td>
                    <td className="px-4 py-3">{acc.bank_name || "—"}</td>
                    <td className="px-4 py-3">{acc.account_number || "—"}</td>
                    <td className="px-4 py-3">
                      {acc.balance != null ? acc.balance.toLocaleString("fa-IR") : "—"}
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
