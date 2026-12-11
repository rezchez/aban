"use client";

import { useCallback, useEffect, useState } from "react";
import { Play, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface SystemScript {
  key: string;
  name?: string;
  description?: string;
}

export default function SystemScriptsPage() {
  const [scripts, setScripts] = useState<SystemScript[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadScripts = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<SystemScript[] | { items?: SystemScript[]; scripts?: SystemScript[] }>(
        "/api/v1/admin/scripts"
      );
      setScripts(Array.isArray(data) ? data : data?.items || data?.scripts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت فهرست اسکریپت‌ها");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScripts();
  }, [loadScripts]);

  async function handleRun(key: string) {
    setRunningKey(key);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/scripts/${encodeURIComponent(key)}/runs`, { method: "POST" });
      setSuccess(`اجرای اسکریپت «${key}» با موفقیت آغاز شد.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در اجرای اسکریپت");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setRunningKey(null);
    }
  }

  return (
    <AdminSectionShell
      title="اسکریپت‌های سیستم"
      description="اجرای اسکریپت‌های نگهداری و مدیریت عملیات پس‌زمینه"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadScripts}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">اسکریپت‌های قابل اجرا ({scripts.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {scripts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ اسکریپتی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {scripts.map((s) => (
                <div key={s.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-medium text-slate-900">{s.name || s.key}</div>
                    {s.description && <div className="text-xs text-slate-500">{s.description}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRun(s.key)}
                    disabled={runningKey === s.key}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {runningKey === s.key ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    اجرا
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
