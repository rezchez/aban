"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Store, ArrowDownUp } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { ApiError, apiRequest } from "@/lib/api/client";

interface BasalamOverview {
  synced_orders_count?: number;
  synced_products_count?: number;
  dead_letter_count?: number;
  conflicts_count?: number;
  [key: string]: unknown;
}

interface BasalamSettings {
  enabled?: boolean;
  vendor_id?: string | number | null;
  sync_enabled?: boolean;
  [key: string]: unknown;
}

export default function BasalamPage() {
  const businessId = useRequiredBusinessId();
  const [overview, setOverview] = useState<BasalamOverview | null>(null);
  const [settings, setSettings] = useState<BasalamSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const [settingsRes, overviewRes] = await Promise.all([
        apiRequest<BasalamSettings>(
          `/api/v1/basalam/business/${businessId}/settings`,
          { method: "GET" }
        ),
        apiRequest<BasalamOverview>(
          `/api/v1/basalam/business/${businessId}/reports/overview`,
          { method: "GET" }
        ).catch(() => null),
      ]);
      setSettings(settingsRes);
      setOverview(overviewRes);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorStatus(err.status);
      } else {
        setError("خطا در دریافت اطلاعات اتصال باسلام.");
      }
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSync = async (kind: "orders" | "products") => {
    if (businessId == null) return;
    setSyncing(kind);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/v1/basalam/business/${businessId}/sync/${kind}`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setNotice(
        kind === "orders"
          ? "همگام‌سازی سفارش‌های باسلام با موفقیت شروع/انجام شد."
          : "همگام‌سازی کالاهای باسلام با موفقیت شروع/انجام شد."
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "همگام‌سازی با باسلام ناموفق بود."
      );
    } finally {
      setSyncing(null);
    }
  };

  return (
    <DashboardShell title="یکپارچه‌سازی باسلام">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                اتصال فروشگاه باسلام
              </h1>
              <p className="text-xs text-slate-500">
                مدیریت همگام‌سازی کالاها، سفارش‌ها و گزارش خطاهای باسلام
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncing !== null}
              onClick={() => handleSync("orders")}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-3 py-2 text-xs font-medium text-white hover:bg-orange-700 disabled:opacity-60"
            >
              <ArrowDownUp className="h-4 w-4" />
              {syncing === "orders" ? "در حال همگام‌سازی..." : "همگام‌سازی سفارش‌ها"}
            </button>
            <button
              type="button"
              disabled={syncing !== null}
              onClick={() => handleSync("products")}
              className="inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-medium text-orange-700 hover:bg-orange-100 disabled:opacity-60"
            >
              <ArrowDownUp className="h-4 w-4" />
              {syncing === "products" ? "در حال همگام‌سازی..." : "همگام‌سازی کالاها"}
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
              {settings?.enabled || settings?.sync_enabled ? "فعال" : "غیرفعال / تنظیم‌نشده"}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">سفارش‌های همگام‌شده</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-800">
              {Number(overview?.synced_orders_count ?? 0).toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">کالاهای همگام‌شده</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-800">
              {Number(overview?.synced_products_count ?? 0).toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">تعارض‌ها / صف خطا</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-800">
              {Number(overview?.conflicts_count ?? 0).toLocaleString("fa-IR")} /{" "}
              {Number(overview?.dead_letter_count ?? 0).toLocaleString("fa-IR")}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
