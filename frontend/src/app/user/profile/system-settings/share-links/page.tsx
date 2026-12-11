"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface ShareLinkSettings {
  base_url?: string;
  default_expiry_hours?: number;
  max_expiry_hours?: number;
  allow_public_links?: boolean;
  require_password_by_default?: boolean;
  max_downloads_default?: number;
}

export default function ShareLinksSettingsPage() {
  const [form, setForm] = useState<ShareLinkSettings>({
    base_url: "",
    default_expiry_hours: 24,
    max_expiry_hours: 720,
    allow_public_links: true,
    require_password_by_default: false,
    max_downloads_default: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<ShareLinkSettings>("/api/v1/admin/system-settings/share-links");
      if (data && typeof data === "object") {
        setForm((prev) => ({ ...prev, ...data }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت تنظیمات لینک اشتراک‌گذاری");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.default_expiry_hours !== undefined && form.default_expiry_hours < 1) {
      setError("مدت اعتبار پیش‌فرض باید حداقل ۱ ساعت باشد.");
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/system-settings/share-links", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setSuccess("تنظیمات لینک‌های اشتراک‌گذاری با موفقیت ذخیره شد.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminSectionShell
      title="لینک‌های اشتراک‌گذاری"
      description="مدیریت دامنه، مدت اعتبار و محدودیت‌های لینک‌های عمومی"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadData}
    >
      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">تنظیمات عمومی اشتراک‌گذاری</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">آدرس پایه لینک‌ها (Base URL)</label>
                <input
                  type="url"
                  dir="ltr"
                  value={form.base_url ?? ""}
                  onChange={(e) => setForm({ ...form, base_url: e.target.value })}
                  placeholder="https://share.example.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">مدت اعتبار پیش‌فرض (ساعت)</label>
                <input
                  type="number"
                  min={1}
                  value={form.default_expiry_hours ?? 24}
                  onChange={(e) => setForm({ ...form, default_expiry_hours: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">حداکثر مدت اعتبار مجاز (ساعت)</label>
                <input
                  type="number"
                  min={1}
                  value={form.max_expiry_hours ?? 720}
                  onChange={(e) => setForm({ ...form, max_expiry_hours: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">حداکثر تعداد دانلود پیش‌فرض (۰ = نامحدود)</label>
                <input
                  type="number"
                  min={0}
                  value={form.max_downloads_default ?? 0}
                  onChange={(e) => setForm({ ...form, max_downloads_default: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(form.allow_public_links)}
                  onChange={(e) => setForm({ ...form, allow_public_links: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                امکان ایجاد لینک‌های اشتراک‌گذاری عمومی فعال باشد
              </label>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(form.require_password_by_default)}
                  onChange={(e) => setForm({ ...form, require_password_by_default: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                الزام به تعیین رمز عبور به‌صورت پیش‌فرض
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
