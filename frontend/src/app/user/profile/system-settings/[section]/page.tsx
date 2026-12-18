"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  Loader2,
  RefreshCw,
  Save,
  AlertCircle,
  Check,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { settingsRequest } from "@/lib/api/profile-settings";

interface SectionMeta {
  title: string;
  endpoint: string;
  writable?: boolean;
}

const SECTION_MAP: Record<string, SectionMeta> = {
  configuration: { title: "پیکربندی سیستم", endpoint: "/api/v1/admin/system-settings/configuration", writable: true },
  "share-links": { title: "لینک‌های اشتراک‌گذاری", endpoint: "/api/v1/admin/system-settings/share-links", writable: true },
  redis: { title: "کش Redis", endpoint: "/api/v1/admin/system-settings/redis", writable: true },
  firewall: { title: "فایروال و امنیت", endpoint: "/api/v1/admin/firewall/rules", writable: true },
  storage: { title: "مدیریت فضای ذخیره‌سازی", endpoint: "/api/v1/admin/files/storage-configs/" },
  "storage-plans": { title: "پلن‌های ذخیره‌سازی", endpoint: "/api/v1/admin/storage-plans" },
  "document-monetization": { title: "درآمدزایی اسناد", endpoint: "/api/v1/admin/document-monetization/subscription-plans" },
  "marketplace-plugins": { title: "افزونه‌های مارکت‌پلیس", endpoint: "/api/v1/admin/marketplace/plugins" },
  wallet: { title: "تنظیمات کیف پول", endpoint: "/api/v1/admin/system-settings/wallet", writable: true },
  currencies: { title: "مدیریت ارزها", endpoint: "/api/v1/admin/currencies" },
  "fx-providers": { title: "سرویس‌دهندگان نرخ ارز", endpoint: "/api/v1/admin/fx-providers" },
  "payment-gateways": { title: "درگاه‌های پرداخت", endpoint: "/api/v1/admin/payment-gateways" },
  "wallet-payouts": { title: "تسویه حساب کیف پول", endpoint: "/api/v1/admin/wallets/payouts/stats" },
  reports: { title: "گزارش‌های سیستم", endpoint: "/api/v1/admin/monitoring/performance/overview" },
  users: { title: "مدیریت کاربران", endpoint: "/api/v1/admin/general-manager/users" },
  workgroups: { title: "گروه‌های کاری و نقش‌های دسترسی", endpoint: "/api/v1/admin/general-manager/workgroups" },
  "access-audit": { title: "آنالیزور دسترسی و لاگ ممیزی", endpoint: "/api/v1/admin/general-manager/audit-logs" },
  businesses: { title: "مدیریت کسب‌وکارها", endpoint: "/api/v1/admin/general-manager/businesses" },
  "support-operators": { title: "اپراتورهای پشتیبانی", endpoint: "/api/v1/admin/users/operators" },
  "support-plans": { title: "پلن‌های پشتیبانی", endpoint: "/api/v1/admin/support-billing/plans" },
  "support-billing-stats": { title: "آمار مالی پشتیبانی", endpoint: "/api/v1/admin/support-billing/stats" },
  email: { title: "تنظیمات ایمیل", endpoint: "/api/v1/admin/email/configs" },
  announcements: { title: "اطلاعیه‌ها", endpoint: "/api/v1/admin/announcements" },
  notifications: { title: "اعلان‌های سیستم", endpoint: "/api/v1/admin/system-settings/notifications", writable: true },
  "notification-templates": { title: "قالب‌های اعلان", endpoint: "/api/v1/admin/notification-templates" },
  "notification-event-defaults": { title: "قالب‌های پیش‌فرض کسب‌وکار", endpoint: "/api/v1/admin/notification-event-types" },
  "notification-moderation": { title: "بررسی قالب‌های نوتیفیکیشن", endpoint: "/api/v1/admin/notification-moderation/queue" },
  "notification-sms-pricing": { title: "قیمت‌گذاری پیامک نوتیفیکیشن", endpoint: "/api/v1/admin/system-settings/notification-sms-pricing", writable: true },
  "ai-settings": { title: "تنظیمات هوش مصنوعی", endpoint: "/api/v1/admin/ai/config", writable: true },
  "ai-provider-credentials": { title: "اعتبارنامه Providerها", endpoint: "/api/v1/admin/ai/provider-credentials" },
  "ai-models": { title: "مدل‌های AI", endpoint: "/api/v1/admin/ai/models" },
  "ai-voice-models": { title: "مدل‌های صوت AI", endpoint: "/api/v1/admin/ai/voice-models" },
  "ai-plans": { title: "پلن‌های AI", endpoint: "/api/v1/admin/ai/plans" },
  "ai-prompts": { title: "Prompt های AI", endpoint: "/api/v1/admin/ai/prompts/default" },
  "ai-skills": { title: "مهارت‌های AI", endpoint: "/api/v1/admin/ai/skills/pending" },
  "ai-marketplace": { title: "مارکت‌پلیس AI", endpoint: "/api/v1/admin/system-settings/marketplace", writable: true },
  "zohal-services": { title: "سرویس‌های زحل", endpoint: "/api/v1/admin/zohal/services" },
  "zohal-settings": { title: "تنظیمات زحل", endpoint: "/api/v1/admin/zohal/settings", writable: true },
  "tax-product-codes": { title: "کدهای مالیاتی کالا", endpoint: "/api/v1/tax/product-codes" },
  "tax-providers": { title: "ارائه‌دهندگان ارسال مالیاتی", endpoint: "/api/v1/admin/tax-providers/fanava", writable: true },
  "tax-provider-motamed-asa": { title: "اتصال معتمد آسا", endpoint: "/api/v1/admin/tax-providers/motamed-asa", writable: true },
  monitoring: { title: "مانیتورینگ سیستم", endpoint: "/api/v1/admin/monitoring/services/status" },
  "service-logs": { title: "لاگ‌های سرویس‌ها", endpoint: "/api/v1/admin/system-services/logs" },
  "business-activity-logs": { title: "لاگ کسب و کارها", endpoint: "/api/v1/admin/activity-logs/filters/options" },
  "database-backup": { title: "پشتیبان‌گیری دیتابیس", endpoint: "/api/v1/admin/system-settings/database-backup" },
  "legacy-import": { title: "ایمپورت دیتابیس قدیمی", endpoint: "/api/v1/admin/legacy-import/analyze" },
  scripts: { title: "اسکریپت‌های سیستم", endpoint: "/api/v1/admin/scripts" },
};

export default function SystemSettingsSectionPage() {
  const params = useParams<{ section: string }>();
  const router = useRouter();
  const section = params?.section || "";
  const meta = SECTION_MAP[section] || {
    title: section,
    endpoint: `/api/v1/admin/${section}`,
  };

  const [data, setData] = useState<unknown>(null);
  const [rawJson, setRawJson] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await settingsRequest<unknown>(meta.endpoint);
      setData(res);
      setRawJson(JSON.stringify(res, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات از سرور");
    } finally {
      setLoading(false);
    }
  }, [meta.endpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const parsed = JSON.parse(rawJson);
      await settingsRequest(meta.endpoint, {
        method: "PUT",
        body: JSON.stringify(parsed),
      });
      setData(parsed);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات");
    } finally {
      setSaving(false);
    }
  }

  const items =
    data && typeof data === "object" && "items" in (data as Record<string, unknown>)
      ? ((data as Record<string, unknown>).items as unknown[])
      : Array.isArray(data)
      ? data
      : null;

  return (
    <ProfileShell
      title={meta.title}
      onRefresh={loadData}
      isLoading={loading}
      headerActions={
        <button
          type="button"
          onClick={() => router.push("/user/profile/system-settings")}
          className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          بازگشت
        </button>
      }
    >
      <div className="mx-auto max-w-5xl space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {saved && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-600">
            <Check className="h-4 w-4 shrink-0" />
            <span>تغییرات با موفقیت در سرور ذخیره شد.</span>
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-3.5">
            <CardTitle className="text-sm font-semibold">
              {meta.title} ({meta.endpoint})
            </CardTitle>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                بارگذاری مجدد
              </button>
              {meta.writable && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || loading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  ذخیره
                </button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-5">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : items && items.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  تعداد رکوردها: {items.length}
                </p>
                <div className="max-h-[480px] overflow-auto rounded-xl border">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-muted/50">
                      <tr>
                        {Object.keys(items[0] as Record<string, unknown>)
                          .slice(0, 6)
                          .map((k) => (
                            <th key={k} className="px-3 py-2.5 font-semibold">
                              {k}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {items.map((row, idx) => (
                        <tr key={idx} className="hover:bg-muted/20">
                          {Object.keys(items[0] as Record<string, unknown>)
                            .slice(0, 6)
                            .map((k) => (
                              <td key={k} className="px-3 py-2 max-w-[200px] truncate">
                                {String((row as Record<string, unknown>)[k] ?? "-")}
                              </td>
                            ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <textarea
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                readOnly={!meta.writable}
                dir="ltr"
                rows={16}
                className="w-full rounded-xl border bg-muted/20 p-3 font-mono text-xs outline-none focus:border-primary"
              />
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
