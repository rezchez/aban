"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, RefreshCw, Search, Filter, X } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { apiRequest } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AccountOption {
  id: number;
  code: string;
  name: string;
  account_type?: string;
  parent_id?: number | null;
}

interface TafsilItem {
  id: number;
  type: "person" | "bank_account" | "cash_register" | "petty_cash" | string;
  code?: string;
  name: string;
  label?: string;
}

interface DetailedTafsilRow {
  id?: number;
  document_id?: number;
  document_code?: string;
  document_date?: string;
  jalali_date?: string;
  description?: string;
  account_code?: string;
  account_name?: string;
  tafsil1_name?: string;
  tafsil_name?: string;
  debit?: number | string;
  credit?: number | string;
  balance?: number | string;
  [key: string]: unknown;
}

function fmtAmount(v: unknown): string {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "۰";
  return Math.round(n).toLocaleString("fa-IR");
}

export default function DetailedTafsilPage() {
  const { businessId } = useBusiness();

  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [tafsilItems, setTafsilItems] = useState<TafsilItem[]>([]);

  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [selectedTafsilKey, setSelectedTafsilKey] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [search, setSearch] = useState<string>("");

  const [rows, setRows] = useState<DetailedTafsilRow[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId == null) return;
    let active = true;
    (async () => {
      try {
        const [accRes, tafRes] = await Promise.all([
          apiRequest<AccountOption[] | { items?: AccountOption[] }>(
            `/api/v1/businesses/${businessId}/accounts`
          ),
          apiRequest<TafsilItem[] | { items?: TafsilItem[] }>(
            `/api/v1/businesses/${businessId}/reports/tafsil1-items`
          ),
        ]);
        if (!active) return;
        const accList = Array.isArray(accRes) ? accRes : accRes?.items ?? [];
        const tafList = Array.isArray(tafRes) ? tafRes : tafRes?.items ?? [];
        setAccounts(accList);
        setTafsilItems(tafList);
      } catch {
        // Keep page usable even if metadata endpoints partially fail
      }
    })();
    return () => {
      active = false;
    };
  }, [businessId]);

  const loadReport = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        skip: 0,
        take: 200,
        sort_desc: false,
      };
      if (selectedAccountId) {
        payload.account_ids = [Number(selectedAccountId)];
      }
      if (selectedTafsilKey) {
        const [tType, tIdStr] = selectedTafsilKey.split(":");
        const tId = Number(tIdStr);
        if (Number.isFinite(tId) && tId > 0) {
          if (tType === "person") payload.person_ids = [tId];
          else if (tType === "bank_account") payload.bank_account_ids = [tId];
          else if (tType === "cash_register") payload.cash_register_ids = [tId];
          else if (tType === "petty_cash") payload.petty_cash_ids = [tId];
        }
      }
      if (dateFrom.trim()) payload.date_from = dateFrom.trim();
      if (dateTo.trim()) payload.date_to = dateTo.trim();
      if (search.trim()) payload.search = search.trim();

      const res = await apiRequest<{
        items?: DetailedTafsilRow[];
        pagination?: { total?: number };
      }>(`/api/v1/businesses/${businessId}/reports/detailed-tafsil`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const list = Array.isArray(res?.items) ? res.items : [];
      setRows(list);
      setTotal(res?.pagination?.total ?? list.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت گزارش دفتر تفصیلی");
    } finally {
      setLoading(false);
    }
  }, [businessId, selectedAccountId, selectedTafsilKey, dateFrom, dateTo, search]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const totals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    for (const r of rows) {
      debit += Number(r.debit ?? 0) || 0;
      credit += Number(r.credit ?? 0) || 0;
    }
    return { debit, credit, balance: debit - credit };
  }, [rows]);

  const clearFilters = () => {
    setSelectedAccountId("");
    setSelectedTafsilKey("");
    setDateFrom("");
    setDateTo("");
    setSearch("");
  };

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="دفتر تفصیلی">
      <div dir="rtl" className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold text-slate-900">دفتر تفصیلی</h1>
              <p className="text-xs text-slate-500">
                انتخاب حساب (کل / معین / دارای تفصیل)، انتخاب تفصیل و بازه زمانی برای مشاهده ریز گردش‌ها
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={clearFilters}>
                <X className="ml-1 h-4 w-4" />
                پاک کردن فیلترها
              </Button>
              <Button size="sm" onClick={() => void loadReport()} disabled={loading}>
                {loading ? (
                  <Loader2 className="ml-1 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="ml-1 h-4 w-4" />
                )}
                نمایش گزارش
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1 text-xs font-medium text-slate-700">
              <span>انتخاب حساب (کل / معین)</span>
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                <option value="">همه حساب‌ها</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={String(acc.id)}>
                    {acc.code} - {acc.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium text-slate-700">
              <span>انتخاب تفصیل (شخص / بانک / صندوق)</span>
              <select
                value={selectedTafsilKey}
                onChange={(e) => setSelectedTafsilKey(e.target.value)}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                <option value="">همه تفصیل‌ها</option>
                {tafsilItems.map((item) => (
                  <option key={`${item.type}:${item.id}`} value={`${item.type}:${item.id}`}>
                    {item.code ? `${item.code} - ` : ""}
                    {item.label || item.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium text-slate-700">
              <span>از تاریخ</span>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9"
              />
            </label>

            <label className="space-y-1 text-xs font-medium text-slate-700">
              <span>تا تاریخ</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9"
              />
            </label>

            <label className="space-y-1 text-xs font-medium text-slate-700">
              <span>جستجو در شرح / سند</span>
              <div className="relative">
                <Search className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجو..."
                  className="h-9 pr-8"
                />
              </div>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs text-slate-500">تعداد ردیف‌ها</div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {total.toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs text-slate-500">جمع بدهکار</div>
            <div className="mt-1 text-base font-bold text-emerald-700">
              {fmtAmount(totals.debit)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs text-slate-500">جمع بستانکار</div>
            <div className="mt-1 text-base font-bold text-rose-700">
              {fmtAmount(totals.credit)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs text-slate-500">مانده</div>
            <div className="mt-1 text-base font-bold text-slate-900">
              {fmtAmount(totals.balance)}
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[780px] border-collapse text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="px-3 py-2.5">ردیف</th>
                <th className="px-3 py-2.5">تاریخ</th>
                <th className="px-3 py-2.5">شماره سند</th>
                <th className="px-3 py-2.5">حساب</th>
                <th className="px-3 py-2.5">تفصیل</th>
                <th className="px-3 py-2.5">شرح</th>
                <th className="px-3 py-2.5">بدهکار</th>
                <th className="px-3 py-2.5">بستانکار</th>
                <th className="px-3 py-2.5">مانده</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-emerald-700" />
                    در حال بارگذاری گردش‌ها...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    <Filter className="mx-auto mb-2 h-5 w-5 text-slate-400" />
                    گردشی برای فیلتر انتخاب‌شده یافت نشد.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr
                    key={`${r.id ?? r.document_id ?? "row"}-${idx}`}
                    className="border-b border-slate-100 hover:bg-slate-50/70"
                  >
                    <td className="px-3 py-2 text-xs text-slate-500">
                      {(idx + 1).toLocaleString("fa-IR")}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs text-slate-700">
                      {r.jalali_date || r.document_date || "-"}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs font-medium text-slate-800">
                      {r.document_code || r.document_id || "-"}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-800">
                      {r.account_code ? `${r.account_code} - ` : ""}
                      {r.account_name || "-"}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-700">
                      {r.tafsil1_name || r.tafsil_name || "-"}
                    </td>
                    <td className="max-w-[280px] truncate px-3 py-2 text-xs text-slate-700">
                      {r.description || "-"}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs font-medium text-emerald-700">
                      {fmtAmount(r.debit)}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs font-medium text-rose-700">
                      {fmtAmount(r.credit)}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs font-semibold text-slate-900">
                      {fmtAmount(r.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
