"use client";

import { useCallback, useEffect, useState } from "react";
import { PlugZap, Star, Trash2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface EmailConfig {
  id: number;
  name?: string;
  host?: string;
  port?: number;
  from_email?: string;
  is_default?: boolean;
}

export default function EmailSettingsPage() {
  const [configs, setConfigs] = useState<EmailConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<EmailConfig[] | { items?: EmailConfig[]; configs?: EmailConfig[] }>(
        "/api/v1/admin/email/configs"
      );
      setConfigs(Array.isArray(data) ? data : data?.items || data?.configs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت تنظیمات ایمیل");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  async function handleTest(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/email/configs/${id}/test`, { method: "POST" });
      setSuccess("تست اتصال سرور ایمیل با موفقیت انجام شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تست اتصال ایمیل");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  async function handleSetDefault(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/email/configs/${id}/set-default`, { method: "POST" });
      setSuccess("سرور ایمیل پیش‌فرض تغییر یافت.");
      await loadConfigs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تغییر پیش‌فرض");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/email/configs/${id}`, { method: "DELETE" });
      setSuccess("پیکربندی ایمیل حذف شد.");
      await loadConfigs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف پیکربندی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="تنظیمات ایمیل"
      description="مدیریت سرورهای SMTP، تست ارسال و انتخاب سرور پیش‌فرض"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadConfigs}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">پیکربندی‌های ایمیل ({configs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {configs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ پیکربندی ایمیلی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {configs.map((cfg) => (
                <div key={cfg.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      <span>{cfg.name || cfg.from_email || `SMTP #${cfg.id}`}</span>
                      {cfg.is_default && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                          پیش‌فرض
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500" dir="ltr">
                      {cfg.host}:{cfg.port} ({cfg.from_email || "—"})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTest(cfg.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <PlugZap className="h-3.5 w-3.5" />
                      تست اتصال
                    </button>
                    {!cfg.is_default && (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(cfg.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        <Star className="h-3.5 w-3.5" />
                        پیش‌فرض
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(cfg.id)}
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
