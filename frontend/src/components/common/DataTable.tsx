"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useTopBarSticky } from "@/lib/use-topbar-sticky";
import { Button } from "@/components/ui/button";

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 75, 100, 500, 1000] as const;

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  width?: number;
  minWidth?: number;
  sortable?: boolean;
  sortValue?: (row: T) => string | number | boolean | null | undefined;
  className?: string;
  headerClassName?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string | number;
  loading?: boolean;
  emptyMessage?: string;
  // Optional controlled pagination (if omitted, client-side pagination is used)
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  defaultPageSize?: number;
  pageSizeOptions?: readonly number[];
  autoFitKey?: number;
}

function DataTableInner<T>({
  columns,
  data,
  rowKey,
  loading = false,
  emptyMessage = "موردی یافت نشد.",
  page: controlledPage,
  pageSize: controlledPageSize,
  total: controlledTotal,
  onPageChange,
  onPageSizeChange,
  defaultPageSize = 25,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  autoFitKey,
}: DataTableProps<T>) {
  const topBarSticky = useTopBarSticky();
  const [internalPage, setInternalPage] = useState(1);
  const [internalPageSize, setInternalPageSize] = useState(defaultPageSize);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [colWidths, setColWidths] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const col of columns) {
      if (col.width) initial[col.key] = col.width;
    }
    return initial;
  });

  const [autoFit, setAutoFit] = useState(false);
  const headerTableRef = useRef<HTMLTableElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);

  const handleBodyScroll = () => {
    const body = bodyScrollRef.current;
    const headerTable = headerTableRef.current;
    if (!body || !headerTable) return;
    headerTable.style.transform = `translate3d(${-body.scrollLeft}px, 0, 0)`;
  };

  React.useEffect(() => {
    if (autoFitKey && autoFitKey > 0) {
      setColWidths({});
      setAutoFit(true);
    }
  }, [autoFitKey]);

  const resizingRef = useRef<{
    key: string;
    startX: number;
    startWidth: number;
    minWidth: number;
  } | null>(null);

  const isControlled = controlledPage !== undefined && onPageChange !== undefined;
  const page = isControlled ? controlledPage : internalPage;
  const pageSize = controlledPageSize ?? internalPageSize;
  const total = controlledTotal ?? data.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return data;
    const getVal = (row: T) => {
      if (col.sortValue) return col.sortValue(row);
      const rec = row as Record<string, unknown>;
      return rec?.[col.key] as string | number | boolean | null | undefined;
    };
    return [...data].sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      let cmp = 0;
      if (typeof va === "number" && typeof vb === "number") {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), "fa");
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [data, columns, sortKey, sortDir]);

  const visibleRows = useMemo(() => {
    if (isControlled) return sortedData;
    const start = (page - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, isControlled, page, pageSize]);

  const toggleSort = (col: DataTableColumn<T>) => {
    if (col.sortable === false) return;
    if (sortKey === col.key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(col.key);
      setSortDir("asc");
    }
  };

  const startResize = (
    e: React.PointerEvent<HTMLDivElement>,
    key: string,
    minWidth = 64
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setAutoFit(false);
    const th = e.currentTarget.parentElement;
    const startWidth = colWidths[key] ?? th?.getBoundingClientRect().width ?? 140;
    resizingRef.current = { key, startX: e.clientX, startWidth, minWidth };

    const onMove = (ev: PointerEvent) => {
      const cur = resizingRef.current;
      if (!cur) return;
      // In RTL, dragging left increases width
      const delta = cur.startX - ev.clientX;
      const nextWidth = Math.max(cur.minWidth, Math.round(cur.startWidth + delta));
      setColWidths((prev) => ({ ...prev, [cur.key]: nextWidth }));
    };

    const onUp = () => {
      resizingRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handlePageChange = (next: number) => {
    const clamped = Math.max(1, Math.min(totalPages, next));
    if (isControlled) {
      onPageChange?.(clamped);
    } else {
      setInternalPage(clamped);
    }
  };

  const handlePageSizeChange = (nextSize: number) => {
    if (onPageSizeChange) {
      onPageSizeChange(nextSize);
    } else {
      setInternalPageSize(nextSize);
      setInternalPage(1);
    }
  };

  const tableClassName = `w-full min-w-max sm:min-w-full ${
    autoFit ? "table-auto" : "table-fixed"
  } text-right text-sm`;

  const renderColGroup = () => (
    <colgroup>
      {columns.map((col) => {
        const w = colWidths[col.key] ?? col.width;
        const minW = col.minWidth ?? 110;
        return (
          <col
            key={col.key}
            style={
              w
                ? { width: `${w}px`, minWidth: `${w}px` }
                : { minWidth: `${minW}px` }
            }
          />
        );
      })}
    </colgroup>
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white">
      {/* Sticky Header synced with horizontal body scroll via GPU transform */}
      <div
        className={`sticky z-10 overflow-hidden rounded-t-2xl border-b border-slate-200 bg-slate-50/95 backdrop-blur ${
          topBarSticky ? "top-14 sm:top-16" : "top-0"
        }`}
      >
        <table ref={headerTableRef} className={`${tableClassName} will-change-transform`}>
          {renderColGroup()}
          <thead className="text-xs font-semibold text-slate-600">
            <tr>
              {columns.map((col) => {
                const isSortable = col.sortable !== false;
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    onClick={() => isSortable && toggleSort(col)}
                    className={`relative select-none px-3 py-3 ${
                      isSortable ? "cursor-pointer hover:bg-slate-100/80" : ""
                    } ${col.headerClassName ?? ""}`}
                  >
                    <div className="flex items-center gap-1 whitespace-nowrap md:truncate">
                      <span className="whitespace-nowrap md:truncate">{col.header}</span>
                      {isSortable &&
                        (isSorted ? (
                          sortDir === "asc" ? (
                            <ArrowUp className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-400" />
                        ))}
                    </div>
                    <div
                      onPointerDown={(e) => startResize(e, col.key, col.minWidth)}
                      onClick={(e) => e.stopPropagation()}
                      title="تغییر عرض ستون"
                      className="absolute inset-y-0 left-0 hidden w-1.5 cursor-col-resize hover:bg-indigo-400/60 md:block"
                    />
                  </th>
                );
              })}
            </tr>
          </thead>
        </table>
      </div>

      {/* Scrollable Body */}
      <div
        ref={bodyScrollRef}
        onScroll={handleBodyScroll}
        className="overflow-x-auto overscroll-x-contain"
      >
        <table className={tableClassName}>
          {renderColGroup()}
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  در حال بارگذاری...
                </td>
              </tr>
            ) : visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, idx) => (
                <tr key={rowKey(row, idx)} className="hover:bg-slate-50/70">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`truncate px-3 py-3 ${col.className ?? ""}`}
                    >
                      {col.render(row, idx)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>تعداد در صفحه:</span>
          <select
            value={pageSize}
            onChange={(e) => handlePageSizeChange(Number(e.target.value))}
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <span>
            نمایش {visibleRows.length} از {new Intl.NumberFormat("fa-IR").format(total)} رکورد
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {page > 1 && (
            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => handlePageChange(1)}
            >
              اولین صفحه
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1 || loading}
            onClick={() => handlePageChange(page - 1)}
          >
            قبلی
          </Button>
          <span>
            صفحه {new Intl.NumberFormat("fa-IR").format(page)} از{" "}
            {new Intl.NumberFormat("fa-IR").format(totalPages)}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages || loading}
            onClick={() => handlePageChange(page + 1)}
          >
            بعدی
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages || loading}
            onClick={() => handlePageChange(totalPages)}
          >
            آخرین صفحه
          </Button>
        </div>
      </div>
    </div>
  );
}

export const DataTable = React.memo(DataTableInner) as typeof DataTableInner;
