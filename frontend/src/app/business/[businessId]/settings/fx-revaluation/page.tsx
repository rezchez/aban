"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Loader2,
  Save,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { buildBusinessPath } from "@/lib/business-route";
import {
  getBusiness,
  updateBusiness,
  type FxRevaluationPolicy,
} from "@/lib/api/business-settings";

const DEFAULT_POLICY: FxRevaluationPolicy = {
  as_of_source: "document_date",
  document_date_effective: "end_of_day",
  when_no_rate: "block",
  rate_display_unit: "as_base",
};

export default function FxRevaluationSettingsPage() {
  const { businessId } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [asOfSource, setAsOfSource] = useState("document_date");
  const [dateEffective, setDateEffective] = useState("end_of_day");
  const [whenNoRate, setWhenNoRate] = useState("block");
  const [rateDisplayUnit, setRateDisplayUnit] = useState("as_base");

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const biz = await getBusiness(businessId);
      const raw = biz.fx_revaluation_policy ?? DEFAULT_POLICY;
      setAsOfSource(raw.as_of_source || DEFAULT_POLICY.as_of_source);
      setDateEffective(raw.document_date_effective || DEFAULT_POLICY.document_date_effective);
      setWhenNoRate(raw.when_no_rate || DEFAULT_POLICY.when_no_rate);
      setRateDisplayUnit(raw.rate_display_unit || DEFAULT_POLICY.rate_display_unit);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت سیاست تسعیر ارز");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateBusiness(businessId, {
        fx_revaluation_policy: {
          as_of_source: asOfSource,
          document_date_effective: dateEffective,
          when_no_rate: whenNoRate,
          rate_display_unit: rateDisplayUnit,
        },
      });
      showToast("سیاست تسعیر ارز فاکتور ذخیره شد");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره سیاست تسعیر ارز");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardShell pageTitle="تسعیر ارز">
      <div dir="rtl" className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Coins className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">سیاست تسعیر ارز</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                لحظه مرجع نرخ ارز، رفتار در نبود نرخ و واحد نمایش نرخ در فاکتورها
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={buildBusinessPath(businessId, "currency-revaluation")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              تسعیر پایان دوره
            </Link>
            <Link
              href={buildBusinessPath(businessId, "settings")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowRight className="h-4 w-4" />
              بازگشت به تنظیمات
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-slate-500" />
          </div>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">تنظیمات سیاست تسعیر فاکتور</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <p className="text-xs leading-5 text-slate-500">
                  این تنظیمات تعیین می‌کند هنگام قطعی یا ویرایش فاکتور ارزی، نرخ تبدیل از چه
                  زمانی از تاریخچه نرخ‌ها انتخاب شود و اگر نرخی وجود نداشت چه رفتاری انجام شود.
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label className="mb-1 block">مبنای زمان محاسبه نرخ (as of)</Label>
                    <select
                      value={asOfSource}
                      onChange={(e) => setAsOfSource(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="document_date">تاریخ سند</option>
                      <option value="registered_at">زمان ثبت سند در سامانه</option>
                    </select>
                  </div>

                  {asOfSource === "document_date" && (
                    <div>
                      <Label className="mb-1 block">لحظه مؤثر در تاریخ سند</Label>
                      <select
                        value={dateEffective}
                        onChange={(e) => setDateEffective(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                      >
                        <option value="start_of_day">ابتدای روز (۰۰:۰۰)</option>
                        <option value="noon">ظهر (۱۲:۰۰)</option>
                        <option value="end_of_day">پایان روز (۲۳:۵۹)</option>
                      </select>
                    </div>
                  )}

                  <div>
                    <Label className="mb-1 block">رفتار در صورت نبود نرخ</Label>
                    <select
                      value={whenNoRate}
                      onChange={(e) => setWhenNoRate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="block">توقف و جلوگیری از ثبت فاکتور</option>
                      <option value="allow_without_fx">اجازه ثبت بدون تسعیر ارز</option>
                    </select>
                  </div>

                  <div>
                    <Label className="mb-1 block">واحد نمایش نرخ (فقط نمایش UI)</Label>
                    <select
                      value={rateDisplayUnit}
                      onChange={(e) => setRateDisplayUnit(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="as_base">همان ارز پایه کسب‌وکار</option>
                      <option value="irr">نمایش به‌صورت ریال</option>
                      <option value="toman">نمایش به‌صورت تومان</option>
                    </select>
                    <p className="mt-1 text-[11px] text-slate-400">
                      نرخ ذخیره‌شده همیشه نسبت به ارز پایه است؛ این گزینه فقط برچسب نمایش را
                      تغییر می‌دهد.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    ذخیره سیاست
                  </button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <p className="text-sm font-medium text-slate-800">
                تسعیر پایان دوره و گزارش تسعیر ارز
              </p>
              <p className="mt-1 text-xs text-slate-500">
                پیش‌نمایش و ایجاد سند تسعیر پایان دوره برای حساب‌های پولی ارزی و مشاهده گزارش
                سود / زیان تسعیر.
              </p>
            </div>
            <Link
              href={buildBusinessPath(businessId, "currency-revaluation")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d]"
            >
              ورود به صفحه تسعیر ارز
              <ArrowRight className="h-4 w-4 rotate-180" />
            </Link>
          </CardContent>
        </Card>

        {toast && (
          <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 shadow-lg">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
