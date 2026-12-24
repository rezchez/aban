"use client";

import { Fragment } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { buildBusinessPath } from "@/lib/business-route";
import { isoToJalali } from "@/lib/jalali";
import {
  type GeneralLedgerGroup,
  type GeneralLedgerRow,
  type GeneralLedgerSummary,
  REVIEW_LEVEL_OPTIONS,
  type ReviewLevel,
  type TableDensity,
  balanceNatureLabel,
  formatLedgerNumber,
  natureBadgeClasses,
} from "@/components/reports/general-ledger/types";

interface GeneralLedgerSummaryGridProps {
  businessId: number;
  groups: GeneralLedgerGroup[];
  summary: GeneralLedgerSummary | null;
  reviewLevel: ReviewLevel;
  onReviewLevelChange: (level: ReviewLevel) => void;
  expandedKeys: Set<string>;
  groupRowsMap: Record<string, GeneralLedgerRow[]>;
  groupLoadingMap: Record<string, boolean>;
  onToggleGroup: (grp: GeneralLedgerGroup) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onFocusAccount: (grp: GeneralLedgerGroup) => void;
  decimalPlaces: number;
  baseCurrencyUnit: string;
  density: TableDensity;
  showRunningBalance: boolean;
  loading: boolean;
}

function formatDateCell(val?: string | null): string {
  if (!val) return "—";
  if (/^1[34]\d{2}\//.test(val)) return val.split(" ")[0];
  return isoToJalali(val) || val;
}

function groupKeyOf(grp: GeneralLedgerGroup): string {
  return `${grp.account_level || "general"}:${grp.account_id || grp.general_account_id}:${grp.account_code || ""}`;
}

export function GeneralLedgerSummaryGrid({
  businessId,
  groups,
  summary,
  reviewLevel,
  onReviewLevelChange,
  expandedKeys,
  groupRowsMap,
  groupLoadingMap,
  onToggleGroup,
  onExpandAll,
  onCollapseAll,
  onFocusAccount,
  decimalPlaces,
  baseCurrencyUnit,
  density,
  showRunningBalance,
  loading,
}: GeneralLedgerSummaryGridProps) {
  const cellPad = density === "compact" ? "px-2 py-1.5" : "px-2.5 py-2.5";
  const isFiltered = Boolean(summary?.is_filtered_view);
  const activeLevelLabel =
    REVIEW_LEVEL_OPTIONS.find((opt) => opt.key === reviewLevel)?.label || "کل";

  const totals = groups.reduce(
    (acc, g) => ({
      openDr: acc.openDr + (Number(g.opening_debit) || 0),
      openCr: acc.openCr + (Number(g.opening_credit) || 0),
      perDr: acc.perDr + (Number(g.total_debit) || 0),
      perCr: acc.perCr + (Number(g.total_credit) || 0),
      closeDr: acc.closeDr + (Number(g.closing_debit) || 0),
      closeCr: acc.closeCr + (Number(g.closing_credit) || 0),
    }),
    { openDr: 0, openCr: 0, perDr: 0, perCr: 0, closeDr: 0, closeCr: 0 }
  );

  return (
    <div className="flex flex-col">
      {/* نوار انتخاب سطح مرور حساب‌ها (الهام ۱۰۰٪ از راهکاران ابری و سپیدار) */}
      <div className="gl-no-print flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <span className="ml-1 text-[11px] font-semibold text-muted-foreground">
            سطح مرور:
          </span>
          {REVIEW_LEVEL_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => onReviewLevelChange(opt.key)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                reviewLevel === opt.key
                  ? "bg-card text-primary shadow-sm ring-1 ring-border"
                  : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={onExpandAll}
            disabled={groups.length === 0}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 font-medium text-foreground transition hover:bg-muted disabled:opacity-40"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" />
            <span>باز کردن همه</span>
          </button>
          <button
            type="button"
            onClick={onCollapseAll}
            disabled={expandedKeys.size === 0}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 font-medium text-foreground transition hover:bg-muted disabled:opacity-40"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" />
            <span>بستن همه</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <span>در حال بارگذاری مرور حساب‌ها...</span>
        </div>
      ) : groups.length === 0 ? (
        <div className="px-6 py-14 text-center text-sm text-muted-foreground">
          حسابی با فیلترهای انتخاب‌شده یافت نشد.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="جدول مرور حساب‌های دفتر کل"
          className="gl-print-table-wrapper max-h-[68vh] overflow-auto focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <table className="w-full min-w-[1060px] border-separate border-spacing-0 text-right text-xs">
            <caption className="sr-only">
              مرور حساب‌ها در سطح {activeLevelLabel} به تفکیک اول دوره، گردش طی دوره و مانده پایان دوره
            </caption>
            <thead className="sticky top-0 z-10 bg-muted text-foreground shadow-sm">
              <tr>
                <th scope="col" className="w-9 border-b-2 border-l border-border px-1.5 py-2.5 text-center font-bold">
                  +
                </th>
                <th scope="col" className="w-24 border-b-2 border-l border-border px-2 py-2.5 text-center font-bold">
                  کد {activeLevelLabel}
                </th>
                <th scope="col" className="min-w-[190px] border-b-2 border-l border-border px-2.5 py-2.5 font-bold">
                  عنوان {activeLevelLabel}
                </th>
                <th scope="col" className="min-w-[125px] border-b-2 border-l border-border px-2.5 py-2.5 text-left font-bold">
                  اول دوره بد
                </th>
                <th scope="col" className="min-w-[125px] border-b-2 border-l border-border px-2.5 py-2.5 text-left font-bold">
                  اول دوره بس
                </th>
                <th scope="col" className="min-w-[130px] border-b-2 border-l border-border px-2.5 py-2.5 text-left font-bold text-emerald-700 dark:text-emerald-300">
                  گردش بدهکار
                </th>
                <th scope="col" className="min-w-[130px] border-b-2 border-l border-border px-2.5 py-2.5 text-left font-bold text-rose-700 dark:text-rose-300">
                  گردش بستانکار
                </th>
                <th scope="col" className="min-w-[130px] border-b-2 border-l border-border px-2.5 py-2.5 text-left font-bold">
                  مانده بد
                </th>
                <th scope="col" className="min-w-[130px] border-b-2 border-l border-border px-2.5 py-2.5 text-left font-bold">
                  مانده بس
                </th>
                <th scope="col" className="w-24 border-b-2 border-l border-border px-2 py-2.5 text-center font-bold">
                  وضعیت
                </th>
                <th scope="col" className="gl-no-print w-24 border-b-2 border-border px-2 py-2.5 text-center font-bold">
                  عملیات
                </th>
              </tr>
            </thead>
            <tbody>
              {groups.map((grp, idx) => {
                const gk = groupKeyOf(grp);
                const isExpanded = expandedKeys.has(gk);
                const isLoadingRows = Boolean(groupLoadingMap[gk]);
                const nestedRows = groupRowsMap[gk] ?? grp.items ?? [];
                const code = grp.account_code || grp.general_account_code || "—";
                const name = grp.account_name || grp.general_account_name || "بدون عنوان";
                const opBal = Number(grp.opening_balance) || 0;
                const clBal = Number(grp.closing_balance) || 0;

                return (
                  <Fragment key={gk}>
                    <tr
                      onDoubleClick={() => onFocusAccount(grp)}
                      className={`transition hover:bg-primary/5 ${
                        idx % 2 === 1 ? "bg-muted/30" : "bg-card"
                      } ${isExpanded ? "bg-primary/10" : ""}`}
                    >
                      <td className={`border-b border-l border-border text-center ${cellPad}`}>
                        <button
                          type="button"
                          onClick={() => onToggleGroup(grp)}
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? `بستن ${name}` : `باز کردن ${name}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-border bg-background text-foreground hover:border-primary hover:text-primary"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronLeft className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </td>
                      <td className={`whitespace-nowrap border-b border-l border-border text-center font-semibold tabular-nums text-primary ${cellPad}`} dir="ltr">
                        {code}
                      </td>
                      <td className={`border-b border-l border-border font-semibold text-foreground ${cellPad}`}>
                        <div className="flex items-center gap-1.5">
                          <span className="truncate" title={name}>
                            {name}
                          </span>
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {grp.row_count}
                          </span>
                        </div>
                      </td>
                      <td className={`whitespace-nowrap border-b border-l border-border text-left tabular-nums text-foreground ${cellPad}`} dir="ltr">
                        {(Number(grp.opening_debit) || 0) > 0
                          ? formatLedgerNumber(grp.opening_debit, decimalPlaces)
                          : "—"}
                      </td>
                      <td className={`whitespace-nowrap border-b border-l border-border text-left tabular-nums text-foreground ${cellPad}`} dir="ltr">
                        {(Number(grp.opening_credit) || 0) > 0
                          ? formatLedgerNumber(grp.opening_credit, decimalPlaces)
                          : "—"}
                      </td>
                      <td className={`whitespace-nowrap border-b border-l border-border text-left font-medium tabular-nums text-emerald-700 dark:text-emerald-300 ${cellPad}`} dir="ltr">
                        {(Number(grp.total_debit) || 0) > 0
                          ? formatLedgerNumber(grp.total_debit, decimalPlaces)
                          : "—"}
                      </td>
                      <td className={`whitespace-nowrap border-b border-l border-border text-left font-medium tabular-nums text-rose-700 dark:text-rose-300 ${cellPad}`} dir="ltr">
                        {(Number(grp.total_credit) || 0) > 0
                          ? formatLedgerNumber(grp.total_credit, decimalPlaces)
                          : "—"}
                      </td>
                      <td className={`whitespace-nowrap border-b border-l border-border text-left font-bold tabular-nums text-foreground ${cellPad}`} dir="ltr">
                        {!isFiltered && (Number(grp.closing_debit) || 0) > 0
                          ? formatLedgerNumber(grp.closing_debit, decimalPlaces)
                          : "—"}
                      </td>
                      <td className={`whitespace-nowrap border-b border-l border-border text-left font-bold tabular-nums text-foreground ${cellPad}`} dir="ltr">
                        {!isFiltered && (Number(grp.closing_credit) || 0) > 0
                          ? formatLedgerNumber(grp.closing_credit, decimalPlaces)
                          : "—"}
                      </td>
                      <td className={`border-b border-l border-border text-center ${cellPad}`}>
                        {grp.abnormal_balance ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300"
                            title="مانده پایان دوره خلاف ماهیت استاندارد حساب است"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            خلاف ماهیت
                          </span>
                        ) : grp.had_intra_period_abnormal ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                            title="در مقطعی از دوره، مانده خلاف ماهیت شده است"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            طی دوره
                          </span>
                        ) : (
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${natureBadgeClasses(grp.closing_balance_type)}`}
                          >
                            {isFiltered ? "فیلتر" : balanceNatureLabel(grp.closing_balance_type, clBal)}
                          </span>
                        )}
                      </td>
                      <td className={`gl-no-print border-b border-border text-center ${cellPad}`}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onFocusAccount(grp);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2 py-1 text-[10.5px] font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground"
                          title="باز کردن کاردکس کامل این حساب"
                        >
                          <span>دفتر</span>
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>

                    {/* ریز گردش بازشده داخل سطر (Lazy Load) */}
                    {isExpanded && (
                      <tr className="bg-muted/20">
                        <td colSpan={11} className="border-b-2 border-primary/20 p-2.5">
                          {isLoadingRows ? (
                            <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                              <Loader2 className="h-4 w-4 animate-spin text-primary" />
                              <span>در حال دریافت ریز گردش حساب {name}...</span>
                            </div>
                          ) : (
                            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-inner">
                              <table className="w-full min-w-[820px] border-collapse text-right text-[11px]">
                                <thead>
                                  <tr className="border-b border-border bg-muted/70 text-foreground">
                                    <th className="w-10 border-l border-border px-2 py-1.5 text-center font-bold">ردیف</th>
                                    <th className="w-24 border-l border-border px-2 py-1.5 text-center font-bold">تاریخ</th>
                                    <th className="w-20 border-l border-border px-2 py-1.5 text-center font-bold">ش.سند</th>
                                    <th className="w-24 border-l border-border px-2 py-1.5 font-bold">نوع سند</th>
                                    <th className="min-w-[140px] border-l border-border px-2 py-1.5 font-bold">معین / تفصیلی</th>
                                    <th className="border-l border-border px-2 py-1.5 font-bold">شرح</th>
                                    <th className="min-w-[120px] border-l border-border px-2 py-1.5 text-left font-bold">بدهکار</th>
                                    <th className="min-w-[120px] border-l border-border px-2 py-1.5 text-left font-bold">بستانکار</th>
                                    {showRunningBalance && (
                                      <>
                                        <th className="w-14 border-l border-border px-1.5 py-1.5 text-center font-bold">تشخیص</th>
                                        <th className="min-w-[125px] px-2 py-1.5 text-left font-bold">مانده</th>
                                      </>
                                    )}
                                  </tr>
                                </thead>
                                <tbody>
                                  {!isFiltered && (
                                    <tr className="border-b border-border bg-indigo-500/10 font-semibold text-foreground">
                                      <td className="border-l border-border px-2 py-1.5 text-center text-muted-foreground">—</td>
                                      <td colSpan={5} className="border-l border-border px-2 py-1.5">
                                        مانده منقول از قبل (ابتدای دوره)
                                      </td>
                                      <td className="border-l border-border px-2 py-1.5 text-left text-muted-foreground">—</td>
                                      <td className="border-l border-border px-2 py-1.5 text-left text-muted-foreground">—</td>
                                      {showRunningBalance && (
                                        <>
                                          <td className="border-l border-border px-1.5 py-1.5 text-center">
                                            <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(grp.opening_balance_type)}`}>
                                              {balanceNatureLabel(grp.opening_balance_type, opBal)}
                                            </span>
                                          </td>
                                          <td className="whitespace-nowrap px-2 py-1.5 text-left tabular-nums" dir="ltr">
                                            {formatLedgerNumber(Math.abs(opBal), decimalPlaces)}
                                          </td>
                                        </>
                                      )}
                                    </tr>
                                  )}

                                  {nestedRows.length === 0 ? (
                                    <tr>
                                      <td
                                        colSpan={showRunningBalance ? 10 : 8}
                                        className="px-4 py-5 text-center text-muted-foreground"
                                      >
                                        گردشی در این بازه ثبت نشده است.
                                      </td>
                                    </tr>
                                  ) : (
                                    nestedRows.map((row, rIdx) => {
                                      const debit = Number(row.debit ?? row.debit_amount) || 0;
                                      const credit = Number(row.credit ?? row.credit_amount) || 0;
                                      const bal = row.balance !== null && row.balance !== undefined ? Number(row.balance) : null;
                                      const docLink = row.document_id
                                        ? `${buildBusinessPath(businessId, "documents")}?docId=${row.document_id}`
                                        : null;
                                      const subLabel = [row.subsidiary_account_code, row.subsidiary_account_name]
                                        .filter(Boolean)
                                        .join(" - ");
                                      const ftLabel = row.floating_tafsil_name || row.counterpart_name || "";

                                      return (
                                        <tr
                                          key={`${row.line_id ?? row.document_id ?? rIdx}-${rIdx}`}
                                          className={`border-b border-border/60 transition hover:bg-primary/5 ${
                                            rIdx % 2 === 1 ? "bg-muted/20" : "bg-card"
                                          }`}
                                        >
                                          <td className="border-l border-border/60 px-2 py-1.5 text-center tabular-nums text-muted-foreground">
                                            {rIdx + 1}
                                          </td>
                                          <td className="whitespace-nowrap border-l border-border/60 px-2 py-1.5 text-center tabular-nums" dir="ltr">
                                            {formatDateCell(row.document_date)}
                                          </td>
                                          <td className="whitespace-nowrap border-l border-border/60 px-2 py-1.5 text-center">
                                            {docLink ? (
                                              <Link
                                                href={docLink}
                                                className="font-semibold tabular-nums text-primary hover:underline"
                                              >
                                                {row.document_code || row.document_id}
                                              </Link>
                                            ) : (
                                              <span className="tabular-nums">{row.document_code || "—"}</span>
                                            )}
                                          </td>
                                          <td className="whitespace-nowrap border-l border-border/60 px-2 py-1.5 text-muted-foreground">
                                            {row.document_type_name || "—"}
                                          </td>
                                          <td className="border-l border-border/60 px-2 py-1.5">
                                            <div className="truncate font-medium text-foreground" title={subLabel}>
                                              {subLabel || row.account_name || "—"}
                                            </div>
                                            {ftLabel && (
                                              <div className="truncate text-[10px] text-muted-foreground" title={ftLabel}>
                                                {ftLabel}
                                              </div>
                                            )}
                                          </td>
                                          <td className="border-l border-border/60 px-2 py-1.5 text-foreground">
                                            <div className="line-clamp-2" title={row.description || ""}>
                                              {row.description || "—"}
                                            </div>
                                          </td>
                                          <td className="whitespace-nowrap border-l border-border/60 px-2 py-1.5 text-left font-medium tabular-nums text-emerald-700 dark:text-emerald-300" dir="ltr">
                                            {debit > 0 ? formatLedgerNumber(debit, decimalPlaces) : "—"}
                                          </td>
                                          <td className="whitespace-nowrap border-l border-border/60 px-2 py-1.5 text-left font-medium tabular-nums text-rose-700 dark:text-rose-300" dir="ltr">
                                            {credit > 0 ? formatLedgerNumber(credit, decimalPlaces) : "—"}
                                          </td>
                                          {showRunningBalance && (
                                            <>
                                              <td className="border-l border-border/60 px-1.5 py-1.5 text-center">
                                                <span className={`rounded px-1 text-[9.5px] font-bold ${natureBadgeClasses(row.balance_type)}`}>
                                                  {balanceNatureLabel(row.balance_type, bal ?? undefined)}
                                                </span>
                                              </td>
                                              <td className="whitespace-nowrap px-2 py-1.5 text-left font-semibold tabular-nums text-foreground" dir="ltr">
                                                <span className="inline-flex items-center gap-1">
                                                  {row.is_abnormal_at_row && (
                                                    <AlertTriangle className="h-3 w-3 text-amber-500" />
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
                                <tfoot>
                                  <tr className="border-t-2 border-border bg-muted font-bold text-foreground">
                                    <td colSpan={6} className="border-l border-border px-2.5 py-1.5 text-left">
                                      جمع گردش و مانده پایان دوره حساب ({baseCurrencyUnit}):
                                    </td>
                                    <td className="whitespace-nowrap border-l border-border px-2 py-1.5 text-left tabular-nums text-emerald-700 dark:text-emerald-300" dir="ltr">
                                      {formatLedgerNumber(grp.total_debit, decimalPlaces)}
                                    </td>
                                    <td className="whitespace-nowrap border-l border-border px-2 py-1.5 text-left tabular-nums text-rose-700 dark:text-rose-300" dir="ltr">
                                      {formatLedgerNumber(grp.total_credit, decimalPlaces)}
                                    </td>
                                    {showRunningBalance && (
                                      <>
                                        <td className="border-l border-border px-1.5 py-1.5 text-center">
                                          <span className={`rounded px-1 text-[9.5px] font-bold ${natureBadgeClasses(grp.closing_balance_type)}`}>
                                            {isFiltered ? "—" : balanceNatureLabel(grp.closing_balance_type, clBal)}
                                          </span>
                                        </td>
                                        <td className="whitespace-nowrap px-2 py-1.5 text-left tabular-nums" dir="ltr">
                                          {isFiltered ? "—" : formatLedgerNumber(Math.abs(clBal), decimalPlaces)}
                                        </td>
                                      </>
                                    )}
                                  </tr>
                                </tfoot>
                              </table>
                              {grp.row_count > nestedRows.length && (
                                <div className="flex items-center justify-between border-t border-border bg-muted/40 px-3 py-1.5 text-[11px] text-muted-foreground">
                                  <span>
                                    نمایش {nestedRows.length} از {grp.row_count} گردش این حساب
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onFocusAccount(grp)}
                                    className="font-semibold text-primary hover:underline"
                                  >
                                    مشاهده تمام گردش‌ها در دفتر حساب ←
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-secondary font-bold text-foreground">
                <td colSpan={3} className="border-t-2 border-l border-border px-3 py-2.5 text-left">
                  جمع صفحه مرور حساب‌ها ({baseCurrencyUnit}):
                </td>
                <td className="whitespace-nowrap border-t-2 border-l border-border px-2.5 py-2.5 text-left tabular-nums" dir="ltr">
                  {formatLedgerNumber(totals.openDr, decimalPlaces)}
                </td>
                <td className="whitespace-nowrap border-t-2 border-l border-border px-2.5 py-2.5 text-left tabular-nums" dir="ltr">
                  {formatLedgerNumber(totals.openCr, decimalPlaces)}
                </td>
                <td className="whitespace-nowrap border-t-2 border-l border-border px-2.5 py-2.5 text-left tabular-nums text-emerald-700 dark:text-emerald-300" dir="ltr">
                  {formatLedgerNumber(totals.perDr, decimalPlaces)}
                </td>
                <td className="whitespace-nowrap border-t-2 border-l border-border px-2.5 py-2.5 text-left tabular-nums text-rose-700 dark:text-rose-300" dir="ltr">
                  {formatLedgerNumber(totals.perCr, decimalPlaces)}
                </td>
                <td className="whitespace-nowrap border-t-2 border-l border-border px-2.5 py-2.5 text-left tabular-nums" dir="ltr">
                  {isFiltered ? "—" : formatLedgerNumber(totals.closeDr, decimalPlaces)}
                </td>
                <td className="whitespace-nowrap border-t-2 border-l border-border px-2.5 py-2.5 text-left tabular-nums" dir="ltr">
                  {isFiltered ? "—" : formatLedgerNumber(totals.closeCr, decimalPlaces)}
                </td>
                <td colSpan={2} className="border-t-2 border-border px-2 py-2.5 text-center text-[10.5px] text-muted-foreground">
                  {groups.length} حساب
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
