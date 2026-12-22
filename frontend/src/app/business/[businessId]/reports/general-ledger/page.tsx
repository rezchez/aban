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
  Columns3,
  FileSpreadsheet,
  FileText,
  Laptop,
  LayoutList,
  Loader2,
  Printer,
  RefreshCw,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { accountingApi, AccountNode } from "@/lib/api/accounting";
import { apiDownloadFile, apiRequest } from "@/lib/api/client";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { isoToJalali, toApiDate } from "@/lib/jalali";
import { GeneralLedgerFilters } from "@/components/reports/general-ledger/GeneralLedgerFilters";
import { GeneralLedgerSummaryGrid } from "@/components/reports/general-ledger/GeneralLedgerSummaryGrid";
import { GeneralLedgerTable } from "@/components/reports/general-ledger/GeneralLedgerTable";
import {
  BalanceScope,
  BreadcrumbEntry,
  ColumnVisibility,
  CurrencyItem,
  DEFAULT_COLUMN_VISIBILITY,
  DescriptionMode,
  DetailMode,
  ElectronicMode,
  ElectronicPreviewData,
  FlatAccountOption,
  GeneralLedgerGroup,
  GeneralLedgerPageSummary,
  GeneralLedgerRow,
  GeneralLedgerSummary,
  PaginationMeta,
  ReviewLevel,
  SimpleOption,
  TableDensity,
  ViewMode,
  balanceNatureLabel,
  formatLedgerNumber,
  natureBadgeClasses,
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

function groupKeyOf(grp: GeneralLedgerGroup): string {
  return `${grp.account_level || "general"}:${grp.account_id || grp.general_account_id}:${grp.account_code || ""}`;
}

export default function GeneralLedgerPage() {
  const businessId = useRequiredBusinessId();
  const searchParams = useSearchParams();
  const { fiscalYears, selectedFiscalYearId, businessName } = useBusiness();

  // View & display settings (Holoo / Rahkaran inspired)
  const [viewMode, setViewMode] = useState<ViewMode>("review");
  const [reviewLevel, setReviewLevel] = useState<ReviewLevel>("general");
  const [balanceScope, setBalanceScope] = useState<BalanceScope>("with_balance");
  const [detailMode, setDetailMode] = useState<DetailMode>("full");
  const [descriptionMode, setDescriptionMode] = useState<DescriptionMode>("line");
  const [aggregateByDocAccount, setAggregateByDocAccount] = useState(false);
  const [showRunningBalance, setShowRunningBalance] = useState(true);
  const [hideZeroOpeningRow, setHideZeroOpeningRow] = useState(false);
  const [density, setDensity] = useState<TableDensity>("compact");
  const [columns, setColumns] = useState<ColumnVisibility>(DEFAULT_COLUMN_VISIBILITY);
  const [columnsMenuOpen, setColumnsMenuOpen] = useState(false);
  const columnsMenuRef = useRef<HTMLDivElement>(null);

  // Filters
  const [fiscalYearId, setFiscalYearId] = useState<number | null>(selectedFiscalYearId);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [docCodeFrom, setDocCodeFrom] = useState("");
  const [docCodeTo, setDocCodeTo] = useState("");
  const [amountFrom, setAmountFrom] = useState("");
  const [amountTo, setAmountTo] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [personId, setPersonId] = useState<number | null>(null);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [tafsil2Id, setTafsil2Id] = useState<number | null>(null);
  const [tafsil3Id, setTafsil3Id] = useState<number | null>(null);
  const [selectedCurrencyId, setSelectedCurrencyId] = useState<number | null>(null);
  const [includeProforma, setIncludeProforma] = useState(false);
  const [includeDescendants, setIncludeDescendants] = useState(true);
  const [includeOpeningEntry, setIncludeOpeningEntry] = useState(true);
  const [separateOpening, setSeparateOpening] = useState(true);
  const [includeClosingEntry, setIncludeClosingEntry] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState("document_date");
  const [sortDesc, setSortDesc] = useState(false);

  // Reference lists
  const [accounts, setAccounts] = useState<FlatAccountOption[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<FlatAccountOption[]>([]);
  const [currencies, setCurrencies] = useState<CurrencyItem[]>([]);
  const [persons, setPersons] = useState<SimpleOption[]>([]);
  const [projects, setProjects] = useState<SimpleOption[]>([]);
  const [tafsil2Options, setTafsil2Options] = useState<SimpleOption[]>([]);
  const [tafsil3Options, setTafsil3Options] = useState<SimpleOption[]>([]);

  const rialCurrencyId = useMemo(() => findRialCurrencyId(currencies), [currencies]);
  const activeCurrencyObj = useMemo(() => {
    if (selectedCurrencyId != null) {
      return currencies.find((c) => c.id === selectedCurrencyId) || null;
    }
    return currencies.find((c) => c.is_default) || currencies[0] || null;
  }, [currencies, selectedCurrencyId]);
  const baseCurrencyUnit = useMemo(() => currencyUnitLabel(activeCurrencyObj), [activeCurrencyObj]);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [groupPage, setGroupPage] = useState(1);
  const [groupPageSize, setGroupPageSize] = useState(50);
  const [paginationMeta, setPaginationMeta] = useState<PaginationMeta | null>(null);
  const [groupPaginationMeta, setGroupPaginationMeta] = useState<PaginationMeta | null>(null);

  // Data state
  const [rows, setRows] = useState<GeneralLedgerRow[]>([]);
  const [groups, setGroups] = useState<GeneralLedgerGroup[]>([]);
  const [summary, setSummary] = useState<GeneralLedgerSummary | null>(null);
  const [pageSummary, setPageSummary] = useState<GeneralLedgerPageSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Review grid expand state & lazy-loaded rows
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [groupRowsMap, setGroupRowsMap] = useState<Record<string, GeneralLedgerRow[]>>({});
  const [groupLoadingMap, setGroupLoadingMap] = useState<Record<string, boolean>>({});
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbEntry[]>([]);

  // Electronic preview state
  const [electronicMode, setElectronicMode] = useState<ElectronicMode>("detailed");
  const [electronicPreview, setElectronicPreview] = useState<ElectronicPreviewData | null>(null);
  const [electronicPreviewLoading, setElectronicPreviewLoading] = useState(false);

  // Export states
  const [exportingElectronic, setExportingElectronic] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const drilldownAppliedRef = useRef(false);

  const activeDecimalPlaces = useMemo(() => {
    if (selectedCurrencyId != null && activeCurrencyObj?.decimal_places != null) {
      return Number(activeCurrencyObj.decimal_places) || 0;
    }
    return Number(summary?.base_currency_decimal_places ?? activeCurrencyObj?.decimal_places ?? 0);
  }, [selectedCurrencyId, activeCurrencyObj, summary]);

  useEffect(() => {
    if (selectedFiscalYearId && !fiscalYearId) {
      setFiscalYearId(selectedFiscalYearId);
    }
  }, [selectedFiscalYearId, fiscalYearId]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (columnsMenuRef.current && !columnsMenuRef.current.contains(e.target as Node)) {
        setColumnsMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Load reference lists in parallel
  useEffect(() => {
    if (businessId == null) return;
    const bid = businessId;
    let active = true;

    async function loadRefs() {
      const [curRes, accRes, perRes, projRes, t2Res, t3Res] = await Promise.allSettled([
        apiRequest<CurrencyItem[] | { items?: CurrencyItem[] }>(
          `/api/v1/currencies/business/${bid}`,
          { method: "GET", cacheTtlMs: 30_000 }
        ),
        accountingApi.getAccountsTree(bid),
        apiRequest<{ items?: Array<{ id: number; code?: number | string; alias_name?: string; name?: string }> }>(
          `/api/v1/persons/businesses/${bid}/persons?take=200`,
          { method: "GET", cacheTtlMs: 30_000 }
        ),
        apiRequest<
          | { items?: Array<{ id: number; code?: string; name?: string; title?: string }> }
          | Array<{ id: number; code?: string; name?: string; title?: string }>
        >(
          `/api/v1/businesses/${bid}/projects?take=200`,
          { method: "GET", cacheTtlMs: 30_000 }
        ),
        apiRequest<{ items?: Array<{ id: number; code?: string; name: string }> }>(
          `/api/v1/businesses/${bid}/floating-tafsils?level=2&take=200`,
          { method: "GET", cacheTtlMs: 30_000 }
        ),
        apiRequest<{ items?: Array<{ id: number; code?: string; name: string }> }>(
          `/api/v1/businesses/${bid}/floating-tafsils?level=3&take=200`,
          { method: "GET", cacheTtlMs: 30_000 }
        ),
      ]);
      if (!active) return;

      if (curRes.status === "fulfilled") {
        const v = curRes.value;
        setCurrencies(Array.isArray(v) ? v : Array.isArray(v?.items) ? v.items : []);
      }
      if (accRes.status === "fulfilled") {
        setAccounts(flattenAccountTree(accRes.value));
      }
      if (perRes.status === "fulfilled") {
        const items = Array.isArray(perRes.value?.items) ? perRes.value.items : [];
        setPersons(
          items.map((p) => ({
            id: p.id,
            code: p.code ?? null,
            name: (p.alias_name || p.name || `#${p.id}`).trim(),
          }))
        );
      }
      if (projRes.status === "fulfilled") {
        const v = projRes.value;
        const list = Array.isArray(v) ? v : Array.isArray(v?.items) ? v.items : [];
        setProjects(
          list.map((p) => ({
            id: p.id,
            code: p.code ?? null,
            name: (p.name || p.title || `#${p.id}`).trim(),
          }))
        );
      }
      if (t2Res.status === "fulfilled") {
        const list = Array.isArray(t2Res.value?.items) ? t2Res.value.items : [];
        setTafsil2Options(list.map((t) => ({ id: t.id, code: t.code, name: t.name })));
      }
      if (t3Res.status === "fulfilled") {
        const list = Array.isArray(t3Res.value?.items) ? t3Res.value.items : [];
        setTafsil3Options(list.map((t) => ({ id: t.id, code: t.code, name: t.name })));
      }
    }

    void loadRefs();
    return () => {
      active = false;
    };
  }, [businessId]);

  const buildFilterParams = useCallback(
    (overrides?: {
      selectedAccounts?: FlatAccountOption[];
      reviewLevel?: ReviewLevel;
      sortBy?: string;
      sortDesc?: boolean;
      fiscalYearId?: number | null;
      fromDate?: string;
      toDate?: string;
      personId?: number | null;
      projectId?: number | null;
      currencyId?: number | null;
    }) => {
      const targetAccounts = overrides?.selectedAccounts ?? selectedAccounts;
      const isAll = targetAccounts.length === 0;
      const params: Record<string, unknown> = {
        all_accounts: isAll,
        review_level: overrides?.reviewLevel ?? reviewLevel,
        balance_scope: balanceScope,
        detail_mode: detailMode,
        description_mode: descriptionMode,
        aggregate_by_doc_account: aggregateByDocAccount,
        include_proforma: includeProforma,
        include_descendants: includeDescendants,
        include_opening_entry: includeOpeningEntry,
        separate_opening_entry: separateOpening && includeOpeningEntry,
        include_closing_entry: includeClosingEntry,
        hide_zero_opening_row: hideZeroOpeningRow,
        include_group_items: false,
        sort_by: overrides?.sortBy ?? sortBy,
        sort_desc: overrides?.sortDesc ?? sortDesc,
      };
      if (!isAll) {
        params.account_ids = targetAccounts.map((a) => a.id);
      }
      const apiFrom = toApiDate(overrides?.fromDate ?? fromDate);
      const apiTo = toApiDate(overrides?.toDate ?? toDate);
      if (apiFrom) params.date_from = apiFrom;
      if (apiTo) params.date_to = apiTo;
      if (docCodeFrom.trim()) params.doc_code_from = docCodeFrom.trim();
      if (docCodeTo.trim()) params.doc_code_to = docCodeTo.trim();
      if (amountFrom.trim()) params.amount_from = amountFrom.trim();
      if (amountTo.trim()) params.amount_to = amountTo.trim();

      const fy = overrides?.fiscalYearId !== undefined ? overrides.fiscalYearId : fiscalYearId;
      const cur = overrides?.currencyId !== undefined ? overrides.currencyId : selectedCurrencyId;
      const per = overrides?.personId !== undefined ? overrides.personId : personId;
      const proj = overrides?.projectId !== undefined ? overrides.projectId : projectId;

      if (fy) params.fiscal_year_id = fy;
      if (cur !== null) params.currency_id = cur;
      if (per !== null) params.person_id = per;
      if (proj !== null) params.project_id = proj;
      if (tafsil2Id !== null) params.tafsil2_id = tafsil2Id;
      if (tafsil3Id !== null) params.tafsil3_id = tafsil3Id;
      if (documentType) params.document_type = documentType;
      if (debouncedSearch) params.search = debouncedSearch;
      return params;
    },
    [
      selectedAccounts,
      reviewLevel,
      balanceScope,
      detailMode,
      descriptionMode,
      aggregateByDocAccount,
      includeProforma,
      includeDescendants,
      includeOpeningEntry,
      separateOpening,
      includeClosingEntry,
      hideZeroOpeningRow,
      sortBy,
      sortDesc,
      fromDate,
      toDate,
      docCodeFrom,
      docCodeTo,
      amountFrom,
      amountTo,
      fiscalYearId,
      selectedCurrencyId,
      personId,
      projectId,
      tafsil2Id,
      tafsil3Id,
      documentType,
      debouncedSearch,
    ]
  );

  const loadElectronicPreview = useCallback(
    async (modeOverride?: ElectronicMode) => {
      if (businessId == null) return;
      setElectronicPreviewLoading(true);
      setError(null);
      try {
        const body: Record<string, unknown> = {
          mode: modeOverride ?? electronicMode,
          include_proforma: includeProforma,
          preview_limit: 50,
        };
        if (fiscalYearId) body.fiscal_year_id = fiscalYearId;
        const apiFrom = toApiDate(fromDate);
        const apiTo = toApiDate(toDate);
        if (apiFrom) body.date_from = apiFrom;
        if (apiTo) body.date_to = apiTo;
        if (selectedCurrencyId !== null) body.currency_id = selectedCurrencyId;
        if (documentType) body.document_type = documentType;

        const data = await apiRequest<ElectronicPreviewData>(
          `/api/v1/businesses/${businessId}/reports/general-ledger/electronic-books/preview`,
          {
            method: "POST",
            body: JSON.stringify(body),
            fiscalYearId: fiscalYearId || undefined,
          }
        );
        setElectronicPreview(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "خطا در بررسی دفتر کل الکترونیکی");
        setElectronicPreview(null);
      } finally {
        setElectronicPreviewLoading(false);
      }
    },
    [businessId, electronicMode, includeProforma, fiscalYearId, fromDate, toDate, selectedCurrencyId, documentType]
  );

  const loadData = useCallback(
    async (opts?: {
      page?: number;
      pageSize?: number;
      groupPage?: number;
      groupPageSize?: number;
      viewMode?: ViewMode;
      reviewLevel?: ReviewLevel;
      selectedAccounts?: FlatAccountOption[];
      sortBy?: string;
      sortDesc?: boolean;
      fiscalYearId?: number | null;
      fromDate?: string;
      toDate?: string;
      personId?: number | null;
      projectId?: number | null;
      currencyId?: number | null;
      resetExpanded?: boolean;
    }) => {
      if (businessId == null) return;
      const activeMode = opts?.viewMode ?? viewMode;
      setHasGenerated(true);

      if (activeMode === "electronic") {
        await loadElectronicPreview();
        return;
      }

      const activePage = opts?.page ?? page;
      const activePageSize = opts?.pageSize ?? pageSize;
      const activeGroupPage = opts?.groupPage ?? groupPage;
      const activeGroupPageSize = opts?.groupPageSize ?? groupPageSize;

      setLoading(true);
      setError(null);
      if (opts?.resetExpanded) {
        setExpandedKeys(new Set());
        setGroupRowsMap({});
      }

      try {
        const filterParams = buildFilterParams({
          selectedAccounts: opts?.selectedAccounts,
          reviewLevel: opts?.reviewLevel,
          sortBy: opts?.sortBy,
          sortDesc: opts?.sortDesc,
          fiscalYearId: opts?.fiscalYearId,
          fromDate: opts?.fromDate,
          toDate: opts?.toDate,
          personId: opts?.personId,
          projectId: opts?.projectId,
          currencyId: opts?.currencyId,
        });
        const payload = {
          take: activeMode === "review" ? 1 : activePageSize,
          skip: activeMode === "review" ? 0 : (activePage - 1) * activePageSize,
          group_page: activeGroupPage,
          group_per_page: activeGroupPageSize,
          ...filterParams,
        };
        const data = await apiRequest<{
          items?: GeneralLedgerRow[];
          groups?: GeneralLedgerGroup[];
          pagination?: PaginationMeta;
          group_pagination?: PaginationMeta;
          summary?: GeneralLedgerSummary;
          page_summary?: GeneralLedgerPageSummary;
        }>(`/api/v1/businesses/${businessId}/reports/general-ledger`, {
          method: "POST",
          body: JSON.stringify(payload),
          fiscalYearId: (opts?.fiscalYearId ?? fiscalYearId) || undefined,
        });

        setRows(Array.isArray(data?.items) ? data.items : []);
        setGroups(Array.isArray(data?.groups) ? data.groups : []);
        setSummary(data?.summary ?? null);
        setPageSummary(data?.page_summary ?? null);
        setPaginationMeta(data?.pagination ?? null);
        setGroupPaginationMeta(data?.group_pagination ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات دفتر کل");
        setRows([]);
        setGroups([]);
      } finally {
        setLoading(false);
      }
    },
    [businessId, viewMode, page, pageSize, groupPage, groupPageSize, fiscalYearId, buildFilterParams, loadElectronicPreview]
  );

  // Lazy load lines for a single expanded group inside Summary Grid
  const fetchGroupRows = useCallback(
    async (grp: GeneralLedgerGroup) => {
      if (businessId == null) return;
      const gk = groupKeyOf(grp);
      setGroupLoadingMap((prev) => ({ ...prev, [gk]: true }));
      try {
        const filterParams = buildFilterParams({
          selectedAccounts:
            grp.account_level === "floating_tafsil"
              ? selectedAccounts
              : [
                  {
                    id: grp.account_id || grp.general_account_id,
                    code: grp.account_code || grp.general_account_code,
                    name: grp.account_name || grp.general_account_name,
                    depth: 1,
                    levelLabel: "",
                  },
                ],
        });
        const data = await apiRequest<{ items?: GeneralLedgerRow[] }>(
          `/api/v1/businesses/${businessId}/reports/general-ledger`,
          {
            method: "POST",
            body: JSON.stringify({
              ...filterParams,
              skip: 0,
              take: 100,
              include_group_items: false,
            }),
            fiscalYearId: fiscalYearId || undefined,
          }
        );
        setGroupRowsMap((prev) => ({
          ...prev,
          [gk]: Array.isArray(data?.items) ? data.items : [],
        }));
      } catch {
        setGroupRowsMap((prev) => ({ ...prev, [gk]: [] }));
      } finally {
        setGroupLoadingMap((prev) => ({ ...prev, [gk]: false }));
      }
    },
    [businessId, buildFilterParams, selectedAccounts, fiscalYearId]
  );

  const handleToggleGroup = (grp: GeneralLedgerGroup) => {
    const gk = groupKeyOf(grp);
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(gk)) {
        next.delete(gk);
      } else {
        next.add(gk);
        if (!groupRowsMap[gk]) {
          void fetchGroupRows(grp);
        }
      }
      return next;
    });
  };

  const handleExpandAll = () => {
    const next = new Set(groups.map(groupKeyOf));
    setExpandedKeys(next);
    groups.slice(0, 15).forEach((g) => {
      const gk = groupKeyOf(g);
      if (!groupRowsMap[gk] && g.row_count > 0) {
        void fetchGroupRows(g);
      }
    });
  };

  const handleCollapseAll = () => {
    setExpandedKeys(new Set());
  };

  // URL drill-down (account_id, fiscal_year_id, date_from, date_to, person_id, project_id, currency_id)
  useEffect(() => {
    if (drilldownAppliedRef.current || accounts.length === 0) return;
    const accIdParam = searchParams.get("account_id");
    const fyParam = searchParams.get("fiscal_year_id");
    const dfParam = searchParams.get("date_from");
    const dtParam = searchParams.get("date_to");
    const perParam = searchParams.get("person_id");
    const projParam = searchParams.get("project_id");
    const curParam = searchParams.get("currency_id");

    drilldownAppliedRef.current = true;

    const nextFy = fyParam && Number.isFinite(Number(fyParam)) ? Number(fyParam) : fiscalYearId;
    const nextPer = perParam && Number.isFinite(Number(perParam)) ? Number(perParam) : null;
    const nextProj = projParam && Number.isFinite(Number(projParam)) ? Number(projParam) : null;
    const nextCur = curParam && Number.isFinite(Number(curParam)) ? Number(curParam) : null;

    if (nextFy !== fiscalYearId) setFiscalYearId(nextFy);
    if (dfParam) setFromDate(dfParam);
    if (dtParam) setToDate(dtParam);
    if (nextPer !== null) setPersonId(nextPer);
    if (nextProj !== null) setProjectId(nextProj);
    if (nextCur !== null) setSelectedCurrencyId(nextCur);

    if (accIdParam) {
      const targetId = Number(accIdParam);
      const found = accounts.find((a) => a.id === targetId);
      if (found) {
        setSelectedAccounts([found]);
        setViewMode("ledger");
        setBreadcrumbs([
          { label: "همه حساب‌ها", accountId: null, level: "general", viewMode: "review" },
          { label: found.name, code: found.code, accountId: found.id, level: "general", viewMode: "ledger" },
        ]);
        void loadData({
          viewMode: "ledger",
          selectedAccounts: [found],
          page: 1,
          fiscalYearId: nextFy,
          fromDate: dfParam || undefined,
          toDate: dtParam || undefined,
          personId: nextPer,
          projectId: nextProj,
          currencyId: nextCur,
        });
        return;
      }
    }

    // Load overview automatically on entry for immediate accounting clarity (like Rahkaran/Sepidar)
    if (businessId != null) {
      void loadData({
        viewMode: "review",
        groupPage: 1,
        fiscalYearId: nextFy,
        fromDate: dfParam || undefined,
        toDate: dtParam || undefined,
        personId: nextPer,
        projectId: nextProj,
        currencyId: nextCur,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts]);

  const handleToggleAccount = (acc: FlatAccountOption) => {
    setSelectedAccounts((prev) =>
      prev.some((a) => a.id === acc.id) ? prev.filter((a) => a.id !== acc.id) : [...prev, acc]
    );
  };

  const handleGenerateReport = () => {
    setPage(1);
    setGroupPage(1);
    void loadData({ page: 1, groupPage: 1, resetExpanded: true });
  };

  const handleResetFilters = () => {
    setSelectedAccounts([]);
    setFromDate("");
    setToDate("");
    setDocCodeFrom("");
    setDocCodeTo("");
    setAmountFrom("");
    setAmountTo("");
    setDocumentType("");
    setPersonId(null);
    setProjectId(null);
    setTafsil2Id(null);
    setTafsil3Id(null);
    setSelectedCurrencyId(null);
    setIncludeProforma(false);
    setIncludeDescendants(true);
    setIncludeOpeningEntry(true);
    setSeparateOpening(true);
    setIncludeClosingEntry(true);
    setBalanceScope("with_balance");
    setSearch("");
    setDebouncedSearch("");
    setSortBy("document_date");
    setSortDesc(false);
    setBreadcrumbs([]);
    setPage(1);
    setGroupPage(1);
    setExpandedKeys(new Set());
    setGroupRowsMap({});
    void loadData({
      selectedAccounts: [],
      page: 1,
      groupPage: 1,
      sortBy: "document_date",
      sortDesc: false,
      resetExpanded: true,
    });
  };

  const handleSwitchViewMode = (nextMode: ViewMode) => {
    if (nextMode === viewMode) return;
    setViewMode(nextMode);
    if (hasGenerated || nextMode === "electronic") {
      void loadData({ viewMode: nextMode, page: 1, groupPage: 1 });
    }
  };

  const handleReviewLevelChange = (nextLevel: ReviewLevel) => {
    setReviewLevel(nextLevel);
    setGroupPage(1);
    void loadData({ viewMode: "review", reviewLevel: nextLevel, groupPage: 1, resetExpanded: true });
  };

  const handleFocusAccount = (grp: GeneralLedgerGroup) => {
    const accId = grp.account_id || grp.general_account_id;
    const code = grp.account_code || grp.general_account_code;
    const name = grp.account_name || grp.general_account_name;
    const matched = accounts.find((a) => a.id === accId) || {
      id: accId,
      code,
      name,
      depth: 1,
      levelLabel: "کل",
    };
    setBreadcrumbs([
      { label: "همه حساب‌ها", accountId: null, level: reviewLevel, viewMode: "review" },
      { label: name, code, accountId: accId, level: reviewLevel, viewMode: "ledger" },
    ]);
    setSelectedAccounts([matched]);
    setViewMode("ledger");
    setPage(1);
    void loadData({ viewMode: "ledger", selectedAccounts: [matched], page: 1 });
  };

  const handleBreadcrumbClick = (entry: BreadcrumbEntry, idx: number) => {
    if (idx === 0 || !entry.accountId) {
      setSelectedAccounts([]);
      setBreadcrumbs([]);
      setViewMode("review");
      void loadData({ viewMode: "review", selectedAccounts: [], reviewLevel: entry.level });
      return;
    }
    const found = accounts.find((a) => a.id === entry.accountId);
    if (found) {
      setBreadcrumbs((prev) => prev.slice(0, idx + 1));
      setSelectedAccounts([found]);
      setViewMode(entry.viewMode);
      void loadData({ viewMode: entry.viewMode, selectedAccounts: [found], page: 1 });
    }
  };

  const handleSortChange = (field: string) => {
    const nextDesc = sortBy === field ? !sortDesc : false;
    setSortBy(field);
    setSortDesc(nextDesc);
    setPage(1);
    void loadData({ sortBy: field, sortDesc: nextDesc, page: 1 });
  };

  const handleExportElectronic = async () => {
    if (exportingElectronic) return;
    setExportError(null);
    setExportingElectronic(true);
    try {
      const body: Record<string, unknown> = {
        mode: electronicMode,
        include_proforma: includeProforma,
        format: "auto",
      };
      if (fiscalYearId) body.fiscal_year_id = fiscalYearId;
      const apiFrom = toApiDate(fromDate);
      const apiTo = toApiDate(toDate);
      if (apiFrom) body.date_from = apiFrom;
      if (apiTo) body.date_to = apiTo;
      if (rialCurrencyId && !selectedCurrencyId) body.currency_id = rialCurrencyId;
      else if (selectedCurrencyId) body.currency_id = selectedCurrencyId;

      await apiDownloadFile(
        `/api/v1/businesses/${businessId}/reports/general-ledger/export/electronic-books`,
        {
          method: "POST",
          body: JSON.stringify(body),
          headers: { "X-Calendar-Type": "jalali" },
          fiscalYearId: fiscalYearId || undefined,
        },
        `electronic_general_ledger_${Date.now()}.${electronicPreview?.recommended_format === "csv" ? "csv" : "xlsx"}`
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "خطا در دریافت خروجی دفتر کل الکترونیکی"
      );
    } finally {
      setExportingElectronic(false);
    }
  };

  const handleExportStandard = async (kind: "excel" | "csv" | "pdf") => {
    if (kind === "excel") setExportingExcel(true);
    if (kind === "csv") setExportingCsv(true);
    if (kind === "pdf") setExportingPdf(true);
    setExportError(null);
    try {
      const ext = kind === "excel" ? "xlsx" : kind;
      await apiDownloadFile(
        `/api/v1/businesses/${businessId}/reports/general-ledger/export/${kind}`,
        {
          method: "POST",
          body: JSON.stringify({
            ...buildFilterParams(),
            show_signatures: true,
          }),
          headers: { "X-Calendar-Type": "jalali" },
          fiscalYearId: fiscalYearId || undefined,
        },
        `general_ledger_${Date.now()}.${ext}`
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : `خطا در دریافت خروجی ${kind.toUpperCase()}`
      );
    } finally {
      if (kind === "excel") setExportingExcel(false);
      if (kind === "csv") setExportingCsv(false);
      if (kind === "pdf") setExportingPdf(false);
    }
  };

  const isSingleAccountView = selectedAccounts.length === 1;
  const hasReportData = hasGenerated && (viewMode === "review" ? groups.length > 0 : rows.length > 0);
  const activePag = viewMode === "review" ? groupPaginationMeta : paginationMeta;
  const activePage = viewMode === "review" ? groupPage : page;
  const activePageSize = viewMode === "review" ? groupPageSize : pageSize;
  const activeTotalCount = activePag?.total ?? (viewMode === "review" ? groups.length : rows.length);
  const activeTotalPages = activePag?.total_pages ?? Math.max(1, Math.ceil(activeTotalCount / activePageSize));

  const formatPrintDate = (d: string) => {
    if (!d) return "—";
    return isoToJalali(d) || d;
  };

  return (
    <DashboardShell>
      <div className="space-y-3 pb-16">
        {/* هدر رسمی مخصوص چاپ */}
        <div className="gl-print-only hidden border-b-2 border-slate-800 pb-3 mb-4 text-slate-900">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-lg font-bold">گزارش دفتر کل استاندارد</h1>
              <p className="text-xs">{businessName || ""}</p>
            </div>
            <div className="text-left text-xs leading-6">
              <div>از تاریخ: {formatPrintDate(fromDate)} | تا تاریخ: {formatPrintDate(toDate)}</div>
              <div>واحد: {baseCurrencyUnit}</div>
            </div>
          </div>
        </div>

        {/* هدر اصلی صفحه */}
        <div className="gl-no-print flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={businessId != null ? buildBusinessPath(businessId, "reports") : "#"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground"
              title="بازگشت به گزارش‌ها"
            >
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-foreground">دفتر کل و مرور حساب‌ها</h1>
              <p className="text-xs text-muted-foreground">
                الگوبرداری‌شده از استاندارد راهکاران، سپیدار، هلو و سامانه دفاتر تجاری الکترونیکی
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!hasReportData}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
              title="چاپ مستقیم A4"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>چاپ</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportStandard("excel")}
              disabled={exportingExcel || !hasReportData}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
            >
              {exportingExcel ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportStandard("csv")}
              disabled={exportingCsv || !hasReportData}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
            >
              {exportingCsv ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              )}
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportStandard("pdf")}
              disabled={exportingPdf || !hasReportData}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
            >
              {exportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
              )}
              <span>PDF چاپی</span>
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading || electronicPreviewLoading}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
              title="بروزرسانی"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading || electronicPreviewLoading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* خطای خروجی */}
        {exportError && (
          <div className="gl-no-print flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{exportError}</span>
            </div>
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="rounded p-1 hover:bg-rose-500/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* نوار مسیر Breadcrumb */}
        {breadcrumbs.length > 0 && (
          <nav
            aria-label="مسیر مرور حساب‌ها"
            className="gl-no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs"
          >
            {breadcrumbs.map((entry, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <div key={`${entry.accountId ?? "all"}-${idx}`} className="flex items-center gap-1.5">
                  {idx > 0 && <ChevronLeft className="h-3.5 w-3.5 text-muted-foreground" />}
                  {isLast ? (
                    <span className="font-bold text-foreground">
                      {entry.code ? `${entry.code} - ` : ""}
                      {entry.label}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBreadcrumbClick(entry, idx)}
                      className="font-medium text-primary hover:underline"
                    >
                      {entry.code ? `${entry.code} - ` : ""}
                      {entry.label}
                    </button>
                  )}
                </div>
              );
            })}
          </nav>
        )}

        {/* فیلترهای دو لایه */}
        <GeneralLedgerFilters
          fiscalYears={fiscalYears}
          fiscalYearId={fiscalYearId}
          onFiscalYearChange={(id) => {
            setFiscalYearId(id);
            setPage(1);
            setGroupPage(1);
          }}
          accounts={accounts}
          selectedAccounts={selectedAccounts}
          onToggleAccount={handleToggleAccount}
          onClearAccounts={() => setSelectedAccounts([])}
          fromDate={fromDate}
          onFromDateChange={(v) => {
            setFromDate(v);
            setPage(1);
            setGroupPage(1);
          }}
          toDate={toDate}
          onToDateChange={(v) => {
            setToDate(v);
            setPage(1);
            setGroupPage(1);
          }}
          docCodeFrom={docCodeFrom}
          onDocCodeFromChange={setDocCodeFrom}
          docCodeTo={docCodeTo}
          onDocCodeToChange={setDocCodeTo}
          amountFrom={amountFrom}
          onAmountFromChange={setAmountFrom}
          amountTo={amountTo}
          onAmountToChange={setAmountTo}
          documentType={documentType}
          onDocumentTypeChange={setDocumentType}
          persons={persons}
          personId={personId}
          onPersonChange={setPersonId}
          projects={projects}
          projectId={projectId}
          onProjectChange={setProjectId}
          tafsil2Options={tafsil2Options}
          tafsil2Id={tafsil2Id}
          onTafsil2Change={setTafsil2Id}
          tafsil3Options={tafsil3Options}
          tafsil3Id={tafsil3Id}
          onTafsil3Change={setTafsil3Id}
          currencies={currencies}
          selectedCurrencyId={selectedCurrencyId}
          onCurrencyChange={setSelectedCurrencyId}
          balanceScope={balanceScope}
          onBalanceScopeChange={setBalanceScope}
          includeProforma={includeProforma}
          onIncludeProformaChange={setIncludeProforma}
          includeDescendants={includeDescendants}
          onIncludeDescendantsChange={setIncludeDescendants}
          includeOpeningEntry={includeOpeningEntry}
          onIncludeOpeningEntryChange={setIncludeOpeningEntry}
          separateOpening={separateOpening}
          onSeparateOpeningChange={setSeparateOpening}
          includeClosingEntry={includeClosingEntry}
          onIncludeClosingEntryChange={setIncludeClosingEntry}
          search={search}
          onSearchChange={setSearch}
          loading={loading || electronicPreviewLoading}
          hasGenerated={hasGenerated}
          onGenerate={handleGenerateReport}
          onResetFilters={handleResetFilters}
        />

        {/* نوار تب‌های نما و ابزار نمایش هلو/راهکاران */}
        <div className="gl-no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-sm">
          <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 text-xs">
            <button
              type="button"
              onClick={() => handleSwitchViewMode("review")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                viewMode === "review"
                  ? "bg-card text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              <span>مرور حساب‌ها</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchViewMode("ledger")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                viewMode === "ledger"
                  ? "bg-card text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>دفتر کل (ریز گردش)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchViewMode("electronic")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                viewMode === "electronic"
                  ? "bg-card text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Laptop className="h-3.5 w-3.5" />
              <span>دفتر کل الکترونیکی</span>
            </button>
          </div>

          {viewMode !== "electronic" && (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <select
                value={detailMode}
                onChange={(e) => {
                  const v = e.target.value as DetailMode;
                  setDetailMode(v);
                  if (hasGenerated) {
                    setTimeout(() => void loadData({ page: 1, groupPage: 1 }), 0);
                  }
                }}
                aria-label="حالت نمایش گردش"
                className="h-8 rounded-lg border border-border bg-background px-2 text-foreground outline-none focus:border-primary"
              >
                <option value="full">نمایش: کامل</option>
                <option value="summary_with_opening">خلاصه با اول دوره</option>
                <option value="summary_without_opening">خلاصه بدون اول دوره</option>
              </select>

              <select
                value={descriptionMode}
                onChange={(e) => {
                  const v = e.target.value as DescriptionMode;
                  setDescriptionMode(v);
                  if (hasGenerated) {
                    setTimeout(() => void loadData({ page: 1, groupPage: 1 }), 0);
                  }
                }}
                aria-label="حالت نمایش شرح"
                className="h-8 rounded-lg border border-border bg-background px-2 text-foreground outline-none focus:border-primary"
              >
                <option value="line">شرح: سطر</option>
                <option value="document">شرح: سند</option>
                <option value="combined">شرح: ترکیبی</option>
              </select>

              <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border bg-background px-2 text-foreground hover:bg-muted/60">
                <input
                  type="checkbox"
                  checked={showRunningBalance}
                  onChange={(e) => setShowRunningBalance(e.target.checked)}
                  className="h-3.5 w-3.5 accent-indigo-600"
                />
                <span>مانده در خط</span>
              </label>

              <label
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border bg-background px-2 text-foreground hover:bg-muted/60"
                title="ویژگی هلو: جمع سطرهای هم‌حساب داخل هر سند در یک سطر"
              >
                <input
                  type="checkbox"
                  checked={aggregateByDocAccount}
                  onChange={(e) => {
                    setAggregateByDocAccount(e.target.checked);
                    if (hasGenerated) {
                      setTimeout(() => void loadData({ page: 1, groupPage: 1, resetExpanded: true }), 0);
                    }
                  }}
                  className="h-3.5 w-3.5 accent-indigo-600"
                />
                <span>تجمیع در سند</span>
              </label>

              <button
                type="button"
                onClick={() => setDensity((d) => (d === "compact" ? "normal" : "compact"))}
                className="h-8 rounded-lg border border-border bg-background px-2 font-medium text-foreground hover:bg-muted"
                title="تغییر تراکم ردیف‌ها"
              >
                {density === "compact" ? "تراکم: فشرده" : "تراکم: معمولی"}
              </button>

              {viewMode === "ledger" && (
                <div className="relative" ref={columnsMenuRef}>
                  <button
                    type="button"
                    onClick={() => setColumnsMenuOpen((v) => !v)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2 font-medium text-foreground hover:bg-muted"
                  >
                    <Columns3 className="h-3.5 w-3.5" />
                    <span>ستون‌ها</span>
                  </button>
                  {columnsMenuOpen && (
                    <div className="absolute left-0 top-[calc(100%+4px)] z-40 w-48 rounded-xl border border-border bg-card p-2 shadow-xl">
                      {[
                        { key: "rowNumber" as const, label: "ردیف" },
                        { key: "referenceCode" as const, label: "عطف (رفرنس)" },
                        { key: "documentType" as const, label: "نوع سند" },
                        { key: "accountHierarchy" as const, label: "کل / معین / تفصیلی" },
                        { key: "floatingTafsil" as const, label: "تفصیلی / طرف حساب" },
                        { key: "tafsil23" as const, label: "تفصیلی ۲ و ۳" },
                        { key: "description" as const, label: "شرح" },
                      ].map((col) => (
                        <label
                          key={col.key}
                          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-foreground hover:bg-muted"
                        >
                          <input
                            type="checkbox"
                            checked={columns[col.key]}
                            onChange={(e) =>
                              setColumns((prev) => ({ ...prev, [col.key]: e.target.checked }))
                            }
                            className="h-3.5 w-3.5 accent-indigo-600"
                          />
                          <span>{col.label}</span>
                        </label>
                      ))}
                      <div className="mt-1 border-t border-border pt-1">
                        <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-foreground hover:bg-muted">
                          <input
                            type="checkbox"
                            checked={hideZeroOpeningRow}
                            onChange={(e) => setHideZeroOpeningRow(e.target.checked)}
                            className="h-3.5 w-3.5 accent-indigo-600"
                          />
                          <span>مخفی کردن اول دوره صفر</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* هدر حساب فعال در نمای تک‌حسابی */}
        {isSingleAccountView && selectedAccounts[0] && summary && viewMode === "ledger" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/10 px-4 py-2.5 text-xs text-foreground">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                {selectedAccounts[0].levelLabel}
              </span>
              <span className="font-bold tabular-nums text-primary" dir="ltr">
                {selectedAccounts[0].code}
              </span>
              <span className="font-bold text-foreground">{selectedAccounts[0].name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">اول دوره:</span>
                <span className="font-semibold tabular-nums" dir="ltr">
                  {formatLedgerNumber(Math.abs(Number(summary.opening_balance) || 0), activeDecimalPlaces)}
                </span>
                <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(summary.opening_balance_type)}`}>
                  {balanceNatureLabel(summary.opening_balance_type, Number(summary.opening_balance) || 0)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">گردش بد:</span>
                <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300" dir="ltr">
                  {formatLedgerNumber(summary.total_debit, activeDecimalPlaces)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">گردش بس:</span>
                <span className="font-semibold tabular-nums text-rose-700 dark:text-rose-300" dir="ltr">
                  {formatLedgerNumber(summary.total_credit, activeDecimalPlaces)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">مانده پایان:</span>
                <span className="font-bold tabular-nums text-primary" dir="ltr">
                  {formatLedgerNumber(Math.abs(Number(summary.closing_balance) || 0), activeDecimalPlaces)}
                </span>
                <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(summary.closing_balance_type)}`}>
                  {balanceNatureLabel(summary.closing_balance_type, Number(summary.closing_balance) || 0)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* بدنه اصلی گزارش */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {error ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <AlertTriangle className="h-10 w-10 text-rose-500" />
              <p className="text-sm font-medium text-foreground">{error}</p>
              <button
                type="button"
                onClick={() => void loadData()}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                تلاش مجدد
              </button>
            </div>
          ) : viewMode === "review" ? (
            <GeneralLedgerSummaryGrid
              businessId={businessId ?? 0}
              groups={groups}
              summary={summary}
              reviewLevel={reviewLevel}
              onReviewLevelChange={handleReviewLevelChange}
              expandedKeys={expandedKeys}
              groupRowsMap={groupRowsMap}
              groupLoadingMap={groupLoadingMap}
              onToggleGroup={handleToggleGroup}
              onExpandAll={handleExpandAll}
              onCollapseAll={handleCollapseAll}
              onFocusAccount={handleFocusAccount}
              decimalPlaces={activeDecimalPlaces}
              baseCurrencyUnit={baseCurrencyUnit}
              density={density}
              showRunningBalance={showRunningBalance}
              loading={loading}
            />
          ) : (
            <GeneralLedgerTable
              businessId={businessId ?? 0}
              viewMode={viewMode}
              rows={rows}
              summary={summary}
              pageSummary={pageSummary}
              loading={loading}
              page={page}
              pageSize={pageSize}
              decimalPlaces={activeDecimalPlaces}
              baseCurrencyUnit={baseCurrencyUnit}
              density={density}
              columns={columns}
              showRunningBalance={showRunningBalance}
              hideOpeningRow={detailMode === "summary_without_opening"}
              hideZeroOpeningRow={hideZeroOpeningRow}
              isSingleAccountView={isSingleAccountView}
              sortBy={sortBy}
              sortDesc={sortDesc}
              onSortChange={handleSortChange}
              electronicMode={electronicMode}
              onElectronicModeChange={(m) => {
                setElectronicMode(m);
                void loadElectronicPreview(m);
              }}
              electronicPreview={electronicPreview}
              electronicPreviewLoading={electronicPreviewLoading}
              onExportElectronic={() => void handleExportElectronic()}
              exportingElectronic={exportingElectronic}
            />
          )}

          {/* صفحه‌بندی (مخفی در حالت خطا، خالی یا تب الکترونیکی) */}
          {!error && hasGenerated && viewMode !== "electronic" && activeTotalCount > 0 && (
            <div className="gl-no-print flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <span>{viewMode === "review" ? "تعداد حساب‌ها:" : "تعداد سطرها:"}</span>
                <span className="font-semibold tabular-nums text-foreground">
                  {formatLedgerNumber(activeTotalCount)}
                </span>
                <span className="mx-1 text-border">|</span>
                <span>در هر صفحه:</span>
                <select
                  value={activePageSize}
                  onChange={(e) => {
                    const nextSize = Number(e.target.value);
                    if (viewMode === "review") {
                      setGroupPageSize(nextSize);
                      setGroupPage(1);
                      void loadData({ groupPage: 1, groupPageSize: nextSize });
                    } else {
                      setPageSize(nextSize);
                      setPage(1);
                      void loadData({ page: 1, pageSize: nextSize });
                    }
                  }}
                  className="h-7 rounded-md border border-border bg-card px-2 text-xs font-medium text-foreground outline-none focus:border-primary"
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
                  onClick={() => {
                    const prevP = Math.max(1, activePage - 1);
                    if (viewMode === "review") {
                      setGroupPage(prevP);
                      void loadData({ groupPage: prevP });
                    } else {
                      setPage(prevP);
                      void loadData({ page: prevP });
                    }
                  }}
                  disabled={activePage <= 1 || loading}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:bg-muted disabled:opacity-40"
                  title="صفحه قبل"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <span className="tabular-nums font-medium text-foreground">
                  صفحه {activePage} از {activeTotalPages}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextP = Math.min(activeTotalPages, activePage + 1);
                    if (viewMode === "review") {
                      setGroupPage(nextP);
                      void loadData({ groupPage: nextP });
                    } else {
                      setPage(nextP);
                      void loadData({ page: nextP });
                    }
                  }}
                  disabled={activePage >= activeTotalPages || loading}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-foreground transition hover:bg-muted disabled:opacity-40"
                  title="صفحه بعد"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* نوار وضعیت چسبان پایین صفحه (Sticky Status Bar - الهام از راهکاران) */}
        {summary && viewMode !== "electronic" && !error && (
          <div className="gl-no-print fixed bottom-0 left-0 right-0 z-20 border-t border-border bg-card/95 px-4 py-2 text-xs shadow-lg backdrop-blur">
            <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <div className="flex flex-wrap items-center gap-3">
                {summary.is_filtered_view ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    نمای فیلترشده
                  </span>
                ) : summary.balance_applicable ? (
                  summary.balance_valid === false ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-semibold text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      نامتراز (اختلاف:{" "}
                      <span dir="ltr" className="tabular-nums">
                        {formatLedgerNumber(Math.abs(Number(summary.balance_diff) || 0), activeDecimalPlaces)}
                      </span>
                      )
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      تراز ({baseCurrencyUnit})
                    </span>
                  )
                ) : (
                  <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-muted-foreground">
                    واحد: {baseCurrencyUnit}
                  </span>
                )}

                <span className="text-muted-foreground">
                  اسناد: <strong className="tabular-nums text-foreground">{formatLedgerNumber(summary.document_count ?? 0)}</strong>
                </span>
                <span className="text-muted-foreground">
                  سطرها: <strong className="tabular-nums text-foreground">{formatLedgerNumber(summary.line_count ?? 0)}</strong>
                </span>
                {(summary.abnormal_group_count ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-3 w-3" />
                    {summary.abnormal_group_count} حساب خلاف ماهیت
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  <span className="text-muted-foreground">گردش بد: </span>
                  <strong className="tabular-nums text-emerald-700 dark:text-emerald-300" dir="ltr">
                    {formatLedgerNumber(summary.total_debit, activeDecimalPlaces)}
                  </strong>
                </span>
                <span>
                  <span className="text-muted-foreground">گردش بس: </span>
                  <strong className="tabular-nums text-rose-700 dark:text-rose-300" dir="ltr">
                    {formatLedgerNumber(summary.total_credit, activeDecimalPlaces)}
                  </strong>
                </span>
                {isSingleAccountView && !summary.is_filtered_view && (
                  <span>
                    <span className="text-muted-foreground">مانده: </span>
                    <strong className="tabular-nums text-primary" dir="ltr">
                      {formatLedgerNumber(Math.abs(Number(summary.closing_balance) || 0), activeDecimalPlaces)}
                    </strong>{" "}
                    <span className="text-[11px] font-bold">
                      {balanceNatureLabel(summary.closing_balance_type, Number(summary.closing_balance) || 0)}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
