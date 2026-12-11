"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface WalletSettings {
  default_currency?: string;
  min_topup_amount?: number;
  max_topup_amount?: number;
  min_payout_amount?: number;
  payout_fee_percent?: number;
  auto_approve_payouts?: boolean;
}

export default function WalletSettingsPage() {
  const [form, setForm] = useState<WalletSettings>({
    default_currency: "IRR",
    min_topup_amount: 10000,
    max_topup_amount: 500000000,
    min_payout_amount: 100000,
    payout_fee_percent: 0,
    auto_approve_payouts: false,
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
      const data = await adminRequest<WalletSettings>("/api/v1/admin/system-settings/wallet");
      if (data && typeof data === "object") {
        setForm((prev) => ({ ...prev, ...data }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت تنظیمات کیف پول");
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
      await adminRequest("/api/v1/admin/system-settings/wallet", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setSuccess("تنظیمات کیف پول با موفقیت ذخیره شد.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات کیف پول");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminSectionShell
      title="تنظیمات کیف پول"
      description="کارمزدها، سقف تراکنش‌ها و قوانین تسویه کیف پول"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadData}
    >
      <form onSubmit={handleSave}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">پارامترهای کیف پول</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">ارز پیش‌فرض</label>
                <input
                  type="text"
                  dir="ltr"
                  value={form.default_currency ?? "IRR"}
                  onChange={(e) => setForm({ ...form, default_currency: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">کارمزد تسویه (درصد)</label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={form.payout_fee_percent ?? 0}
                  onChange={(e) => setForm({ ...form, payout_fee_percent: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">حداقل مبلغ شارژ</label>
                <input
                  type="number"
                  min={0}
                  value={form.min_topup_amount ?? 0}
                  onChange={(e) => setForm({ ...form, min_topup_amount: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">حداکثر مبلغ شارژ</label>
                <input
                  type="number"
                  min={0}
                  value={form.max_topup_amount ?? 0}
                  onChange={(e) => setForm({ ...form, max_topup_amount: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">حداقل مبلغ برداشت</label>
                <input
                  type="number"
                  min={0}
                  value={form.min_payout_amount ?? 0}
                  onChange={(e) => setForm({ ...form, min_payout_amount: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 pt-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.auto_approve_payouts)}
                onChange={(e) => setForm({ ...form, auto_approve_payouts: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300"
              />
              تأیید خودکار درخواست‌های تسویه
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
