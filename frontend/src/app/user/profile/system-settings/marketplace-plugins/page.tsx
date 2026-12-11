"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface MarketplacePlugin {
  id: number;
  name: string;
  key?: string;
  version?: string;
  is_active?: boolean;
}

export default function MarketplacePluginsAdminPage() {
  const [plugins, setPlugins] = useState<MarketplacePlugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadPlugins = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<MarketplacePlugin[] | { items?: MarketplacePlugin[]; plugins?: MarketplacePlugin[] }>(
        "/api/v1/admin/marketplace/plugins"
      );
      setPlugins(Array.isArray(data) ? data : data?.items || data?.plugins || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت افزونه‌های مارکت‌پلیس");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlugins();
  }, [loadPlugins]);

  async function handleSyncDefaults() {
    setSyncing(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/marketplace/plugins/sync-defaults", { method: "POST" });
      setSuccess("همگام‌سازی افزونه‌های پیش‌فرض انجام شد.");
      await loadPlugins();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در همگام‌سازی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSyncing(false);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/marketplace/plugins/${id}`, { method: "DELETE" });
      setSuccess("افزونه حذف شد.");
      await loadPlugins();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف افزونه");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="افزونه‌های مارکت‌پلیس"
      description="مدیریت پلاگین‌ها، ماژول‌های قابل نصب و همگام‌سازی پیش‌فرض‌ها"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadPlugins}
      actions={
        <button
          type="button"
          onClick={handleSyncDefaults}
          disabled={syncing || loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          همگام‌سازی پیش‌فرض‌ها
        </button>
      }
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست افزونه‌ها ({plugins.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {plugins.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ افزونه‌ای ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {plugins.map((pl) => (
                <div key={pl.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium text-slate-900">{pl.name}</div>
                    <div className="text-xs text-slate-500" dir="ltr">
                      {pl.key || "—"} {pl.version ? `v${pl.version}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(pl.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminSectionShell>
  );
}
