"use client";

import { useEffect, useState } from "react";
import { Bell, Loader2, Check } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  profileSettingsApi,
  type NotificationPrefs,
} from "@/lib/api/profile-settings";

export default function NotificationsSettingsPage() {
  const [prefs, setPrefs] = useState<NotificationPrefs>({
    in_app_enabled: true,
    email_enabled: true,
    sms_enabled: false,
    push_enabled: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    profileSettingsApi
      .getNotificationPrefs()
      .then((data) => {
        if (data) setPrefs((prev) => ({ ...prev, ...data }));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleToggle(key: keyof NotificationPrefs) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setSaving(true);
    try {
      await profileSettingsApi.updateNotificationPrefs(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // keep optimistic UI
    } finally {
      setSaving(false);
    }
  }

  const channels: { key: keyof NotificationPrefs; label: string; desc: string }[] = [
    {
      key: "in_app_enabled",
      label: "اعلان‌های درون‌برنامه‌ای",
      desc: "نمایش اعلان‌ها در داشبورد و نوار بالایی",
    },
    {
      key: "email_enabled",
      label: "اعلان‌های ایمیلی",
      desc: "ارسال گزارش‌ها و هشدارهای مهم به ایمیل",
    },
    {
      key: "sms_enabled",
      label: "اعلان‌های پیامکی",
      desc: "دریافت پیامک برای رویدادهای حساس و امنیتی",
    },
    {
      key: "push_enabled",
      label: "اعلان‌های مرورگر (Push)",
      desc: "نمایش اعلان‌های فوری روی دسکتاپ یا موبایل",
    },
  ];

  return (
    <ProfileShell title="تنظیمات اعلان‌ها" isLoading={saving}>
      <div className="mx-auto max-w-3xl space-y-4">
        {saved && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-600">
            <Check className="h-4 w-4" />
            تنظیمات اعلان‌ها ذخیره شد.
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
            <Bell className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              کانال‌های دریافت اعلان
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : (
              channels.map((ch) => {
                const enabled = Boolean(prefs[ch.key]);
                return (
                  <div
                    key={ch.key}
                    className="flex items-center justify-between gap-4 px-5 py-4"
                  >
                    <div>
                      <p className="text-sm font-medium">{ch.label}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {ch.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle(ch.key)}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        enabled ? "bg-primary" : "bg-muted"
                      }`}
                    >
                      <span
                        className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          enabled ? "-translate-x-5" : "-translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
