"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, Save, Settings } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getPayrollSettings, updatePayrollSettings } from "@/lib/api/payroll";
import { ApiError } from "@/lib/api/client";

export default function PayrollSettingsPage() {
  const params = useParams<{ businessId: string }>();
  const businessId = Number(params?.businessId ?? 0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const load = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const res = await getPayrollSettings(businessId);
      setSettings(res ?? {});
    } catch (err) {
      setMessage({
        type: "error",
        text:
          err instanceof ApiError
            ? err.message
            : "خطا در بارگذاری تنظیمات حقوق و دستمزد",
      });
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const updated = await updatePayrollSettings(businessId, settings);
      setSettings(updated ?? settings);
      setMessage({
        type: "success",
        text: "تنظیمات حقوق و دستمزد با موفقیت ذخیره شد.",
      });
    } catch (err) {
      setMessage({
        type: "error",
        text:
          err instanceof ApiError ? err.message : "خطا در ذخیره تنظیمات",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="تنظیمات حقوق و دستمزد">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                تنظیمات حقوق و دستمزد
              </h1>
              <p className="text-xs text-slate-500">
                پیکربندی نرخ‌های بیمه، مالیات و حساب‌های پیش‌فرض
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/business/${businessId}/payroll`}>
              <Button variant="outline" size="sm">
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                بازگشت
              </Button>
            </Link>
            <Button size="sm" onClick={handleSave} disabled={saving || loading}>
              <Save className="ml-1.5 h-3.5 w-3.5" />
              {saving ? "در حال ذخیره..." : "ذخیره تنظیمات"}
            </Button>
          </div>
        </div>

        {message && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              message.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">
              در حال بارگذاری...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  نرخ بیمه سهم کارمند (%)
                </label>
                <Input
                  type="number"
                  value={String(settings.employee_insurance_rate ?? 7)}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      employee_insurance_rate: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  نرخ بیمه سهم کارفرما (%)
                </label>
                <Input
                  type="number"
                  value={String(settings.employer_insurance_rate ?? 20)}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      employer_insurance_rate: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  نرخ بیمه بیکاری (%)
                </label>
                <Input
                  type="number"
                  value={String(settings.unemployment_insurance_rate ?? 3)}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      unemployment_insurance_rate: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  ساعت کار استاندارد ماهانه
                </label>
                <Input
                  type="number"
                  value={String(settings.standard_monthly_hours ?? 220)}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      standard_monthly_hours: Number(e.target.value),
                    }))
                  }
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
