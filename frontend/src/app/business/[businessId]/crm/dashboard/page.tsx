"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { modulesApi, type CrmDashboardSummary } from "@/lib/api/modules";

export default function CrmDashboardPage() {
  const businessId = useRequiredBusinessId();
  const [summary, setSummary] = useState<CrmDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId == null) return;
    setLoading(true);
    modulesApi
      .getCrmDashboard(businessId)
      .then(setSummary)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "خطا در دریافت داشبورد CRM")
      )
      .finally(() => setLoading(false));
  }, [businessId]);

  if (businessId == null) return null;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">داشبورد CRM</h1>
          <div className="flex gap-2">
            <Link
              href={buildBusinessPath(businessId, "crm/leads")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              سرنخ‌ها
            </Link>
            <Link
              href={buildBusinessPath(businessId, "crm/deals")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              فرصت‌های فروش
            </Link>
            <Link
              href={buildBusinessPath(businessId, "crm/tasks")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              صف کار
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            در حال بارگذاری...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-sm text-slate-500">سرنخ‌ها</div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {summary?.leads_count ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-sm text-slate-500">فرصت‌های فروش</div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {summary?.deals_count ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-sm text-slate-500">کارها</div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {summary?.tasks_count ?? 0}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
