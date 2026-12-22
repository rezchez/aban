"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Laptop,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { accountingApi, AccountNode } from "@/lib/api/accounting";
import { apiDownloadFile, apiRequest } from "@/lib/api/client";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { toApiDate } from "@/lib/jalali";
import { GeneralLedgerFilters } from "@/components/reports/general-ledger/GeneralLedgerFilters";
import { GeneralLedgerTable } from "@/components/reports/general-ledger/GeneralLedgerTable";
import {
  CurrencyItem,
  FlatAccountOption,
  GeneralLedgerGroup,
  GeneralLedgerPageSummary,
  GeneralLedgerRow,
  GeneralLedgerSummary,
  ViewMode,
  balanceNatureLabel,
  formatLedgerNumber,
} from "@/components/reports/general-ledger/types";

function levelLabelForDepth(depth: number): string {
  if (depth === 0) return "گروه";
  if (depth === 1) return "کل";
  if (depth === 2) return "معین";
  return "تفصیلی";
}

function flattenAccountTree(
  nodes: AccountNode[],
  depth = 0,
  out: FlatAccountOption[] = []
): FlatAccountOption[] {
  const sorted = [...nodes].sort((a, b) =>
    (a.code || a.name).localeCompare(b.code || b.name, "fa")
  );
  for (const node of sorted) {
    if (!node || typeof node.id !== "number") continue;
    out.push({
      id: node.id,
      code: (node.code || "").trim(),
      name: (node.name || "").trim(),
      depth,
      levelLabel: levelLabelForDepth(depth),
      accountType: node.account_type,
    });
    if (Array.isArray(node.children) && node.children.length > 0) {
      flattenAccountTree(node.children, depth + 1, out);
    }
  }
  return out;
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

export default function GeneralLedgerPage() {
  const businessId = useRequiredBusinessId();
  const searchParams = useSearchParams();
  const { fiscalYears, selectedFiscalYearId } = useBusiness();

  // View mode
  const [viewMode, setViewMode] = useState<ViewMode>("standard");

  // Filters
  const [fiscalYearId, setFiscalYearId] = useState<number | null>(selectedFiscalYearId);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [selectedCurrencyId, setSelectedCurrencyId] = useState<number | null>(null);
  const [includeProforma, setIncludeProforma] = useState(false);
  const [separateOpening, setSeparateOpening] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Accounts selector
  const [accounts, setAccounts] = useState<FlatAccountOption[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<FlatAccountOption | null>(null);

  // Currencies
  const [currencies, setCurrencies] = useState<CurrencyItem[]>([]);
  const rialCurrencyId = useMemo(() => findRialCurrencyId(currencies), [currencies]);
  const baseCurrencyUnit = useMemo(() => {
    const def = currencies.find((c) => c.is_default) || currencies[0] || null;
    return currencyUnitLabel(def);
  }, [currencies]);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [totalCount, setTotalCount] = useState(0);

  // Data state
  const [rows, setRows] = useState<GeneralLedgerRow[]>([]);
  const [groups, setGroups] = useState<GeneralLedgerGroup[]>([]);
  const [summary, setSummary] = useState<GeneralLedgerSummary | null>(null);
  const [pageSummary, setPageSummary] = useState<GeneralLedgerPageSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Export states
  const [exportingElectronic, setExportingElectronic] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const drilldownAppliedRef = useRef(false);

  useEffect(() => {
    if (selectedFiscalYearId && !fiscalYearId) {
      setFiscalYearId(selectedFiscalYearId);
    }
  }, [selectedFiscalYearId, fiscalYearId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Load business currencies via GET /api/v1/currencies/business/{id}
  useEffect(() => {
    if (businessId == null) return;
    let active = true;
    async function loadCurrencies() {
      try {
        const res = await apiRequest<CurrencyItem[] | { items?: CurrencyItem[] }>(
          `/api/v1/currencies/business/${businessId}`,
          { method: "GET", cacheTtlMs: 30_000 }
        );
        if (!active) return;
        const list = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
        setCurrencies(list);
      } catch {
        // ignore currency load errors
      }
    }
    void loadCurrencies();
    return () => {
      active = false;
    };
  }, [businessId]);

  // Load hierarchical chart of accounts tree
  useEffect(() => {
    if (businessId == null) return;
    const bid = businessId;
    let active = true;
    async function loadAccounts() {
      try {
        const tree = await accountingApi.getAccountsTree(bid);
        if (!active) return;
        setAccounts(flattenAccountTree(tree));
      } catch {
        // ignore account load errors
      }
    }
    void loadAccounts();
    return () => {
      active = false;
    };
  }, [businessId]);

  const buildFilterParams = useCallback(
    (overrideAccount?: FlatAccountOption | null, overrideViewMode?: ViewMode) => {
      const targetAccount = overrideAccount === undefined ? selectedAccount : overrideAccount;
      const targetMode = overrideViewMode ?? viewMode;
      const isAll = !targetAccount;

      const params: Record<string, unknown> = {
        all_accounts: isAll,
        include_proforma: includeProforma,
        include_descendants: true,
        separate_opening_entry: separateOpening,
        group_by_general: isAll && targetMode === "standard",
      };
      if (targetAccount) {
        params.account_ids = [targetAccount.id];
      }
      const apiFrom = toApiDate(fromDate);
      const apiTo = toApiDate(toDate);
      if (apiFrom) params.date_from = apiFrom;
      if (apiTo) params.date_to = apiTo;
      if (fiscalYearId) params.fiscal_year_id = fiscalYearId;
      if (selectedCurrencyId !== null) params.currency_id = selectedCurrencyId;
      if (documentType) params.document_type = documentType;
      if (debouncedSearch) params.search = debouncedSearch;
      return params;
    },
    [
      selectedAccount,
      viewMode,
      includeProforma,
      separateOpening,
      fromDate,
      toDate,
      fiscalYearId,
      selectedCurrencyId,
      documentType,
      debouncedSearch,
    ]
  );

  const loadData = useCallback(
    async (
      targetPage?: number,
      targetPageSize?: number,
      overrideAccount?: FlatAccountOption | null,
      overrideViewMode?: ViewMode
    ) => {
      const activePage = targetPage ?? page;
      const activePageSize = targetPageSize ?? pageSize;
      setLoading(true);
      setHasGenerated(true);
      setError(null);
      try {
        const filterParams = buildFilterParams(overrideAccount, overrideViewMode);
        const isGroupedAll = Boolean(filterParams.group_by_general);
        const payload = {
          take: isGroupedAll ? 500 : activePageSize,
          skip: isGroupedAll ? 0 : (activePage - 1) * activePageSize,
          ...filterParams,
        };
        const data = await apiRequest<{
          items?: GeneralLedgerRow[];
          groups?: GeneralLedgerGroup[];
          total?: number;
          pagination?: { total?: number; total_pages?: number };
          summary?: GeneralLedgerSummary;
          page_summary?: GeneralLedgerPageSummary;
        }>(`/api/v1/businesses/${businessId}/reports/general-ledger`, {
          method: "POST",
          body: JSON.stringify(payload),
          fiscalYearId: fiscalYearId || undefined,
        });

        const list = Array.isArray(data?.items) ? data.items : [];
        const groupList = Array.isArray(data?.groups) ? data.groups : [];
        setRows(list);
        setGroups(groupList);
        setTotalCount(
          isGroupedAll
            ? groupList.length
            : typeof data?.pagination?.total === "number"
            ? data.pagination.total
            : typeof data?.total === "number"
            ? data.total
            : list.length
        );
        setSummary(data?.summary ?? null);
        setPageSummary(data?.page_summary ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات دفتر کل");
        setRows([]);
        setGroups([]);
      } finally {
        setLoading(false);
      }
    },
    [businessId, page, pageSize, fiscalYearId, buildFilterParams]
  );

  // Support URL drill-down (account_id, fiscal_year_id, date_from, date_to)
  useEffect(() => {
    if (drilldownAppliedRef.current || accounts.length === 0) return;
    const accIdParam = searchParams.get("account_id");
    const fyParam = searchParams.get("fiscal_year_id");
    const dfParam = searchParams.get("date_from");
    const dtParam = searchParams.get("date_to");
    if (!accIdParam && !dfParam && !dtParam && !fyParam) {
      drilldownAppliedRef.current = true;
      return;
    }

    drilldownAppliedRef.current = true;
    if (fyParam && Number.isFinite(Number(fyParam))) {
      setFiscalYearId(Number(fyParam));
    }
    if (dfParam) setFromDate(dfParam);
    if (dtParam) setToDate(dtParam);

    if (accIdParam) {
      const targetId = Number(accIdParam);
      const found = accounts.find((a) => a.id === targetId) || null;
      if (found) {
        setSelectedAccount(found);
        void loadData(1, pageSize, found, "standard");
      }
    }
  }, [accounts, searchParams, loadData, pageSize]);

  const handleGenerateReport = () => {
    setPage(1);
    void loadData(1, pageSize);
  };

  const handleResetFilters = () => {
    setSelectedAccount(null);
    setFromDate("");
    setToDate("");
    setDocumentType("");
    setSelectedCurrencyId(null);
    setIncludeProforma(false);
    setSeparateOpening(true);
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
    setRows([]);
    setGroups([]);
    setSummary(null);
    setPageSummary(null);
    setHasGenerated(false);
    setError(null);
  };

  const handleSwitchViewMode = (nextMode: ViewMode) => {
    if (nextMode === viewMode) return;
    setViewMode(nextMode);
    setPage(1);
    if (hasGenerated) {
      void loadData(1, pageSize, selectedAccount, nextMode);
    }
  };

  const handleFocusAccount = (accountId: number, code: string, name: string) => {
    const matched = accounts.find((a) => a.id === accountId) || {
      id: accountId,
      code,
      name,
      depth: 1,
      levelLabel: "کل",
    };
    setSelectedAccount(matched);
    setViewMode("standard");
    setPage(1);
    void loadData(1, pageSize, matched, "standard");
  };

  useEffect(() => {
    if (!hasGenerated || (!selectedAccount && viewMode === "standard")) return;
    void loadData(page, pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize]);

  const handleExportElectronic = async () => {
    if (exportingElectronic) return;
    setExportError(null);
    if (!rialCurrencyId) {
      setExportError("شناسه ارز ریال (IRR) برای خروجی دفتر کل الکترونیکی دریافت نشد.");
      return;
    }
    setExportingElectronic(true);
    try {
      await apiDownloadFile(
        `/api/v1/businesses/${businessId}/reports/general-ledger/export/electronic-books`,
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
        `electronic_general_ledger_${Date.now()}.xlsx`
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "خطا در دریافت خروجی دفتر کل الکترونیکی"
      );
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
        `/api/v1/businesses/${businessId}/reports/general-ledger/export/excel`,
        {
          method: "POST",
          body: JSON.stringify(buildFilterParams()),
          headers: { "X-Calendar-Type": "jalali" },
          fiscalYearId: fiscalYearId || undefined,
        },
        `general_ledger_${Date.now()}.xlsx`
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
        `/api/v1/businesses/${businessId}/reports/general-ledger/export/pdf`,
        {
          method: "POST",
          body: JSON.stringify(buildFilterParams()),
          headers: { "X-Calendar-Type": "jalali" },
          fiscalYearId: fiscalYearId || undefined,
        },
        `general_ledger_${Date.now()}.pdf`
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "خطا در دریافت خروجی PDF");
    } finally {
      setExportingPdf(false);
    }
  };

  const isSingleAccount = Boolean(selectedAccount);
  const isGroupedAllView = !isSingleAccount && viewMode === "standard";
  const hasReportData = hasGenerated && (rows.length > 0 || groups.length > 0);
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
              <h1 className="text-xl font-bold text-slate-900">دفتر کل</h1>
              <p className="text-xs text-slate-500">
                گردش و مانده حساب‌های کل مطابق استانداردهای حسابداری ایران و قالب دفاتر الکترونیکی
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportElectronic}
              disabled={exportingElectronic || !hasGenerated}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
              title="خروجی رسمی دفاتر تجاری الکترونیکی سازمان امور مالیاتی (Excel/CSV)"
            >
              {exportingElectronic ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Laptop className="h-4 w-4" />
              )}
              <span>دفتر الکترونیکی</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exportingExcel || !hasReportData}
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
              disabled={exportingPdf || !hasReportData}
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

        {/* Filters */}
        <GeneralLedgerFilters
          fiscalYears={fiscalYears}
          fiscalYearId={fiscalYearId}
          onFiscalYearChange={(id) => {
            setFiscalYearId(id);
            setPage(1);
          }}
          accounts={accounts}
          selectedAccount={selectedAccount}
          onSelectAccount={(acc) => {
            setSelectedAccount(acc);
            setPage(1);
          }}
          fromDate={fromDate}
          onFromDateChange={(val) => {
            setFromDate(val);
            setPage(1);
          }}
          toDate={toDate}
          onToDateChange={(val) => {
            setToDate(val);
            setPage(1);
          }}
          documentType={documentType}
          onDocumentTypeChange={(val) => {
            setDocumentType(val);
            setPage(1);
          }}
          currencies={currencies}
          selectedCurrencyId={selectedCurrencyId}
          onCurrencyChange={(id) => {
            setSelectedCurrencyId(id);
            setPage(1);
          }}
          includeProforma={includeProforma}
          onIncludeProformaChange={(val) => {
            setIncludeProforma(val);
            setPage(1);
          }}
          separateOpening={separateOpening}
          onSeparateOpeningChange={(val) => {
            setSeparateOpening(val);
            setPage(1);
          }}
          search={search}
          onSearchChange={setSearch}
          loading={loading}
          hasGenerated={hasGenerated}
          onGenerate={handleGenerateReport}
          onResetFilters={handleResetFilters}
        />

        {/* View Mode Switch + Compact Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => handleSwitchViewMode("standard")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                viewMode === "standard"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>دفتر کل استاندارد</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchViewMode("electronic")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                viewMode === "electronic"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Laptop className="h-3.5 w-3.5" />
              <span>دفتر کل الکترونیکی</span>
            </button>
          </div>

          {summary && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {isSingleAccount && (
                <>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-500">اول دوره:</span>
                    <span className="font-semibold tabular-nums text-slate-800">
                      {formatLedgerNumber(Math.abs(Number(summary.opening_balance) || 0))}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {balanceNatureLabel(
                        summary.opening_balance_type,
                        Number(summary.opening_balance) || 0
                      )}
                    </span>
                  </div>
                  <span className="hidden h-3.5 w-px bg-slate-200 sm:inline-block" />
                </>
              )}
              <div className="flex items-center gap-1">
                <span className="text-slate-500">جمع بد:</span>
                <span className="font-semibold tabular-nums text-emerald-700">
                  {formatLedgerNumber(Math.round(Number(summary.total_debit) || 0))}
                </span>
              </div>
              <span className="hidden h-3.5 w-px bg-slate-200 sm:inline-block" />
              <div className="flex items-center gap-1">
                <span className="text-slate-500">جمع بس:</span>
                <span className="font-semibold tabular-nums text-rose-700">
                  {formatLedgerNumber(Math.round(Number(summary.total_credit) || 0))}
                </span>
              </div>
              {isSingleAccount ? (
                <>
                  <span className="hidden h-3.5 w-px bg-slate-200 sm:inline-block" />
                  <div className="flex items-center gap-1">
                    <span className="text-slate-500">مانده:</span>
                    <span className="font-bold tabular-nums text-indigo-700">
                      {formatLedgerNumber(Math.abs(Number(summary.closing_balance) || 0))}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {balanceNatureLabel(
                        summary.closing_balance_type,
                        Number(summary.closing_balance) || 0
                      )}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <span className="hidden h-3.5 w-px bg-slate-200 sm:inline-block" />
                  {summary.balance_valid === false ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      <AlertTriangle className="h-3 w-3" />
                      نامتراز (اختلاف:{" "}
                      {formatLedgerNumber(Math.abs(Math.round(Number(summary.balance_diff) || 0)))})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      تراز ({baseCurrencyUnit})
                    </span>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Active Single Account Banner */}
        {isSingleAccount && selectedAccount && hasGenerated && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-2 text-xs text-indigo-900">
            <div className="flex items-center gap-2">
              <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-semibold text-indigo-700">
                {selectedAccount.levelLabel}
              </span>
              <span className="font-bold tabular-nums">{selectedAccount.code}</span>
              <span className="font-semibold">{selectedAccount.name}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedAccount(null);
                setPage(1);
                void loadData(1, pageSize, null, viewMode);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-medium text-indigo-700 shadow-sm transition hover:bg-indigo-100"
            >
              <span>بازگشت به همه حساب‌ها</span>
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Main Content Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {!hasGenerated && !loading ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <BookOpen className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                حساب و بازه زمانی مورد نظر را انتخاب و دکمه «ایجاد گزارش» را بزنید
              </p>
              <p className="text-xs text-slate-500">
                در حالت «همه حساب‌ها»، گردش‌ها به تفکیک هر حساب کل با مانده مستقل نمایش داده می‌شوند.
              </p>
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
          ) : (
            <GeneralLedgerTable
              businessId={businessId ?? 0}
              viewMode={viewMode}
              isSingleAccount={isSingleAccount}
              rows={rows}
              groups={groups}
              summary={summary}
              pageSummary={pageSummary}
              loading={loading}
              page={page}
              pageSize={pageSize}
              baseCurrencyUnit={baseCurrencyUnit}
              onFocusAccount={handleFocusAccount}
            />
          )}

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>{isGroupedAllView ? "تعداد حساب‌های کل:" : "تعداد کل:"}</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {formatLedgerNumber(totalCount)}
              </span>
              {!isGroupedAllView && (
                <>
                  <span className="mx-1 text-slate-300">|</span>
                  <span>نمایش در هر صفحه:</span>
                  <div className="relative">
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                      className="h-8 appearance-none rounded-lg border border-slate-200 bg-white pl-6 pr-2.5 py-0 text-xs font-medium leading-normal text-slate-800 outline-none focus:border-indigo-400"
                    >
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value={200}>200</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute left-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                </>
              )}
            </div>

            {!isGroupedAllView && (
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
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
