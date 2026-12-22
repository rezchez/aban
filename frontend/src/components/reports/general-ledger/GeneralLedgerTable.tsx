"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronLeft,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { buildBusinessPath } from "@/lib/business-route";
import { isoToJalali } from "@/lib/jalali";
import {
  GeneralLedgerGroup,
  GeneralLedgerPageSummary,
  GeneralLedgerRow,
  GeneralLedgerSummary,
  ViewMode,
  balanceNatureLabel,
  formatLedgerNumber,
} from "@/components/reports/general-ledger/types";

interface GeneralLedgerTableProps {
  businessId: number;
  viewMode: ViewMode;
  isSingleAccount: boolean;
  rows: GeneralLedgerRow[];
  groups: GeneralLedgerGroup[];
  summary: GeneralLedgerSummary | null;
  pageSummary: GeneralLedgerPageSummary | null;
  loading: boolean;
  page: number;
  pageSize: number;
  baseCurrencyUnit: string;
  onFocusAccount: (accountId: number, code: string, name: string) => void;
}

function natureBadgeClasses(btype?: string | null): string {
  if (btype === "debit") return "bg-emerald-50 text-emerald-700";
  if (btype === "credit") return "bg-rose-50 text-rose-700";
  return "bg-slate-100 text-slate-500";
}

function formatDateCell(val?: string | null): string {
  if (!val) return "-";
  // Backend may already return Jalali format YYYY/MM/DD
  if (/^1[34]\d{2}\//.test(val)) return val;
  return isoToJalali(val) || val;
}

export function GeneralLedgerTable({
  businessId,
  viewMode,
  isSingleAccount,
  rows,
  groups,
  summary,
  pageSummary,
  loading,
  page,
  pageSize,
  baseCurrencyUnit,
  onFocusAccount,
}: GeneralLedgerTableProps) {
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(new Set());

  const toggleGroup = (id: number) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        <span>در حال بارگذاری دفتر کل...</span>
      </div>
    );
  }

  // =========================================================================
  // ۱) حالت دفتر کل الکترونیکی (۹ ستون رسمی سازمان امور مالیاتی)
  // =========================================================================
  if (viewMode === "electronic") {
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-right text-xs">
          <thead>
            <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700">
              <th className="w-20 whitespace-nowrap border-l border-slate-200 px-2 py-2.5 font-bold">
                کد حساب کل
              </th>
              <th className="min-w-[120px] border-l border-slate-200 px-2.5 py-2.5 font-bold">
                عنوان حساب کل
              </th>
              <th className="w-20 whitespace-nowrap border-l border-slate-200 px-2 py-2.5 font-bold">
                کد معین
              </th>
              <th className="min-w-[120px] border-l border-slate-200 px-2.5 py-2.5 font-bold">
                عنوان معین
              </th>
              <th className="w-20 whitespace-nowrap border-l border-slate-200 px-2 py-2.5 font-bold">
                کد تفصیلی
              </th>
              <th className="min-w-[110px] border-l border-slate-200 px-2.5 py-2.5 font-bold">
                عنوان تفصیلی
              </th>
              <th className="w-28 whitespace-nowrap border-l border-slate-200 px-2.5 py-2.5 text-left font-bold">
                گردش بدهکار (ریال)
              </th>
              <th className="w-28 whitespace-nowrap border-l border-slate-200 px-2.5 py-2.5 text-left font-bold">
                گردش بستانکار (ریال)
              </th>
              <th className="w-24 whitespace-nowrap px-2 py-2.5 text-center font-bold">
                تاریخ گردش
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-6 py-12 text-center text-slate-500">
                  هیچ رکوردی با فیلترهای انتخاب‌شده یافت نشد.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => {
                const debit = Math.round(Number(row.debit ?? row.debit_amount) || 0);
                const credit = Math.round(Number(row.credit ?? row.credit_amount) || 0);
                return (
                  <tr
                    key={`${row.document_id ?? idx}-${idx}`}
                    className="transition hover:bg-slate-50/80"
                  >
                    <td className="whitespace-nowrap border-l border-slate-100 px-2 py-2 tabular-nums text-slate-700">
                      {row.general_account_code || "-"}
                    </td>
                    <td className="border-l border-slate-100 px-2.5 py-2 text-slate-900">
                      {row.general_account_name || "-"}
                    </td>
                    <td className="whitespace-nowrap border-l border-slate-100 px-2 py-2 tabular-nums text-slate-600">
                      {row.subsidiary_account_code || "-"}
                    </td>
                    <td className="border-l border-slate-100 px-2.5 py-2 text-slate-700">
                      {row.subsidiary_account_name || "-"}
                    </td>
                    <td className="whitespace-nowrap border-l border-slate-100 px-2 py-2 tabular-nums text-slate-600">
                      {row.detail_account_code || "-"}
                    </td>
                    <td className="border-l border-slate-100 px-2.5 py-2 text-slate-700">
                      {row.detail_account_name || "-"}
                    </td>
                    <td className="whitespace-nowrap border-l border-slate-100 px-2.5 py-2 text-left font-medium tabular-nums text-emerald-700">
                      {debit > 0 ? formatLedgerNumber(debit) : "-"}
                    </td>
                    <td className="whitespace-nowrap border-l border-slate-100 px-2.5 py-2 text-left font-medium tabular-nums text-rose-700">
                      {credit > 0 ? formatLedgerNumber(credit) : "-"}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-center tabular-nums text-slate-700">
                      {formatDateCell(row.document_date)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {rows.length > 0 && summary && (
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                <td colSpan={6} className="border-l border-slate-200 px-3 py-2.5 text-left">
                  جمع کل دوره ({baseCurrencyUnit}):
                </td>
                <td className="whitespace-nowrap border-l border-slate-200 px-2.5 py-2.5 text-left tabular-nums text-emerald-800">
                  {formatLedgerNumber(Math.round(Number(summary.total_debit) || 0))}
                </td>
                <td className="whitespace-nowrap border-l border-slate-200 px-2.5 py-2.5 text-left tabular-nums text-rose-800">
                  {formatLedgerNumber(Math.round(Number(summary.total_credit) || 0))}
                </td>
                <td className="px-2 py-2.5 text-center text-[11px] font-medium text-slate-500">
                  {summary.balance_valid === false ? "نامتراز" : "تراز"}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    );
  }

  // =========================================================================
  // ۲) حالت استاندارد - چندحسابی / همه حساب‌ها (گروه‌بندی‌شده به ازای حساب کل)
  // =========================================================================
  if (!isSingleAccount && groups.length > 0) {
    return (
      <div className="divide-y divide-slate-200">
        {groups.map((grp) => {
          const isExpanded = expandedGroups.has(grp.general_account_id);
          const groupRows = grp.items || [];
          const opBal = Number(grp.opening_balance) || 0;
          const clBal = Number(grp.closing_balance) || 0;

          return (
            <div key={grp.general_account_id} className="bg-white">
              {/* Group Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 transition hover:bg-slate-50">
                <button
                  type="button"
                  onClick={() => toggleGroup(grp.general_account_id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-right"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-indigo-600" />
                  ) : (
                    <ChevronLeft className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span className="shrink-0 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-indigo-700">
                    {grp.general_account_code || "-"}
                  </span>
                  <span className="truncate text-sm font-semibold text-slate-900">
                    {grp.general_account_name || "حساب بدون عنوان"}
                  </span>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    ({grp.row_count} گردش)
                  </span>
                </button>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <div className="flex items-center gap-1">
                    <span className="text-slate-400">اول دوره:</span>
                    <span className="font-medium tabular-nums text-slate-700">
                      {formatLedgerNumber(Math.abs(opBal))}
                    </span>
                    <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(grp.opening_balance_type)}`}>
                      {balanceNatureLabel(grp.opening_balance_type, opBal)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-400">بد:</span>
                    <span className="font-semibold tabular-nums text-emerald-700">
                      {formatLedgerNumber(Math.round(Number(grp.total_debit) || 0))}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-400">بس:</span>
                    <span className="font-semibold tabular-nums text-rose-700">
                      {formatLedgerNumber(Math.round(Number(grp.total_credit) || 0))}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-400">مانده:</span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatLedgerNumber(Math.abs(clBal))}
                    </span>
                    <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(grp.closing_balance_type)}`}>
                      {balanceNatureLabel(grp.closing_balance_type, clBal)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onFocusAccount(
                        grp.general_account_id,
                        grp.general_account_code,
                        grp.general_account_name
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    title="باز کردن دفتر کل اختصاصی این حساب"
                  >
                    <span>دفتر حساب</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Expanded Group Ledger Sheet */}
              {isExpanded && (
                <div className="border-t border-slate-100 bg-slate-50/40 overflow-x-auto">
                  <table className="w-full min-w-[780px] border-collapse text-right text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-100/80 text-slate-600">
                        <th className="w-10 border-l border-slate-200 px-2 py-2 text-center font-semibold">
                          ردیف
                        </th>
                        <th className="w-24 border-l border-slate-200 px-2 py-2 font-semibold">
                          تاریخ
                        </th>
                        <th className="w-24 border-l border-slate-200 px-2 py-2 font-semibold">
                          شماره / نوع سند
                        </th>
                        <th className="min-w-[140px] border-l border-slate-200 px-2 py-2 font-semibold">
                          معین / طرف حساب
                        </th>
                        <th className="border-l border-slate-200 px-2.5 py-2 font-semibold">
                          شرح
                        </th>
                        <th className="w-28 border-l border-slate-200 px-2.5 py-2 text-left font-semibold">
                          بدهکار
                        </th>
                        <th className="w-28 border-l border-slate-200 px-2.5 py-2 text-left font-semibold">
                          بستانکار
                        </th>
                        <th className="w-12 border-l border-slate-200 px-1.5 py-2 text-center font-semibold">
                          تشخیص
                        </th>
                        <th className="w-28 px-2.5 py-2 text-left font-semibold">
                          مانده
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70">
                      {/* Opening row */}
                      <tr className="bg-indigo-50/50 font-medium text-slate-800">
                        <td className="border-l border-slate-200/60 px-2 py-1.5 text-center text-slate-400">
                          -
                        </td>
                        <td colSpan={4} className="border-l border-slate-200/60 px-2.5 py-1.5 text-indigo-900">
                          مانده منقول از قبل (ابتدای دوره)
                        </td>
                        <td className="border-l border-slate-200/60 px-2.5 py-1.5 text-left tabular-nums text-slate-400">
                          -
                        </td>
                        <td className="border-l border-slate-200/60 px-2.5 py-1.5 text-left tabular-nums text-slate-400">
                          -
                        </td>
                        <td className="border-l border-slate-200/60 px-1.5 py-1.5 text-center">
                          <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(grp.opening_balance_type)}`}>
                            {balanceNatureLabel(grp.opening_balance_type, opBal)}
                          </span>
                        </td>
                        <td className="px-2.5 py-1.5 text-left font-semibold tabular-nums text-slate-900">
                          {formatLedgerNumber(Math.abs(opBal))}
                        </td>
                      </tr>

                      {groupRows.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-4 text-center text-slate-400">
                            بدون گردش در بازه انتخاب‌شده
                          </td>
                        </tr>
                      ) : (
                        groupRows.map((row, rIdx) => {
                          const debit = Math.round(Number(row.debit ?? row.debit_amount) || 0);
                          const credit = Math.round(Number(row.credit ?? row.credit_amount) || 0);
                          const bal = Number(row.account_balance ?? row.balance) || 0;
                          const btype = row.account_balance_type ?? row.balance_type;
                          const docLink = row.document_code
                            ? `${buildBusinessPath(businessId, "documents")}?search=${encodeURIComponent(row.document_code)}`
                            : null;
                          const subLabel =
                            row.subsidiary_account_name || row.account_name || "";
                          const cpLabel = row.counterpart_name || row.person_name || "";

                          return (
                            <tr
                              key={`${row.document_id ?? rIdx}-${rIdx}`}
                              className="transition hover:bg-white"
                            >
                              <td className="border-l border-slate-100 px-2 py-2 text-center tabular-nums text-slate-400">
                                {rIdx + 1}
                              </td>
                              <td className="whitespace-nowrap border-l border-slate-100 px-2 py-2 tabular-nums text-slate-700">
                                {formatDateCell(row.document_date)}
                              </td>
                              <td className="border-l border-slate-100 px-2 py-2">
                                {docLink ? (
                                  <Link
                                    href={docLink}
                                    className="font-semibold tabular-nums text-indigo-600 hover:underline"
                                  >
                                    {row.document_code}
                                  </Link>
                                ) : (
                                  <span className="font-semibold tabular-nums text-slate-900">
                                    {row.document_code || "-"}
                                  </span>
                                )}
                                {row.document_type_name && (
                                  <div className="truncate text-[10px] text-slate-400">
                                    {row.document_type_name}
                                  </div>
                                )}
                              </td>
                              <td className="border-l border-slate-100 px-2 py-2">
                                <div className="truncate text-slate-800">{subLabel || "-"}</div>
                                {cpLabel && (
                                  <div className="truncate text-[10px] text-slate-500">
                                    {cpLabel}
                                  </div>
                                )}
                              </td>
                              <td className="border-l border-slate-100 px-2.5 py-2 text-slate-700">
                                {row.description || "-"}
                              </td>
                              <td className="whitespace-nowrap border-l border-slate-100 px-2.5 py-2 text-left font-medium tabular-nums text-emerald-700">
                                {debit > 0 ? formatLedgerNumber(debit) : "-"}
                              </td>
                              <td className="whitespace-nowrap border-l border-slate-100 px-2.5 py-2 text-left font-medium tabular-nums text-rose-700">
                                {credit > 0 ? formatLedgerNumber(credit) : "-"}
                              </td>
                              <td className="border-l border-slate-100 px-1.5 py-2 text-center">
                                <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(btype)}`}>
                                  {balanceNatureLabel(btype, bal)}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-2.5 py-2 text-left font-semibold tabular-nums text-slate-900">
                                {formatLedgerNumber(Math.abs(bal))}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // =========================================================================
  // ۳) حالت استاندارد - تک‌حسابی (کاردکس کامل دفتر کل بدون سرریز در 1280px)
  // =========================================================================
  const openingBal = Number(pageSummary?.brought_forward_balance ?? summary?.opening_balance) || 0;
  const openingType =
    pageSummary?.brought_forward_balance_type ?? summary?.opening_balance_type;
  const pageDebit = Number(pageSummary?.page_debit) || 0;
  const pageCredit = Number(pageSummary?.page_credit) || 0;
  const carriedBal = Number(pageSummary?.carried_forward_balance ?? summary?.closing_balance) || 0;
  const carriedType =
    pageSummary?.carried_forward_balance_type ?? summary?.closing_balance_type;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[780px] border-collapse text-right text-xs">
        <thead>
          <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700">
            <th className="w-10 border-l border-slate-200 px-2 py-2.5 text-center font-bold">
              ردیف
            </th>
            <th className="w-24 whitespace-nowrap border-l border-slate-200 px-2 py-2.5 font-bold">
              تاریخ
            </th>
            <th className="w-24 whitespace-nowrap border-l border-slate-200 px-2 py-2.5 font-bold">
              شماره / نوع سند
            </th>
            <th className="min-w-[150px] max-w-[200px] border-l border-slate-200 px-2.5 py-2.5 font-bold">
              معین / طرف حساب
            </th>
            <th className="border-l border-slate-200 px-2.5 py-2.5 font-bold">
              شرح
            </th>
            <th className="w-28 whitespace-nowrap border-l border-slate-200 px-2.5 py-2.5 text-left font-bold">
              بدهکار
            </th>
            <th className="w-28 whitespace-nowrap border-l border-slate-200 px-2.5 py-2.5 text-left font-bold">
              بستانکار
            </th>
            <th className="w-12 whitespace-nowrap border-l border-slate-200 px-1.5 py-2.5 text-center font-bold">
              تشخیص
            </th>
            <th className="w-28 whitespace-nowrap px-2.5 py-2.5 text-left font-bold">
              مانده
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {/* Opening / Brought-forward row */}
          <tr className="bg-indigo-50/60 font-semibold text-slate-800">
            <td className="border-l border-slate-200/70 px-2 py-2 text-center text-slate-400">
              -
            </td>
            <td colSpan={4} className="border-l border-slate-200/70 px-2.5 py-2 text-indigo-900">
              {page === 1
                ? "مانده منقول از قبل (ابتدای دوره)"
                : "مانده منقول از صفحه قبل"}
            </td>
            <td className="border-l border-slate-200/70 px-2.5 py-2 text-left text-slate-400">
              -
            </td>
            <td className="border-l border-slate-200/70 px-2.5 py-2 text-left text-slate-400">
              -
            </td>
            <td className="border-l border-slate-200/70 px-1.5 py-2 text-center">
              <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(openingType)}`}>
                {balanceNatureLabel(openingType, openingBal)}
              </span>
            </td>
            <td className="whitespace-nowrap px-2.5 py-2 text-left tabular-nums text-indigo-900">
              {formatLedgerNumber(Math.abs(openingBal))}
            </td>
          </tr>

          {rows.length === 0 ? (
            <tr>
              <td colSpan={9} className="px-6 py-12 text-center text-slate-500">
                هیچ گردشی با فیلترهای انتخاب‌شده یافت نشد.
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => {
              const debit = Math.round(Number(row.debit ?? row.debit_amount) || 0);
              const credit = Math.round(Number(row.credit ?? row.credit_amount) || 0);
              const bal = Number(row.balance) || 0;
              const btype = row.balance_type;
              const docLink = row.document_code
                ? `${buildBusinessPath(businessId, "documents")}?search=${encodeURIComponent(row.document_code)}`
                : null;
              const subLabel = [row.subsidiary_account_name || row.account_name]
                .filter(Boolean)
                .join(" - ");
              const cpLabel = row.counterpart_name || row.person_name || "";

              return (
                <tr
                  key={`${row.document_id ?? row.document_code ?? idx}-${idx}`}
                  className="transition hover:bg-slate-50/80"
                >
                  <td className="border-l border-slate-100 px-2 py-2 text-center tabular-nums text-slate-400">
                    {(page - 1) * pageSize + idx + 1}
                  </td>
                  <td className="whitespace-nowrap border-l border-slate-100 px-2 py-2 tabular-nums text-slate-700">
                    {formatDateCell(row.document_date)}
                  </td>
                  <td className="border-l border-slate-100 px-2 py-2">
                    {docLink ? (
                      <Link
                        href={docLink}
                        className="font-semibold tabular-nums text-indigo-600 hover:underline"
                        title="مشاهده سند"
                      >
                        {row.document_code}
                      </Link>
                    ) : (
                      <span className="font-semibold tabular-nums text-slate-900">
                        {row.document_code || "-"}
                      </span>
                    )}
                    {row.document_type_name && (
                      <div className="truncate text-[10px] text-slate-400">
                        {row.document_type_name}
                      </div>
                    )}
                  </td>
                  <td className="max-w-[200px] border-l border-slate-100 px-2.5 py-2">
                    <div className="truncate text-slate-800" title={subLabel}>
                      {subLabel || "-"}
                    </div>
                    {cpLabel && (
                      <div className="truncate text-[10px] text-slate-500" title={cpLabel}>
                        {cpLabel}
                      </div>
                    )}
                  </td>
                  <td className="border-l border-slate-100 px-2.5 py-2 text-slate-700">
                    {row.description || "-"}
                  </td>
                  <td className="whitespace-nowrap border-l border-slate-100 px-2.5 py-2 text-left font-medium tabular-nums text-emerald-700">
                    {debit > 0 ? formatLedgerNumber(debit) : "-"}
                  </td>
                  <td className="whitespace-nowrap border-l border-slate-100 px-2.5 py-2 text-left font-medium tabular-nums text-rose-700">
                    {credit > 0 ? formatLedgerNumber(credit) : "-"}
                  </td>
                  <td className="border-l border-slate-100 px-1.5 py-2 text-center">
                    <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(btype)}`}>
                      {balanceNatureLabel(btype, bal)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-left font-semibold tabular-nums text-slate-900">
                    {formatLedgerNumber(Math.abs(bal))}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>

        {rows.length > 0 && (
          <tfoot>
            <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
              <td colSpan={5} className="border-l border-slate-200 px-3 py-2 text-left">
                جمع صفحه جاری / منقول به صفحه بعد ({baseCurrencyUnit}):
              </td>
              <td className="whitespace-nowrap border-l border-slate-200 px-2.5 py-2 text-left tabular-nums text-emerald-800">
                {formatLedgerNumber(Math.round(pageDebit))}
              </td>
              <td className="whitespace-nowrap border-l border-slate-200 px-2.5 py-2 text-left tabular-nums text-rose-800">
                {formatLedgerNumber(Math.round(pageCredit))}
              </td>
              <td className="border-l border-slate-200 px-1.5 py-2 text-center">
                <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(carriedType)}`}>
                  {balanceNatureLabel(carriedType, carriedBal)}
                </span>
              </td>
              <td className="whitespace-nowrap px-2.5 py-2 text-left tabular-nums text-slate-900">
                {formatLedgerNumber(Math.abs(carriedBal))}
              </td>
            </tr>
            {summary && (
              <tr className="border-t border-slate-300 bg-slate-200/70 font-bold text-slate-900">
                <td colSpan={5} className="border-l border-slate-200 px-3 py-2.5 text-left">
                  جمع کل دوره و مانده پایان دوره ({baseCurrencyUnit}):
                </td>
                <td className="whitespace-nowrap border-l border-slate-200 px-2.5 py-2.5 text-left tabular-nums text-emerald-900">
                  {formatLedgerNumber(Math.round(Number(summary.total_debit) || 0))}
                </td>
                <td className="whitespace-nowrap border-l border-slate-200 px-2.5 py-2.5 text-left tabular-nums text-rose-900">
                  {formatLedgerNumber(Math.round(Number(summary.total_credit) || 0))}
                </td>
                <td className="border-l border-slate-200 px-1.5 py-2.5 text-center">
                  <span className={`rounded px-1 text-[10px] font-bold ${natureBadgeClasses(summary.closing_balance_type)}`}>
                    {balanceNatureLabel(
                      summary.closing_balance_type,
                      Number(summary.closing_balance) || 0
                    )}
                  </span>
                </td>
                <td className="whitespace-nowrap px-2.5 py-2.5 text-left tabular-nums text-indigo-900">
                  {formatLedgerNumber(Math.abs(Number(summary.closing_balance) || 0))}
                </td>
              </tr>
            )}
          </tfoot>
        )}
      </table>
    </div>
  );
}
