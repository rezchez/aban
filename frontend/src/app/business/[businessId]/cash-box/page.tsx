"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Vault,
  X,
} from "lucide-react";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { apiDownloadFile } from "@/lib/api/client";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import {
  treasuryApi,
  type BankAccountPayload,
  type BusinessCurrency,
  type TreasuryAccount,
} from "@/lib/api/treasury";

function formatBalance(val: number | null | undefined): string {
  if (val == null || Number.isNaN(val)) return "—";
  return val.toLocaleString("fa-IR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

interface FormState {
  code: string;
  name: string;
  currency_id: string;
  description: string;
  is_active: boolean;
  is_default: boolean;
}

const emptyForm: FormState = {
  code: "",
  name: "",
  currency_id: "",
  description: "",
  is_active: true,
  is_default: false,
};

export default function CashBoxPage() {
  const businessId = useRequiredBusinessId();

  const [items, setItems] = useState<TreasuryAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters & search
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">("all");
  const [defaultFilter, setDefaultFilter] = useState<"all" | "true" | "false">("all");
  const [currencyFilter, setCurrencyFilter] = useState<string>("all");

  // Currencies
  const [currencies, setCurrencies] = useState<BusinessCurrency[]>([]);

  // Selection
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TreasuryAccount | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<TreasuryAccount | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const currencyMap = useMemo(() => {
    const map: Record<number, string> = {};
    for (const c of currencies) {
      map[c.id] = `${c.title} (${c.code})`;
    }
    return map;
  }, [currencies]);

  const loadCurrencies = useCallback(async () => {
    if (businessId == null) return;
    try {
      const list = await treasuryApi.listBusinessCurrencies(businessId);
      setCurrencies(list);
    } catch {
      // ignore silently
    }
  }, [businessId]);

  const loadItems = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await treasuryApi.listCashBoxesPaginated(businessId, {
        page,
        page_size: pageSize,
        search: searchQuery || undefined,
        is_active: activeFilter === "all" ? undefined : activeFilter === "true",
        is_default: defaultFilter === "all" ? undefined : defaultFilter === "true",
        currency_id: currencyFilter === "all" ? undefined : Number(currencyFilter),
      });
      setItems(res.items);
      setTotal(res.total);
      setSelectedIds([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت لیست صندوق‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, pageSize, searchQuery, activeFilter, defaultFilter, currencyFilter]);

  useEffect(() => {
    loadCurrencies();
  }, [loadCurrencies]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === items.length && items.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((a) => a.id));
    }
  };

  const toggleSelectRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openAddModal = () => {
    setEditingItem(null);
    setForm({
      ...emptyForm,
      currency_id: currencies[0]?.id ? String(currencies[0].id) : "",
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (item: TreasuryAccount) => {
    setEditingItem(item);
    setForm({
      code: item.code ?? "",
      name: item.name ?? "",
      currency_id: item.currency_id != null ? String(item.currency_id) : "",
      description: item.description ?? "",
      is_active: item.is_active ?? true,
      is_default: item.is_default ?? false,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null) return;
    if (!form.name.trim()) {
      setFormError("عنوان صندوق الزامی است.");
      return;
    }

    setSaving(true);
    setFormError(null);

    const payload: BankAccountPayload = {
      name: form.name.trim(),
      code: form.code.trim() || null,
      currency_id: form.currency_id ? Number(form.currency_id) : null,
      description: form.description.trim() || null,
      is_active: form.is_active,
      is_default: form.is_default,
    };

    try {
      if (editingItem) {
        await treasuryApi.updateCashBox(editingItem.id, payload);
        showSuccess("صندوق با موفقیت ویرایش شد.");
      } else {
        await treasuryApi.createCashBox(businessId, payload);
        showSuccess("صندوق جدید با موفقیت ثبت شد.");
      }
      setFormOpen(false);
      await loadItems();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره صندوق");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSingle = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await treasuryApi.deleteCashBox(deleteTarget.id);
      setDeleteTarget(null);
      showSuccess("صندوق با موفقیت حذف شد.");
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف صندوق");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (businessId == null || selectedIds.length === 0) return;
    setDeleting(true);
    try {
      await treasuryApi.bulkDeleteCashBoxes(businessId, selectedIds);
      setBulkDeleteOpen(false);
      showSuccess(`${selectedIds.length.toLocaleString("fa-IR")} صندوق حذف شد.`);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف گروهی صندوق‌ها");
      setBulkDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = (type: "excel" | "pdf") => {
    if (businessId == null) return;
    const url = `/api/v1/cash-registers/businesses/${businessId}/cash-registers/export/${type}`;
    void apiDownloadFile(url, { method: "POST", body: JSON.stringify({}) });
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const activeCount = useMemo(
    () => items.filter((a) => a.is_active !== false).length,
    [items]
  );
  const totalBalance = useMemo(
    () => items.reduce((sum, a) => sum + (a.balance ?? 0), 0),
    [items]
  );

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="صندوق‌ها" onRefresh={loadItems} isLoading={loading}>
      <div dir="rtl" className="mx-auto max-w-[1440px] space-y-5">
        {/* Top Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Vault className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">صندوق‌ها</h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {total.toLocaleString("fa-IR")} مورد
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                مدیریت صندوق‌های نقدی، ارز پایه، وضعیت فعال‌سازی و گردش حساب
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={buildBusinessPath(businessId, "accounts")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              حساب‌های بانکی
            </Link>
            <Link
              href={buildBusinessPath(businessId, "petty-cash")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              تنخواه‌گردان‌ها
            </Link>
            <Link
              href={buildBusinessPath(businessId, "checks")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              چک‌ها
            </Link>

            <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />

            <button
              type="button"
              onClick={() => handleExport("excel")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-4 w-4" />
              اکسل
            </button>
            <button
              type="button"
              onClick={() => handleExport("pdf")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
            >
              <FileText className="h-4 w-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={loadItems}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setBulkDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-red-700"
              >
                <Trash2 className="h-4 w-4" />
                حذف انتخاب‌شده‌ها ({selectedIds.length.toLocaleString("fa-IR")})
              </button>
            )}

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              افزودن صندوق
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">تعداد کل صندوق‌ها</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {total.toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">صندوق‌های فعال (در این صفحه)</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600">
              {activeCount.toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">مجموع موجودی (در این صفحه)</div>
            <div
              className={`mt-1 flex items-center gap-1.5 text-2xl font-bold ${
                totalBalance < 0 ? "text-red-600" : "text-slate-900"
              }`}
            >
              {totalBalance < 0 && <AlertTriangle className="h-5 w-5 text-red-500" />}
              {formatBalance(totalBalance)}
            </div>
          </div>
        </div>

        {/* Alerts */}
        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Search & Filters */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="جستجو بر اساس کد، عنوان یا توضیحات..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeFilter}
              onChange={(e) => {
                setPage(1);
                setActiveFilter(e.target.value as "all" | "true" | "false");
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-amber-500"
            >
              <option value="all">وضعیت: همه</option>
              <option value="true">فقط فعال</option>
              <option value="false">فقط غیرفعال</option>
            </select>

            <select
              value={defaultFilter}
              onChange={(e) => {
                setPage(1);
                setDefaultFilter(e.target.value as "all" | "true" | "false");
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-amber-500"
            >
              <option value="all">پیش‌فرض: همه</option>
              <option value="true">پیش‌فرض: بله</option>
              <option value="false">پیش‌فرض: خیر</option>
            </select>

            {currencies.length > 0 && (
              <select
                value={currencyFilter}
                onChange={(e) => {
                  setPage(1);
                  setCurrencyFilter(e.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-amber-500"
              >
                <option value="all">ارز: همه</option>
                {currencies.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.title} ({c.code})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <RefreshCw className="h-6 w-6 animate-spin text-amber-600" />
              <span>در حال بارگذاری صندوق‌ها...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Vault className="h-6 w-6" />
              </div>
              <div className="text-sm font-medium text-slate-700">
                صندوقی یافت نشد.
              </div>
              <button
                type="button"
                onClick={openAddModal}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <Plus className="h-4 w-4" />
                افزودن صندوق
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[780px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={items.length > 0 && selectedIds.length === items.length}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      />
                    </th>
                    <th className="w-12 px-2 py-3 text-center">ردیف</th>
                    <th className="px-3 py-3 text-center">کد</th>
                    <th className="px-3 py-3">عنوان</th>
                    <th className="px-3 py-3">ارز</th>
                    <th className="px-3 py-3 text-center">وضعیت</th>
                    <th className="px-3 py-3 text-center">پیش‌فرض</th>
                    <th className="px-3 py-3 text-left">موجودی</th>
                    <th className="px-3 py-3 text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row, index) => {
                    const isSelected = selectedIds.includes(row.id);
                    const isNegative = (row.balance ?? 0) < 0;
                    const rowNumber = (page - 1) * pageSize + index + 1;

                    return (
                      <tr
                        key={row.id}
                        className={`transition hover:bg-slate-50/80 ${
                          isSelected ? "bg-amber-50/50" : ""
                        }`}
                      >
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(row.id)}
                            className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                          />
                        </td>
                        <td className="px-2 py-3 text-center text-slate-500">
                          {rowNumber.toLocaleString("fa-IR")}
                        </td>
                        <td className="px-3 py-3 text-center font-mono text-slate-600">
                          {row.code || "—"}
                        </td>
                        <td className="px-3 py-3 font-medium">
                          <Link
                            href={buildBusinessPath(
                              businessId,
                              `reports/kardex?cash_register_ids=${row.id}`
                            )}
                            className="text-blue-600 underline decoration-blue-300 underline-offset-4 hover:text-blue-800"
                          >
                            {row.name}
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {row.currency_id != null
                            ? currencyMap[row.currency_id] ?? "نامشخص"
                            : "—"}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              row.is_active !== false
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {row.is_active !== false ? "فعال" : "غیرفعال"}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              row.is_default
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {row.is_default ? "بله" : "خیر"}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-left font-mono">
                          <div className="inline-flex items-center justify-end gap-1">
                            {isNegative && (
                              <AlertTriangle className="h-4 w-4 text-red-500" />
                            )}
                            <span
                              className={
                                isNegative
                                  ? "font-semibold text-red-600"
                                  : "font-medium text-slate-900"
                              }
                            >
                              {formatBalance(row.balance)}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(row)}
                              title="ویرایش"
                              className="rounded-md p-1.5 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(row)}
                              title="حذف"
                              className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {!loading && total > 0 && (
            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:flex-row">
              <div className="flex items-center gap-2">
                <span>تعداد در صفحه:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPage(1);
                    setPageSize(Number(e.target.value));
                  }}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs outline-none"
                >
                  <option value={20}>۲۰</option>
                  <option value={50}>۵۰</option>
                  <option value={100}>۱۰۰</option>
                </select>
                <span>
                  صفحه {page.toLocaleString("fa-IR")} از {totalPages.toLocaleString("fa-IR")}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                  قبلی
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  بعدی
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingItem ? "ویرایش صندوق" : "افزودن صندوق"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    عنوان صندوق <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="مثلاً: صندوق اصلی"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">کد</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">ارز</label>
                <select
                  value={form.currency_id}
                  onChange={(e) => setForm({ ...form, currency_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500"
                >
                  <option value="">انتخاب ارز...</option>
                  {currencies.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.title} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">توضیحات</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  فعال است
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.is_default}
                    onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                  صندوق پیش‌فرض
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-amber-600 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {saving ? "در حال ذخیره..." : editingItem ? "ذخیره تغییرات" : "ثبت صندوق"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">حذف صندوق</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف صندوق <span className="font-semibold text-slate-900">«{deleteTarget.name}»</span> اطمینان دارید؟
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteSingle}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "در حال حذف..." : "حذف"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Modal */}
      {bulkDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">حذف گروهی صندوق‌ها</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف {selectedIds.length.toLocaleString("fa-IR")} صندوق انتخاب‌شده اطمینان دارید؟
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkDeleteOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleBulkDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "در حال حذف..." : "حذف همه"}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
