"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Star,
  Undo2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildBusinessPath } from "@/lib/business-route";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  closeFiscalYear,
  createFiscalYear,
  executeFiscalYearRollback,
  getCurrentFiscalYear,
  listFiscalYears,
  previewFiscalYearClosing,
  previewFiscalYearRollback,
  setCurrentFiscalYear,
  updateCurrentFiscalYear,
  type FiscalYearClosingPreview,
  type FiscalYearRecord,
  type FiscalYearRollbackPreview,
} from "@/lib/api/business-settings";

function fyDate(fy: { start_date_raw?: string | null; start_date?: string | null }) {
  return fy.start_date_raw ?? fy.start_date ?? "";
}

export default function FiscalYearSettingsPage() {
  const { businessId, reload } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [years, setYears] = useState<FiscalYearRecord[]>([]);
  const [current, setCurrent] = useState<FiscalYearRecord | null>(null);

  const [editTitle, setEditTitle] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");
  const [newSetCurrent, setNewSetCurrent] = useState(false);
  const [creating, setCreating] = useState(false);

  const [settingId, setSettingId] = useState<number | null>(null);
  const [closingPreview, setClosingPreview] = useState<FiscalYearClosingPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [closeTitle, setCloseTitle] = useState("");
  const [autoOpening, setAutoOpening] = useState(true);
  const [valuationMethod, setValuationMethod] = useState("FIFO");
  const [closingEndDate, setClosingEndDate] = useState("");
  const [relocationBasis, setRelocationBasis] = useState("document_date");
  const [movePostCutoff, setMovePostCutoff] = useState(true);
  const [closingSaving, setClosingSaving] = useState(false);

  const [rollbackPreview, setRollbackPreview] = useState<FiscalYearRollbackPreview | null>(null);
  const [loadingRollback, setLoadingRollback] = useState(false);
  const [executingRollback, setExecutingRollback] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, cur] = await Promise.all([
        listFiscalYears(businessId),
        getCurrentFiscalYear(businessId).catch(() => null),
      ]);
      const filtered = list.filter((f) => !f.is_all && f.id > 0);
      const currentFy = cur ?? filtered.find((f) => f.is_current) ?? null;
      setYears(filtered);
      setCurrent(currentFy);
      if (currentFy) {
        setEditTitle(currentFy.title ?? "");
        setEditStart(fyDate(currentFy));
        setEditEnd(currentFy.end_date_raw ?? currentFy.end_date ?? "");
      } else {
        setEditTitle("");
        setEditStart("");
        setEditEnd("");
      }
      setClosingPreview(null);
      setRollbackPreview(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت سال‌های مالی");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSaveCurrent(e: FormEvent) {
    e.preventDefault();
    if (!editTitle.trim() || !editStart || !editEnd) {
      setError("عنوان، تاریخ شروع و تاریخ پایان الزامی است");
      return;
    }
    setSavingEdit(true);
    setError(null);
    try {
      await updateCurrentFiscalYear(businessId, {
        title: editTitle.trim(),
        start_date: editStart,
        end_date: editEnd,
      });
      showToast(current ? "سال مالی جاری ذخیره شد" : "سال مالی جاری ایجاد شد");
      await load();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره سال مالی جاری");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newStart || !newEnd) {
      setError("عنوان، تاریخ شروع و تاریخ پایان الزامی است");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await createFiscalYear(businessId, {
        title: newTitle.trim(),
        start_date: newStart,
        end_date: newEnd,
        set_as_current: newSetCurrent,
      });
      setNewTitle("");
      setNewStart("");
      setNewEnd("");
      setNewSetCurrent(false);
      showToast("سال مالی جدید ایجاد شد");
      await load();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ایجاد سال مالی");
    } finally {
      setCreating(false);
    }
  }

  async function handleSetCurrent(id: number) {
    setSettingId(id);
    setError(null);
    try {
      await setCurrentFiscalYear(businessId, id);
      showToast("سال مالی جاری تغییر کرد");
      await load();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تغییر سال مالی جاری");
    } finally {
      setSettingId(null);
    }
  }

  async function handlePreviewClosing() {
    if (!current) return;
    setLoadingPreview(true);
    setError(null);
    try {
      const preview = await previewFiscalYearClosing(businessId, current.id, {
        closing_fiscal_end_date: undefined,
        document_relocation_basis: "document_date",
      });
      setClosingPreview(preview);
      setCloseTitle(preview.fiscal_year.title ? `${preview.fiscal_year.title} (بعدی)` : "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در پیش‌نمایش بستن سال مالی");
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleClose(e: FormEvent) {
    e.preventDefault();
    if (!current || !closingPreview) return;
    if (!closeTitle.trim()) {
      setError("عنوان سال مالی جدید الزامی است");
      return;
    }
    if (
      !window.confirm(
        "بستن سال مالی عملیات غیرقابل بازگشتی است (مگر با ابزار بازگشت). ادامه می‌دهید؟"
      )
    ) {
      return;
    }
    setClosingSaving(true);
    setError(null);
    try {
      await closeFiscalYear(businessId, current.id, {
        new_fiscal_year_title: closeTitle.trim(),
        auto_create_opening_balance: autoOpening,
        inventory_valuation_method: valuationMethod,
        closing_fiscal_end_date: closingEndDate || null,
        document_relocation_basis: relocationBasis,
        move_post_cutoff_documents_to_new_fiscal_year: movePostCutoff,
      });
      showToast("سال مالی با موفقیت بسته شد");
      await load();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بستن سال مالی");
    } finally {
      setClosingSaving(false);
    }
  }

  async function handleLoadRollback() {
    setLoadingRollback(true);
    setError(null);
    try {
      const preview = await previewFiscalYearRollback(businessId);
      setRollbackPreview(preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در پیش‌نمایش بازگشت سال مالی");
    } finally {
      setLoadingRollback(false);
    }
  }

  async function handleExecuteRollback() {
    if (!rollbackPreview?.confirmation_token) return;
    if (
      !window.confirm(
        "حذف سال مالی جاری و اسناد آن و بازگشت به سال قبل انجام می‌شود. این عملیات قطعی است. ادامه می‌دهید؟"
      )
    ) {
      return;
    }
    setExecutingRollback(true);
    setError(null);
    try {
      const res = await executeFiscalYearRollback(
        businessId,
        rollbackPreview.confirmation_token
      );
      showToast(res.message || "سال مالی جاری حذف و سال قبل جاری شد");
      await load();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در اجرای بازگشت سال مالی");
    } finally {
      setExecutingRollback(false);
    }
  }

  return (
    <DashboardShell pageTitle="سال‌های مالی">
      <div dir="rtl" className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Calendar className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">سال‌های مالی</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                مدیریت سال‌های مالی، انتخاب سال جاری، بستن سال و بازگشت به سال قبل
              </p>
            </div>
          </div>
          <Link
            href={buildBusinessPath(businessId, "settings")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowRight className="h-4 w-4" />
            بازگشت به تنظیمات
          </Link>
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
          <>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">
                    لیست سال‌های مالی ({formatNumber(years.length)})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {years.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-500">
                      هنوز سال مالی ثبت نشده است.
                    </div>
                  ) : (
                    <div className="overflow-x-auto overscroll-x-contain">
                      <table className="w-full text-right text-xs">
                        <thead className="border-b text-slate-500">
                          <tr>
                            <th className="py-2 pr-2 font-medium">عنوان</th>
                            <th className="py-2 font-medium">شروع</th>
                            <th className="py-2 font-medium">پایان</th>
                            <th className="py-2 font-medium">وضعیت</th>
                            <th className="py-2 pl-2 font-medium">عملیات</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {years.map((fy) => (
                            <tr key={fy.id}>
                              <td className="py-2.5 pr-2 font-medium text-slate-800">{fy.title}</td>
                              <td className="py-2.5 text-slate-600" dir="ltr">
                                {fyDate(fy) || "—"}
                              </td>
                              <td className="py-2.5 text-slate-600" dir="ltr">
                                {fy.end_date_raw ?? fy.end_date ?? "—"}
                              </td>
                              <td className="py-2.5">
                                {fy.is_current ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                    <Star className="h-3 w-3" />
                                    جاری
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                    غیرجاری
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 pl-2">
                                {!fy.is_current && (
                                  <button
                                    type="button"
                                    disabled={settingId === fy.id}
                                    onClick={() => void handleSetCurrent(fy.id)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium hover:bg-slate-50 disabled:opacity-50"
                                  >
                                    {settingId === fy.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Star className="h-3.5 w-3.5" />
                                    )}
                                    انتخاب به عنوان جاری
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {current ? "ویرایش سال مالی جاری" : "ایجاد سال مالی جاری"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveCurrent} className="space-y-3">
                    <div>
                      <Label className="mb-1 block">عنوان *</Label>
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="مثال: سال مالی ۱۴۰۴"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <Label className="mb-1 block">تاریخ شروع *</Label>
                        <Input
                          type="date"
                          value={editStart}
                          onChange={(e) => setEditStart(e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <Label className="mb-1 block">تاریخ پایان *</Label>
                        <Input
                          type="date"
                          value={editEnd}
                          onChange={(e) => setEditEnd(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                    >
                      {savingEdit ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      ذخیره سال مالی جاری
                    </button>
                  </form>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Plus className="h-4 w-4" />
                  افزودن سال مالی جدید
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <Label className="mb-1 block">عنوان *</Label>
                    <Input
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="مثال: سال مالی ۱۴۰۵"
                      required
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">تاریخ شروع *</Label>
                    <Input
                      type="date"
                      value={newStart}
                      onChange={(e) => setNewStart(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">تاریخ پایان *</Label>
                    <Input
                      type="date"
                      value={newEnd}
                      onChange={(e) => setNewEnd(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex flex-col justify-end gap-2">
                    <label className="flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={newSetCurrent}
                        onChange={(e) => setNewSetCurrent(e.target.checked)}
                      />
                      سال جاری شود
                    </label>
                    <button
                      type="submit"
                      disabled={creating}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                    >
                      {creating ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                      ایجاد سال مالی
                    </button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {current && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-3">
                  <CardTitle className="text-base">بستن سال مالی جاری</CardTitle>
                  <button
                    type="button"
                    disabled={loadingPreview}
                    onClick={() => void handlePreviewClosing()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    {loadingPreview ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    پیش‌نمایش بستن
                  </button>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!closingPreview ? (
                    <p className="text-xs text-slate-500">
                      قبل از بستن سال، پیش‌نمایش را دریافت کنید تا خلاصه سود و زیان و حساب‌های
                      بسته‌شونده و اسناد قابل انتقال مشخص شود.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-xl border border-slate-200 p-3">
                          <p className="text-[11px] text-slate-500">جمع درآمد</p>
                          <p className="mt-1 text-sm font-bold text-emerald-700">
                            {formatCurrency(Number(closingPreview.summary.total_revenue || 0))}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 p-3">
                          <p className="text-[11px] text-slate-500">جمع هزینه</p>
                          <p className="mt-1 text-sm font-bold text-rose-700">
                            {formatCurrency(Number(closingPreview.summary.total_expense || 0))}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 p-3">
                          <p className="text-[11px] text-slate-500">سود / زیان خالص</p>
                          <p className="mt-1 text-sm font-bold text-slate-900">
                            {formatCurrency(Number(closingPreview.summary.net_profit_loss || 0))}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 p-3">
                          <p className="text-[11px] text-slate-500">اسناد قابل انتقال</p>
                          <p className="mt-1 text-sm font-bold text-slate-900">
                            {formatNumber(
                              Number(
                                closingPreview.closing_options
                                  ?.post_cutoff_documents_to_relocate ?? 0
                              )
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="max-h-56 overflow-auto rounded-xl border border-slate-200">
                          <div className="border-b bg-slate-50 px-3 py-2 text-xs font-medium">
                            حساب‌های درآمد ({formatNumber(closingPreview.revenue_accounts.length)})
                          </div>
                          <table className="w-full text-right text-[11px]">
                            <tbody className="divide-y">
                              {closingPreview.revenue_accounts.map((a) => (
                                <tr key={a.account_id}>
                                  <td className="px-3 py-1.5 text-slate-600" dir="ltr">
                                    {a.account_code}
                                  </td>
                                  <td className="px-3 py-1.5">{a.account_name}</td>
                                  <td className="px-3 py-1.5 text-emerald-700">
                                    {formatCurrency(Number(a.closing_balance || 0))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="max-h-56 overflow-auto rounded-xl border border-slate-200">
                          <div className="border-b bg-slate-50 px-3 py-2 text-xs font-medium">
                            حساب‌های هزینه ({formatNumber(closingPreview.expense_accounts.length)})
                          </div>
                          <table className="w-full text-right text-[11px]">
                            <tbody className="divide-y">
                              {closingPreview.expense_accounts.map((a) => (
                                <tr key={a.account_id}>
                                  <td className="px-3 py-1.5 text-slate-600" dir="ltr">
                                    {a.account_code}
                                  </td>
                                  <td className="px-3 py-1.5">{a.account_name}</td>
                                  <td className="px-3 py-1.5 text-rose-700">
                                    {formatCurrency(Number(a.closing_balance || 0))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <form onSubmit={handleClose} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <Label className="mb-1 block">عنوان سال مالی جدید *</Label>
                          <Input
                            value={closeTitle}
                            onChange={(e) => setCloseTitle(e.target.value)}
                            required
                          />
                        </div>
                        <div>
                          <Label className="mb-1 block">روش ارزیابی انبار</Label>
                          <select
                            value={valuationMethod}
                            onChange={(e) => setValuationMethod(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                          >
                            <option value="FIFO">FIFO</option>
                            <option value="LIFO">LIFO</option>
                            <option value="WeightedAverage">میانگین موزون</option>
                          </select>
                        </div>
                        <div>
                          <Label className="mb-1 block">پایان دوره بستن (اختیاری)</Label>
                          <Input
                            type="date"
                            value={closingEndDate}
                            onChange={(e) => setClosingEndDate(e.target.value)}
                          />
                        </div>
                        <div>
                          <Label className="mb-1 block">معیار انتقال اسناد</Label>
                          <select
                            value={relocationBasis}
                            onChange={(e) => setRelocationBasis(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                          >
                            <option value="document_date">تاریخ سند</option>
                            <option value="registered_at">زمان ثبت</option>
                          </select>
                        </div>
                        <div className="flex items-end gap-4 sm:col-span-2">
                          <label className="flex items-center gap-2 text-xs">
                            <input
                              type="checkbox"
                              checked={autoOpening}
                              onChange={(e) => setAutoOpening(e.target.checked)}
                            />
                            ایجاد خودکار تراز افتتاحیه
                          </label>
                          <label className="flex items-center gap-2 text-xs">
                            <input
                              type="checkbox"
                              checked={movePostCutoff}
                              onChange={(e) => setMovePostCutoff(e.target.checked)}
                            />
                            انتقال اسناد بعد از پایان دوره به سال جدید
                          </label>
                        </div>
                        <div className="sm:col-span-3 flex justify-end">
                          <button
                            type="submit"
                            disabled={closingSaving}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {closingSaving ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <AlertTriangle className="h-4 w-4" />
                            )}
                            بستن قطعی سال مالی
                          </button>
                        </div>
                      </form>
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Undo2 className="h-4 w-4" />
                  حذف سال مالی جاری و بازگشت به سال قبل
                </CardTitle>
                <button
                  type="button"
                  disabled={loadingRollback}
                  onClick={() => void handleLoadRollback()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                >
                  {loadingRollback ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  دریافت پیش‌نمایش
                </button>
              </CardHeader>
              <CardContent className="space-y-3">
                {!rollbackPreview ? (
                  <p className="text-xs text-slate-500">
                    این عملیات سال مالی جاری و اسناد آن را حذف و سال قبل را جاری می‌کند. ابتدا
                    پیش‌نمایش را دریافت کنید تا موانع و تعداد اسناد مشخص شود.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-slate-200 p-3">
                        <p className="text-[11px] text-slate-500">سال مالی جاری (حذف می‌شود)</p>
                        <p className="mt-1 text-sm font-semibold">
                          {rollbackPreview.current_fiscal_year.title}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 p-3">
                        <p className="text-[11px] text-slate-500">سال مالی جاری جدید</p>
                        <p className="mt-1 text-sm font-semibold">
                          {rollbackPreview.previous_fiscal_year?.title ?? "—"}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 p-3">
                        <p className="text-[11px] text-slate-500">تعداد اسناد سال جاری</p>
                        <p className="mt-1 text-sm font-semibold">
                          {formatNumber(rollbackPreview.documents_in_current_year_count ?? 0)}
                        </p>
                      </div>
                    </div>
                    {rollbackPreview.block_reasons?.length > 0 && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800">
                        <p className="mb-1 font-medium">موانع اجرای بازگشت:</p>
                        <ul className="list-disc space-y-1 pr-4">
                          {rollbackPreview.block_reasons.map((r, idx) => (
                            <li key={idx}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`text-xs font-medium ${
                          rollbackPreview.can_execute ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {rollbackPreview.can_execute
                          ? "امکان اجرای بازگشت وجود دارد."
                          : "به دلیل موانع فوق امکان اجرا نیست."}
                      </span>
                      <button
                        type="button"
                        disabled={
                          !rollbackPreview.can_execute ||
                          !rollbackPreview.confirmation_token ||
                          executingRollback
                        }
                        onClick={() => void handleExecuteRollback()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        {executingRollback ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Undo2 className="h-4 w-4" />
                        )}
                        اجرای بازگشت
                      </button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </>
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
