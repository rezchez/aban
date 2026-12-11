"use client";

import { useCallback, useEffect, useState } from "react";
import { PlugZap, Trash2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface FxProvider {
  id: number;
  name: string;
  provider_type?: string;
  is_active?: boolean;
}

export default function FxProvidersAdminPage() {
  const [providers, setProviders] = useState<FxProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<FxProvider[] | { items?: FxProvider[]; providers?: FxProvider[] }>(
        "/api/v1/admin/fx-providers"
      );
      setProviders(Array.isArray(data) ? data : data?.items || data?.providers || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت سرویس‌دهندگان نرخ ارز");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  async function handleTest(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/fx-providers/${id}/test`, { method: "POST" });
      setSuccess("تست اتصال سرویس‌دهنده نرخ ارز موفق بود.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تست اتصال");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/fx-providers/${id}`, { method: "DELETE" });
      setSuccess("سرویس‌دهنده حذف شد.");
      await loadProviders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف سرویس‌دهنده");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="سرویس‌دهندگان نرخ ارز"
      description="تنظیم منابع دریافت خودکار نرخ ارز و تست اتصال"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadProviders}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست سرویس‌دهندگان ({providers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {providers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ سرویس‌دهنده‌ای ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {providers.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.provider_type || "—"}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTest(p.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <PlugZap className="h-3.5 w-3.5" />
                      تست
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminSectionShell>
  );
}
