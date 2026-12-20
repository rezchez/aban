"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Printer, Save } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { apiRequest } from "@/lib/api/client";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";

interface PrintSettingsForm {
  paper_size: string;
  show_logo: boolean;
  show_stamp: boolean;
  show_signature: boolean;
  show_share_qr: boolean;
  show_footer_print_time: boolean;
  show_customer_balance: boolean;
  header_text: string;
  footer_text: string;
}

const DEFAULT_FORM: PrintSettingsForm = {
  paper_size: "A4",
  show_logo: true,
  show_stamp: true,
  show_signature: true,
  show_share_qr: true,
  show_footer_print_time: true,
  show_customer_balance: false,
  header_text: "",
  footer_text: "",
};

export default function PrintSettingsPage() {
  const businessId = useRequiredBusinessId();
  const [form, setForm] = useState<PrintSettingsForm>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<Partial<PrintSettingsForm>>(
        `/businesses/${businessId}/print-settings`
      );
      setForm({ ...DEFAULT_FORM, ...(res || {}) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بارگذاری تنظیمات چاپ");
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
      await apiRequest(`/businesses/${businessId}/print-settings`, {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات چاپ");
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
              <Printer className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">تنظیمات چاپ و فاکتور</h1>
              <p className="text-xs text-slate-500">
                پیکربندی اندازه کاغذ، نمایش لوگو، مهر، امضا و پاورقی اسناد چاپی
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
              تنظیمات چاپ با موفقیت ذخیره شد.
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">در حال بارگذاری...</div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">اندازه کاغذ</label>
                <select
                  value={form.paper_size}
                  onChange={(e) => setForm((f) => ({ ...f, paper_size: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-400"
                >
                  <option value="A4">A4</option>
                  <option value="A5">A5</option>
                  <option value="thermal_80">فیش‌پرینت ۸۰ میلی‌متر</option>
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    ["show_logo", "نمایش لوگو کسب‌وکار"],
                    ["show_stamp", "نمایش مهر کسب‌وکار"],
                    ["show_signature", "نمایش امضا"],
                    ["show_share_qr", "نمایش QR اشتراک‌گذاری"],
                    ["show_footer_print_time", "نمایش زمان چاپ در پاورقی"],
                    ["show_customer_balance", "نمایش مانده حساب مشتری"],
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
                <label className="mb-1 block text-xs font-medium text-slate-700">متن سربرگ</label>
                <input
                  type="text"
                  value={form.header_text}
                  onChange={(e) => setForm((f) => ({ ...f, header_text: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">متن پاورقی</label>
                <textarea
                  rows={3}
                  value={form.footer_text}
                  onChange={(e) => setForm((f) => ({ ...f, footer_text: e.target.value }))}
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
