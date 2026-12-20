"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, ShoppingBag, Plug } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { ApiError, apiRequest } from "@/lib/api/client";

interface WooSettings {
  enabled?: boolean;
  site_url?: string;
  [key: string]: unknown;
}

interface WooSummary {
  orders_count?: number;
  products_count?: number;
  customers_count?: number;
  [key: string]: unknown;
}

export default function WooCommercePage() {
  const businessId = useRequiredBusinessId();
  const [settings, setSettings] = useState<WooSettings | null>(null);
  const [summary, setSummary] = useState<WooSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const [settingsRes, summaryRes] = await Promise.all([
        apiRequest<WooSettings>(
          `/api/v1/woocommerce/business/${businessId}/settings`,
          { method: "GET" }
        ),
        apiRequest<WooSummary>(
          `/api/v1/woocommerce/business/${businessId}/bridge/reports/summary`,
          { method: "GET" }
        ).catch(() => null),
      ]);
      setSettings(settingsRes);
      setSummary(summaryRes);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorStatus(err.status);
      } else {
        setError("خطا در دریافت اطلاعات اتصال ووکامرس.");
      }
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTestConnection = async () => {
    if (businessId == null) return;
    setTesting(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/v1/woocommerce/business/${businessId}/bridge/test`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setNotice("اتصال به ووکامرس با موفقیت تست شد.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "تست اتصال ووکامرس ناموفق بود."
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <DashboardShell title="یکپارچه‌سازی ووکامرس">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                اتصال فروشگاه ووکامرس
              </h1>
              <p className="text-xs text-slate-500">
                {settings?.site_url || "آدرس فروشگاه تنظیم نشده است"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={testing}
              onClick={handleTestConnection}
              className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-3 py-2 text-xs font-medium text-white hover:bg-purple-700 disabled:opacity-60"
            >
              <Plug className="h-4 w-4" />
              {testing ? "در حال تست..." : "تست اتصال"}
            </button>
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

        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {notice}
          </div>
        )}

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

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">وضعیت اتصال</div>
            <div className="mt-1 text-base font-bold text-slate-800">
              {settings?.enabled ? "فعال" : "غیرفعال / تنظیم‌نشده"}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">سفارش‌ها</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-800">
              {Number(summary?.orders_count ?? 0).toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">کالاها</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-800">
              {Number(summary?.products_count ?? 0).toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">مشتریان</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-800">
              {Number(summary?.customers_count ?? 0).toLocaleString("fa-IR")}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
