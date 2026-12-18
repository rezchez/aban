"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { modulesApi, type PayrollRun } from "@/lib/api/modules";

export default function PayrollPage() {
  const businessId = useRequiredBusinessId();
  const [items, setItems] = useState<PayrollRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId == null) return;
    setLoading(true);
    modulesApi
      .listPayrollRuns(businessId)
      .then(setItems)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "خطا در دریافت لیست حقوق")
      )
      .finally(() => setLoading(false));
  }, [businessId]);

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="حقوق و دستمزد">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">حقوق و دستمزد</h1>
          <Link
            href={buildBusinessPath(businessId, "dashboard")}
            className="rounded-lg bg-slate-200 px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-300"
          >
            داشبورد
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
              دورهٔ حقوقی ثبت نشده است.
            </div>
          ) : (
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">عنوان</th>
                  <th className="px-4 py-3">دوره</th>
                  <th className="px-4 py-3">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((run) => (
                  <tr key={run.id}>
                    <td className="px-4 py-3 font-medium">
                      {run.title || `#${run.id}`}
                    </td>
                    <td className="px-4 py-3">{run.period || "—"}</td>
                    <td className="px-4 py-3">{run.status || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
