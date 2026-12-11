"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, PlugZap, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface AiConfig {
  enabled?: boolean;
  provider?: string;
  default_model?: string;
  api_key?: string;
  base_url?: string;
}

export default function AiSettingsPage() {
  const [form, setForm] = useState<AiConfig>({
    enabled: false,
    provider: "openai",
    default_model: "gpt-4o-mini",
    api_key: "",
    base_url: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<AiConfig>("/api/v1/admin/ai/config");
      if (data && typeof data === "object") {
        setForm((prev) => ({ ...prev, ...data }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت تنظیمات هوش مصنوعی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/ai/config", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setSuccess("تنظیمات هوش مصنوعی با موفقیت ذخیره شد.");
      await loadConfig();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات هوش مصنوعی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/ai/config/test-connection", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setSuccess("اتصال به سرویس هوش مصنوعی با موفقیت برقرار شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تست اتصال هوش مصنوعی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setTesting(false);
    }
  }

  return (
    <AdminSectionShell
      title="تنظیمات هوش مصنوعی"
      description="پیکربندی سرویس‌دهنده، کلید API، مدل پیش‌فرض و تست اتصال"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadConfig}
      actions={
        <button
          type="button"
          onClick={handleTest}
          disabled={testing || loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
          تست اتصال
        </button>
      }
    >
      <form onSubmit={handleSave}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">پیکربندی سرویس هوش مصنوعی</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">سرویس‌دهنده (Provider)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={form.provider ?? ""}
                  onChange={(e) => setForm({ ...form, provider: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">مدل پیش‌فرض</label>
                <input
                  type="text"
                  dir="ltr"
                  value={form.default_model ?? ""}
                  onChange={(e) => setForm({ ...form, default_model: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">کلید API</label>
                <input
                  type="password"
                  dir="ltr"
                  value={form.api_key ?? ""}
                  onChange={(e) => setForm({ ...form, api_key: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">آدرس پایه (Base URL)</label>
                <input
                  type="url"
                  dir="ltr"
                  value={form.base_url ?? ""}
                  onChange={(e) => setForm({ ...form, base_url: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 pt-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.enabled)}
                onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300"
              />
              قابلیت‌های هوش مصنوعی فعال باشد
            </label>

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                ذخیره تنظیمات
              </button>
            </div>
          </CardContent>
        </Card>
      </form>
    </AdminSectionShell>
  );
}
