"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Columns3,
  Download,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { JalaliDatePicker } from "@/components/common/JalaliDatePicker";
import { apiRequest } from "@/lib/api/client";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { toApiDate } from "@/lib/jalali";

export interface ReportColumnDef {
  key: string;
  label: string;
  fallbackKeys?: string[];
  isMoney?: boolean;
  align?: "right" | "left" | "center";
  render?: (row: Record<string, unknown>) => React.ReactNode;
}

export interface ReportSummaryCard {
  label: string;
  value: string | number;
  tone?: "default" | "emerald" | "rose" | "blue" | "amber";
}

interface ReportPageTemplateProps {
  reportKey: string;
  title: string;
  description: string;
  endpoint: string; // e.g. "/api/v1/businesses/{businessId}/reports/trial-balance"
  method?: "GET" | "POST";
  columns?: ReportColumnDef[];
  showDateFilter?: boolean;
  extraQueryParams?: Record<string, unknown>;
  filterSlot?: React.ReactNode;
  extractRows?: (data: unknown) => Record<string, unknown>[];
  extractSummary?: (data: unknown) => ReportSummaryCard[];
}

function formatNumber(val: unknown): string {
  const n = Number(val);
  if (!Number.isFinite(n)) return String(val ?? "—");
  return n.toLocaleString("en-US");
}

function getRowValue(row: Record<string, unknown>, key: string, fallbackKeys?: string[]): unknown {
  if (row[key] !== undefined && row[key] !== null) return row[key];
  if (fallbackKeys) {
    for (const fk of fallbackKeys) {
      if (row[fk] !== undefined && row[fk] !== null) return row[fk];
    }
  }
  return undefined;
}

function defaultExtractRows(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    for (const key of ["items", "rows", "entries", "records", "lines", "accounts", "data", "results"]) {
      if (Array.isArray(obj[key])) return obj[key] as Record<string, unknown>[];
    }
    if (obj.data && typeof obj.data === "object") {
      return defaultExtractRows(obj.data);
    }
  }
  return [];
}

export function ReportPageTemplate({
  reportKey,
  title,
  description,
  endpoint,
  method = "POST",
  columns: customColumns,
  showDateFilter = true,
  extraQueryParams,
  filterSlot,
  extractRows = defaultExtractRows,
  extractSummary,
}: ReportPageTemplateProps) {
  const businessId = useRequiredBusinessId();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectedFiscalYearId } = useBusiness();

  const [fromDate, setFromDate] = useState(searchParams.get("from_date") || "");
  const [toDate, setToDate] = useState(searchParams.get("to_date") || "");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [rawData, setRawData] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [autoFitKey, setAutoFitKey] = useState(0);
  const [columnSettingsOpen, setColumnSettingsOpen] = useState(false);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);

  const storageKey = `aban_report_${reportKey}_hidden_cols_${businessId}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHiddenColumns(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const toggleColumn = (key: string) => {
    setHiddenColumns((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetColumns = () => {
    setHiddenColumns([]);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore storage errors
    }
  };

  const extractRowsRef = useRef(extractRows);
  extractRowsRef.current = extractRows;

  const extraParamsKey = useMemo(
    () => (extraQueryParams ? JSON.stringify(extraQueryParams) : ""),
    [extraQueryParams]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (selectedFiscalYearId) {
        params.set("fiscal_year_id", String(selectedFiscalYearId));
      }
      const apiFrom = showDateFilter ? toApiDate(fromDate) : null;
      const apiTo = showDateFilter ? toApiDate(toDate) : null;
      if (apiFrom) params.set("from_date", apiFrom);
      if (apiTo) params.set("to_date", apiTo);
      const parsedExtra = extraParamsKey
        ? (JSON.parse(extraParamsKey) as Record<string, unknown>)
        : undefined;
      if (parsedExtra) {
        for (const [k, v] of Object.entries(parsedExtra)) {
          if (v !== undefined && v !== "") params.set(k, String(v));
        }
      }
      const resolvedUrl = endpoint.replace("{businessId}", String(businessId));
      const payload: Record<string, unknown> = {};
      if (selectedFiscalYearId) payload.fiscal_year_id = selectedFiscalYearId;
      if (apiFrom) payload.from_date = apiFrom;
      if (apiTo) payload.to_date = apiTo;
      if (parsedExtra) {
        for (const [k, v] of Object.entries(parsedExtra)) {
          if (v !== undefined && v !== "") payload[k] = v;
        }
      }
      const qs = params.toString();
      const headers = { "X-Business-ID": String(businessId) };
      let res: unknown;
      if (method === "POST") {
        try {
          res = await apiRequest<unknown>(resolvedUrl, {
            method: "POST",
            headers,
            body: JSON.stringify(payload),
          });
        } catch (postErr) {
          const msg = postErr instanceof Error ? postErr.message : "";
          if (msg.includes("405") || msg.includes("Method Not Allowed")) {
            res = await apiRequest<unknown>(`${resolvedUrl}${qs ? `?${qs}` : ""}`, { headers });
          } else {
            throw postErr;
          }
        }
      } else {
        res = await apiRequest<unknown>(`${resolvedUrl}${qs ? `?${qs}` : ""}`, { headers });
      }
      setRawData(res);
      setRows(extractRowsRef.current(res));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات گزارش");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [selectedFiscalYearId, businessId, endpoint, extraParamsKey, fromDate, method, showDateFilter, toDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!showDateFilter) return;
    const currentQs = searchParams.toString();
    const params = new URLSearchParams(currentQs);
    if (fromDate) params.set("from_date", fromDate);
    else params.delete("from_date");
    if (toDate) params.set("to_date", toDate);
    else params.delete("to_date");
    const nextQs = params.toString();
    if (nextQs === currentQs) return;
    const target = nextQs ? `?${nextQs}` : window.location.pathname;
    router.replace(target, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate, showDateFilter]);

  const effectiveColumns: ReportColumnDef[] = useMemo(() => {
    if (customColumns && customColumns.length > 0) return customColumns;
    if (rows.length === 0) return [];
    const keys = Object.keys(rows[0]).filter((k) => {
      const v = rows[0][k];
      return typeof v !== "object" || v === null;
    });
    return keys.slice(0, 12).map((k) => ({
      key: k,
      label: k,
      isMoney: /amount|debit|credit|balance|total|price|sum|profit|loss/i.test(k),
    }));
  }, [customColumns, rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      Object.values(r).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q))
    );
  }, [rows, search]);

  const summaryCards = useMemo(() => {
    if (extractSummary && rawData) return extractSummary(rawData);
    return [];
  }, [extractSummary, rawData]);

  const tableColumns: DataTableColumn<Record<string, unknown>>[] = useMemo(() => {
    return effectiveColumns
      .filter((col) => !hiddenColumns.includes(col.key))
      .map((col) => ({
        key: col.key,
        header: col.label,
        sortValue: (row) => {
          const v = getRowValue(row, col.key, col.fallbackKeys);
          if (typeof v === "number") return v;
          if (col.isMoney && v !== undefined && v !== null) return Number(v) || 0;
          return String(v ?? "");
        },
        className: col.isMoney ? "font-medium tabular-nums text-slate-800" : "text-slate-700",
        render: (row) => {
          if (col.render) return col.render(row);
          const v = getRowValue(row, col.key, col.fallbackKeys);
          if (v === null || v === undefined || String(v).trim() === "") return "—";
          if (col.isMoney) return formatNumber(v);
          return String(v);
        },
      }));
  }, [effectiveColumns, hiddenColumns]);

  const handleExportCsv = () => {
    const visibleCols = effectiveColumns.filter((c) => !hiddenColumns.includes(c.key));
    const header = visibleCols.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(",");
    const body = filteredRows.map((row) =>
      visibleCols
        .map((c) => {
          const v = getRowValue(row, c.key, c.fallbackKeys);
          const s = v === null || v === undefined ? "" : String(v);
          return `"${s.replace(/"/g, '""')}"`;
        })
        .join(",")
    );
    const csv = `\uFEFF${[header, ...body].join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${reportKey}-${businessId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <Link
                href={businessId != null ? buildBusinessPath(businessId, "reports") : "#"}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                گزارش‌ها
              </Link>
              <h1 className="text-lg font-bold text-slate-900">{title}</h1>
            </div>
            <p className="text-xs text-slate-500">{description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              خروجی CSV
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>
          </div>
        </div>

        {summaryCards.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {summaryCards.map((card, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
                <div className="text-[11px] font-medium text-slate-500">{card.label}</div>
                <div className="mt-1 text-base font-bold tabular-nums text-slate-900">
                  {typeof card.value === "number" ? card.value.toLocaleString("en-US") : card.value}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="جستجو در نتایج..."
                className="w-full rounded-lg border border-slate-200 py-1.5 pr-8 pl-3 text-xs outline-none focus:border-blue-400"
              />
            </div>

            {showDateFilter && (
              <>
                <div className="w-44">
                  <JalaliDatePicker
                    value={fromDate}
                    onChange={(v) => {
                      setFromDate(v);
                      setPage(1);
                    }}
                    placeholder="از تاریخ (مثال: 1405/01/01)"
                  />
                </div>
                <div className="w-44">
                  <JalaliDatePicker
                    value={toDate}
                    onChange={(v) => {
                      setToDate(v);
                      setPage(1);
                    }}
                    placeholder="تا تاریخ (مثال: 1405/12/29)"
                  />
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setColumnSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Columns3 className="h-3.5 w-3.5 text-slate-500" />
              تنظیمات ستون‌ها
            </button>

            <button
              type="button"
              onClick={() => setAutoFitKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              متعادل‌سازی ستون‌ها
            </button>
          </div>
          {filterSlot ? <div className="mt-3 border-t border-slate-100 pt-3">{filterSlot}</div> : null}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <DataTable<Record<string, unknown>>
          columns={tableColumns}
          data={filteredRows}
          rowKey={(row, idx) => String(row.id ?? row.code ?? idx)}
          loading={loading}
          autoFitKey={autoFitKey}
          emptyMessage="داده‌ای برای نمایش یافت نشد."
          page={page}
          pageSize={pageSize}
          pageSizeOptions={[10, 25, 50, 75, 100, 500, 1000]}
          total={filteredRows.length}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />

        {columnSettingsOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
            onClick={() => setColumnSettingsOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Columns3 className="h-4 w-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900">تنظیمات ستون‌های گزارش</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setColumnSettingsOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                {effectiveColumns.map((col) => {
                  const hasData = rows.some((r) => {
                    const v = getRowValue(r, col.key, col.fallbackKeys);
                    return v !== null && v !== undefined && String(v).trim() !== "";
                  });
                  const visible = !hiddenColumns.includes(col.key);
                  return (
                    <label
                      key={col.key}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={() => toggleColumn(col.key)}
                          className="h-3.5 w-3.5 rounded border-slate-300"
                        />
                        <span className="font-medium text-slate-700">{col.label}</span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          hasData ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {hasData ? "دارای داده" : "بدون داده"}
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={resetColumns}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  نمایش همه
                </button>
                <button
                  type="button"
                  onClick={() => setColumnSettingsOpen(false)}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  بستن
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
