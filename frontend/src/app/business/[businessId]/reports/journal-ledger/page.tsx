"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Laptop,
  Loader2,
  Printer,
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

interface DocumentTypeOption {
  key: string;
  label: string;
  group: string;
}

const DOCUMENT_TYPES: DocumentTypeOption[] = [
  { key: "invoice_sales", label: "فاکتور فروش", group: "فاکتورها و انبار" },
  { key: "invoice_sales_return", label: "برگشت از فروش", group: "فاکتورها و انبار" },
  { key: "invoice_purchase", label: "فاکتور خرید", group: "فاکتورها و انبار" },
  { key: "invoice_purchase_return", label: "برگشت از خرید", group: "فاکتورها و انبار" },
  { key: "invoice_production", label: "فاکتور تولید", group: "فاکتورها و انبار" },
  { key: "invoice_direct_consumption", label: "مصرف مستقیم", group: "فاکتورها و انبار" },
  { key: "invoice_waste", label: "ضایعات", group: "فاکتورها و انبار" },
  { key: "receipt", label: "دریافت", group: "خزانه‌داری" },
  { key: "payment", label: "پرداخت", group: "خزانه‌داری" },
  { key: "transfer", label: "انتقال", group: "خزانه‌داری" },
  { key: "expense_income", label: "درآمد/هزینه", group: "خزانه‌داری" },
  { key: "opening_balance", label: "تراز افتتاحیه", group: "اسناد حسابداری" },
  { key: "manual_document", label: "سند دستی", group: "اسناد حسابداری" },
  { key: "check_endorse", label: "پاسخگویی چک", group: "چک‌ها" },
  { key: "check_clear", label: "وصول چک", group: "چک‌ها" },
  { key: "check_pay", label: "پرداخت چک", group: "چک‌ها" },
  { key: "check_return", label: "برگشت چک", group: "چک‌ها" },
  { key: "check_bounce", label: "برگشت خوردن چک", group: "چک‌ها" },
  { key: "check_deposit", label: "واریز به حساب", group: "چک‌ها" },
  { key: "check_delete", label: "حذف چک", group: "چک‌ها" },
];

const GROUP_DOT_COLORS: Record<string, string> = {
  "فاکتورها و انبار": "bg-indigo-500",
  "خزانه‌داری": "bg-emerald-500",
  "اسناد حسابداری": "bg-amber-500",
  "چک‌ها": "bg-sky-500",
};

function DocumentTypeDropdown({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => DOCUMENT_TYPES.find((dt) => dt.key === value) ?? null,
    [value]
  );

  const groupedOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? DOCUMENT_TYPES.filter(
          (dt) =>
            dt.label.toLowerCase().includes(q) ||
            dt.group.toLowerCase().includes(q)
        )
      : DOCUMENT_TYPES;

    const groups: { name: string; items: DocumentTypeOption[] }[] = [];
    for (const item of filtered) {
      let group = groups.find((g) => g.name === item.group);
      if (!group) {
        group = { name: item.group, items: [] };
        groups.push(group);
      }
      group.items.push(item);
    }
    return groups;
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    const focusTimer = setTimeout(() => searchInputRef.current?.focus(), 0);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      clearTimeout(focusTimer);
    };
  }, [open]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setQuery("");
  };

  return (
    <div ref={containerRef} className="relative min-w-[205px]">
      <label className="mb-1 block text-xs font-medium text-slate-600">
        نوع سند
      </label>
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-right text-sm outline-none transition ${
            open
              ? "border-indigo-400 bg-white ring-2 ring-indigo-100"
              : selectedOption
              ? "border-indigo-200 bg-indigo-50/40 text-slate-900 hover:border-indigo-300"
              : "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-white"
          }`}
        >
          <span className="flex min-w-0 items-center gap-2">
            {selectedOption && (
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  GROUP_DOT_COLORS[selectedOption.group] ?? "bg-slate-400"
                }`}
              />
            )}
            <span className="truncate font-medium">
              {selectedOption ? selectedOption.label : "همه انواع سند"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            {selectedOption && (
              <span
                role="button"
                tabIndex={-1}
                aria-label="پاک کردن فیلتر نوع سند"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelect("");
                }}
                className="rounded-md p-0.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform duration-150 ${
                open ? "rotate-180 text-indigo-500" : ""
              }`}
            />
          </span>
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 z-30 mt-1.5 w-[270px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10"
        >
          {/* Search box */}
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو در نوع سند..."
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-7 pr-8 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Options list */}
          <div className="max-h-72 overflow-y-auto p-1.5">
            {!query.trim() && (
              <button
                type="button"
                role="option"
                aria-selected={value === ""}
                onClick={() => handleSelect("")}
                className={`mb-1 flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-right text-xs font-medium transition ${
                  value === ""
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>همه انواع سند</span>
                {value === "" && <Check className="h-3.5 w-3.5 text-indigo-600" />}
              </button>
            )}

            {groupedOptions.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-slate-400">
                موردی با این عبارت یافت نشد
              </div>
            ) : (
              groupedOptions.map((group) => (
                <div key={group.name} className="mb-1.5 last:mb-0">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold text-slate-400">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        GROUP_DOT_COLORS[group.name] ?? "bg-slate-300"
                      }`}
                    />
                    <span>{group.name}</span>
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((dt) => {
                      const isSelected = value === dt.key;
                      return (
                        <button
                          key={dt.key}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelect(dt.key)}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-right text-xs transition ${
                            isSelected
                              ? "bg-indigo-50 font-semibold text-indigo-700"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span>{dt.label}</span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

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
  document_id?: number | null;
  document_date?: string | null;
  document_type_name?: string | null;
  document_code?: string | null;
  description?: string | null;
  general_account_code?: string | null;
  general_account_name?: string | null;
  subsidiary_account_code?: string | null;
  subsidiary_account_name?: string | null;
  detail_account_code?: string | null;
  detail_account_name?: string | null;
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

interface UnbalancedDocumentItem {
  document_id: number;
  document_code?: string | null;
  document_date?: string | null;
  document_type?: string | null;
  document_type_name?: string | null;
  description?: string | null;
  debit_amount?: number | string;
  credit_amount?: number | string;
  diff_amount?: number | string;
}

interface JournalSummary {
  total_debit?: number | string;
  total_credit?: number | string;
  balance_valid?: boolean;
  balance_diff?: number | string;
  unbalanced_documents?: UnbalancedDocumentItem[];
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
  const [paper27Mode, setPaper27Mode] = useState(false);
  const prevPageSizeRef = useRef<number>(50);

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
  const [sortBy, setSortBy] = useState<string>("document_date");
  const [sortDesc, setSortDesc] = useState<boolean>(false);

  // Resizable column widths (px)
  const [paperWidths, setPaperWidths] = useState<Record<string, number>>({
    row: 56,
    document_date: 112,
    document_code: 108,
    description: 340,
    atf: 96,
    debit_amount: 160,
    credit_amount: 160,
  });
  const [electronicWidths, setElectronicWidths] = useState<Record<string, number>>({
    row: 56,
    document_date: 112,
    general_account_code: 112,
    general_account_name: 170,
    subsidiary_account_code: 112,
    subsidiary_account_name: 170,
    description: 280,
    debit_amount: 160,
    credit_amount: 160,
  });

  const handleStartResize = useCallback(
    (mode: "paper" | "electronic", colKey: string, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const currentWidths = mode === "paper" ? paperWidths : electronicWidths;
      const startWidth = currentWidths[colKey] ?? 120;
      const setter = mode === "paper" ? setPaperWidths : setElectronicWidths;

      const onMouseMove = (moveEvent: MouseEvent) => {
        // RTL: moving left (negative deltaX) increases column width
        const deltaX = startX - moveEvent.clientX;
        const nextWidth = Math.max(56, Math.min(720, startWidth + deltaX));
        setter((prev) => ({ ...prev, [colKey]: nextWidth }));
      };

      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const onMouseUp = () => {
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
      };

      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    },
    [paperWidths, electronicWidths]
  );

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
  const [showUnbalancedModal, setShowUnbalancedModal] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [exportMenuOpen]);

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
          { method: "POST", body: JSON.stringify({}) }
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

  const loadData = useCallback(async (
    targetPage?: number,
    targetPageSize?: number,
    targetSortBy?: string,
    targetSortDesc?: boolean
  ) => {
    const activePage = targetPage ?? page;
    const activePageSize = targetPageSize ?? pageSize;
    const activeSortBy = targetSortBy ?? sortBy;
    const activeSortDesc = targetSortDesc ?? sortDesc;
    setLoading(true);
    setHasGenerated(true);
    setError(null);
    try {
      const payload = {
        take: activePageSize,
        skip: (activePage - 1) * activePageSize,
        sort_by: activeSortBy,
        sort_desc: activeSortDesc,
        ...buildFilterParams(),
      };
      const data = await apiRequest<{
        items?: JournalRow[];
        rows?: JournalRow[];
        total?: number;
        total_count?: number;
        pagination?: {
          total?: number;
          page?: number;
          per_page?: number;
          total_pages?: number;
          has_next?: boolean;
          has_prev?: boolean;
        };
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
        typeof data?.pagination?.total === "number"
          ? data.pagination.total
          : typeof data?.total === "number"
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
  }, [businessId, page, pageSize, sortBy, sortDesc, fiscalYearId, buildFilterParams]);

  const handleSort = (field: string) => {
    const nextDesc = sortBy === field ? !sortDesc : false;
    setSortBy(field);
    setSortDesc(nextDesc);
    setPage(1);
    if (hasGenerated) {
      void loadData(1, pageSize, field, nextDesc);
    }
  };

  const renderSortIcon = (field: string) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-400 opacity-60" />;
    }
    return sortDesc ? (
      <ArrowDown className="h-3 w-3 shrink-0 text-indigo-600" />
    ) : (
      <ArrowUp className="h-3 w-3 shrink-0 text-indigo-600" />
    );
  };

  const handleGenerateReport = () => {
    setPage(1);
    void loadData(1, pageSize);
  };

  useEffect(() => {
    if (!hasGenerated) return;
    void loadData(page, pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize]);

  const activeCurrencyUnit = useMemo(() => {
    if (selectedCurrencyId !== null) {
      const selected = currencies.find((c) => c.id === selectedCurrencyId);
      if (selected) return currencyUnitLabel(selected);
    }
    return baseCurrencyUnit;
  }, [selectedCurrencyId, currencies, baseCurrencyUnit]);

  const formatLedgerAmount = (
    row: JournalRow,
    amountKey: "debit_amount" | "credit_amount",
    nativeKey: "native_debit_amount" | "native_credit_amount"
  ): string => {
    const amountsInBase = row.amounts_in_base === true || selectedCurrencyId === null;
    if (amountsInBase) {
      return formatNumber(row[amountKey], 0);
    }
    const dp = typeof row.document_currency_decimal_places === "number"
      ? row.document_currency_decimal_places
      : 2;
    const rawVal = row[nativeKey] !== undefined && row[nativeKey] !== null
      ? row[nativeKey]
      : row[amountKey];
    return formatNumber(rawVal, dp);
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

  const paperTotalWidth = useMemo(
    () => Object.values(paperWidths).reduce((sum, w) => sum + w, 0),
    [paperWidths]
  );
  const electronicTotalWidth = useMemo(
    () => Object.values(electronicWidths).reduce((sum, w) => sum + w, 0),
    [electronicWidths]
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

            {viewMode === "paper" && (
              <button
                type="button"
                onClick={() => {
                  const next = !paper27Mode;
                  setPaper27Mode(next);
                  if (next) {
                    prevPageSizeRef.current = pageSize;
                    setPageSize(27);
                  } else {
                    setPageSize(prevPageSizeRef.current || 50);
                  }
                  setPage(1);
                }}
                title="صفحه‌بندی استاندارد ۲۷ سطری برای تحریر روی دفتر روزنامه قانونی کاغذی"
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                  paper27Mode
                    ? "border-amber-400 bg-amber-50 text-amber-900 shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50/40"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    paper27Mode ? "bg-amber-600" : "bg-slate-300"
                  }`}
                />
                <span>استاندارد ۲۷ خطی</span>
              </button>
            )}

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
            <div className="w-[96px] shrink-0">
              <label className="mb-1 block text-xs font-medium text-slate-600">سال مالی</label>
              <div className="relative">
                <select
                  value={fiscalYearId ?? ""}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    setFiscalYearId(val);
                    setPage(1);
                  }}
                  className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-7 pr-3 text-sm font-medium tabular-nums text-slate-800 outline-none transition hover:border-slate-300 hover:bg-white focus:border-indigo-400 focus:bg-white"
                >
                  {fiscalYears.map((fy) => {
                    const shortLabel = String(fy.title || "")
                      .replace(/همه\s*دور[هٔ\u200cی\s]*های\s*مالی/g, "همه دوره‌ها")
                      .replace(/سال\s*مالی/g, "")
                      .trim();
                    return (
                      <option key={fy.id} value={fy.id}>
                        {shortLabel || fy.title}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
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
            <DocumentTypeDropdown
              value={selectedDocumentType}
              onChange={(val) => {
                setSelectedDocumentType(val);
                setPage(1);
              }}
            />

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

            {/* Export / Print Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                aria-expanded={exportMenuOpen}
                aria-haspopup="menu"
                onClick={() => setExportMenuOpen((prev) => !prev)}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition ${
                  exportMenuOpen
                    ? "border-indigo-400 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-100"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {exportingElectronic || exportingExcel || exportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>خروجی / چاپ</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
                    exportMenuOpen ? "rotate-180 text-indigo-600" : ""
                  }`}
                />
              </button>

              {exportMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-[calc(100%+6px)] z-50 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/10"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      window.print();
                    }}
                    disabled={!hasGenerated || rows.length === 0}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-right text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    title="چاپ مستقیم A4"
                  >
                    <Printer className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span>چاپ</span>
                  </button>

                  {viewMode === "electronic" && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportMenuOpen(false);
                        void handleExportElectronic();
                      }}
                      disabled={exportingElectronic}
                      title="خروجی مطابق قالب سامانه دفاتر الکترونیکی سازمان امور مالیاتی"
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-right text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      {exportingElectronic ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-600" />
                      ) : (
                        <FileUp className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                      )}
                      <span>خروجی الکترونیکی</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      void handleExportExcel();
                    }}
                    disabled={exportingExcel}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-right text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {exportingExcel ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-600" />
                    ) : (
                      <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    )}
                    <span>Excel</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      void handleExportPdf();
                    }}
                    disabled={exportingPdf}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-right text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {exportingPdf ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-rose-600" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                    )}
                    <span>PDF چاپی</span>
                  </button>
                </div>
              )}
            </div>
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
                  <button
                    type="button"
                    onClick={() => setShowUnbalancedModal(true)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
                    title="مشاهده اسناد عامل عدم تراز"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    نامتوازن (اختلاف: {formatNumber(summary.balance_diff)})
                    <span className="mr-1 underline decoration-amber-400">مشاهده علت</span>
                  </button>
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
            <div className="max-h-[70vh] overflow-auto overscroll-contain">
              <table
                style={{ width: paperTotalWidth, minWidth: "100%" }}
                className="table-fixed border-collapse text-right text-xs"
              >
                <colgroup>
                  <col style={{ width: paperWidths.row }} />
                  <col style={{ width: paperWidths.document_date }} />
                  <col style={{ width: paperWidths.document_code }} />
                  <col style={{ width: paperWidths.description }} />
                  <col style={{ width: paperWidths.atf }} />
                  <col style={{ width: paperWidths.debit_amount }} />
                  <col style={{ width: paperWidths.credit_amount }} />
                </colgroup>
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr className="border-b-2 border-stone-400 bg-stone-100 text-stone-700">
                    {(
                      [
                        { key: "row", label: "ردیف", sortField: null, align: "text-center", px: "px-2.5" },
                        { key: "document_date", label: "تاریخ", sortField: "document_date", align: "text-right", px: "px-2.5" },
                        { key: "document_code", label: "شماره سند", sortField: "document_code", align: "text-right", px: "px-2.5" },
                        { key: "description", label: "شرح حساب / عملیات", sortField: "description", align: "text-right", px: "px-3" },
                        { key: "atf", label: "عطف", sortField: "general_account_code", align: "text-center", px: "px-2.5" },
                        { key: "debit_amount", label: `بدهکار (${activeCurrencyUnit})`, sortField: "debit_amount", align: "text-left", px: "px-3" },
                        { key: "credit_amount", label: `بستانکار (${activeCurrencyUnit})`, sortField: "credit_amount", align: "text-left", px: "px-3" },
                      ] as const
                    ).map((col, idx, arr) => {
                      const width = paperWidths[col.key] ?? 120;
                      const isLast = idx === arr.length - 1;
                      return (
                        <th
                          key={col.key}
                          style={{ width, minWidth: 56 }}
                          className={`relative select-none whitespace-nowrap ${
                            isLast ? "" : "border-l border-stone-300"
                          } ${col.px} py-2.5 ${col.align} font-bold`}
                        >
                          {col.sortField ? (
                            <button
                              type="button"
                              onClick={() => handleSort(col.sortField)}
                              className={`inline-flex w-full items-center gap-1 hover:text-stone-900 ${
                                col.align === "text-left"
                                  ? "justify-end"
                                  : col.align === "text-center"
                                  ? "justify-center"
                                  : "justify-start"
                              }`}
                            >
                              <span className="truncate">{col.label}</span>
                              {renderSortIcon(col.sortField)}
                            </button>
                          ) : (
                            <span className="truncate">{col.label}</span>
                          )}
                          <div
                            role="separator"
                            aria-orientation="vertical"
                            onMouseDown={(e) => handleStartResize("paper", col.key, e)}
                            className="absolute bottom-0 left-0 top-0 z-20 w-2 cursor-col-resize transition hover:bg-amber-600/50"
                            title="تغییر عرض ستون"
                          />
                        </th>
                      );
                    })}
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
                            {row.document_id && row.document_code && businessId != null ? (
                              <Link
                                href={`${buildBusinessPath(businessId, "documents")}?docId=${row.document_id}&edit=1`}
                                className="text-amber-800 underline decoration-amber-300 underline-offset-2 transition hover:text-amber-950 hover:decoration-amber-600"
                              >
                                {row.document_code}
                              </Link>
                            ) : (
                              row.document_code || ""
                            )}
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
                              {(row.detail_account_code || row.detail_account_name) && (
                                <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600">
                                  تفصیلی: {formatAccount(row.detail_account_code, row.detail_account_name)}
                                </span>
                              )}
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
                        {paper27Mode
                          ? "جمع نقل به صفحه بعد (صفحه ۲۷ خطی):"
                          : "جمع صفحه جاری:"}
                      </td>
                      <td className="whitespace-nowrap border-l border-stone-300 px-3 py-2.5 text-left tabular-nums text-emerald-900">
                        {formatNumber(pageDebitTotal)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-left tabular-nums text-rose-900">
                        {formatNumber(pageCreditTotal)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          ) : (
            /* Electronic Books Standard Model (exact columns from Tax Authority sample file) */
            <div className="max-h-[70vh] overflow-auto overscroll-contain">
              <table
                style={{ width: electronicTotalWidth, minWidth: "100%" }}
                className="table-fixed border-collapse text-right text-xs"
              >
                <colgroup>
                  <col style={{ width: electronicWidths.row }} />
                  <col style={{ width: electronicWidths.document_date }} />
                  <col style={{ width: electronicWidths.general_account_code }} />
                  <col style={{ width: electronicWidths.general_account_name }} />
                  <col style={{ width: electronicWidths.subsidiary_account_code }} />
                  <col style={{ width: electronicWidths.subsidiary_account_name }} />
                  <col style={{ width: electronicWidths.description }} />
                  <col style={{ width: electronicWidths.debit_amount }} />
                  <col style={{ width: electronicWidths.credit_amount }} />
                </colgroup>
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-800">
                    {(
                      [
                        { key: "row", label: "ردیف", sortField: null, align: "text-center" },
                        { key: "document_date", label: "تاریخ", sortField: "document_date", align: "text-right" },
                        { key: "general_account_code", label: "کد حساب کل", sortField: "general_account_code", align: "text-right" },
                        { key: "general_account_name", label: "عنوان حساب کل", sortField: "general_account_name", align: "text-right" },
                        { key: "subsidiary_account_code", label: "کد حساب معین", sortField: "subsidiary_account_code", align: "text-right" },
                        { key: "subsidiary_account_name", label: "عنوان حساب معین", sortField: "subsidiary_account_name", align: "text-right" },
                        { key: "description", label: "شرح", sortField: "description", align: "text-right" },
                        { key: "debit_amount", label: "مبلغ بدهکار (ریال)", sortField: "debit_amount", align: "text-left" },
                        { key: "credit_amount", label: "مبلغ بستانکار (ریال)", sortField: "credit_amount", align: "text-left" },
                      ] as const
                    ).map((col, idx, arr) => {
                      const width = electronicWidths[col.key] ?? 120;
                      const isLast = idx === arr.length - 1;
                      return (
                        <th
                          key={col.key}
                          style={{ width, minWidth: 56 }}
                          className={`relative select-none whitespace-nowrap ${
                            isLast ? "" : "border-l border-slate-200"
                          } px-3 py-3 ${col.align} font-bold`}
                        >
                          {col.sortField ? (
                            <button
                              type="button"
                              onClick={() => handleSort(col.sortField)}
                              className={`inline-flex w-full items-center gap-1 hover:text-indigo-700 ${
                                col.align === "text-left"
                                  ? "justify-end"
                                  : col.align === "text-center"
                                  ? "justify-center"
                                  : "justify-start"
                              }`}
                            >
                              <span className="truncate">{col.label}</span>
                              {renderSortIcon(col.sortField)}
                            </button>
                          ) : (
                            <span className="truncate">{col.label}</span>
                          )}
                          <div
                            role="separator"
                            aria-orientation="vertical"
                            onMouseDown={(e) => handleStartResize("electronic", col.key, e)}
                            className="absolute bottom-0 left-0 top-0 z-20 w-2 cursor-col-resize transition hover:bg-indigo-500/50"
                            title="تغییر عرض ستون"
                          />
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="px-6 py-16 text-center text-slate-500">
                        <div className="inline-flex items-center gap-2">
                          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                          <span>در حال بارگذاری دفتر روزنامه...</span>
                        </div>
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-6 py-16 text-center text-slate-500">
                        هیچ رکوردی با فیلترهای انتخاب‌شده یافت نشد.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => {
                      const debitVal = Math.round(Number(row.debit_amount) || 0);
                      const creditVal = Math.round(Number(row.credit_amount) || 0);
                      return (
                        <tr
                          key={`${row.document_code ?? idx}-${idx}`}
                          className="transition hover:bg-slate-50/80"
                        >
                          <td className="whitespace-nowrap border-l border-slate-100 px-3 py-2.5 text-center tabular-nums text-slate-500">
                            {(page - 1) * pageSize + idx + 1}
                          </td>
                          <td className="whitespace-nowrap border-l border-slate-100 px-3 py-2.5 tabular-nums text-slate-800">
                            {row.document_date ? isoToJalali(row.document_date) : ""}
                          </td>
                          <td className="whitespace-nowrap border-l border-slate-100 px-3 py-2.5 tabular-nums text-slate-700">
                            {row.general_account_code || ""}
                          </td>
                          <td className="whitespace-nowrap border-l border-slate-100 px-3 py-2.5 text-slate-800">
                            {row.general_account_name || ""}
                          </td>
                          <td className="whitespace-nowrap border-l border-slate-100 px-3 py-2.5 tabular-nums text-slate-700">
                            {row.subsidiary_account_code || ""}
                          </td>
                          <td className="whitespace-nowrap border-l border-slate-100 px-3 py-2.5 text-slate-800">
                            {row.subsidiary_account_name || ""}
                          </td>
                          <td className="max-w-[360px] border-l border-slate-100 px-3 py-2.5 text-slate-700">
                            {row.description || ""}
                          </td>
                          <td className="whitespace-nowrap border-l border-slate-100 px-3 py-2.5 text-left font-medium tabular-nums text-slate-900">
                            {debitVal > 0 ? formatNumber(debitVal, 0) : ""}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-left font-medium tabular-nums text-slate-900">
                            {creditVal > 0 ? formatNumber(creditVal, 0) : ""}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {!loading && rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                      <td colSpan={7} className="border-l border-slate-200 px-3 py-3 text-left text-xs text-slate-700">
                        جمع صفحه جاری (ریال):
                      </td>
                      <td className="whitespace-nowrap border-l border-slate-200 px-3 py-3 text-left tabular-nums text-emerald-800">
                        {formatNumber(Math.round(pageDebitTotal), 0)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-left tabular-nums text-rose-800">
                        {formatNumber(Math.round(pageCreditTotal), 0)}
                      </td>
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
                  const nextSize = Number(e.target.value);
                  setPageSize(nextSize);
                  setPaper27Mode(nextSize === 27);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800"
              >
                <option value={25}>25</option>
                <option value={27}>27 (تحریر)</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              {page > 1 && (
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  disabled={loading}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                  title="صفحه اول"
                >
                  <ChevronsRight className="h-4 w-4" />
                  <span>اول</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || loading}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                title="صفحه قبل"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="px-1.5 tabular-nums font-medium text-slate-700">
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
              {page < totalPages && (
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  disabled={loading}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                  title="صفحه آخر"
                >
                  <span>آخر</span>
                  <ChevronsLeft className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {showUnbalancedModal && summary?.balance_valid === false && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onClick={() => setShowUnbalancedModal(false)}
        >
          <div
            className="flex max-h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-amber-50/70 px-5 py-3.5">
              <div className="flex items-center gap-2 text-amber-900">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <div>
                  <h3 className="text-sm font-bold">اسناد عامل عدم تراز دفتر روزنامه</h3>
                  <p className="text-[11px] text-amber-800/80">
                    اختلاف کل: {formatNumber(summary.balance_diff)} {activeCurrencyUnit}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUnbalancedModal(false)}
                className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                بستن
              </button>
            </div>
            <div className="overflow-auto p-4">
              {!summary.unbalanced_documents || summary.unbalanced_documents.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  سند نامتوازنی در این بازه یافت نشد. لطفاً سرویس بک‌اند را بروزرسانی/ریستارت کنید.
                </p>
              ) : (
                <table className="w-full border-collapse text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2 font-semibold">شماره سند</th>
                      <th className="px-3 py-2 font-semibold">تاریخ</th>
                      <th className="px-3 py-2 font-semibold">نوع سند</th>
                      <th className="px-3 py-2 font-semibold">شرح</th>
                      <th className="px-3 py-2 text-left font-semibold">بدهکار</th>
                      <th className="px-3 py-2 text-left font-semibold">بستانکار</th>
                      <th className="px-3 py-2 text-left font-semibold">اختلاف</th>
                      <th className="px-3 py-2 text-center font-semibold">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.unbalanced_documents.map((doc) => (
                      <tr key={doc.document_id} className="hover:bg-amber-50/40">
                        <td className="whitespace-nowrap px-3 py-2 font-semibold tabular-nums">
                          <Link
                            href={businessId != null ? `${buildBusinessPath(businessId, "documents")}?docId=${doc.document_id}&edit=1` : "#"}
                            className="text-amber-800 underline decoration-amber-300 underline-offset-2 hover:text-amber-950"
                          >
                            {doc.document_code || `#${doc.document_id}`}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-600">
                          {doc.document_date ? isoToJalali(doc.document_date) : "-"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                          {doc.document_type_name || doc.document_type || "-"}
                        </td>
                        <td className="max-w-xs truncate px-3 py-2 text-slate-600" title={doc.description || ""}>
                          {doc.description || "-"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-left tabular-nums text-emerald-700">
                          {formatNumber(doc.debit_amount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-left tabular-nums text-rose-700">
                          {formatNumber(doc.credit_amount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-left font-bold tabular-nums text-amber-800">
                          {formatNumber(doc.diff_amount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-center">
                          <Link
                            href={businessId != null ? `${buildBusinessPath(businessId, "documents")}?docId=${doc.document_id}&edit=1` : "#"}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 transition hover:bg-amber-100"
                          >
                            مشاهده / ویرایش
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
