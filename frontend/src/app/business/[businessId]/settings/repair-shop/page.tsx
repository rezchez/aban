"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Save, Wrench } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { apiRequest } from "@/lib/api/client";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";

interface RepairShopSettingsForm {
  enabled: boolean;
  default_warranty_days: number;
  require_device_serial: boolean;
  auto_create_invoice: boolean;
  sms_on_status_change: boolean;
}

const DEFAULT_FORM: RepairShopSettingsForm = {
  enabled: true,
  default_warranty_days: 30,
  require_device_serial: false,
  auto_create_invoice: false,
  sms_on_status_change: false,
};

export default function RepairShopSettingsPage() {
  const businessId = useRequiredBusinessId();
  const [form, setForm] = useState<RepairShopSettingsForm>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<Partial<RepairShopSettingsForm>>(
        `/businesses/${businessId}/repair-shop/settings`
      );
      setForm({ ...DEFAULT_FORM, ...(res || {}) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بارگذاری تنظیمات تعمیرگاه");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await apiRequest(`/businesses/${businessId}/repair-shop/settings`, {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات تعمیرگاه");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell>
      <div className="mx-auto max-w-3xl space-y-5 p-4 md:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">تنظیمات تعمیرگاه</h1>
              <p className="text-xs text-slate-500">
                پیکربندی پذیرش دستگاه، گارانتی تعمیرات و اطلاع‌رسانی به مشتری
              </p>
            </div>
          </div>
          <Link
            href={businessId != null ? buildBusinessPath(businessId, "settings") : "#"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            بازگشت
          </Link>
        </div>

        <form
          onSubmit={(e) => void handleSave(e)}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          {saved && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              تنظیمات تعمیرگاه با موفقیت ذخیره شد.
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">در حال بارگذاری...</div>
          ) : (
            <>
              <div className="space-y-2.5">
                {(
                  [
                    ["enabled", "فعال‌سازی ماژول تعمیرگاه"],
                    ["require_device_serial", "اجباری بودن شماره سریال دستگاه هنگام پذیرش"],
                    ["auto_create_invoice", "صدور خودکار فاکتور پس از تکمیل تعمیر"],
                    ["sms_on_status_change", "ارسال پیامک به مشتری هنگام تغییر وضعیت"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(form[key])}
                      onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                  </label>
                ))}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  مدت پیش‌فرض گارانتی تعمیرات (روز)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.default_warranty_days}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, default_warranty_days: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-400"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "در حال ذخیره..." : "ذخیره تنظیمات"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </DashboardShell>
  );
}
