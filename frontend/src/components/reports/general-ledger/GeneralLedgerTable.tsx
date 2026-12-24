"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Info,
  Loader2,
} from "lucide-react";
import { buildBusinessPath } from "@/lib/business-route";
import { isoToJalali } from "@/lib/jalali";
import {
  type ColumnVisibility,
  type ElectronicMode,
  type ElectronicPreviewData,
  type GeneralLedgerPageSummary,
  type GeneralLedgerRow,
  type GeneralLedgerSummary,
  type TableDensity,
  type ViewMode,
  balanceNatureLabel,
  floatingTafsilTypeLabel,
  formatLedgerNumber,
  natureBadgeClasses,
} from "@/components/reports/general-ledger/types";

interface GeneralLedgerTableProps {
  businessId: number;
  viewMode: ViewMode;
  rows: GeneralLedgerRow[];
  summary: GeneralLedgerSummary | null;
  pageSummary: GeneralLedgerPageSummary | null;
  loading: boolean;
  page: number;
  pageSize: number;
  decimalPlaces: number;
  baseCurrencyUnit: string;
  density: TableDensity;
  columns: ColumnVisibility;
  showRunningBalance: boolean;
  hideOpeningRow: boolean;
  hideZeroOpeningRow: boolean;
  isSingleAccountView: boolean;
  sortBy: string;
  sortDesc: boolean;
  onSortChange: (field: string) => void;
  // Electronic preview
  electronicMode: ElectronicMode;
  onElectronicModeChange: (mode: ElectronicMode) => void;
  electronicPreview: ElectronicPreviewData | null;
  electronicPreviewLoading: boolean;
  onExportElectronic: () => void;
  exportingElectronic: boolean;
}

function formatDateCell(val?: string | null): string {
  if (!val) return "—";
  if (/^1[34]\d{2}\//.test(val)) return val.split(" ")[0];
  return isoToJalali(val) || val;
}

export function GeneralLedgerTable({
  businessId,
  viewMode,
  rows,
  summary,
  pageSummary,
  loading,
  page,
  pageSize,
  decimalPlaces,
  baseCurrencyUnit,
  density,
  columns,
  showRunningBalance,
  hideOpeningRow,
  hideZeroOpeningRow,
  isSingleAccountView,
  sortBy,
  sortDesc,
  onSortChange,
  electronicMode,
  onElectronicModeChange,
  electronicPreview,
  electronicPreviewLoading,
  onExportElectronic,
  exportingElectronic,
}: GeneralLedgerTableProps) {
  const cellPad = density === "compact" ? "px-2 py-1.5" : "px-2.5 py-2.5";

  // =========================================================================
  // ۱) تب دفتر کل الکترونیکی (۹ ستون رسمی + پیش‌نمایش اعتبارسنجی قانونی)
  // =========================================================================
  if (viewMode === "electronic") {
    const previewRows = electronicPreview?.preview_rows ?? [];
    return (
      <div className="flex flex-col">
        {/* نوار تنظیم حالت و اعتبارسنجی */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-muted-foreground">حالت فایل مالیاتی:</span>
            <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
              <button
                type="button"
                onClick={() => onElectronicModeChange("detailed")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  electronicMode === "detailed"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                ریز سطر به سطر
              </button>
              <button
                type="button"
                onClick={() => onElectronicModeChange("daily_aggregated")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  electronicMode === "daily_aggregated"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                تجمیع روزانه حساب
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onExportElectronic}
            disabled={exportingElectronic || !electronicPreview?.ready_to_export}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {exportingElectronic ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>
              دریافت فایل ({electronicPreview?.recommended_format === "csv" ? "CSV" : "Excel"})
            </span>
          </button>
        </div>

        {electronicPreviewLoading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span>در حال اعتبارسنجی دفتر کل الکترونیکی...</span>
          </div>
        ) : electronicPreview ? (
          <>
            {/* وضعیت اعتبارسنجی */}
            <div className="space-y-2 border-b border-border p-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {electronicPreview.ready_to_export ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    آماده ارسال به سامانه دفاتر تجاری الکترونیکی
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    دارای خطا — قبل از دانلود برطرف کنید
                  </span>
                )}
                <span className="rounded-md bg-muted px-2 py-1 tabular-nums text-foreground">
                  تعداد سطر خروجی: {formatLedgerNumber(electronicPreview.row_count)}
                </span>
                <span className="rounded-md bg-muted px-2 py-1 tabular-nums text-foreground" dir="ltr">
                  بد: {formatLedgerNumber(electronicPreview.total_debit)}
                </span>
                <span className="rounded-md bg-muted px-2 py-1 tabular-nums text-foreground" dir="ltr">
                  بس: {formatLedgerNumber(electronicPreview.total_credit)}
                </span>
                {electronicPreview.non_rial_doc_count > 0 && (
                  <span className="rounded-md bg-indigo-500/10 px-2 py-1 text-indigo-700 dark:text-indigo-300">
                    {electronicPreview.non_rial_doc_count} سند ارزی (تبدیل به ریال)
                  </span>
                )}
              </div>

              {electronicPreview.errors.map((err, i) => (
                <div
                  key={`err-${i}`}
                  className="flex items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-rose-700 dark:text-rose-300"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{err}</span>
                </div>
              ))}
              {electronicPreview.warnings.map((w, i) => (
                <div
                  key={`warn-${i}`}
                  className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-amber-700 dark:text-amber-300"
                >
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>

            {/* جدول پیش‌نمایش ۹ ستونی */}
            <div
              tabIndex={0}
              role="region"
              aria-label="پیش‌نمایش ۹ ستونی دفتر کل الکترونیکی"
              className="max-h-[60vh] overflow-auto"
            >
              <table className="w-full min-w-[960px] border-separate border-spacing-0 text-right text-xs">
                <thead className="sticky top-0 z-10 bg-muted text-foreground shadow-sm">
                  <tr>
                    <th scope="col" className="border-b-2 border-l border-border px-2 py-2.5 text-center font-bold">کد کل</th>
                    <th scope="col" className="border-b-2 border-l border-border px-2.5 py-2.5 font-bold">عنوان حساب کل</th>
                    <th scope="col" className="border-b-2 border-l border-border px-2 py-2.5 text-center font-bold">کد معین</th>
                    <th scope="col" className="border-b-2 border-l border-border px-2.5 py-2.5 font-bold">عنوان حساب معین</th>
                    <th scope="col" className="border-b-2 border-l border-border px-2 py-2.5 text-center font-bold">کد تفصیلی</th>
                    <th scope="col" className="border-b-2 border-l border-border px-2.5 py-2.5 font-bold">عنوان تفصیلی</th>
                    <th scope="col" className="min-w-[130px] border-b-2 border-l border-border px-2.5 py-2.5 text-left font-bold">گردش بدهکار (ریال)</th>
                    <th scope="col" className="min-w-[130px] border-b-2 border-l border-border px-2.5 py-2.5 text-left font-bold">گردش بستانکار (ریال)</th>
                    <th scope="col" className="w-28 border-b-2 border-border px-2 py-2.5 text-center font-bold">تاریخ گردش</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-6 py-12 text-center text-muted-foreground">
                        ردیفی برای پیش‌نمایش وجود ندارد.
                      </td>
                    </tr>
                  ) : (
                    previewRows.map((row, idx) => (
                      <tr
                        key={idx}
                        className={`transition hover:bg-primary/5 ${
                          idx % 2 === 1 ? "bg-muted/25" : "bg-card"
                        }`}
                      >
                        <td className={`whitespace-nowrap border-b border-l border-border text-center tabular-nums ${cellPad}`} dir="ltr">{row.general_account_code || "—"}</td>
                        <td className={`border-b border-l border-border text-foreground ${cellPad}`}>{row.general_account_name || "—"}</td>
                        <td className={`whitespace-nowrap border-b border-l border-border text-center tabular-nums text-muted-foreground ${cellPad}`} dir="ltr">{row.subsidiary_account_code || "—"}</td>
                        <td className={`border-b border-l border-border text-foreground ${cellPad}`}>{row.subsidiary_account_name || "—"}</td>
                        <td className={`whitespace-nowrap border-b border-l border-border text-center tabular-nums text-muted-foreground ${cellPad}`} dir="ltr">{row.detail_account_code || "—"}</td>
                        <td className={`border-b border-l border-border text-foreground ${cellPad}`}>{row.detail_account_name || "—"}</td>
                        <td className={`whitespace-nowrap border-b border-l border-border text-left font-medium tabular-nums text-emerald-700 dark:text-emerald-300 ${cellPad}`} dir="ltr">
                          {row.debit ? formatLedgerNumber(row.debit, 0) : "—"}
                        </td>
                        <td className={`whitespace-nowrap border-b border-l border-border text-left font-medium tabular-nums text-rose-700 dark:text-rose-300 ${cellPad}`} dir="ltr">
                          {row.credit ? formatLedgerNumber(row.credit, 0) : "—"}
                        </td>
                        <td className={`whitespace-nowrap border-b border-border text-center tabular-nums ${cellPad}`} dir="ltr">{row.date || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {electronicPreview.row_count > previewRows.length && (
              <div className="border-t border-border bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
                در حال نمایش {previewRows.length} ردیف اول از مجموع {formatLedgerNumber(electronicPreview.row_count)} ردیف فایل نهایی.
              </div>
            )}
          </>
        ) : (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            برای بررسی آماده‌بودن دفتر کل الکترونیکی، گزارش را اجرا کنید.
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // ۲) تب دفتر کل استاندارد (ریز گردش / کاردکس کامل حساب)
  // =========================================================================
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <span>در حال بارگذاری گردش دفتر کل...</span>
      </div>
    );
  }

  const isFiltered = Boolean(summary?.is_filtered_view);
  const effectiveRunning = showRunningBalance && !isFiltered;
  const openingBal = Number(pageSummary?.brought_forward_balance ?? summary?.opening_balance ?? 0);
  const openingType = pageSummary?.brought_forward_balance_type ?? summary?.opening_balance_type;
  const pageDebit = Number(pageSummary?.page_debit) || 0;
  const pageCredit = Number(pageSummary?.page_credit) || 0;
  const carriedBal = Number(pageSummary?.carried_forward_balance ?? summary?.closing_balance ?? 0);
  const carriedType = pageSummary?.carried_forward_balance_type ?? summary?.closing_balance_type;

  const shouldShowOpeningRow =
    effectiveRunning &&
    isSingleAccountView &&
    !hideOpeningRow &&
    !(page === 1 && hideZeroOpeningRow && Math.abs(openingBal) < 0.0001);

  const labelColSpan =
    (columns.rowNumber ? 1 : 0) +
    1 + // date
    1 + // doc code
    (columns.referenceCode ? 1 : 0) +
    (columns.documentType ? 1 : 0) +
    (columns.accountHierarchy ? 1 : 0) +
    (columns.floatingTafsil ? 1 : 0) +
    (columns.tafsil23 ? 1 : 0) +
    (columns.description ? 1 : 0);

  const totalColSpan = labelColSpan + 2 + (effectiveRunning ? 2 : 0);

  const renderSortHeader = ({ field, label, className = "" }: { field: string; label: string; className?: string }) => {
    const active = sortBy === field;
    return (
      <th
        scope="col"
        aria-sort={active ? (sortDesc ? "descending" : "ascending") : undefined}
        className={`border-b-2 border-l border-border p-0 ${className}`}
      >
        <button
          type="button"
          onClick={() => onSortChange(field)}
          aria-description="قابل مرتب‌سازی"
          className="flex h-full w-full items-center justify-center gap-1 px-2 py-2.5 text-xs font-bold text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          <span>{label}</span>
          {active ? (
            sortDesc ? (
              <ArrowDown className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <ArrowUp className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
            )
          ) : (
            <ArrowUpDown className="h-3 w-3 shrink-0 opacity-35" aria-hidden="true" />
          )}
        </button>
      </th>
    );
  };

  return (
    <div className="flex flex-col">
      {isFiltered && (
        <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            <strong>نمای فیلترشده:</strong> به دلیل فعال بودن فیلتر جستجو، نوع سند، بازه شماره سند یا مبلغ، ستون مانده لحظه‌ای برای جلوگیری از نمایش مانده اشتباه مخفی شده و جمع‌های زیر مربوط به نتایج یافت‌شده است.
          </span>
        </div>
      )}

      {!isFiltered && sortBy !== "document_date" && (
        <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-4 py-1.5 text-[11px] text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            ترتیب نمایش بر اساس ستون دیگری غیر از تاریخ است؛ مقدار مانده لحظه‌ای هر سطر بر اساس ترتیب زمانی اصلی محاسبه شده است.
          </span>
        </div>
      )}

      <div
        tabIndex={0}
        role="region"
        aria-label="جدول کاردکس دفتر کل"
        className="gl-print-table-wrapper max-h-[68vh] overflow-auto focus:outline-none focus:ring-2 focus:ring-primary/30"
      >
        <table className="w-full min-w-[960px] border-separate border-spacing-0 text-right text-xs">
          <caption className="sr-only">
            ریز گردش و مانده حساب‌های دفتر کل
          </caption>
          <thead className="sticky top-0 z-10 bg-muted text-foreground shadow-sm">
            <tr>
              {columns.rowNumber && (
                <th scope="col" className="w-11 border-b-2 border-l border-border px-2 py-2.5 text-center font-bold">
                  ردیف
                </th>
              )}
              {renderSortHeader({ field: "document_date", label: "تاریخ", className: "w-24 whitespace-nowrap" })}
              {renderSortHeader({ field: "document_code", label: "شماره سند", className: "w-24 whitespace-nowrap" })}
              {columns.referenceCode && (
                <th scope="col" className="w-20 whitespace-nowrap border-b-2 border-l border-border px-2 py-2.5 text-center font-bold">
                  عطف
                </th>
              )}
              {columns.documentType && (
                renderSortHeader({ field: "document_type_name", label: "نوع سند", className: "w-28 whitespace-nowrap" })
              )}
              {columns.accountHierarchy && (
                renderSortHeader({ field: "account_code", label: "کل / معین / تفصیلی", className: "min-w-[175px]" })
              )}
              {columns.floatingTafsil && (
                renderSortHeader({ field: "counterpart_name", label: "تفصیلی / طرف حساب", className: "min-w-[140px]" })
              )}
              {columns.tafsil23 && (
                <th scope="col" className="min-w-[125px] border-b-2 border-l border-border px-2 py-2.5 font-bold">
                  تفصیلی ۲ / ۳
                </th>
              )}
              {columns.description && (
                <th scope="col" className="min-w-[200px] border-b-2 border-l border-border px-2.5 py-2.5 font-bold">
                  شرح
                </th>
              )}
              {renderSortHeader({ field: "debit", label: "بدهکار", className: "min-w-[135px] whitespace-nowrap" })}
              {renderSortHeader({ field: "credit", label: "بستانکار", className: "min-w-[135px] whitespace-nowrap" })}
              {effectiveRunning && (
                <>
                  <th scope="col" className="w-16 whitespace-nowrap border-b-2 border-l border-border px-1.5 py-2.5 text-center font-bold">
                    تشخیص
                  </th>
                  <th scope="col" className="min-w-[140px] whitespace-nowrap border-b-2 border-border px-2.5 py-2.5 text-left font-bold">
                    {isSingleAccountView ? "مانده" : "مانده حساب"}
                  </th>
                </>
              )}
            </tr>
          </thead>

          <tbody>
            {shouldShowOpeningRow && (
              <tr className="bg-indigo-500/10 font-semibold text-foreground">
                <td colSpan={labelColSpan} className={`border-b border-l border-border ${cellPad}`}>
                  {page === 1
                    ? "مانده منقول از قبل (ابتدای دوره)"
                    : "مانده منقول از صفحه قبل"}
                </td>
                <td className={`border-b border-l border-border text-left text-muted-foreground ${cellPad}`}>—</td>
                <td className={`border-b border-l border-border text-left text-muted-foreground ${cellPad}`}>—</td>
                <td className={`border-b border-l border-border text-center ${cellPad}`}>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${natureBadgeClasses(openingType)}`}>
                    {balanceNatureLabel(openingType, openingBal)}
                  </span>
                </td>
                <td className={`whitespace-nowrap border-b border-border text-left tabular-nums ${cellPad}`} dir="ltr">
                  {formatLedgerNumber(Math.abs(openingBal), decimalPlaces)}
                </td>
              </tr>
            )}

            {rows.length === 0 ? (
              <tr>
                <td colSpan={totalColSpan} className="px-6 py-14 text-center text-muted-foreground">
                  هیچ گردشی با فیلترهای انتخاب‌شده یافت نشد.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => {
                const debit = Number(row.debit ?? row.debit_amount) || 0;
                const credit = Number(row.credit ?? row.credit_amount) || 0;
                const balRaw = isSingleAccountView ? row.balance : (row.account_balance ?? row.balance);
                const balType = isSingleAccountView ? row.balance_type : (row.account_balance_type ?? row.balance_type);
                const bal = balRaw !== null && balRaw !== undefined ? Number(balRaw) : null;
                const docLink = row.document_id
                  ? `${buildBusinessPath(businessId, "documents")}?docId=${row.document_id}`
                  : null;
                const genLabel = [row.general_account_code, row.general_account_name]
                  .filter(Boolean)
                  .join(" - ");
                const subLabel = [row.subsidiary_account_code, row.subsidiary_account_name]
                  .filter(Boolean)
                  .join(" - ");
                const detLabel = [row.detail_account_code, row.detail_account_name]
                  .filter(Boolean)
                  .join(" - ");
                const ftName = row.floating_tafsil_name || row.counterpart_name || "";
                const ftType = floatingTafsilTypeLabel(row.floating_tafsil_type);
                const t23Parts = [
                  row.tafsil2_name ? `ت۲: ${row.tafsil2_code ? `${row.tafsil2_code} - ` : ""}${row.tafsil2_name}` : "",
                  row.tafsil3_name ? `ت۳: ${row.tafsil3_code ? `${row.tafsil3_code} - ` : ""}${row.tafsil3_name}` : "",
                ].filter(Boolean);

                return (
                  <tr
                    key={`${row.line_id ?? row.document_id ?? idx}-${idx}`}
                    className={`transition hover:bg-primary/5 ${
                      idx % 2 === 1 ? "bg-muted/25" : "bg-card"
                    }`}
                  >
                    {columns.rowNumber && (
                      <td className={`border-b border-l border-border text-center tabular-nums text-muted-foreground ${cellPad}`}>
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                    )}
                    <td className={`whitespace-nowrap border-b border-l border-border text-center tabular-nums text-foreground ${cellPad}`} dir="ltr">
                      {formatDateCell(row.document_date)}
                    </td>
                    <td className={`whitespace-nowrap border-b border-l border-border text-center ${cellPad}`}>
                      {docLink ? (
                        <Link
                          href={docLink}
                          className="font-semibold tabular-nums text-primary hover:underline"
                          title="مشاهده و ویرایش سند"
                        >
                          {row.document_code || row.document_id}
                        </Link>
                      ) : (
                        <span className="font-semibold tabular-nums text-foreground">
                          {row.document_code || "—"}
                        </span>
                      )}
                      {(row.aggregated_line_count || 1) > 1 && (
                        <span
                          className="mr-1 rounded bg-primary/10 px-1 py-0.5 text-[9.5px] font-bold text-primary"
                          title={`تجمیع ${row.aggregated_line_count} سطر در این سند`}
                        >
                          ×{row.aggregated_line_count}
                        </span>
                      )}
                    </td>
                    {columns.referenceCode && (
                      <td className={`whitespace-nowrap border-b border-l border-border text-center tabular-nums text-muted-foreground ${cellPad}`} dir="ltr">
                        {row.reference_code || row.document_code || "—"}
                      </td>
                    )}
                    {columns.documentType && (
                      <td className={`whitespace-nowrap border-b border-l border-border text-foreground ${cellPad}`}>
                        {row.document_type_name || "—"}
                      </td>
                    )}
                    {columns.accountHierarchy && (
                      <td className={`border-b border-l border-border ${cellPad}`}>
                        {!isSingleAccountView && genLabel && (
                          <div className="truncate text-[10px] font-semibold text-primary" title={genLabel}>
                            {genLabel}
                          </div>
                        )}
                        <div className="truncate font-medium text-foreground" title={subLabel || row.account_name || ""}>
                          {subLabel || `${row.account_code ? `${row.account_code} - ` : ""}${row.account_name || "—"}`}
                        </div>
                        {detLabel && (
                          <div className="truncate text-[10px] text-muted-foreground" title={detLabel}>
                            {detLabel}
                          </div>
                        )}
                      </td>
                    )}
                    {columns.floatingTafsil && (
                      <td className={`border-b border-l border-border ${cellPad}`}>
                        {ftName ? (
                          <div className="flex flex-col">
                            <span className="truncate text-foreground" title={ftName}>
                              {ftName}
                            </span>
                            {(ftType || row.check_number) && (
                              <span className="text-[10px] text-muted-foreground">
                                {[ftType, row.check_number ? `چک ${row.check_number}` : ""].filter(Boolean).join(" • ")}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    )}
                    {columns.tafsil23 && (
                      <td className={`border-b border-l border-border text-[10.5px] text-foreground ${cellPad}`}>
                        {t23Parts.length > 0 ? (
                          t23Parts.map((p, i) => (
                            <div key={i} className="truncate" title={p}>
                              {p}
                            </div>
                          ))
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    )}
                    {columns.description && (
                      <td className={`border-b border-l border-border text-foreground ${cellPad}`}>
                        <div className="line-clamp-2 max-w-[340px]" title={row.description || ""}>
                          {row.description || "—"}
                        </div>
                      </td>
                    )}
                    <td className={`whitespace-nowrap border-b border-l border-border text-left font-medium tabular-nums text-emerald-700 dark:text-emerald-300 ${cellPad}`} dir="ltr">
                      {debit > 0 ? formatLedgerNumber(debit, decimalPlaces) : "—"}
                    </td>
                    <td className={`whitespace-nowrap border-b border-l border-border text-left font-medium tabular-nums text-rose-700 dark:text-rose-300 ${cellPad}`} dir="ltr">
                      {credit > 0 ? formatLedgerNumber(credit, decimalPlaces) : "—"}
                    </td>
                    {effectiveRunning && (
                      <>
                        <td className={`border-b border-l border-border text-center ${cellPad}`}>
                          <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${natureBadgeClasses(balType)}`}>
                            {balanceNatureLabel(balType, bal ?? undefined)}
                          </span>
                        </td>
                        <td className={`whitespace-nowrap border-b border-border text-left font-semibold tabular-nums text-foreground ${cellPad}`} dir="ltr">
                          <span className="inline-flex items-center gap-1">
                            {row.is_abnormal_at_row && (
                              <span title="مانده حساب در این تاریخ خلاف ماهیت استاندارد شده است">
                                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                              </span>
                            )}
                            {bal !== null ? formatLedgerNumber(Math.abs(bal), decimalPlaces) : "—"}
                          </span>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>

          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-muted font-bold text-foreground">
                <td colSpan={labelColSpan} className={`border-t-2 border-l border-border text-left ${cellPad}`}>
                  {isSingleAccountView && effectiveRunning
                    ? `جمع صفحه جاری / منقول به صفحه بعد (${baseCurrencyUnit}):`
                    : `جمع صفحه جاری (${baseCurrencyUnit}):`}
                </td>
                <td className={`whitespace-nowrap border-t-2 border-l border-border text-left tabular-nums text-emerald-700 dark:text-emerald-300 ${cellPad}`} dir="ltr">
                  {formatLedgerNumber(pageDebit, decimalPlaces)}
                </td>
                <td className={`whitespace-nowrap border-t-2 border-l border-border text-left tabular-nums text-rose-700 dark:text-rose-300 ${cellPad}`} dir="ltr">
                  {formatLedgerNumber(pageCredit, decimalPlaces)}
                </td>
                {effectiveRunning && (
                  <>
                    <td className={`border-t-2 border-l border-border text-center ${cellPad}`}>
                      {isSingleAccountView && (
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${natureBadgeClasses(carriedType)}`}>
                          {balanceNatureLabel(carriedType, carriedBal)}
                        </span>
                      )}
                    </td>
                    <td className={`whitespace-nowrap border-t-2 border-border text-left tabular-nums ${cellPad}`} dir="ltr">
                      {isSingleAccountView
                        ? formatLedgerNumber(Math.abs(carriedBal), decimalPlaces)
                        : "—"}
                    </td>
                  </>
                )}
              </tr>
              {summary && (
                <tr className="bg-secondary font-bold text-foreground">
                  <td colSpan={labelColSpan} className={`border-t border-l border-border text-left ${cellPad}`}>
                    {isFiltered
                      ? `جمع کل نتایج فیلترشده (${baseCurrencyUnit}):`
                      : isSingleAccountView
                      ? `جمع کل دوره و مانده پایان دوره (${baseCurrencyUnit}):`
                      : `جمع کل گردش دوره (${baseCurrencyUnit}):`}
                  </td>
                  <td className={`whitespace-nowrap border-t border-l border-border text-left tabular-nums text-emerald-700 dark:text-emerald-300 ${cellPad}`} dir="ltr">
                    {formatLedgerNumber(summary.total_debit, decimalPlaces)}
                  </td>
                  <td className={`whitespace-nowrap border-t border-l border-border text-left tabular-nums text-rose-700 dark:text-rose-300 ${cellPad}`} dir="ltr">
                    {formatLedgerNumber(summary.total_credit, decimalPlaces)}
                  </td>
                  {effectiveRunning && (
                    <>
                      <td className={`border-t border-l border-border text-center ${cellPad}`}>
                        {isSingleAccountView && (
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${natureBadgeClasses(summary.closing_balance_type)}`}>
                            {balanceNatureLabel(
                              summary.closing_balance_type,
                              Number(summary.closing_balance) || 0
                            )}
                          </span>
                        )}
                      </td>
                      <td className={`whitespace-nowrap border-t border-border text-left tabular-nums text-primary ${cellPad}`} dir="ltr">
                        {isSingleAccountView
                          ? formatLedgerNumber(Math.abs(Number(summary.closing_balance) || 0), decimalPlaces)
                          : "—"}
                      </td>
                    </>
                  )}
                </tr>
              )}
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
