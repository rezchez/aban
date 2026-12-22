"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileDigit,
  Loader2,
  RefreshCw,
  Save,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { buildBusinessPath } from "@/lib/business-route";
import {
  deleteDocumentNumberingSetting,
  getDocumentNumberingSettings,
  getDocumentNumberingStrategy,
  saveDocumentNumberingSetting,
  setDocumentNumberingStrategy,
  type DocumentNumberingSetting,
  type DocumentNumberingSettingPayload,
} from "@/lib/api/business-settings";

const DOCUMENT_TYPES: Array<{ type: string; label: string; prefix: string }> = [
  { type: "invoice_sales", label: "فاکتور فروش", prefix: "INV" },
  { type: "invoice_sales_return", label: "برگشت از فروش", prefix: "INV-RET" },
  { type: "invoice_purchase", label: "فاکتور خرید", prefix: "INV-PUR" },
  { type: "invoice_purchase_return", label: "برگشت از خرید", prefix: "INV-PUR-RET" },
  { type: "invoice_direct_consumption", label: "مصرف مستقیم", prefix: "INV-CON" },
  { type: "invoice_production", label: "تولید", prefix: "INV-PROD" },
  { type: "invoice_waste", label: "ضایعات", prefix: "INV-WASTE" },
  { type: "receipt", label: "دریافت", prefix: "RC" },
  { type: "payment", label: "پرداخت", prefix: "PY" },
  { type: "transfer", label: "انتقال", prefix: "TR" },
  { type: "expense", label: "هزینه", prefix: "EXP" },
  { type: "income", label: "درآمد", prefix: "INC" },
  { type: "manual", label: "سند دستی", prefix: "DOC" },
  { type: "opening_balance", label: "تراز افتتاحیه", prefix: "OB" },
  { type: "warehouse_document", label: "حواله انبار", prefix: "WH" },
  { type: "warehouse_location", label: "کد محل انبار", prefix: "LOC" },
  { type: "crm_lead", label: "کد سرنخ", prefix: "L" },
  { type: "crm_deal", label: "کد فرصت فروش", prefix: "D" },
  { type: "crm_activity", label: "کد فعالیت", prefix: "A" },
];

function defaultSettingFor(type: string, prefix: string): DocumentNumberingSettingPayload {
  return {
    document_type: type,
    numbering_mode: "advanced",
    prefix,
    include_date: true,
    calendar_type: "gregorian",
    date_format: "YYYYMMDD",
    separator: "-",
    start_number: 1,
    number_padding: 4,
    reset_period: "never",
    custom_format: null,
    is_active: true,
  };
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function formatDatePart(d: Date, calendar: string, format: string): string {
  let year = d.getFullYear();
  let month = d.getMonth() + 1;
  let day = d.getDate();
  if (calendar === "jalali") {
    try {
      const parts = new Intl.DateTimeFormat("en-US-u-ca-persian", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(d);
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
      year = get("year");
      month = get("month");
      day = get("day");
    } catch {
      // fallback to gregorian
    }
  }
  let out = format || "YYYYMMDD";
  out = out.replace(/YYYY/g, String(year).padStart(4, "0"));
  out = out.replace(/YY/g, String(year % 100).padStart(2, "0"));
  out = out.replace(/MM/g, pad2(month));
  out = out.replace(/DD/g, pad2(day));
  out = out.replace(/M/g, String(month));
  out = out.replace(/D/g, String(day));
  return out;
}

function previewNumber(
  setting: Pick<
    DocumentNumberingSettingPayload,
    "prefix" | "include_date" | "calendar_type" | "date_format" | "separator" | "start_number" | "number_padding"
  >
): string {
  const numberPart = String(setting.start_number || 1).padStart(
    Math.min(10, Math.max(1, setting.number_padding || 4)),
    "0"
  );
  const sep = setting.separator ?? "-";
  const prefix = setting.prefix ?? "";
  if (!setting.include_date) {
    return `${prefix}${sep}${numberPart}`;
  }
  const datePart = formatDatePart(new Date(), setting.calendar_type, setting.date_format ?? "YYYYMMDD");
  return `${prefix}${sep}${datePart}${sep}${numberPart}`;
}

type FormState = {
  document_type: string;
  prefix: string;
  include_date: boolean;
  calendar_type: string;
  date_format: string;
  separator: string;
  start_number: string;
  number_padding: string;
  reset_period: string;
  is_active: boolean;
};

export default function DocumentNumberingSettingsPage() {
  const { businessId } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [strategy, setStrategy] = useState("advanced");
  const [strategyLoading, setStrategyLoading] = useState(false);
  const [saved, setSaved] = useState<Record<string, DocumentNumberingSetting>>({});

  const [editingType, setEditingType] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [strat, settings] = await Promise.all([
        getDocumentNumberingStrategy(businessId),
        getDocumentNumberingSettings(businessId),
      ]);
      setStrategy(strat.numbering_mode || "advanced");
      const map: Record<string, DocumentNumberingSetting> = {};
      for (const s of settings) {
        if (s.document_type) map[s.document_type] = s;
      }
      setSaved(map);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت تنظیمات شماره‌گذاری");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleStrategy(mode: "simple" | "advanced") {
    if (mode === strategy || strategyLoading) return;
    setStrategyLoading(true);
    setError(null);
    try {
      const res = await setDocumentNumberingStrategy(businessId, mode);
      setStrategy(res.numbering_mode || mode);
      showToast(
        mode === "simple"
          ? "شماره‌گذاری عادی فعال شد (شماره‌گذاری متوالی از ۱)"
          : "شماره‌گذاری پیشرفته فعال شد (تنظیمات اختصاصی هر نوع سند)"
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در تغییر روش شماره‌گذاری");
    } finally {
      setStrategyLoading(false);
    }
  }

  function effectiveFor(type: string, prefix: string): DocumentNumberingSetting {
    const s = saved[type];
    const base = defaultSettingFor(type, prefix);
    if (!s) {
      return {
        ...base,
        document_type: type,
        prefix: base.prefix ?? prefix,
        include_date: base.include_date,
        calendar_type: base.calendar_type,
        date_format: base.date_format ?? "YYYYMMDD",
        separator: base.separator,
        start_number: base.start_number,
        number_padding: base.number_padding,
        reset_period: base.reset_period ?? "never",
        is_active: base.is_active,
      };
    }
    return {
      ...s,
      include_date: s.include_date ?? true,
      calendar_type: s.calendar_type ?? "gregorian",
      date_format: s.date_format ?? "YYYYMMDD",
      separator: s.separator ?? "-",
      start_number: s.start_number ?? 1,
      number_padding: s.number_padding ?? 4,
      reset_period: s.reset_period ?? "never",
      is_active: s.is_active ?? true,
    };
  }

  function openEdit(type: string, prefix: string) {
    const eff = effectiveFor(type, prefix);
    setEditingType(type);
    setForm({
      document_type: type,
      prefix: eff.prefix ?? "",
      include_date: Boolean(eff.include_date),
      calendar_type: eff.calendar_type || "gregorian",
      date_format: eff.date_format || "YYYYMMDD",
      separator: eff.separator ?? "-",
      start_number: String(eff.start_number ?? 1),
      number_padding: String(eff.number_padding ?? 4),
      reset_period: eff.reset_period || "never",
      is_active: Boolean(eff.is_active),
    });
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const startNumber = Number(form.start_number);
    const padding = Number(form.number_padding);
    if (!form.prefix.trim()) {
      setError("پیشوند شماره سند را وارد کنید");
      return;
    }
    if (!Number.isInteger(startNumber) || startNumber < 1) {
      setError("شماره شروع باید عدد صحیح بزرگ‌تر از صفر باشد");
      return;
    }
    if (!Number.isInteger(padding) || padding < 1 || padding > 10) {
      setError("تعداد صفرهای پیش‌رو باید بین ۱ تا ۱۰ باشد");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveDocumentNumberingSetting(businessId, {
        document_type: form.document_type,
        numbering_mode: strategy,
        prefix: form.prefix.trim(),
        include_date: form.include_date,
        calendar_type: form.calendar_type,
        date_format: form.include_date ? form.date_format.trim() || "YYYYMMDD" : null,
        separator: form.separator,
        start_number: startNumber,
        number_padding: padding,
        reset_period: form.reset_period,
        is_active: form.is_active,
      });
      showToast("تنظیمات شماره‌گذاری ذخیره شد");
      setEditingType(null);
      setForm(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset(type: string) {
    if (!window.confirm("تنظیمات اختصاصی این نوع سند حذف و به حالت پیش‌فرض بازگردد؟")) return;
    setError(null);
    try {
      await deleteDocumentNumberingSetting(businessId, type);
      showToast("تنظیمات به حالت پیش‌فرض بازگشت");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در بازنشانی تنظیمات");
    }
  }

  return (
    <DashboardShell pageTitle="شماره‌گذاری اسناد">
      <div dir="rtl" className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <FileDigit className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">شماره‌گذاری اسناد</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                روش کلی شماره‌گذاری، الگو، پیشوند، فرمت تاریخ و شماره شروع هر نوع سند
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs hover:bg-slate-50"
              title="بروزرسانی"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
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

        <Card>
          <CardHeader>
            <CardTitle className="text-base">روش کلی شماره‌گذاری</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                mode: "simple" as const,
                title: "شماره‌گذاری عادی",
                desc: "شماره‌گذاری متوالی از ۱ برای همه اسناد بدون تنظیم اختصاصی هر نوع سند",
              },
              {
                mode: "advanced" as const,
                title: "شماره‌گذاری پیشرفته",
                desc: "الگو و تنظیمات اختصاصی برای هر نوع سند (پیشوند، تاریخ، جداکننده، دوره ریست)",
              },
            ].map((opt) => {
              const active = strategy === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  disabled={strategyLoading}
                  onClick={() => void handleStrategy(opt.mode)}
                  className={`rounded-xl border p-4 text-right transition disabled:opacity-60 ${
                    active
                      ? "border-[#365985] bg-[#365985]/5"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <p className="text-sm font-bold text-slate-900">{opt.title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{opt.desc}</p>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">تنظیمات به تفکیک نوع سند</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
              </div>
            ) : (
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full text-right text-xs">
                  <thead className="border-b text-slate-500">
                    <tr>
                      <th className="py-2 pr-2 font-medium">نوع سند</th>
                      <th className="py-2 font-medium">پیشوند</th>
                      <th className="py-2 font-medium">نمونه شماره</th>
                      <th className="py-2 font-medium">وضعیت</th>
                      <th className="py-2 pl-2 font-medium">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {DOCUMENT_TYPES.map((d) => {
                      const eff = effectiveFor(d.type, d.prefix);
                      const isSaved = Boolean(saved[d.type]);
                      const preview =
                        strategy === "simple" && !isSaved
                          ? "۱، ۲، ۳، ..."
                          : previewNumber({
                              prefix: eff.prefix ?? "",
                              include_date: Boolean(eff.include_date),
                              calendar_type: eff.calendar_type || "gregorian",
                              date_format: eff.date_format ?? "YYYYMMDD",
                              separator: eff.separator ?? "-",
                              start_number: eff.start_number ?? 1,
                              number_padding: eff.number_padding ?? 4,
                            });
                      return (
                        <tr key={d.type}>
                          <td className="py-2.5 pr-2">
                            <p className="font-medium text-slate-800">{d.label}</p>
                            <p className="text-[10px] text-slate-400" dir="ltr">
                              {d.type}
                            </p>
                          </td>
                          <td className="py-2.5 text-slate-600" dir="ltr">
                            {eff.prefix || "—"}
                          </td>
                          <td className="py-2.5 text-slate-700" dir="ltr">
                            {preview}
                          </td>
                          <td className="py-2.5">
                            {!isSaved ? (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                پیش‌فرض
                              </span>
                            ) : eff.is_active === false ? (
                              <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-700">
                                غیرفعال
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700">
                                اختصاصی
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pl-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEdit(d.type, d.prefix)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium hover:bg-slate-50"
                              >
                                ویرایش
                              </button>
                              {isSaved && (
                                <button
                                  type="button"
                                  onClick={() => void handleReset(d.type)}
                                  className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-rose-600 hover:bg-rose-500/10"
                                >
                                  بازنشانی
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {editingType && form && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">
                  شماره‌گذاری{" "}
                  {DOCUMENT_TYPES.find((d) => d.type === editingType)?.label ?? editingType}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingType(null);
                    setForm(null);
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSave} className="space-y-3 p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <Label className="mb-1 block">پیشوند *</Label>
                    <Input
                      value={form.prefix}
                      onChange={(e) => setForm({ ...form, prefix: e.target.value })}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">جداکننده</Label>
                    <Input
                      value={form.separator}
                      onChange={(e) => setForm({ ...form, separator: e.target.value })}
                      dir="ltr"
                      maxLength={5}
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">دوره ریست</Label>
                    <select
                      value={form.reset_period}
                      onChange={(e) => setForm({ ...form, reset_period: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="never">هرگز</option>
                      <option value="yearly">سالانه</option>
                      <option value="monthly">ماهانه</option>
                      <option value="daily">روزانه</option>
                    </select>
                  </div>
                  <div>
                    <Label className="mb-1 block">شماره شروع *</Label>
                    <Input
                      type="number"
                      min={1}
                      value={form.start_number}
                      onChange={(e) => setForm({ ...form, start_number: e.target.value })}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">تعداد ارقام (padding)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={10}
                      value={form.number_padding}
                      onChange={(e) => setForm({ ...form, number_padding: e.target.value })}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">نوع تقویم</Label>
                    <select
                      value={form.calendar_type}
                      onChange={(e) => setForm({ ...form, calendar_type: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="gregorian">میلادی</option>
                      <option value="jalali">شمسی</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="mb-1 block">فرمت تاریخ</Label>
                    <Input
                      value={form.date_format}
                      onChange={(e) => setForm({ ...form, date_format: e.target.value })}
                      dir="ltr"
                      placeholder="YYYYMMDD"
                      disabled={!form.include_date}
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-2">
                    <label className="flex items-center justify-between gap-2 text-xs text-slate-700">
                      درج تاریخ در شماره
                      <Switch
                        checked={form.include_date}
                        onCheckedChange={(v) => setForm({ ...form, include_date: v })}
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 text-xs text-slate-700">
                      فعال
                      <Switch
                        checked={form.is_active}
                        onCheckedChange={(v) => setForm({ ...form, is_active: v })}
                      />
                    </label>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
                  <p className="text-[11px] text-slate-500">پیش‌نمایش شماره سند:</p>
                  <p className="mt-1 text-sm font-bold text-slate-800" dir="ltr">
                    {previewNumber({
                      prefix: form.prefix,
                      include_date: form.include_date,
                      calendar_type: form.calendar_type,
                      date_format: form.date_format,
                      separator: form.separator,
                      start_number: Number(form.start_number) || 1,
                      number_padding: Number(form.number_padding) || 4,
                    })}
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingType(null);
                      setForm(null);
                    }}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs hover:bg-slate-50"
                  >
                    انصراف
                  </button>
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
                    ذخیره
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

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
