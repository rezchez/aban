"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Loader2, RefreshCw, RotateCcw, Search, X } from "lucide-react";
import { JalaliDatePicker } from "@/components/common/JalaliDatePicker";
import {
  CurrencyItem,
  DOCUMENT_TYPES,
  FlatAccountOption,
} from "@/components/reports/general-ledger/types";

interface FiscalYearOption {
  id: number;
  title?: string;
}

interface GeneralLedgerFiltersProps {
  fiscalYears: FiscalYearOption[];
  fiscalYearId: number | null;
  onFiscalYearChange: (id: number | null) => void;
  accounts: FlatAccountOption[];
  selectedAccount: FlatAccountOption | null;
  onSelectAccount: (account: FlatAccountOption | null) => void;
  fromDate: string;
  onFromDateChange: (val: string) => void;
  toDate: string;
  onToDateChange: (val: string) => void;
  documentType: string;
  onDocumentTypeChange: (val: string) => void;
  currencies: CurrencyItem[];
  selectedCurrencyId: number | null;
  onCurrencyChange: (id: number | null) => void;
  includeProforma: boolean;
  onIncludeProformaChange: (val: boolean) => void;
  separateOpening: boolean;
  onSeparateOpeningChange: (val: boolean) => void;
  search: string;
  onSearchChange: (val: string) => void;
  loading: boolean;
  hasGenerated: boolean;
  onGenerate: () => void;
  onResetFilters: () => void;
}

export function GeneralLedgerFilters({
  fiscalYears,
  fiscalYearId,
  onFiscalYearChange,
  accounts,
  selectedAccount,
  onSelectAccount,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  documentType,
  onDocumentTypeChange,
  currencies,
  selectedCurrencyId,
  onCurrencyChange,
  includeProforma,
  onIncludeProformaChange,
  separateOpening,
  onSeparateOpeningChange,
  search,
  onSearchChange,
  loading,
  hasGenerated,
  onGenerate,
  onResetFilters,
}: GeneralLedgerFiltersProps) {
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const [accountSearch, setAccountSearch] = useState("");
  const accountDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        accountDropdownRef.current &&
        !accountDropdownRef.current.contains(e.target as Node)
      ) {
        setAccountDropdownOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAccountDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) => a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q)
    );
  }, [accounts, accountSearch]);

  const levelBadgeClass = (depth: number) => {
    if (depth === 0) return "bg-slate-200 text-slate-700";
    if (depth === 1) return "bg-indigo-100 text-indigo-700";
    if (depth === 2) return "bg-emerald-50 text-emerald-700";
    return "bg-amber-50 text-amber-700";
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Row 1: Primary Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        {/* Fiscal Year */}
        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">سال مالی</label>
          <div className="relative">
            <select
              value={fiscalYearId ?? ""}
              onChange={(e) => {
                onFiscalYearChange(e.target.value ? Number(e.target.value) : null);
              }}
              className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-0 text-sm leading-normal text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
            >
              {fiscalYears.map((fy) => (
                <option key={fy.id} value={fy.id}>
                  {fy.title || `سال مالی ${fy.id}`}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        {/* Hierarchical Account Selector */}
        <div className="relative sm:col-span-2 lg:col-span-4" ref={accountDropdownRef}>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            انتخاب حساب (کل / معین / تفصیلی)
          </label>
          <button
            type="button"
            onClick={() => setAccountDropdownOpen((prev) => !prev)}
            className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-right text-sm text-slate-800 outline-none transition hover:bg-slate-100 focus:border-indigo-400 focus:bg-white"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              {selectedAccount ? (
                <>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${levelBadgeClass(selectedAccount.depth)}`}
                  >
                    {selectedAccount.levelLabel}
                  </span>
                  <span className="truncate">
                    {selectedAccount.code ? `${selectedAccount.code} - ` : ""}
                    {selectedAccount.name}
                  </span>
                </>
              ) : (
                <span className="truncate">همه حساب‌ها (تفکیک به ازای حساب کل)</span>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {selectedAccount && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectAccount(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      onSelectAccount(null);
                    }
                  }}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  title="پاک کردن حساب انتخاب‌شده"
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              )}
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </span>
          </button>

          {accountDropdownOpen && (
            <div className="absolute right-0 left-0 top-[calc(100%+4px)] z-40 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              <div className="border-b border-slate-100 p-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={accountSearch}
                    onChange={(e) => setAccountSearch(e.target.value)}
                    placeholder="جستجو با کد یا عنوان حساب..."
                    autoFocus
                    className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-2 pr-8 text-xs text-slate-800 outline-none focus:border-indigo-400 focus:bg-white"
                  />
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto overflow-x-hidden p-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectAccount(null);
                    setAccountDropdownOpen(false);
                    setAccountSearch("");
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-right text-xs transition hover:bg-slate-50 ${
                    !selectedAccount
                      ? "bg-indigo-50 font-semibold text-indigo-700"
                      : "text-slate-700"
                  }`}
                >
                  <span>همه حساب‌ها (تفکیک حساب کل)</span>
                </button>
                {filteredAccounts.length === 0 ? (
                  <div className="px-3 py-5 text-center text-xs text-slate-400">
                    حسابی یافت نشد.
                  </div>
                ) : (
                  filteredAccounts.map((acc) => {
                    const isSelected = selectedAccount?.id === acc.id;
                    const indent = accountSearch.trim() ? 0 : Math.min(acc.depth, 3) * 14;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => {
                          onSelectAccount(acc);
                          setAccountDropdownOpen(false);
                          setAccountSearch("");
                        }}
                        style={{ paddingRight: `${10 + indent}px` }}
                        className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-lg pl-2.5 py-1.5 text-right text-xs transition hover:bg-slate-50 ${
                          isSelected
                            ? "bg-indigo-50 font-semibold text-indigo-700"
                            : "text-slate-700"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${levelBadgeClass(acc.depth)}`}
                          >
                            {acc.levelLabel}
                          </span>
                          <span className="truncate">{acc.name}</span>
                        </span>
                        {acc.code && (
                          <span className="shrink-0 tabular-nums text-[11px] text-slate-400">
                            {acc.code}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Date From */}
        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">از تاریخ</label>
          <JalaliDatePicker value={fromDate} onChange={onFromDateChange} className="w-full" />
        </div>

        {/* Date To */}
        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">تا تاریخ</label>
          <JalaliDatePicker value={toDate} onChange={onToDateChange} className="w-full" />
        </div>

        {/* Document Type */}
        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600">نوع سند</label>
          <div className="relative">
            <select
              value={documentType}
              onChange={(e) => onDocumentTypeChange(e.target.value)}
              className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-0 text-sm leading-normal text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
            >
              <option value="">همه انواع سند</option>
              {DOCUMENT_TYPES.map((dt) => (
                <option key={dt.key} value={dt.key}>
                  {dt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        </div>
      </div>

      {/* Row 2: Search, Options, Actions */}
      <div className="mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
        {/* Search */}
        <div className={currencies.length > 1 ? "lg:col-span-4" : "lg:col-span-5"}>
          <label className="mb-1 block text-xs font-medium text-slate-600">جستجو</label>
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="شماره سند، کد یا نام حساب، طرف حساب، شرح..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-3 pr-9 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
            />
          </div>
        </div>

        {/* Currency (multi-currency only) */}
        {currencies.length > 1 && (
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">ارز</label>
            <div className="relative">
              <select
                value={selectedCurrencyId ?? ""}
                onChange={(e) =>
                  onCurrencyChange(e.target.value ? Number(e.target.value) : null)
                }
                className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-0 text-sm leading-normal text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white"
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
              <ChevronDown className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
        )}

        {/* Options checkboxes */}
        <div
          className={`flex flex-wrap items-center gap-2 ${
            currencies.length > 1 ? "lg:col-span-3" : "lg:col-span-4"
          }`}
        >
          <label className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100">
            <input
              type="checkbox"
              checked={includeProforma}
              onChange={(e) => onIncludeProformaChange(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>پیش‌نویس</span>
          </label>
          <label
            className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            title="نمایش سند تراز افتتاحیه به عنوان مانده ابتدای دوره (منقول از قبل)"
          >
            <input
              type="checkbox"
              checked={separateOpening}
              onChange={(e) => onSeparateOpeningChange(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>تفکیک افتتاحیه</span>
          </label>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
          <button
            type="button"
            onClick={onResetFilters}
            disabled={loading}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
            title="پاک کردن فیلترها"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onGenerate}
            disabled={loading}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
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
    </div>
  );
}
