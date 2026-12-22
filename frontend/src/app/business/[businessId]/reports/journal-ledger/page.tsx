"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  FileUp,
  Laptop,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { JalaliDatePicker } from "@/components/common/JalaliDatePicker";
import { useBusiness } from "@/components/business/BusinessContext";
import { apiDownloadFile, apiRequest } from "@/lib/api/client";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { toApiDate, isoToJalali } from "@/lib/jalali";

const DOCUMENT_TYPES: { key: string; label: string }[] = [
  { key: "invoice_sales", label: "فاکتور فروش" },
  { key: "invoice_sales_return", label: "برگشت از فروش" },
  { key: "invoice_purchase", label: "فاکتور خرید" },
  { key: "invoice_purchase_return", label: "برگشت از خرید" },
  { key: "invoice_production", label: "فاکتور تولید" },
  { key: "invoice_direct_consumption", label: "مصرف مستقیم" },
  { key: "invoice_waste", label: "ضایعات" },
  { key: "receipt", label: "دریافت" },
  { key: "payment", label: "پرداخت" },
  { key: "transfer", label: "انتقال" },
  { key: "expense_income", label: "درآمد/هزینه" },
  { key: "opening_balance", label: "تراز افتتاحیه" },
  { key: "manual_document", label: "سند دستی" },
  { key: "check_endorse", label: "پاسخگویی چک" },
  { key: "check_clear", label: "وصول چک" },
  { key: "check_pay", label: "پرداخت چک" },
  { key: "check_return", label: "برگشت چک" },
  { key: "check_bounce", label: "برگشت خوردن چک" },
  { key: "check_deposit", label: "واریز به حساب" },
  { key: "check_delete", label: "حذف چک" },
];

interface CurrencyItem {
  id: number;
  code?: string;
  name?: string;
  title?: string;
  symbol?: string;
  is_default?: boolean;
  decimal_places?: number;
}

interface JournalRow {
  document_date?: string | null;
  document_type_name?: string | null;
  document_code?: string | null;
  description?: string | null;
  general_account_code?: string | null;
  general_account_name?: string | null;
  subsidiary_account_code?: string | null;
  subsidiary_account_name?: string | null;
  debit_account_code?: string | null;
  debit_account_name?: string | null;
  debit_amount?: number | string | null;
  native_debit_amount?: number | string | null;
  credit_account_code?: string | null;
  credit_account_name?: string | null;
  credit_amount?: number | string | null;
  native_credit_amount?: number | string | null;
  person_name?: string | null;
  amounts_in_base?: boolean;
  document_currency_symbol?: string | null;
  document_currency_code?: string | null;
  document_currency_decimal_places?: number | null;
  [key: string]: unknown;
}

interface JournalSummary {
  total_debit?: number | string;
  total_credit?: number | string;
  balance_valid?: boolean;
  balance_diff?: number | string;
}

function formatNumber(val: unknown, decimalPlaces = 0): string {
  if (val === null || val === undefined || val === "") return "0";
  const n = typeof val === "number" ? val : Number(String(val).replace(/,/g, ""));
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  });
}

function formatAccount(code?: string | null, name?: string | null): string {
  if (!code && !name) return "-";
  if (!code) return name || "-";
  if (!name) return code;
  return `${code} - ${name}`;
}

function findRialCurrencyId(currencies: CurrencyItem[]): number | null {
  for (const c of currencies) {
    const code = String(c.code || c.name || "").toUpperCase();
    if (code === "IRR" || code === "RIAL") {
      if (typeof c.id === "number") return c.id;
    }
  }
  return null;
}

function currencyUnitLabel(c?: CurrencyItem | null): string {
  if (!c) return "ریال";
  return (c.symbol || c.title || c.name || c.code || "ریال").trim();
}

export default function JournalLedgerPage() {
  const businessId = useRequiredBusinessId();
  const { fiscalYears, selectedFiscalYearId } = useBusiness();

  // View mode: electronic books vs classic paper ledger
  const [viewMode, setViewMode] = useState<"electronic" | "paper">("electronic");

  // Filters
  const [fiscalYearId, setFiscalYearId] = useState<number | null>(selectedFiscalYearId);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedCurrencyId, setSelectedCurrencyId] = useState<number | null>(null);
  const [selectedDocumentType, setSelectedDocumentType] = useState<string>("");
  const [includeProforma, setIncludeProforma] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Currencies
  const [currencies, setCurrencies] = useState<CurrencyItem[]>([]);
  const rialCurrencyId = useMemo(() => findRialCurrencyId(currencies), [currencies]);
  const baseCurrencyUnit = useMemo(() => {
    const def = currencies.find((c) => c.is_default) || currencies[0] || null;
    return currencyUnitLabel(def);
  }, [currencies]);

  // Pagination & Sorting
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [totalCount, setTotalCount] = useState(0);

  // Data state
  const [rows, setRows] = useState<JournalRow[]>([]);
  const [summary, setSummary] = useState<JournalSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Export states
  const [exportingElectronic, setExportingElectronic] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedFiscalYearId && !fiscalYearId) {
      setFiscalYearId(selectedFiscalYearId);
    }
  }, [selectedFiscalYearId, fiscalYearId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    async function loadCurrencies() {
      try {
        const res = await apiRequest<CurrencyItem[] | { items?: CurrencyItem[] }>(
          `/api/v1/businesses/${businessId}/currencies`,
          { method: "GET" }
        );
        if (!active) return;
        const list = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
        setCurrencies(list);
      } catch {
        // ignore currency load errors
      }
    }
    loadCurrencies();
    return () => {
      active = false;
    };
  }, [businessId]);

  const buildFilterParams = useCallback(() => {
    const params: Record<string, unknown> = {
      include_proforma: includeProforma,
    };
    const apiFrom = toApiDate(fromDate);
    const apiTo = toApiDate(toDate);
    if (apiFrom) params.date_from = apiFrom;
    if (apiTo) params.date_to = apiTo;
    if (fiscalYearId) params.fiscal_year_id = fiscalYearId;
    if (selectedCurrencyId !== null) params.currency_id = selectedCurrencyId;
    if (selectedDocumentType) params.document_type = selectedDocumentType;
    if (debouncedSearch) params.search = debouncedSearch;
    return params;
  }, [fromDate, toDate, fiscalYearId, selectedCurrencyId, selectedDocumentType, includeProforma, debouncedSearch]);

  const loadData = useCallback(async (targetPage?: number, targetPageSize?: number) => {
    const activePage = targetPage ?? page;
    const activePageSize = targetPageSize ?? pageSize;
    setLoading(true);
    setHasGenerated(true);
    setError(null);
    try {
      const payload = {
        take: activePageSize,
        skip: (activePage - 1) * activePageSize,
        sort_by: "document_date",
        sort_desc: false,
        ...buildFilterParams(),
      };
      const data = await apiRequest<{
        items?: JournalRow[];
        rows?: JournalRow[];
        total?: number;
        total_count?: number;
        summary?: JournalSummary;
      }>(`/api/v1/businesses/${businessId}/reports/journal-ledger`, {
        method: "POST",
        body: JSON.stringify(payload),
        fiscalYearId: fiscalYearId || undefined,
      });

      const list = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.rows)
        ? data.rows
        : Array.isArray(data)
        ? (data as unknown as JournalRow[])
        : [];
      setRows(list);
      setTotalCount(
        typeof data?.total === "number"
          ? data.total
          : typeof data?.total_count === "number"
          ? data.total_count
          : list.length
      );
      if (data?.summary) {
        setSummary(data.summary);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات دفتر روزنامه");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [businessId, page, pageSize, fiscalYearId, buildFilterParams]);

  const handleGenerateReport = () => {
    setPage(1);
    void loadData(1, pageSize);
  };

  useEffect(() => {
    if (!hasGenerated) return;
    void loadData(page, pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize]);

  const formatLedgerAmount = (
    row: JournalRow,
    amountKey: "debit_amount" | "credit_amount",
    nativeKey: "native_debit_amount" | "native_credit_amount"
  ): string => {
    const amountsInBase = row.amounts_in_base === true || selectedCurrencyId === null;
    if (amountsInBase) {
      return `${formatNumber(row[amountKey], 0)} ${baseCurrencyUnit}`;
    }
    const unit = String(row.document_currency_symbol || row.document_currency_code || "");
    const dp = typeof row.document_currency_decimal_places === "number"
      ? row.document_currency_decimal_places
      : 2;
    const rawVal = row[nativeKey] !== undefined && row[nativeKey] !== null
      ? row[nativeKey]
      : row[amountKey];
    return `${formatNumber(rawVal, dp)}${unit ? ` ${unit}` : ""}`;
  };

  const handleExportElectronic = async () => {
    if (exportingElectronic) return;
    setExportError(null);
    if (!rialCurrencyId) {
      setExportError("شناسه ارز ریال (IRR) برای خروجی دفتر الکترونیکی دریافت نشد.");
      return;
    }
    setExportingElectronic(true);
    try {
      await apiDownloadFile(
        `/api/v1/businesses/${businessId}/reports/journal-ledger/export/electronic-books`,
        {
          method: "POST",
          body: JSON.stringify({
            ...buildFilterParams(),
            currency_id: rialCurrencyId,
            format: "auto",
          }),
          headers: { "X-Calendar-Type": "jalali" },
          fiscalYearId: fiscalYearId || undefined,
        },
        `electronic_journal_ledger_${Date.now()}.xlsx`
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "خطا در دریافت خروجی دفتر الکترونیکی");
    } finally {
      setExportingElectronic(false);
    }
  };

  const handleExportExcel = async () => {
    if (exportingExcel) return;
    setExportError(null);
    setExportingExcel(true);
    try {
      await apiDownloadFile(
        `/api/v1/businesses/${businessId}/reports/journal-ledger/export/excel`,
        {
          method: "POST",
          body: JSON.stringify(buildFilterParams()),
          headers: { "X-Calendar-Type": "jalali" },
          fiscalYearId: fiscalYearId || undefined,
        },
        `journal_ledger_${Date.now()}.xlsx`
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "خطا در دریافت خروجی اکسل");
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportError(null);
    setExportingPdf(true);
    try {
      await apiDownloadFile(
        `/api/v1/businesses/${businessId}/reports/journal-ledger/export/pdf`,
        {
          method: "POST",
          body: JSON.stringify(buildFilterParams()),
          headers: { "X-Calendar-Type": "jalali" },
          fiscalYearId: fiscalYearId || undefined,
        },
        `journal_ledger_${Date.now()}.pdf`
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "خطا در دریافت خروجی PDF");
    } finally {
      setExportingPdf(false);
    }
  };

  const pageDebitTotal = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.debit_amount) || 0), 0),
    [rows]
  );
  const pageCreditTotal = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.credit_amount) || 0), 0),
    [rows]
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <DashboardShell>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={businessId != null ? buildBusinessPath(businessId, "reports") : "#"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              title="بازگشت به گزارش‌ها"
            >
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-slate-900">دفتر روزنامه</h1>
              <p className="text-xs text-slate-500">ثبت و نمایش اسناد حسابداری به ترتیب تاریخ</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher */}
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode("electronic")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "electronic"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                <span>دفاتر الکترونیک</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("paper")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "paper"
                    ? "bg-white text-amber-800 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>دفاتر کاغذی</span>
              </button>
            </div>

            {viewMode === "electronic" && (
              <button
                type="button"
                onClick={handleExportElectronic}
                disabled={exportingElectronic}
                title="خروجی مطابق قالب سامانه دفاتر الکترونیکی سازمان امور مالیاتی"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
              >
                {exportingElectronic ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileUp className="h-4 w-4" />
                )}
                <span>خروجی الکترونیکی</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exportingExcel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {exportingExcel ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              )}
              <span>اکسل</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {exportingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4 text-rose-600" />
              )}
              <span>PDF</span>
            </button>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading || !hasGenerated}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
              title="بروزرسانی"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Export Error */}
        {exportError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{exportError}</span>
            </div>
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="rounded-lg p-1 hover:bg-rose-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Filters Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-end gap-3">
            {/* Fiscal Year */}
            <div className="min-w-[200px] flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-600">سال مالی</label>
              <select
                value={fiscalYearId ?? ""}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  setFiscalYearId(val);
                  setPage(1);
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
              >
                {fiscalYears.map((fy) => (
                  <option key={fy.id} value={fy.id}>
                    {fy.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Date From */}
            <div className="w-[170px]">
              <label className="mb-1 block text-xs font-medium text-slate-600">از تاریخ</label>
              <JalaliDatePicker
                value={fromDate}
                onChange={(val) => {
                  setFromDate(val);
                  setPage(1);
                }}
              />
            </div>

            {/* Date To */}
            <div className="w-[170px]">
              <label className="mb-1 block text-xs font-medium text-slate-600">تا تاریخ</label>
              <JalaliDatePicker
                value={toDate}
                onChange={(val) => {
                  setToDate(val);
                  setPage(1);
                }}
              />
            </div>

            {/* Currency (only for multi-currency) */}
            {currencies.length > 1 && (
              <div className="min-w-[190px]">
                <label className="mb-1 block text-xs font-medium text-slate-600">ارز</label>
                <select
                  value={selectedCurrencyId ?? ""}
                  onChange={(e) => {
                    setSelectedCurrencyId(e.target.value ? Number(e.target.value) : null);
                    setPage(1);
                  }}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
                >
                  <option value="">همه ارزها (معادل پایه)</option>
                  {currencies.map((c) => {
                    const label = c.code
                      ? `${c.code} - ${c.title || c.name || ""}`
                      : c.title || c.name || String(c.id);
                    return (
                      <option key={c.id} value={c.id}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {/* Document Type */}
            <div className="min-w-[180px]">
              <label className="mb-1 block text-xs font-medium text-slate-600">نوع سند</label>
              <select
                value={selectedDocumentType}
                onChange={(e) => {
                  setSelectedDocumentType(e.target.value);
                  setPage(1);
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
              >
                <option value="">همه انواع</option>
                {DOCUMENT_TYPES.map((dt) => (
                  <option key={dt.key} value={dt.key}>
                    {dt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Include Proforma */}
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100">
              <input
                type="checkbox"
                checked={includeProforma}
                onChange={(e) => {
                  setIncludeProforma(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>شامل اسناد پیش‌نویس</span>
            </label>

            {/* Search */}
            <div className="relative min-w-[200px] flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-600">جستجو</label>
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="شماره سند، شرح، حساب، طرف حساب..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-9 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
                />
              </div>
            </div>

            {/* Generate Report Button */}
            <button
              type="button"
              onClick={handleGenerateReport}
              disabled={loading}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span>{hasGenerated ? "بروزرسانی گزارش" : "ایجاد گزارش"}</span>
            </button>
          </div>
        </div>

        {/* Compact Summary Strip */}
        {summary && (
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs shadow-sm">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">جمع بدهکار:</span>
                <span className="font-semibold tabular-nums text-emerald-700">
                  {formatNumber(summary.total_debit)}
                </span>
              </div>
              <span className="hidden h-3.5 w-px bg-slate-200 sm:inline-block" />
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">جمع بستانکار:</span>
                <span className="font-semibold tabular-nums text-rose-700">
                  {formatNumber(summary.total_credit)}
                </span>
              </div>
              <span className="hidden h-3.5 w-px bg-slate-200 sm:inline-block" />
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">تراز:</span>
                {summary.balance_valid === true ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    متوازن
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    <AlertTriangle className="h-3 w-3" />
                    نامتوازن (اختلاف: {formatNumber(summary.balance_diff)})
                  </span>
                )}
              </div>
            </div>

            <span className="text-[11px] text-slate-400">
              {viewMode === "electronic"
                ? "نمای استاندارد سامانه دفاتر الکترونیکی"
                : "نمای سنتی دفتر روزنامه کاغذی"}
            </span>
          </div>
        )}

        {/* Table Card */}
        <div
          className={`overflow-hidden rounded-2xl border shadow-sm ${
            viewMode === "paper"
              ? "border-stone-300 bg-[#fffdf9]"
              : "border-slate-200 bg-white"
          }`}
        >
          {!hasGenerated && !loading ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                {viewMode === "paper" ? (
                  <BookOpen className="h-6 w-6" />
                ) : (
                  <Laptop className="h-6 w-6" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-800">
                  فیلترهای مورد نظر را انتخاب و گزارش را ایجاد کنید
                </p>
                <p className="text-xs text-slate-500">
                  برای جلوگیری از بارگذاری خودکار و سنگین، گزارش با زدن دکمه زیر ساخته می‌شود.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateReport}
                className="mt-1 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <RefreshCw className="h-4 w-4" />
                <span>ایجاد گزارش</span>
              </button>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <AlertTriangle className="h-10 w-10 text-rose-500" />
              <p className="text-sm font-medium text-slate-700">{error}</p>
              <button
                type="button"
                onClick={() => void loadData()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                تلاش مجدد
              </button>
            </div>
          ) : viewMode === "paper" ? (
            /* Paper / Classic Standard Journal Ledger */
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="min-w-full border-collapse text-right text-xs">
                <thead>
                  <tr className="border-b-2 border-stone-400 bg-stone-100/90 text-stone-700">
                    <th className="w-12 whitespace-nowrap border-l border-stone-300 px-2.5 py-2.5 text-center font-bold">
                      ردیف
                    </th>
                    <th className="w-28 whitespace-nowrap border-l border-stone-300 px-2.5 py-2.5 font-bold">
                      تاریخ
                    </th>
                    <th className="w-24 whitespace-nowrap border-l border-stone-300 px-2.5 py-2.5 font-bold">
                      شماره سند
                    </th>
                    <th className="min-w-[320px] border-l border-stone-300 px-3 py-2.5 font-bold">
                      شرح حساب / عملیات
                    </th>
                    <th className="w-24 whitespace-nowrap border-l border-stone-300 px-2.5 py-2.5 text-center font-bold">
                      عطف
                    </th>
                    <th className="w-40 whitespace-nowrap border-l border-stone-300 px-3 py-2.5 text-left font-bold">
                      بدهکار
                    </th>
                    <th className="w-40 whitespace-nowrap px-3 py-2.5 text-left font-bold">
                      بستانکار
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-16 text-center text-stone-500">
                        <div className="inline-flex items-center gap-2">
                          <Loader2 className="h-5 w-5 animate-spin text-amber-700" />
                          <span>در حال بارگذاری دفتر روزنامه کاغذی...</span>
                        </div>
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-16 text-center text-stone-500">
                        هیچ رکوردی با فیلترهای انتخاب‌شده یافت نشد.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => {
                      const isDebit = (Number(row.debit_amount) || 0) > 0;
                      const accountLabel = isDebit
                        ? formatAccount(row.debit_account_code, row.debit_account_name)
                        : formatAccount(row.credit_account_code, row.credit_account_name);
                      const atfCode =
                        row.general_account_code ||
                        row.subsidiary_account_code ||
                        row.debit_account_code ||
                        row.credit_account_code ||
                        "-";

                      return (
                        <tr
                          key={`${row.document_code ?? idx}-${idx}`}
                          className="transition hover:bg-amber-50/40"
                        >
                          <td className="whitespace-nowrap border-l border-stone-200 px-2.5 py-2.5 text-center tabular-nums text-stone-400">
                            {(page - 1) * pageSize + idx + 1}
                          </td>
                          <td className="whitespace-nowrap border-l border-stone-200 px-2.5 py-2.5 tabular-nums text-stone-700">
                            {row.document_date ? isoToJalali(row.document_date) : ""}
                          </td>
                          <td className="whitespace-nowrap border-l border-stone-200 px-2.5 py-2.5 font-semibold tabular-nums text-stone-900">
                            {row.document_code || ""}
                          </td>
                          <td
                            className={`border-l border-stone-200 px-3 py-2.5 ${
                              !isDebit ? "pr-8" : ""
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="font-semibold text-stone-900">
                                {accountLabel}
                              </span>
                              {row.person_name && (
                                <span className="text-[11px] text-stone-500">
                                  ({row.person_name})
                                </span>
                              )}
                            </div>
                            {row.description && (
                              <p className="mt-0.5 text-[11px] text-stone-500">
                                {row.description}
                              </p>
                            )}
                          </td>
                          <td className="whitespace-nowrap border-l border-stone-200 px-2.5 py-2.5 text-center tabular-nums text-stone-600">
                            {atfCode}
                          </td>
                          <td className="whitespace-nowrap border-l border-stone-200 px-3 py-2.5 text-left font-medium tabular-nums text-emerald-800">
                            {(Number(row.debit_amount) || 0) > 0
                              ? formatLedgerAmount(row, "debit_amount", "native_debit_amount")
                              : "-"}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-left font-medium tabular-nums text-rose-800">
                            {(Number(row.credit_amount) || 0) > 0
                              ? formatLedgerAmount(row, "credit_amount", "native_credit_amount")
                              : "-"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {!loading && rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-stone-400 bg-stone-100/90 font-bold text-stone-900">
                      <td colSpan={5} className="border-l border-stone-300 px-3 py-2.5 text-left text-xs text-stone-700">
                        جمع صفحه جاری:
                      </td>
                      <td className="whitespace-nowrap border-l border-stone-300 px-3 py-2.5 text-left tabular-nums text-emerald-900">
                        {formatNumber(pageDebitTotal)} {baseCurrencyUnit}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-left tabular-nums text-rose-900">
                        {formatNumber(pageCreditTotal)} {baseCurrencyUnit}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          ) : (
            /* Electronic Books Standard Model */
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="min-w-full border-collapse text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">#</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">تاریخ سند</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">نوع سند</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">شماره سند</th>
                    <th className="min-w-[200px] px-3 py-3 font-semibold">شرح</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">کد حساب کل</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">عنوان حساب کل</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">کد حساب معین</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">عنوان حساب معین</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">حساب بدهکار</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">مبلغ بدهکار</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">حساب بستانکار</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">مبلغ بستانکار</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">طرف حساب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={14} className="px-6 py-16 text-center text-slate-500">
                        <div className="inline-flex items-center gap-2">
                          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                          <span>در حال بارگذاری دفتر روزنامه...</span>
                        </div>
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="px-6 py-16 text-center text-slate-500">
                        هیچ رکوردی با فیلترهای انتخاب‌شده یافت نشد.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => (
                      <tr
                        key={`${row.document_code ?? idx}-${idx}`}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-400">
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-700">
                          {row.document_date ? isoToJalali(row.document_date) : ""}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                          {row.document_type_name || ""}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium tabular-nums text-slate-900">
                          {row.document_code || ""}
                        </td>
                        <td className="max-w-[280px] px-3 py-2.5 text-slate-700">
                          {row.description || ""}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-600">
                          {row.general_account_code || ""}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                          {row.general_account_name || ""}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-600">
                          {row.subsidiary_account_code || ""}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                          {row.subsidiary_account_name || ""}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                          {formatAccount(row.debit_account_code, row.debit_account_name)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium tabular-nums text-emerald-700">
                          {formatLedgerAmount(row, "debit_amount", "native_debit_amount")}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                          {formatAccount(row.credit_account_code, row.credit_account_name)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium tabular-nums text-rose-700">
                          {formatLedgerAmount(row, "credit_amount", "native_credit_amount")}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                          {row.person_name || ""}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {!loading && rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                      <td colSpan={10} className="px-3 py-3 text-left text-xs text-slate-600">
                        جمع صفحه جاری:
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums text-emerald-800">
                        {formatNumber(pageDebitTotal)} {baseCurrencyUnit}
                      </td>
                      <td className="px-3 py-3" />
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums text-rose-800">
                        {formatNumber(pageCreditTotal)} {baseCurrencyUnit}
                      </td>
                      <td className="px-3 py-3" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>تعداد کل:</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {formatNumber(totalCount)}
              </span>
              <span className="mx-1 text-slate-300">|</span>
              <span>نمایش در هر صفحه:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || loading}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                title="صفحه قبل"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="tabular-nums font-medium text-slate-700">
                صفحه {page} از {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || loading}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                title="صفحه بعد"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
