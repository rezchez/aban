"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { JalaliDatePicker } from "@/components/common/JalaliDatePicker";
import { gregorianToJalali, jalaliToGregorian } from "@/lib/jalali";
import {
  BalanceScope,
  CurrencyItem,
  DOCUMENT_TYPES,
  FlatAccountOption,
  SimpleOption,
} from "@/components/reports/general-ledger/types";

interface FiscalYearOption {
  id: number;
  title?: string;
  start_date?: string | null;
  end_date?: string | null;
}

interface GeneralLedgerFiltersProps {
  fiscalYears: FiscalYearOption[];
  fiscalYearId: number | null;
  onFiscalYearChange: (id: number | null) => void;
  accounts: FlatAccountOption[];
  selectedAccounts: FlatAccountOption[];
  onToggleAccount: (account: FlatAccountOption) => void;
  onClearAccounts: () => void;
  fromDate: string;
  onFromDateChange: (val: string) => void;
  toDate: string;
  onToDateChange: (val: string) => void;
  docCodeFrom: string;
  onDocCodeFromChange: (val: string) => void;
  docCodeTo: string;
  onDocCodeToChange: (val: string) => void;
  amountFrom: string;
  onAmountFromChange: (val: string) => void;
  amountTo: string;
  onAmountToChange: (val: string) => void;
  documentType: string;
  onDocumentTypeChange: (val: string) => void;
  persons: SimpleOption[];
  personId: number | null;
  onPersonChange: (id: number | null) => void;
  projects: SimpleOption[];
  projectId: number | null;
  onProjectChange: (id: number | null) => void;
  tafsil2Options: SimpleOption[];
  tafsil2Id: number | null;
  onTafsil2Change: (id: number | null) => void;
  tafsil3Options: SimpleOption[];
  tafsil3Id: number | null;
  onTafsil3Change: (id: number | null) => void;
  currencies: CurrencyItem[];
  selectedCurrencyId: number | null;
  onCurrencyChange: (id: number | null) => void;
  balanceScope: BalanceScope;
  onBalanceScopeChange: (val: BalanceScope) => void;
  includeProforma: boolean;
  onIncludeProformaChange: (val: boolean) => void;
  includeDescendants: boolean;
  onIncludeDescendantsChange: (val: boolean) => void;
  includeOpeningEntry: boolean;
  onIncludeOpeningEntryChange: (val: boolean) => void;
  separateOpening: boolean;
  onSeparateOpeningChange: (val: boolean) => void;
  includeClosingEntry: boolean;
  onIncludeClosingEntryChange: (val: boolean) => void;
  search: string;
  onSearchChange: (val: string) => void;
  loading: boolean;
  hasGenerated: boolean;
  onGenerate: () => void;
  onResetFilters: () => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIsoDate(gy: number, gm: number, gd: number): string {
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}

function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  // Approximate leap check via round-trip to Gregorian
  const [gy, gm, gd] = jalaliToGregorian(jy, 12, 30);
  const [rjy, rjm, rjd] = gregorianToJalali(gy, gm, gd);
  return rjy === jy && rjm === 12 && rjd === 30 ? 30 : 29;
}

export function GeneralLedgerFilters({
  fiscalYears,
  fiscalYearId,
  onFiscalYearChange,
  accounts,
  selectedAccounts,
  onToggleAccount,
  onClearAccounts,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  docCodeFrom,
  onDocCodeFromChange,
  docCodeTo,
  onDocCodeToChange,
  amountFrom,
  onAmountFromChange,
  amountTo,
  onAmountToChange,
  documentType,
  onDocumentTypeChange,
  persons,
  personId,
  onPersonChange,
  projects,
  projectId,
  onProjectChange,
  tafsil2Options,
  tafsil2Id,
  onTafsil2Change,
  tafsil3Options,
  tafsil3Id,
  onTafsil3Change,
  currencies,
  selectedCurrencyId,
  onCurrencyChange,
  balanceScope,
  onBalanceScopeChange,
  includeProforma,
  onIncludeProformaChange,
  includeDescendants,
  onIncludeDescendantsChange,
  includeOpeningEntry,
  onIncludeOpeningEntryChange,
  separateOpening,
  onSeparateOpeningChange,
  includeClosingEntry,
  onIncludeClosingEntryChange,
  search,
  onSearchChange,
  loading,
  hasGenerated,
  onGenerate,
  onResetFilters,
}: GeneralLedgerFiltersProps) {
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const [accountSearch, setAccountSearch] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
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

  const selectedIds = useMemo(
    () => new Set(selectedAccounts.map((a) => a.id)),
    [selectedAccounts]
  );

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) => a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q)
    );
  }, [accounts, accountSearch]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (documentType) count++;
    if (personId != null) count++;
    if (projectId != null) count++;
    if (tafsil2Id != null) count++;
    if (tafsil3Id != null) count++;
    if (selectedCurrencyId != null) count++;
    if (docCodeFrom.trim() || docCodeTo.trim()) count++;
    if (amountFrom.trim() || amountTo.trim()) count++;
    if (search.trim()) count++;
    return count;
  }, [
    documentType,
    personId,
    projectId,
    tafsil2Id,
    tafsil3Id,
    selectedCurrencyId,
    docCodeFrom,
    docCodeTo,
    amountFrom,
    amountTo,
    search,
  ]);

  const applyDatePreset = (preset: "today" | "month" | "quarter" | "year") => {
    const now = new Date();
    const gy = now.getFullYear();
    const gm = now.getMonth() + 1;
    const gd = now.getDate();
    const [jy, jm] = gregorianToJalali(gy, gm, gd);

    if (preset === "today") {
      const iso = toIsoDate(gy, gm, gd);
      onFromDateChange(iso);
      onToDateChange(iso);
      return;
    }
    if (preset === "month") {
      const [sgy, sgm, sgd] = jalaliToGregorian(jy, jm, 1);
      const [egy, egm, egd] = jalaliToGregorian(jy, jm, jalaliMonthLength(jy, jm));
      onFromDateChange(toIsoDate(sgy, sgm, sgd));
      onToDateChange(toIsoDate(egy, egm, egd));
      return;
    }
    if (preset === "quarter") {
      const qStart = Math.floor((jm - 1) / 3) * 3 + 1;
      const qEnd = qStart + 2;
      const [sgy, sgm, sgd] = jalaliToGregorian(jy, qStart, 1);
      const [egy, egm, egd] = jalaliToGregorian(jy, qEnd, jalaliMonthLength(jy, qEnd));
      onFromDateChange(toIsoDate(sgy, sgm, sgd));
      onToDateChange(toIsoDate(egy, egm, egd));
      return;
    }
    const activeFy = fiscalYears.find((f) => f.id === fiscalYearId);
    if (activeFy?.start_date) {
      onFromDateChange(String(activeFy.start_date).split("T")[0]);
      onToDateChange(
        activeFy.end_date ? String(activeFy.end_date).split("T")[0] : toIsoDate(gy, gm, gd)
      );
    } else {
      onFromDateChange("");
      onToDateChange("");
    }
  };

  const levelBadgeClass = (depth: number) => {
    if (depth === 0) return "bg-muted text-foreground border border-border";
    if (depth === 1) return "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20";
    if (depth === 2) return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20";
    return "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20";
  };

  const fieldCls =
    "h-9 w-full appearance-none rounded-lg border border-border bg-background pl-7 pr-2.5 text-xs text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";
  const inputCls =
    "h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <div className="gl-no-print rounded-2xl border border-border bg-card p-3.5 shadow-sm">
      {/* لایه اول: فیلترهای اولیه (الهام از راهکاران و هلو) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        {/* سال مالی */}
        <div className="lg:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
            سال مالی
          </label>
          <div className="relative">
            <select
              value={fiscalYearId ?? ""}
              onChange={(e) =>
                onFiscalYearChange(e.target.value ? Number(e.target.value) : null)
              }
              className={fieldCls}
            >
              <option value="">همه سال‌های مالی</option>
              {fiscalYears.map((fy) => (
                <option key={fy.id} value={fy.id}>
                  {fy.title || `سال مالی ${fy.id}`}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          </div>
        </div>

        {/* انتخاب چندگانه حساب (کل / معین / تفصیلی) */}
        <div className="relative sm:col-span-2 lg:col-span-4" ref={accountDropdownRef}>
          <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
            حساب‌ها (کل / معین / تفصیلی)
          </label>
          <button
            type="button"
            onClick={() => setAccountDropdownOpen((prev) => !prev)}
            className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 text-right text-xs text-foreground outline-none transition hover:bg-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              {selectedAccounts.length === 0 ? (
                <span className="truncate font-medium">همه حساب‌ها (مرور حساب‌های کل)</span>
              ) : selectedAccounts.length === 1 ? (
                <>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${levelBadgeClass(selectedAccounts[0].depth)}`}
                  >
                    {selectedAccounts[0].levelLabel}
                  </span>
                  <span className="truncate font-medium">
                    {selectedAccounts[0].code ? `${selectedAccounts[0].code} - ` : ""}
                    {selectedAccounts[0].name}
                  </span>
                </>
              ) : (
                <span className="truncate font-semibold text-primary">
                  {selectedAccounts.length} حساب انتخاب شده
                </span>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {selectedAccounts.length > 0 && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearAccounts();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      onClearAccounts();
                    }
                  }}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="پاک کردن حساب‌های انتخاب‌شده"
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              )}
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </span>
          </button>

          {accountDropdownOpen && (
            <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 overflow-hidden rounded-xl border border-border bg-card shadow-xl">
              <div className="border-b border-border p-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={accountSearch}
                    onChange={(e) => setAccountSearch(e.target.value)}
                    placeholder="جستجو با کد یا نام حساب..."
                    autoFocus
                    className="h-8 w-full rounded-lg border border-border bg-background pl-2 pr-8 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto overflow-x-hidden p-1">
                <button
                  type="button"
                  onClick={() => {
                    onClearAccounts();
                    setAccountDropdownOpen(false);
                    setAccountSearch("");
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-right text-xs transition hover:bg-muted ${
                    selectedAccounts.length === 0
                      ? "bg-primary/10 font-semibold text-primary"
                      : "text-foreground"
                  }`}
                >
                  <span>همه حساب‌ها (تفکیک به ازای حساب کل)</span>
                </button>
                {filteredAccounts.length === 0 ? (
                  <div className="px-3 py-5 text-center text-xs text-muted-foreground">
                    حسابی یافت نشد.
                  </div>
                ) : (
                  filteredAccounts.map((acc) => {
                    const isSelected = selectedIds.has(acc.id);
                    const indent = accountSearch.trim() ? 0 : Math.min(acc.depth, 3) * 14;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => onToggleAccount(acc)}
                        style={{ paddingRight: `${10 + indent}px` }}
                        className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-lg py-1.5 pl-2.5 text-right text-xs transition hover:bg-muted ${
                          isSelected
                            ? "bg-primary/10 font-semibold text-primary"
                            : "text-foreground"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <input
                            type="checkbox"
                            readOnly
                            checked={isSelected}
                            className="h-3.5 w-3.5 shrink-0 accent-indigo-600"
                          />
                          <span
                            className={`shrink-0 rounded px-1 py-0.5 text-[9.5px] font-semibold ${levelBadgeClass(acc.depth)}`}
                          >
                            {acc.levelLabel}
                          </span>
                          <span className="truncate">{acc.name}</span>
                        </span>
                        {acc.code && (
                          <span className="shrink-0 tabular-nums text-[10.5px] text-muted-foreground" dir="ltr">
                            {acc.code}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
              <div className="flex items-center justify-between border-t border-border bg-muted/40 px-2.5 py-1.5 text-[11px]">
                <span className="text-muted-foreground">
                  {selectedAccounts.length === 0
                    ? "حالت همه حساب‌ها"
                    : `${selectedAccounts.length} حساب انتخاب‌شده`}
                </span>
                <button
                  type="button"
                  onClick={() => setAccountDropdownOpen(false)}
                  className="rounded-md bg-primary px-2.5 py-1 font-semibold text-primary-foreground hover:opacity-90"
                >
                  تأیید
                </button>
              </div>
            </div>
          )}
        </div>

        {/* از تاریخ */}
        <div className="lg:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
            از تاریخ
          </label>
          <JalaliDatePicker value={fromDate} onChange={onFromDateChange} className="w-full" />
        </div>

        {/* تا تاریخ */}
        <div className="lg:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
            تا تاریخ
          </label>
          <JalaliDatePicker value={toDate} onChange={onToDateChange} className="w-full" />
        </div>

        {/* محدوده حساب‌ها (راهکاران / Xero) */}
        <div className="lg:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
            نمایش حساب‌ها
          </label>
          <div className="relative">
            <select
              value={balanceScope}
              onChange={(e) => onBalanceScopeChange(e.target.value as BalanceScope)}
              className={fieldCls}
            >
              <option value="with_balance">دارای گردش یا مانده</option>
              <option value="with_turnover">فقط دارای گردش</option>
              <option value="all">همه (حتی بدون گردش)</option>
            </select>
            <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          </div>
        </div>
      </div>

      {/* چیپ حساب‌های منتخب در حالت چندحسابی */}
      {selectedAccounts.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {selectedAccounts.map((acc) => (
            <span
              key={acc.id}
              className="inline-flex items-center gap-1 rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
            >
              <span className="tabular-nums" dir="ltr">{acc.code}</span>
              <span>{acc.name}</span>
              <button
                type="button"
                onClick={() => onToggleAccount(acc)}
                className="rounded p-0.5 hover:bg-primary/20"
                title="حذف حساب"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {selectedAccounts.length > 1 && (
            <button
              type="button"
              onClick={onClearAccounts}
              className="text-[11px] text-muted-foreground underline hover:text-foreground"
            >
              پاک کردن همه
            </button>
          )}
        </div>
      )}

      {/* نوار سریع: پیش‌تنظیم تاریخ + تیک‌های وضعیت اسناد + دکمه اجرا */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground ml-1">دوره سریع:</span>
          {[
            { key: "today" as const, label: "امروز" },
            { key: "month" as const, label: "ماه جاری" },
            { key: "quarter" as const, label: "فصل جاری" },
            { key: "year" as const, label: "کل سال مالی" },
          ].map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => applyDatePreset(p.key)}
              className="rounded-md border border-border bg-muted/60 px-2 py-1 text-[11px] font-medium text-foreground transition hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
            >
              {p.label}
            </button>
          ))}

          <span className="mx-1 hidden h-4 w-px bg-border sm:inline-block" />

          <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted/60">
            <input
              type="checkbox"
              checked={includeOpeningEntry}
              onChange={(e) => onIncludeOpeningEntryChange(e.target.checked)}
              className="h-3.5 w-3.5 accent-indigo-600"
            />
            <span>افتتاحیه</span>
          </label>
          <label
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted/60"
            title="قرار دادن سند تراز افتتاحیه در سطر منقول از قبل"
          >
            <input
              type="checkbox"
              disabled={!includeOpeningEntry}
              checked={separateOpening && includeOpeningEntry}
              onChange={(e) => onSeparateOpeningChange(e.target.checked)}
              className="h-3.5 w-3.5 accent-indigo-600 disabled:opacity-40"
            />
            <span>تفکیک افتتاحیه</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted/60">
            <input
              type="checkbox"
              checked={includeClosingEntry}
              onChange={(e) => onIncludeClosingEntryChange(e.target.checked)}
              className="h-3.5 w-3.5 accent-indigo-600"
            />
            <span>شامل اختتامیه</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted/60">
            <input
              type="checkbox"
              checked={includeProforma}
              onChange={(e) => onIncludeProformaChange(e.target.checked)}
              className="h-3.5 w-3.5 accent-indigo-600"
            />
            <span>پیش‌نویس</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted/60">
            <input
              type="checkbox"
              checked={includeDescendants}
              onChange={(e) => onIncludeDescendantsChange(e.target.checked)}
              className="h-3.5 w-3.5 accent-indigo-600"
            />
            <span>شامل زیرحساب‌ها</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              advancedOpen || activeAdvancedCount > 0
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-background text-foreground hover:bg-muted"
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>فیلترهای پیشرفته</span>
            {activeAdvancedCount > 0 && (
              <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground">
                {activeAdvancedCount}
              </span>
            )}
            {advancedOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onResetFilters}
            disabled={loading}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
            title="پاک کردن تمام فیلترها"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onGenerate}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>{hasGenerated ? "بروزرسانی گزارش" : "اجرای گزارش"}</span>
          </button>
        </div>
      </div>

      {/* لایه دوم: فیلترهای ثانویه (راهکاران / هلو) */}
      {advancedOpen && (
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-dashed border-border pt-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* جستجوی متنی */}
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              جستجو در شرح، سند، حساب، تفصیلی و چک
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="عبارت جستجو..."
                className="h-9 w-full rounded-lg border border-border bg-background pl-2.5 pr-8 text-xs text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          {/* نوع سند */}
          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              نوع سند
            </label>
            <div className="relative">
              <select
                value={documentType}
                onChange={(e) => onDocumentTypeChange(e.target.value)}
                className={fieldCls}
              >
                <option value="">همه انواع سند</option>
                {DOCUMENT_TYPES.map((dt) => (
                  <option key={dt.key} value={dt.key}>
                    {dt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* بازه شماره سند (هلو / راهکاران) */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              بازه شماره سند (از / تا)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                dir="ltr"
                value={docCodeFrom}
                onChange={(e) => onDocCodeFromChange(e.target.value)}
                placeholder="از سند"
                className={inputCls}
              />
              <input
                type="text"
                dir="ltr"
                value={docCodeTo}
                onChange={(e) => onDocCodeToChange(e.target.value)}
                placeholder="تا سند"
                className={inputCls}
              />
            </div>
          </div>

          {/* بازه مبلغ (راهکاران) */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              بازه مبلغ سطر (از / تا)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                dir="ltr"
                value={amountFrom}
                onChange={(e) => onAmountFromChange(e.target.value)}
                placeholder="حداقل مبلغ"
                className={inputCls}
              />
              <input
                type="text"
                dir="ltr"
                value={amountTo}
                onChange={(e) => onAmountToChange(e.target.value)}
                placeholder="حداکثر مبلغ"
                className={inputCls}
              />
            </div>
          </div>

          {/* شخص */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              شخص / طرف حساب
            </label>
            <div className="relative">
              <select
                value={personId ?? ""}
                onChange={(e) =>
                  onPersonChange(e.target.value ? Number(e.target.value) : null)
                }
                className={fieldCls}
              >
                <option value="">همه اشخاص</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code ? `${p.code} - ` : ""}
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* پروژه */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              پروژه
            </label>
            <div className="relative">
              <select
                value={projectId ?? ""}
                onChange={(e) =>
                  onProjectChange(e.target.value ? Number(e.target.value) : null)
                }
                className={fieldCls}
              >
                <option value="">همه پروژه‌ها</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code ? `${p.code} - ` : ""}
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* تفصیلی شناور ۲ */}
          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              تفصیلی شناور ۲
            </label>
            <div className="relative">
              <select
                value={tafsil2Id ?? ""}
                onChange={(e) =>
                  onTafsil2Change(e.target.value ? Number(e.target.value) : null)
                }
                className={fieldCls}
              >
                <option value="">همه</option>
                {tafsil2Options.map((ft) => (
                  <option key={ft.id} value={ft.id}>
                    {ft.code ? `${ft.code} - ` : ""}
                    {ft.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* تفصیلی شناور ۳ */}
          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              تفصیلی شناور ۳
            </label>
            <div className="relative">
              <select
                value={tafsil3Id ?? ""}
                onChange={(e) =>
                  onTafsil3Change(e.target.value ? Number(e.target.value) : null)
                }
                className={fieldCls}
              >
                <option value="">همه</option>
                {tafsil3Options.map((ft) => (
                  <option key={ft.id} value={ft.id}>
                    {ft.code ? `${ft.code} - ` : ""}
                    {ft.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* ارز */}
          {currencies.length > 1 && (
            <div className="lg:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
                ارز گزارش
              </label>
              <div className="relative">
                <select
                  value={selectedCurrencyId ?? ""}
                  onChange={(e) =>
                    onCurrencyChange(e.target.value ? Number(e.target.value) : null)
                  }
                  className={fieldCls}
                >
                  <option value="">همه ارزها (معادل پایه)</option>
                  {currencies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code ? `${c.code} - ` : ""}
                      {c.title || c.name || String(c.id)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
