"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Columns3,
  FileSpreadsheet,
  FileText,
  Filter,
  Info,
  Landmark,
  Paperclip,
  Pencil,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { apiDownloadFile, apiRequest } from "@/lib/api/client";
import { toApiDate } from "@/lib/jalali";
import { JalaliDatePicker } from "@/components/common/JalaliDatePicker";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { treasuryApi, type BusinessCurrency, type TreasuryAccount } from "@/lib/api/treasury";
import { personsApi } from "@/lib/api/persons";
import type { PersonRecord } from "@/types/person";

interface KardexLine {
  id?: number;
  document_id?: number;
  document_code?: string | number | null;
  document_date?: string | null;
  document_date_raw?: string | null;
  document_type?: string | null;
  document_type_name?: string | null;
  warehouse_id?: number | null;
  warehouse_name?: string | null;
  movement?: string | null;
  description?: string | null;
  debit?: number | null;
  credit?: number | null;
  amount_in?: number | null;
  amount_out?: number | null;
  running_amount?: number | null;
  balance_nature?: string | null;
  running_quantity?: number | null;
  account_name?: string | null;
  person_name?: string | null;
}

interface KardexResponse {
  items?: KardexLine[];
  pagination?: {
    total?: number;
    page?: number;
    per_page?: number;
    total_pages?: number;
  };
  total?: number;
}

function parseIdList(raw: string | null): number[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

function formatNumber(val: number | null | undefined, decimals = 0): string {
  if (val == null || Number.isNaN(val)) return "—";
  return val.toLocaleString("fa-IR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export default function KardexReportPage() {
  const businessId = useRequiredBusinessId();
  const searchParams = useSearchParams();

  const initialBankAccountIds = useMemo(
    () => parseIdList(searchParams.get("bank_account_ids")),
    [searchParams]
  );
  const initialPersonIds = useMemo(
    () => parseIdList(searchParams.get("person_ids")),
    [searchParams]
  );
  const initialProductIds = useMemo(
    () => parseIdList(searchParams.get("product_ids")),
    [searchParams]
  );
  const initialCashRegisterIds = useMemo(
    () => parseIdList(searchParams.get("cash_register_ids")),
    [searchParams]
  );
  const initialPettyCashIds = useMemo(
    () => parseIdList(searchParams.get("petty_cash_ids")),
    [searchParams]
  );
  const initialAccountIds = useMemo(
    () => parseIdList(searchParams.get("account_ids")),
    [searchParams]
  );
  const initialCheckIds = useMemo(
    () => parseIdList(searchParams.get("check_ids")),
    [searchParams]
  );
  const initialWarehouseIds = useMemo(
    () => parseIdList(searchParams.get("warehouse_ids")),
    [searchParams]
  );

  // Data state
  const [items, setItems] = useState<KardexLine[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Document detail modal state
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [docModalLoading, setDocModalLoading] = useState(false);
  const [docModalTab, setDocModalTab] = useState<"info" | "accounts" | "files">("info");
  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [autoFitKey, setAutoFitKey] = useState(0);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = window.localStorage.getItem(`kardex_hidden_columns_${businessId}`);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const toggleColumnVisibility = (key: string) => {
    setHiddenColumns((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      try {
        window.localStorage.setItem(`kardex_hidden_columns_${businessId}`, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetVisibleColumns = () => {
    setHiddenColumns([]);
    try {
      window.localStorage.removeItem(`kardex_hidden_columns_${businessId}`);
    } catch {
      // ignore storage errors
    }
  };

  const [docModalData, setDocModalData] = useState<{
    id: number;
    code?: string | number | null;
    document_code?: string | number | null;
    document_date?: string | null;
    document_date_raw?: string | null;
    document_type?: string | null;
    document_type_name?: string | null;
    fiscal_year_name?: string | null;
    currency_code?: string | null;
    status?: string | null;
    status_name?: string | null;
    creator_name?: string | null;
    created_by_name?: string | null;
    description?: string | null;
    lines?: Array<{
      id?: number;
      account_code?: string;
      account_name?: string;
      tafsil_name?: string;
      person_name?: string;
      description?: string;
      debit?: number;
      credit?: number;
    }>;
    items?: Array<{
      id?: number;
      account_code?: string;
      account_name?: string;
      tafsil_name?: string;
      person_name?: string;
      description?: string;
      debit?: number;
      credit?: number;
    }>;
    files?: Array<{
      id?: number;
      name?: string;
      file_name?: string;
      url?: string;
    }>;
  } | null>(null);

  const openDocumentModal = useCallback(
    async (docId: number) => {
      if (businessId == null) return;
      setDocModalOpen(true);
      setDocModalTab("info");
      setDocModalLoading(true);
      setDocModalData({ id: docId });
      try {
        const res = await apiRequest<NonNullable<typeof docModalData>>(
          `/api/v1/documents/${docId}`,
          { method: "GET" }
        );
        setDocModalData({ ...res, id: res.id ?? docId });
      } catch {
        // Keep minimal id if fetch fails
      } finally {
        setDocModalLoading(false);
      }
    },
    [businessId]
  );

  // Reference lists
  const [bankAccounts, setBankAccounts] = useState<TreasuryAccount[]>([]);
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [currencies, setCurrencies] = useState<BusinessCurrency[]>([]);

  // Filter state
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [fromDate, setFromDate] = useState(searchParams.get("from_date") ?? "");
  const [toDate, setToDate] = useState(searchParams.get("to_date") ?? "");
  const [selectedBankIds, setSelectedBankIds] = useState<number[]>(initialBankAccountIds);
  const [selectedPersonIds, setSelectedPersonIds] = useState<number[]>(initialPersonIds);
  const [matchMode, setMatchMode] = useState<"any" | "all">("any");
  const [resultScope, setResultScope] = useState<"lines_matching" | "documents_matching">(
    "lines_matching"
  );
  const [includeRunningBalance, setIncludeRunningBalance] = useState(true);
  const [includePreviousBalance, setIncludePreviousBalance] = useState(false);
  const [selectedCurrencyId, setSelectedCurrencyId] = useState<string>("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Sync URL bank_account_ids & person_ids if changed
  useEffect(() => {
    setSelectedBankIds(initialBankAccountIds);
  }, [initialBankAccountIds]);

  useEffect(() => {
    setSelectedPersonIds(initialPersonIds);
  }, [initialPersonIds]);

  // Load reference lists
  useEffect(() => {
    if (businessId == null) return;
    treasuryApi
      .listBankAccounts(businessId, { page: 1, page_size: 100 })
      .then(setBankAccounts)
      .catch(() => {});
    personsApi
      .listPersons(businessId, { page: 1, limit: 100 })
      .then((result) => setPersons(result.items))
      .catch(() => {});
    treasuryApi
      .listBusinessCurrencies(businessId)
      .then(setCurrencies)
      .catch(() => {});
  }, [businessId]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildQueryPayload = useCallback(() => {
    return {
      page,
      page_size: pageSize,
      take: pageSize,
      skip: (page - 1) * pageSize,
      ...(searchQuery ? { search: searchQuery } : {}),
      ...(fromDate ? { from_date: toApiDate(fromDate) } : {}),
      ...(toDate ? { to_date: toApiDate(toDate) } : {}),
      person_ids: selectedPersonIds,
      product_ids: initialProductIds,
      bank_account_ids: selectedBankIds,
      cash_register_ids: initialCashRegisterIds,
      petty_cash_ids: initialPettyCashIds,
      account_ids: initialAccountIds,
      check_ids: initialCheckIds,
      warehouse_ids: initialWarehouseIds,
      match_mode: matchMode,
      result_scope: resultScope,
      include_running_balance: includeRunningBalance,
      include_previous_balance: includePreviousBalance,
      currency_id: selectedCurrencyId ? Number(selectedCurrencyId) : null,
      amounts_in_base: !selectedCurrencyId,
    };
  }, [
    page,
    pageSize,
    searchQuery,
    fromDate,
    toDate,
    selectedPersonIds,
    initialProductIds,
    initialProductIds,
    selectedBankIds,
    initialCashRegisterIds,
    initialPettyCashIds,
    initialAccountIds,
    initialCheckIds,
    initialWarehouseIds,
    matchMode,
    resultScope,
    includeRunningBalance,
    includePreviousBalance,
    selectedCurrencyId,
  ]);

  const loadLines = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<KardexResponse>(
        `/api/v1/kardex/businesses/${businessId}/lines`,
        {
          method: "POST",
          body: JSON.stringify(buildQueryPayload()),
        }
      );
      const list = res.items ?? [];
      setItems(list);
      setTotal(res.pagination?.total ?? res.total ?? list.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت گزارش کاردکس");
    } finally {
      setLoading(false);
    }
  }, [businessId, buildQueryPayload]);

  useEffect(() => {
    loadLines();
  }, [loadLines]);

  const handleExport = (type: "excel" | "pdf") => {
    if (businessId == null) return;
    const params = new URLSearchParams();
    if (fromDate) {
      const apiFrom = toApiDate(fromDate);
      if (apiFrom) params.set("from_date", apiFrom);
    }
    if (toDate) {
      const apiTo = toApiDate(toDate);
      if (apiTo) params.set("to_date", apiTo);
    }
    if (selectedBankIds.length > 0) {
      params.set("bank_account_ids", selectedBankIds.join(","));
    }
    const url = `/api/v1/kardex/businesses/${businessId}/lines/export/${type}${params.toString() ? `?${params.toString()}` : ""}`;
    void apiDownloadFile(url, { method: "POST", body: JSON.stringify({}) });
  };

  const selectedBankNames = useMemo(() => {
    if (selectedBankIds.length === 0) return [];
    return selectedBankIds.map((id) => {
      const found = bankAccounts.find((b) => b.id === id);
      return found ? found.name : `حساب #${id}`;
    });
  }, [selectedBankIds, bankAccounts]);

  const selectedPersonNames = useMemo(() => {
    if (selectedPersonIds.length === 0) return [];
    return selectedPersonIds.map((id) => {
      const found = persons.find((p) => p.id === id);
      return found
        ? found.alias_name || found.nikename || found.name || `شخص #${id}`
        : `شخص #${id}`;
    });
  }, [selectedPersonIds, persons]);

  const totalDebit = useMemo(
    () => items.reduce((s, r) => s + (r.debit ?? r.amount_in ?? 0), 0),
    [items]
  );
  const totalCredit = useMemo(
    () => items.reduce((s, r) => s + (r.credit ?? r.amount_out ?? 0), 0),
    [items]
  );

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="گزارش جامع گردش حساب (کاردکس)" onRefresh={loadLines} isLoading={loading}>
      <div dir="rtl" className="mx-auto max-w-[1440px] space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Landmark className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">
                  گزارش جامع گردش حساب (کاردکس)
                </h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {total.toLocaleString("fa-IR")} ردیف
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                مشاهده ریز گردش اسناد، مانده در لحظه، فیلترهای ترکیبی و خروجی اکسل/PDF
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={buildBusinessPath(businessId, "accounts")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              بازگشت به حساب‌های بانکی
            </Link>

            <button
              type="button"
              onClick={() => handleExport("excel")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-4 w-4" />
              اکسل
            </button>
            <button
              type="button"
              onClick={() => handleExport("pdf")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
            >
              <FileText className="h-4 w-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                filtersOpen
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              فیلترهای پیشرفته
            </button>
            <button
              type="button"
              onClick={loadLines}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {(selectedBankNames.length > 0 || selectedPersonNames.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-2.5 text-xs">
            <span className="flex items-center gap-1 font-medium text-indigo-800">
              <Filter className="h-3.5 w-3.5" />
              فیلترهای فعال:
            </span>
            {selectedBankIds.map((id, idx) => (
              <span
                key={`bank-${id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 font-medium text-indigo-700 shadow-xs"
              >
                حساب: {selectedBankNames[idx]}
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setSelectedBankIds((prev) => prev.filter((x) => x !== id));
                  }}
                  className="text-indigo-400 hover:text-indigo-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {selectedPersonIds.map((id, idx) => (
              <span
                key={`person-${id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 font-medium text-indigo-700 shadow-xs"
              >
                شخص: {selectedPersonNames[idx]}
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setSelectedPersonIds((prev) => prev.filter((x) => x !== id));
                  }}
                  className="text-indigo-400 hover:text-indigo-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">تعداد کل ردیف‌ها</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {total.toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">جمع بدهکار / ورودی (این صفحه)</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600">
              {formatNumber(totalDebit, 2)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">جمع بستانکار / خروجی (این صفحه)</div>
            <div className="mt-1 text-2xl font-bold text-rose-600">
              {formatNumber(totalCredit, 2)}
            </div>
          </div>
        </div>

        {/* Search & Quick Filters */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="جستجو در کد سند، نوع سند، انبار یا توضیحات..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedPersonIds[0] ? String(selectedPersonIds[0]) : ""}
                onChange={(e) => {
                  setPage(1);
                  setSelectedPersonIds(e.target.value ? [Number(e.target.value)] : []);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500"
              >
                <option value="">همه اشخاص</option>
                {persons.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.alias_name || p.nikename || p.name || `شخص #${p.id}`}
                  </option>
                ))}
              </select>

              <select
                value={selectedBankIds[0] ? String(selectedBankIds[0]) : ""}
                onChange={(e) => {
                  setPage(1);
                  setSelectedBankIds(e.target.value ? [Number(e.target.value)] : []);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500"
              >
                <option value="">همه حساب‌های بانکی</option>
                {bankAccounts.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>

              <JalaliDatePicker
                value={fromDate}
                onChange={(val) => {
                  setPage(1);
                  setFromDate(val);
                }}
                placeholder="از تاریخ (مثال: 1405/01/01)"
              />
              <JalaliDatePicker
                value={toDate}
                onChange={(val) => {
                  setPage(1);
                  setToDate(val);
                }}
                placeholder="تا تاریخ (مثال: 1405/12/29)"
              />
              <button
                type="button"
                onClick={() => setShowColumnsModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Columns3 className="h-3.5 w-3.5" />
                تنظیمات ستون‌ها
              </button>
              <button
                type="button"
                onClick={() => setAutoFitKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                متعادل‌سازی ستون‌ها
              </button>
            </div>
          </div>

          {filtersOpen && (
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  حالت تطبیق فیلترها
                </label>
                <select
                  value={matchMode}
                  onChange={(e) => {
                    setPage(1);
                    setMatchMode(e.target.value as "any" | "all");
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                >
                  <option value="any">حداقل یکی از شرایط (OR)</option>
                  <option value="all">همه شرایط همزمان (AND)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  محدوده نتیجه
                </label>
                <select
                  value={resultScope}
                  onChange={(e) => {
                    setPage(1);
                    setResultScope(
                      e.target.value as "lines_matching" | "documents_matching"
                    );
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                >
                  <option value="lines_matching">فقط سطرهای مطابق</option>
                  <option value="documents_matching">کل اسناد مطابق</option>
                </select>
              </div>

              {currencies.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">ارز</label>
                  <select
                    value={selectedCurrencyId}
                    onChange={(e) => {
                      setPage(1);
                      setSelectedCurrencyId(e.target.value);
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="">ارز پایه کسب‌وکار</option>
                    {currencies.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.title} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-col justify-center gap-2 pt-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={includeRunningBalance}
                    onChange={(e) => {
                      setPage(1);
                      setIncludeRunningBalance(e.target.checked);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  محاسبه مانده در لحظه
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={includePreviousBalance}
                    onChange={(e) => {
                      setPage(1);
                      setIncludePreviousBalance(e.target.checked);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  لحاظ مانده از قبل
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-clip rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <RefreshCw className="h-6 w-6 animate-spin text-indigo-600" />
              <span>در حال بارگذاری گزارش کاردکس...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              هیچ تراکنش یا سطری با فیلترهای فعلی یافت نشد.
            </div>
          ) : (
            <DataTable<KardexLine>
              data={items}
              rowKey={(row, idx) => row.id ?? `${row.document_id}-${idx}`}
              loading={loading}
              emptyMessage="هیچ تراکنش یا سطری با فیلترهای فعلی یافت نشد."
              page={page}
              pageSize={pageSize}
              pageSizeOptions={[10, 25, 50, 75, 100, 500, 1000]}
              total={total}
              autoFitKey={autoFitKey}
              onPageChange={setPage}
              onPageSizeChange={(s) => {
                setPage(1);
                setPageSize(s);
              }}
              columns={[
                {
                  key: "row",
                  header: "ردیف",
                  width: 60,
                  sortable: false,
                  headerClassName: "text-center",
                  className: "text-center text-slate-500",
                  render: (_row: KardexLine, idx: number) => ((page - 1) * pageSize + idx + 1).toLocaleString("fa-IR"),
                },
                {
                  key: "document_date",
                  header: "تاریخ",
                  sortValue: (row: KardexLine) => row.document_date_raw || row.document_date || "",
                  className: "whitespace-nowrap text-slate-700",
                  render: (row: KardexLine) => row.document_date || row.document_date_raw || "—",
                },
                {
                  key: "document_code",
                  header: "کد سند",
                  sortValue: (row: KardexLine) => Number(row.document_code ?? 0),
                  headerClassName: "text-center",
                  className: "text-center",
                  render: (row: KardexLine) =>
                    row.document_id ? (
                      <button
                        type="button"
                        onClick={() => openDocumentModal(row.document_id!)}
                        className="inline-flex cursor-pointer rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-xs font-bold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100"
                        title="مشاهده سند"
                      >
                        {row.document_code ?? "—"}
                      </button>
                    ) : (
                      <span className="inline-flex rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-xs font-bold text-indigo-700">
                        {row.document_code ?? "—"}
                      </span>
                    ),
                },
                {
                  key: "document_type",
                  header: "نوع سند",
                  sortValue: (row: KardexLine) => row.document_type_name || row.document_type || "",
                  className: "text-slate-700",
                  render: (row: KardexLine) => row.document_type_name || row.document_type || "—",
                },
                {
                  key: "account_name",
                  header: "انبار / حساب",
                  sortValue: (row: KardexLine) => row.warehouse_name || row.account_name || row.person_name || "",
                  className: "text-slate-600",
                  render: (row: KardexLine) => row.warehouse_name || row.account_name || row.person_name || "—",
                },
                {
                  key: "movement",
                  header: "جهت",
                  sortValue: (row: KardexLine) => row.movement || "",
                  headerClassName: "text-center",
                  className: "text-center",
                  render: (row: KardexLine) =>
                    row.movement === "in" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        <ArrowDownLeft className="h-3 w-3" />
                        ورود
                      </span>
                    ) : row.movement === "out" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                        <ArrowUpRight className="h-3 w-3" />
                        خروج
                      </span>
                    ) : (
                      "—"
                    ),
                },
                {
                  key: "description",
                  header: "توضیحات",
                  sortValue: (row: KardexLine) => row.description || "",
                  className: "max-w-xs truncate text-slate-600",
                  render: (row: KardexLine) => (
                    <span title={row.description ?? ""}>{row.description || "—"}</span>
                  ),
                },
                {
                  key: "debit",
                  header: "بدهکار / ورودی",
                  sortValue: (row: KardexLine) => Number(row.debit ?? row.amount_in ?? 0),
                  headerClassName: "text-left",
                  className: "text-left font-mono text-emerald-700",
                  render: (row: KardexLine) => {
                    const debit = row.debit ?? row.amount_in ?? 0;
                    return debit ? formatNumber(debit, 2) : "—";
                  },
                },
                {
                  key: "credit",
                  header: "بستانکار / خروجی",
                  sortValue: (row: KardexLine) => Number(row.credit ?? row.amount_out ?? 0),
                  headerClassName: "text-left",
                  className: "text-left font-mono text-rose-700",
                  render: (row: KardexLine) => {
                    const credit = row.credit ?? row.amount_out ?? 0;
                    return credit ? formatNumber(credit, 2) : "—";
                  },
                },
                {
                  key: "running_amount",
                  header: "مانده ریالی (تشخیص)",
                  sortValue: (row: KardexLine) => Number(row.running_amount ?? 0),
                  headerClassName: "text-left",
                  className: "text-left font-mono",
                  render: (row: KardexLine) => {
                    const running = row.running_amount ?? 0;
                    const nature =
                      row.balance_nature ??
                      (running > 0 ? "بد" : running < 0 ? "بس" : "—");
                    return (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <span
                          className={`font-semibold ${
                            running > 0
                              ? "text-emerald-700"
                              : running < 0
                              ? "text-rose-700"
                              : "text-slate-700"
                          }`}
                        >
                          {formatNumber(Math.abs(running), 2)}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            running > 0
                              ? "bg-emerald-100 text-emerald-800"
                              : running < 0
                              ? "bg-rose-100 text-rose-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {nature}
                        </span>
                      </div>
                    );
                  },
                },
                {
                  key: "running_quantity",
                  header: "مانده تعدادی",
                  sortValue: (row: KardexLine) => Number(row.running_quantity ?? 0),
                  headerClassName: "text-left",
                  className: "text-left font-mono text-slate-700",
                  render: (row: KardexLine) =>
                    row.running_quantity != null ? formatNumber(row.running_quantity, 2) : "—",
                },
              ].filter((col) => !hiddenColumns.includes(col.key)) satisfies DataTableColumn<KardexLine>[]}
            />
          )}
        </div>
      </div>

      {/* Document Detail Modal */}
      {docModalOpen && docModalData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setDocModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 bg-slate-100/80 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 font-mono text-base font-bold text-indigo-700">
                  {docModalData.code ?? docModalData.document_code ?? docModalData.id}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    {docModalData.code ?? docModalData.document_code ?? docModalData.id}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-slate-700">
                      {docModalData.document_type_name || docModalData.document_type || "سند حسابداری"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-slate-700">
                      <Calendar className="h-3.5 w-3.5 text-slate-500" />
                      تاریخ: {docModalData.document_date || docModalData.document_date_raw || "—"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-slate-700">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      وضعیت: {docModalData.status_name || docModalData.status || "قطعی"}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex items-center gap-6 border-b border-slate-200 bg-slate-50 px-6">
              <button
                type="button"
                onClick={() => setDocModalTab("info")}
                className={`flex items-center gap-1.5 border-b-2 py-3 text-xs font-semibold transition ${
                  docModalTab === "info"
                    ? "border-slate-800 text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Info className="h-4 w-4" />
                اطلاعات سند
              </button>
              <button
                type="button"
                onClick={() => setDocModalTab("accounts")}
                className={`flex items-center gap-1.5 border-b-2 py-3 text-xs font-semibold transition ${
                  docModalTab === "accounts"
                    ? "border-slate-800 text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Landmark className="h-4 w-4" />
                حساب‌ها
              </button>
              <button
                type="button"
                onClick={() => setDocModalTab("files")}
                className={`flex items-center gap-1.5 border-b-2 py-3 text-xs font-semibold transition ${
                  docModalTab === "files"
                    ? "border-slate-800 text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Paperclip className="h-4 w-4" />
                فایل‌ها
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {docModalLoading ? (
                <div className="flex items-center justify-center py-12 text-sm text-slate-500">
                  در حال دریافت اطلاعات سند...
                </div>
              ) : docModalTab === "info" ? (
                <div>
                  <h4 className="mb-3 text-sm font-bold text-slate-800">مشخصات پایه</h4>
                  <div className="flex flex-wrap gap-3">
                    <div className="min-w-[100px] rounded-xl border border-slate-200 bg-white px-4 py-3">
                      <div className="text-[11px] text-slate-400">شماره سند</div>
                      <div className="mt-1 font-mono text-sm font-bold text-slate-800">
                        {docModalData.code ?? docModalData.document_code ?? docModalData.id}
                      </div>
                    </div>
                    <div className="min-w-[120px] rounded-xl border border-slate-200 bg-white px-4 py-3">
                      <div className="text-[11px] text-slate-400">نوع سند</div>
                      <div className="mt-1 text-sm font-bold text-slate-800">
                        {docModalData.document_type_name || docModalData.document_type || "—"}
                      </div>
                    </div>
                    <div className="min-w-[120px] rounded-xl border border-slate-200 bg-white px-4 py-3">
                      <div className="text-[11px] text-slate-400">تاریخ سند</div>
                      <div className="mt-1 font-mono text-sm font-bold text-slate-800">
                        {docModalData.document_date || docModalData.document_date_raw || "—"}
                      </div>
                    </div>
                    <div className="min-w-[120px] rounded-xl border border-slate-200 bg-white px-4 py-3">
                      <div className="text-[11px] text-slate-400">سال مالی</div>
                      <div className="mt-1 text-sm font-bold text-slate-800">
                        {docModalData.fiscal_year_name || "—"}
                      </div>
                    </div>
                    <div className="min-w-[80px] rounded-xl border border-slate-200 bg-white px-4 py-3">
                      <div className="text-[11px] text-slate-400">ارز</div>
                      <div className="mt-1 font-mono text-sm font-bold text-slate-800">
                        {docModalData.currency_code || "IRR"}
                      </div>
                    </div>
                    <div className="min-w-[90px] rounded-xl border border-slate-200 bg-white px-4 py-3">
                      <div className="text-[11px] text-slate-400">وضعیت</div>
                      <div className="mt-1 text-sm font-bold text-slate-800">
                        {docModalData.status_name || docModalData.status || "قطعی"}
                      </div>
                    </div>
                    <div className="min-w-[120px] rounded-xl border border-slate-200 bg-white px-4 py-3">
                      <div className="text-[11px] text-slate-400">ایجادکننده</div>
                      <div className="mt-1 text-sm font-bold text-slate-800">
                        {docModalData.creator_name || docModalData.created_by_name || "—"}
                      </div>
                    </div>
                    <div className="min-w-[180px] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3">
                      <div className="text-[11px] text-slate-400">توضیحات</div>
                      <div className="mt-1 text-sm font-bold text-slate-800">
                        {docModalData.description || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              ) : docModalTab === "accounts" ? (
                <div className="space-y-4">
                  <div className="overflow-x-auto overscroll-x-contain rounded-xl border border-slate-200">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5 text-center font-semibold">ردیف</th>
                          <th className="px-3 py-2.5 font-semibold">حساب</th>
                          <th className="px-3 py-2.5 font-semibold">تفصیل</th>
                          <th className="px-3 py-2.5 text-left font-semibold">بدهکار</th>
                          <th className="px-3 py-2.5 text-left font-semibold">بستانکار</th>
                          <th className="px-3 py-2.5 font-semibold">شرح</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(docModalData.lines ?? docModalData.items ?? []).length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                              ردیفی یافت نشد.
                            </td>
                          </tr>
                        ) : (
                          (docModalData.lines ?? docModalData.items ?? []).map((line, idx) => (
                            <tr key={line.id ?? idx} className="hover:bg-slate-50">
                              <td className="px-3 py-2.5 text-center text-slate-500">
                                {(idx + 1).toLocaleString("fa-IR")}
                              </td>
                              <td className="px-3 py-2.5 font-medium text-slate-800">
                                {line.account_code
                                  ? `${line.account_code} - ${line.account_name || ""}`
                                  : line.account_name || "—"}
                              </td>
                              <td className="px-3 py-2.5 text-slate-600">
                                {line.tafsil_name || line.person_name || "—"}
                              </td>
                              <td className="px-3 py-2.5 text-left font-mono text-rose-600">
                                {line.debit ? formatNumber(line.debit, 0) : "—"}
                              </td>
                              <td className="px-3 py-2.5 text-left font-mono text-emerald-600">
                                {line.credit ? formatNumber(line.credit, 0) : "—"}
                              </td>
                              <td className="px-3 py-2.5 text-slate-600">
                                {line.description || "—"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {(() => {
                    const docLines = docModalData.lines ?? docModalData.items ?? [];
                    const sumDebit = docLines.reduce((acc, l) => acc + (Number(l.debit) || 0), 0);
                    const sumCredit = docLines.reduce((acc, l) => acc + (Number(l.credit) || 0), 0);
                    return (
                      <div className="grid grid-cols-3 divide-x divide-x-reverse divide-slate-300 rounded-xl bg-slate-200/80 py-3 text-center">
                        <div>
                          <div className="text-[11px] text-slate-500">جمع بدهکار</div>
                          <div className="mt-1 font-mono text-sm font-bold text-rose-600">
                            {formatNumber(sumDebit, 0)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">جمع بستانکار</div>
                          <div className="mt-1 font-mono text-sm font-bold text-emerald-600">
                            {formatNumber(sumCredit, 0)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">تعداد سطرها</div>
                          <div className="mt-1 font-mono text-sm font-bold text-indigo-600">
                            {docLines.length.toLocaleString("fa-IR")}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-slate-400">
                  {(docModalData.files ?? []).length === 0
                    ? "فایلی پیوست نشده است."
                    : `${docModalData.files?.length} فایل پیوست شده`}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
              <Link
                href={`/business/${businessId}/documents?docId=${docModalData.id}&edit=1`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <Pencil className="h-3.5 w-3.5" />
                ویرایش سند
              </Link>
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                className="inline-flex items-center rounded-lg bg-slate-700 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
      {showColumnsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setShowColumnsModal(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Columns3 className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">تنظیمات ستون‌ها</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowColumnsModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 overflow-y-auto p-5 text-xs sm:grid-cols-2">
              {[
                { key: "row", label: "ردیف", hasData: items.length > 0 },
                {
                  key: "document_date",
                  label: "تاریخ",
                  hasData: items.some((r) => Boolean(r.document_date || r.document_date_raw)),
                },
                {
                  key: "document_code",
                  label: "کد سند",
                  hasData: items.some((r) => r.document_code != null),
                },
                {
                  key: "document_type",
                  label: "نوع سند",
                  hasData: items.some((r) => Boolean(r.document_type_name || r.document_type)),
                },
                {
                  key: "account_name",
                  label: "انبار / حساب",
                  hasData: items.some((r) =>
                    Boolean(r.warehouse_name || r.account_name || r.person_name)
                  ),
                },
                {
                  key: "movement",
                  label: "جهت",
                  hasData: items.some((r) => Boolean(r.movement)),
                },
                {
                  key: "description",
                  label: "توضیحات",
                  hasData: items.some((r) => Boolean(r.description)),
                },
                {
                  key: "debit",
                  label: "بدهکار / ورودی",
                  hasData: items.some((r) => Number(r.debit ?? r.amount_in ?? 0) !== 0),
                },
                {
                  key: "credit",
                  label: "بستانکار / خروجی",
                  hasData: items.some((r) => Number(r.credit ?? r.amount_out ?? 0) !== 0),
                },
                {
                  key: "running_amount",
                  label: "مانده ریالی (تشخیص)",
                  hasData: items.some((r) => r.running_amount != null),
                },
                {
                  key: "running_quantity",
                  label: "مانده تعدادی",
                  hasData: items.some((r) => r.running_quantity != null),
                },
              ].map((col) => {
                const visible = !hiddenColumns.includes(col.key);
                return (
                  <label
                    key={col.key}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-slate-700 hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={visible}
                        onChange={() => toggleColumnVisibility(col.key)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                      />
                      <span>{col.label}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        col.hasData
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {col.hasData ? "دارای داده" : "بدون داده"}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs">
              <button
                type="button"
                onClick={resetVisibleColumns}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
              >
                نمایش همه
              </button>
              <button
                type="button"
                onClick={() => setShowColumnsModal(false)}
                className="rounded-lg bg-blue-600 px-4 py-1.5 font-semibold text-white hover:bg-blue-700"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
