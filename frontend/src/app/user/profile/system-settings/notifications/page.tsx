"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface NotificationSystemSettings {
  sms_enabled?: boolean;
  email_enabled?: boolean;
  telegram_enabled?: boolean;
  bale_enabled?: boolean;
  in_app_enabled?: boolean;
}

export default function NotificationsSystemSettingsPage() {
  const [form, setForm] = useState<NotificationSystemSettings>({
    sms_enabled: true,
    email_enabled: true,
    telegram_enabled: false,
    bale_enabled: false,
    in_app_enabled: true,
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
      const data = await adminRequest<NotificationSystemSettings>("/api/v1/admin/system-settings/notifications");
      if (data && typeof data === "object") {
        setForm((prev) => ({ ...prev, ...data }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت تنظیمات اعلان‌ها");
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
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/system-settings/notifications", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setSuccess("تنظیمات اعلان‌های سیستم با موفقیت ذخیره شد.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات اعلان‌ها");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminSectionShell
      title="اعلان‌های سیستم"
      description="فعال‌سازی و پیکربندی کانال‌های ارسال اعلان (پیامک، ایمیل، تلگرام، بله)"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadData}
    >
      <form onSubmit={handleSave}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">کانال‌های ارسال اعلان</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { key: "in_app_enabled", label: "اعلان‌های درون‌برنامه‌ای (In-App)" },
              { key: "sms_enabled", label: "ارسال پیامک (SMS)" },
              { key: "email_enabled", label: "ارسال ایمیل" },
              { key: "telegram_enabled", label: "ربات تلگرام" },
              { key: "bale_enabled", label: "ربات بله" },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(form[item.key as keyof NotificationSystemSettings])}
                  onChange={(e) => setForm({ ...form, [item.key]: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                {item.label}
              </label>
            ))}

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
