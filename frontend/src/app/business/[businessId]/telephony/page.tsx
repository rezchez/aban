"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Phone, RefreshCw } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { ApiError, apiRequest } from "@/lib/api/client";

interface CallRow {
  id: number;
  caller?: string;
  callee?: string;
  direction?: string;
  status?: string;
  duration_seconds?: number;
  started_at?: string;
}

interface TelephonySummary {
  total_calls?: number;
  answered_calls?: number;
  missed_calls?: number;
  [key: string]: unknown;
}

export default function TelephonyPage() {
  const businessId = useRequiredBusinessId();
  const [summary, setSummary] = useState<TelephonySummary | null>(null);
  const [calls, setCalls] = useState<CallRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const [summaryRes, callsRes] = await Promise.all([
        apiRequest<TelephonySummary>(
          `/api/v1/telephony/business/${businessId}/dashboard`,
          { method: "GET" }
        ),
        apiRequest<{ items?: CallRow[] } | CallRow[]>(
          `/api/v1/telephony/business/${businessId}/calls`,
          { method: "GET" }
        ).catch(() => []),
      ]);
      setSummary(summaryRes);
      setCalls(
        Array.isArray(callsRes) ? callsRes : callsRes?.items ?? []
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorStatus(err.status);
      } else {
        setError("خطا در دریافت اطلاعات مرکز تماس.");
      }
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <DashboardShell title="مرکز تماس و تلفن ابری">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                مرکز تماس و تلفن ابری
              </h1>
              <p className="text-xs text-slate-500">
                وضعیت تماس‌ها، تاریخچه مکالمات و گزارش عملکرد
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {businessId != null && (
              <Link
                href={buildBusinessPath(businessId, "reports/telephony")}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                گزارش مرکز تماس
              </Link>
            )}
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>
          </div>
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            {errorStatus === 403 && businessId != null && (
              <Link
                href={buildBusinessPath(businessId, "plugin-marketplace")}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
              >
                مشاهده فروشگاه افزونه‌ها
              </Link>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">کل تماس‌ها</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-800">
              {Number(summary?.total_calls ?? 0).toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">پاسخ داده‌شده</div>
            <div className="mt-1 font-mono text-lg font-bold text-emerald-700">
              {Number(summary?.answered_calls ?? 0).toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">از دست‌رفته</div>
            <div className="mt-1 font-mono text-lg font-bold text-rose-700">
              {Number(summary?.missed_calls ?? 0).toLocaleString("fa-IR")}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">شناسه</th>
                <th className="px-4 py-3">تماس‌گیرنده</th>
                <th className="px-4 py-3">مقصد</th>
                <th className="px-4 py-3">جهت</th>
                <th className="px-4 py-3">وضعیت</th>
                <th className="px-4 py-3">مدت (ثانیه)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    در حال بارگذاری...
                  </td>
                </tr>
              ) : calls.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    تماسی ثبت نشده است.
                  </td>
                </tr>
              ) : (
                calls.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs">{c.id}</td>
                    <td className="px-4 py-3 font-mono text-xs">{c.caller || "-"}</td>
                    <td className="px-4 py-3 font-mono text-xs">{c.callee || "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{c.direction || "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{c.status || "-"}</td>
                    <td className="px-4 py-3 font-mono">{c.duration_seconds ?? 0}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
