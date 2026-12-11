"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, Loader2, PlugZap } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface RedisSettings {
  enabled?: boolean;
  host?: string;
  port?: number;
  db?: number;
  password?: string;
  ssl?: boolean;
  default_ttl?: number;
}

export default function RedisSettingsPage() {
  const [form, setForm] = useState<RedisSettings>({
    enabled: true,
    host: "127.0.0.1",
    port: 6379,
    db: 0,
    password: "",
    ssl: false,
    default_ttl: 3600,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<RedisSettings>("/api/v1/admin/system-settings/redis");
      if (data && typeof data === "object") {
        setForm((prev) => ({ ...prev, ...data }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت تنظیمات Redis");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.host?.trim()) {
      setError("آدرس هاست Redis الزامی است.");
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/system-settings/redis", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setSuccess("تنظیمات Redis با موفقیت ذخیره شد.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات Redis");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/system-settings/redis/test", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setSuccess("اتصال به سرور Redis با موفقیت برقرار شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تست اتصال Redis");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setTesting(false);
    }
  }

  return (
    <AdminSectionShell
      title="کش Redis"
      description="پیکربندی اتصال و تست سلامت سرویس کش Redis"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadData}
      actions={
        <button
          type="button"
          onClick={handleTestConnection}
          disabled={testing || loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
          تست اتصال
        </button>
      }
    >
      <form onSubmit={handleSave}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">مشخصات اتصال Redis</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">هاست (Host)</label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={form.host ?? ""}
                  onChange={(e) => setForm({ ...form, host: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">پورت (Port)</label>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={form.port ?? 6379}
                  onChange={(e) => setForm({ ...form, port: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">شماره دیتابیس (DB)</label>
                <input
                  type="number"
                  min={0}
                  max={15}
                  value={form.db ?? 0}
                  onChange={(e) => setForm({ ...form, db: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">رمز عبور (Password)</label>
                <input
                  type="password"
                  dir="ltr"
                  value={form.password ?? ""}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="اختیاری"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">زمان انقضای پیش‌فرض (ثانیه)</label>
                <input
                  type="number"
                  min={1}
                  value={form.default_ttl ?? 3600}
                  onChange={(e) => setForm({ ...form, default_ttl: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(form.enabled)}
                  onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                سرویس کش Redis فعال باشد
              </label>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(form.ssl)}
                  onChange={(e) => setForm({ ...form, ssl: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                اتصال امن (TLS / SSL)
              </label>
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition hover:bg-primary/90 disabled:opacity-50"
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
