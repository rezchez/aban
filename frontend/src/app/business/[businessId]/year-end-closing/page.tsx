"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { apiRequest } from "@/lib/api/client";
import { toApiDate } from "@/lib/jalali";
import { formatNumber } from "@/lib/utils";

interface AccountBalanceItem {
  account_id: number;
  account_code: string;
  account_name: string;
  closing_balance: number;
}

interface ClosingPreview {
  fiscal_year: {
    id: number;
    title: string;
    start_date?: string;
    end_date?: string;
    calendar_period_end_date?: string;
  };
  closing_options?: {
    closing_period_end_date?: string;
    is_period_shortened?: boolean;
    post_cutoff_documents_to_relocate?: number;
    post_cutoff_warehouse_documents_to_relocate?: number;
  };
  revenue_accounts: AccountBalanceItem[];
  expense_accounts: AccountBalanceItem[];
  summary: {
    total_revenue: number;
    total_expense: number;
    net_profit_loss: number;
  };
  retained_earnings?: {
    account_code?: string;
    account_name?: string;
    opening_balance?: number;
    current_year_profit_loss?: number;
    closing_balance?: number;
  };
}

export default function YearEndClosingPage() {
  const { businessId, fiscalYears, selectedFiscalYearId, reload } = useBusiness();

  const [fyId, setFyId] = useState<string>(
    selectedFiscalYearId != null ? String(selectedFiscalYearId) : ""
  );
  const [preview, setPreview] = useState<ClosingPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [closingDate, setClosingDate] = useState("");
  const [relocationBasis, setRelocationBasis] = useState<"document_date" | "registered_at">(
    "document_date"
  );

  const [newYearTitle, setNewYearTitle] = useState("");
  const [newStartDate, setNewStartDate] = useState("");
  const [newEndDate, setNewEndDate] = useState("");
  const [autoOpening, setAutoOpening] = useState(true);
  const [movePostCutoff, setMovePostCutoff] = useState(true);
  const [autoPersonBalance, setAutoPersonBalance] = useState(false);
  const [inventoryMethod, setInventoryMethod] = useState("FIFO");
  const [taxMode, setTaxMode] = useState<"none" | "percent" | "amount">("none");
  const [taxValue, setTaxValue] = useState("");
  const [profitMode, setProfitMode] = useState<"none" | "percent" | "amount">("none");
  const [profitValue, setProfitValue] = useState("");
  const [retainedPrevious, setRetainedPrevious] = useState("");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    if (!fyId && selectedFiscalYearId != null) {
      setFyId(String(selectedFiscalYearId));
    }
  }, [fyId, selectedFiscalYearId]);

  const loadPreview = useCallback(async () => {
    if (!fyId) return;
    setLoading(true);
    setError(null);
    setPreview(null);
    try {
      const params = new URLSearchParams();
      const closingApi = closingDate.trim() ? toApiDate(closingDate) : null;
      if (closingDate.trim() && !closingApi) {
        setError("فرمت تاریخ پایان دوره بستن نامعتبر است. مثال: 1405/12/29");
        setLoading(false);
        return;
      }
      if (closingApi) params.set("closing_fiscal_end_date", closingApi);
      params.set("document_relocation_basis", relocationBasis);
      const qs = params.toString();
      const data = await apiRequest<ClosingPreview>(
        `/api/v1/business/${businessId}/fiscal-years/${fyId}/closing/preview${qs ? `?${qs}` : ""}`,
        { method: "GET" }
      );
      setPreview(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت پیش‌نمایش بستن سال مالی");
    } finally {
      setLoading(false);
    }
  }, [businessId, fyId, closingDate, relocationBasis]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  const fyLabel = useMemo(() => {
    const found = fiscalYears.find((f) => String(f.id) === fyId);
    return found?.title || found?.name || (fyId ? `سال مالی #${fyId}` : "");
  }, [fiscalYears, fyId]);

  const handleOpenConfirm = () => {
    setError(null);
    setResult(null);
    if (!fyId) {
      setError("سال مالی را انتخاب کنید.");
      return;
    }
    if (!newYearTitle.trim()) {
      setError("عنوان سال مالی جدید الزامی است.");
      return;
    }
    setConfirmOpen(true);
  };

  const handleClose = async () => {
    setClosing(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        new_fiscal_year_title: newYearTitle.trim(),
        auto_create_opening_balance: autoOpening,
        auto_issue_person_balance_document: autoPersonBalance,
        inventory_valuation_method: inventoryMethod,
        document_relocation_basis: relocationBasis,
        move_post_cutoff_documents_to_new_fiscal_year: movePostCutoff,
      };
      if (closingDate.trim()) {
        const d = toApiDate(closingDate);
        if (d) body.closing_fiscal_end_date = d;
      }
      if (newStartDate.trim()) {
        const d = toApiDate(newStartDate);
        if (!d) {
          setError("فرمت تاریخ شروع سال جدید نامعتبر است.");
          setClosing(false);
          return;
        }
        body.new_fiscal_year_start_date = d;
      }
      if (newEndDate.trim()) {
        const d = toApiDate(newEndDate);
        if (!d) {
          setError("فرمت تاریخ پایان سال جدید نامعتبر است.");
          setClosing(false);
          return;
        }
        body.new_fiscal_year_end_date = d;
      }
      if (taxMode === "percent" && taxValue.trim()) {
        body.tax_percentage = Number(taxValue);
      } else if (taxMode === "amount" && taxValue.trim()) {
        body.tax_amount = Number(taxValue);
      }
      if (profitMode === "percent" && profitValue.trim()) {
        body.profit_distribution_percentage = Number(profitValue);
      } else if (profitMode === "amount" && profitValue.trim()) {
        body.profit_distribution_amount = Number(profitValue);
      }
      if (retainedPrevious.trim()) {
        body.retained_earnings_from_previous_years = Number(retainedPrevious);
      }
      await apiRequest(
        `/api/v1/business/${businessId}/fiscal-years/${fyId}/close`,
        { method: "POST", body: JSON.stringify(body) }
      );
      setConfirmOpen(false);
      setResult("سال مالی با موفقیت بسته شد و سال مالی جدید ایجاد گردید.");
      setNewYearTitle("");
      setNewStartDate("");
      setNewEndDate("");
      await reload();
      await loadPreview();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در بستن سال مالی");
      setConfirmOpen(false);
    } finally {
      setClosing(false);
    }
  };

  const netProfit = preview?.summary?.net_profit_loss ?? 0;

  return (
    <DashboardShell pageTitle="بستن سال مالی">
      <div className="space-y-4" dir="rtl">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {result && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{result}</span>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-indigo-600" />
              <div>
                <h1 className="text-base font-bold text-slate-900">بستن سال مالی</h1>
                <p className="text-xs text-slate-500">
                  بستن حساب‌های موقت، ثبت مالیات و سود/زیان و ایجاد سال مالی جدید
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadPreview()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی پیش‌نمایش
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">سال مالی</label>
              <select
                value={fyId}
                onChange={(e) => setFyId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
              >
                <option value="">انتخاب سال مالی...</option>
                {fiscalYears.map((fy) => (
                  <option key={fy.id} value={fy.id}>
                    {fy.title || fy.name || `سال مالی #${fy.id}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                پایان دوره بستن (اختیاری، شمسی)
              </label>
              <input
                type="text"
                value={closingDate}
                onChange={(e) => setClosingDate(e.target.value)}
                placeholder="1405/12/29"
                dir="ltr"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                معیار انتقال اسناد بعد از دوره
              </label>
              <select
                value={relocationBasis}
                onChange={(e) =>
                  setRelocationBasis(e.target.value as "document_date" | "registered_at")
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
              >
                <option value="document_date">تاریخ سند</option>
                <option value="registered_at">تاریخ ثبت</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
            <Loader2 className="ml-2 h-5 w-5 animate-spin text-indigo-600" />
            در حال محاسبه پیش‌نمایش بستن سال مالی...
          </div>
        ) : preview ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="text-xs text-slate-500">جمع درآمدها</div>
                <div className="mt-1 font-mono text-lg font-bold text-emerald-700">
                  {formatNumber(Math.round(preview.summary?.total_revenue ?? 0))}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="text-xs text-slate-500">جمع هزینه‌ها</div>
                <div className="mt-1 font-mono text-lg font-bold text-rose-600">
                  {formatNumber(Math.round(preview.summary?.total_expense ?? 0))}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="text-xs text-slate-500">سود / زیان خالص</div>
                <div
                  className={`mt-1 font-mono text-lg font-bold ${
                    netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  {formatNumber(Math.round(netProfit))}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="text-xs text-slate-500">سود (زیان) انباشته پایان دوره</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-800">
                  {formatNumber(
                    Math.round(preview.retained_earnings?.closing_balance ?? 0)
                  )}
                </div>
              </div>
            </div>

            {(preview.closing_options?.post_cutoff_documents_to_relocate ?? 0) > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {formatNumber(
                    Number(preview.closing_options?.post_cutoff_documents_to_relocate ?? 0)
                  )}{" "}
                  سند بعد از پایان دوره بستن وجود دارد که هنگام بستن به سال مالی جدید منتقل
                  می‌شود.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-slate-800">
                  حساب‌های درآمدی ({preview.revenue_accounts?.length ?? 0})
                </div>
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">کد</th>
                        <th className="px-3 py-2 font-semibold">حساب</th>
                        <th className="px-3 py-2 font-semibold">مانده</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(preview.revenue_accounts ?? []).map((a) => (
                        <tr key={a.account_id}>
                          <td className="px-3 py-2 font-mono text-slate-500">{a.account_code}</td>
                          <td className="px-3 py-2 text-slate-800">{a.account_name}</td>
                          <td className="px-3 py-2 font-mono font-semibold">
                            {formatNumber(Math.round(a.closing_balance))}
                          </td>
                        </tr>
                      ))}
                      {(preview.revenue_accounts ?? []).length === 0 && (
                        <tr>
                          <td colSpan={3} className="px-3 py-6 text-center text-slate-400">
                            حساب درآمدی با مانده یافت نشد.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-slate-800">
                  حساب‌های هزینه‌ای ({preview.expense_accounts?.length ?? 0})
                </div>
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">کد</th>
                        <th className="px-3 py-2 font-semibold">حساب</th>
                        <th className="px-3 py-2 font-semibold">مانده</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(preview.expense_accounts ?? []).map((a) => (
                        <tr key={a.account_id}>
                          <td className="px-3 py-2 font-mono text-slate-500">{a.account_code}</td>
                          <td className="px-3 py-2 text-slate-800">{a.account_name}</td>
                          <td className="px-3 py-2 font-mono font-semibold">
                            {formatNumber(Math.round(a.closing_balance))}
                          </td>
                        </tr>
                      ))}
                      {(preview.expense_accounts ?? []).length === 0 && (
                        <tr>
                          <td colSpan={3} className="px-3 py-6 text-center text-slate-400">
                            حساب هزینه‌ای با مانده یافت نشد.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-800">
                تنظیمات بستن سال مالی {fyLabel}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    عنوان سال مالی جدید <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newYearTitle}
                    onChange={(e) => setNewYearTitle(e.target.value)}
                    placeholder={`مثلاً سال مالی ${new Date().getFullYear() + 1}`}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    شروع سال جدید (شمسی، اختیاری)
                  </label>
                  <input
                    type="text"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    placeholder="1406/01/01"
                    dir="ltr"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    پایان سال جدید (شمسی، اختیاری)
                  </label>
                  <input
                    type="text"
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    placeholder="1406/12/29"
                    dir="ltr"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    مالیات بر درآمد
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={taxMode}
                      onChange={(e) =>
                        setTaxMode(e.target.value as "none" | "percent" | "amount")
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs outline-none"
                    >
                      <option value="none">بدون مالیات</option>
                      <option value="percent">درصد</option>
                      <option value="amount">مبلغ</option>
                    </select>
                    {taxMode !== "none" && (
                      <input
                        type="text"
                        inputMode="decimal"
                        value={taxValue}
                        onChange={(e) => setTaxValue(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    تقسیم سود
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={profitMode}
                      onChange={(e) =>
                        setProfitMode(e.target.value as "none" | "percent" | "amount")
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs outline-none"
                    >
                      <option value="none">بدون تقسیم</option>
                      <option value="percent">درصد</option>
                      <option value="amount">مبلغ</option>
                    </select>
                    {profitMode !== "none" && (
                      <input
                        type="text"
                        inputMode="decimal"
                        value={profitValue}
                        onChange={(e) => setProfitValue(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    سود انباشته سنواتی (اختیاری)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={retainedPrevious}
                    onChange={(e) => setRetainedPrevious(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    روش ارزیابی انبار
                  </label>
                  <select
                    value={inventoryMethod}
                    onChange={(e) => setInventoryMethod(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="FIFO">FIFO (اولین ورودی، اولین خروجی)</option>
                    <option value="LIFO">LIFO (آخرین ورودی، اولین خروجی)</option>
                    <option value="WeightedAverage">میانگین موزون</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs">
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={autoOpening}
                    onChange={(e) => setAutoOpening(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  ایجاد خودکار تراز افتتاحیه سال جدید
                </label>
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={movePostCutoff}
                    onChange={(e) => setMovePostCutoff(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  انتقال اسناد بعد از دوره بستن به سال جدید
                </label>
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={autoPersonBalance}
                    onChange={(e) => setAutoPersonBalance(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  صدور خودکار سند توازن اشخاص
                </label>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={handleOpenConfirm}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <Lock className="h-4 w-4" />
                  بستن سال مالی
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            برای مشاهده پیش‌نمایش، سال مالی را انتخاب کنید.
          </div>
        )}
      </div>

      {confirmOpen && preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          dir="rtl"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">تأیید بستن سال مالی</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              با بستن سال مالی <span className="font-semibold">{fyLabel}</span>، حساب‌های
              درآمد و هزینه بسته شده، سند بستن ثبت و سال مالی جدید با عنوان{" "}
              <span className="font-semibold">{newYearTitle}</span> ایجاد می‌شود. این
              عملیات غیرقابل بازگشت است.
            </p>
            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs">
              <div className="flex justify-between py-1">
                <span className="text-slate-500">سود / زیان خالص:</span>
                <span className="font-mono font-semibold">
                  {formatNumber(Math.round(netProfit))}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">تعداد حساب درآمدی:</span>
                <span>{preview.revenue_accounts?.length ?? 0}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">تعداد حساب هزینه‌ای:</span>
                <span>{preview.expense_accounts?.length ?? 0}</span>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={closing}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => void handleClose()}
                disabled={closing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {closing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                بستن قطعی سال مالی
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
