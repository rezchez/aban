"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Landmark,
  Plus,
  RefreshCw,
  Search,
  Trash2,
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
  branch: string;
  account_number: string;
  sheba_number: string;
  card_number: string;
  owner_name: string;
  pos_number: string;
  payment_id: string;
  currency_id: string;
  description: string;
  is_active: boolean;
  is_default: boolean;
}

const emptyForm: FormState = {
  code: "",
  name: "",
  branch: "",
  account_number: "",
  sheba_number: "",
  card_number: "",
  owner_name: "",
  pos_number: "",
  payment_id: "",
  currency_id: "",
  description: "",
  is_active: true,
  is_default: false,
};

export default function BankAccountsPage() {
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
  const [editingAccount, setEditingAccount] = useState<TreasuryAccount | null>(null);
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
      // ignore silently if currencies endpoint is unavailable
    }
  }, [businessId]);

  const loadAccounts = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await treasuryApi.listBankAccountsPaginated(businessId, {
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
      setError(e instanceof Error ? e.message : "خطا در دریافت حساب‌های بانکی");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, pageSize, searchQuery, activeFilter, defaultFilter, currencyFilter]);

  useEffect(() => {
    loadCurrencies();
  }, [loadCurrencies]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  // Debounce search input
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
    setEditingAccount(null);
    setForm({
      ...emptyForm,
      currency_id: currencies[0]?.id ? String(currencies[0].id) : "",
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (account: TreasuryAccount) => {
    setEditingAccount(account);
    setForm({
      code: account.code ?? "",
      name: account.name ?? "",
      branch: account.branch ?? "",
      account_number: account.account_number ?? "",
      sheba_number: account.sheba_number ?? "",
      card_number: account.card_number ?? "",
      owner_name: account.owner_name ?? "",
      pos_number: account.pos_number ?? "",
      payment_id: account.payment_id ?? "",
      currency_id: account.currency_id != null ? String(account.currency_id) : "",
      description: account.description ?? "",
      is_active: account.is_active ?? true,
      is_default: account.is_default ?? false,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null) return;
    if (!form.name.trim()) {
      setFormError("عنوان حساب بانکی الزامی است.");
      return;
    }

    setSaving(true);
    setFormError(null);

    const payload: BankAccountPayload = {
      name: form.name.trim(),
      code: form.code.trim() || null,
      branch: form.branch.trim() || null,
      account_number: form.account_number.trim() || null,
      sheba_number: form.sheba_number.trim() || null,
      card_number: form.card_number.trim() || null,
      owner_name: form.owner_name.trim() || null,
      pos_number: form.pos_number.trim() || null,
      payment_id: form.payment_id.trim() || null,
      currency_id: form.currency_id ? Number(form.currency_id) : null,
      description: form.description.trim() || null,
      is_active: form.is_active,
      is_default: form.is_default,
    };

    try {
      if (editingAccount) {
        await treasuryApi.updateBankAccount(editingAccount.id, payload);
        showSuccess("حساب بانکی با موفقیت ویرایش شد.");
      } else {
        await treasuryApi.createBankAccount(businessId, payload);
        showSuccess("حساب بانکی جدید با موفقیت ثبت شد.");
      }
      setFormOpen(false);
      await loadAccounts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره حساب بانکی");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSingle = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await treasuryApi.deleteBankAccount(deleteTarget.id);
      setDeleteTarget(null);
      showSuccess("حساب بانکی با موفقیت حذف شد.");
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف حساب بانکی");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (businessId == null || selectedIds.length === 0) return;
    setDeleting(true);
    try {
      await treasuryApi.bulkDeleteBankAccounts(businessId, selectedIds);
      setBulkDeleteOpen(false);
      showSuccess(`${selectedIds.length.toLocaleString("fa-IR")} حساب بانکی حذف شد.`);
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف گروهی حساب‌ها");
      setBulkDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = (type: "excel" | "pdf") => {
    if (businessId == null) return;
    const url = `/api/v1/bank-accounts/businesses/${businessId}/bank-accounts/export/${type}`;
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
    <DashboardShell pageTitle="حساب‌های بانکی" onRefresh={loadAccounts} isLoading={loading}>
      <div dir="rtl" className="mx-auto max-w-[1440px] space-y-5">
        {/* Top Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Landmark className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">حساب‌های بانکی</h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {total.toLocaleString("fa-IR")} مورد
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                مدیریت حساب‌های بانکی، شماره‌های شبا و کارت، وضعیت فعال‌سازی و گردش حساب
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={buildBusinessPath(businessId, "cash-box")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              صندوق‌ها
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
              title="خروجی اکسل"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-4 w-4" />
              اکسل
            </button>
            <button
              type="button"
              onClick={() => handleExport("pdf")}
              title="خروجی PDF"
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
            >
              <FileText className="h-4 w-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={loadAccounts}
              title="بروزرسانی"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              افزودن حساب بانکی
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">تعداد کل حساب‌ها</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {total.toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">حساب‌های فعال (در این صفحه)</div>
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
              placeholder="جستجو بر اساس کد، عنوان، شعبه، شماره حساب، شبا، کارت، صاحب حساب یا پوز..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeFilter}
              onChange={(e) => {
                setPage(1);
                setActiveFilter(e.target.value as "all" | "true" | "false");
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-500"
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
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-500"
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
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-500"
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
              <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
              <span>در حال بارگذاری حساب‌های بانکی...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Building2 className="h-6 w-6" />
              </div>
              <div className="text-sm font-medium text-slate-700">
                حساب بانکی یافت نشد.
              </div>
              <p className="text-xs text-slate-500">
                برای شروع یک حساب بانکی جدید اضافه کنید یا فیلترها را تغییر دهید.
              </p>
              <button
                type="button"
                onClick={openAddModal}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                افزودن حساب بانکی
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1150px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={items.length > 0 && selectedIds.length === items.length}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                    </th>
                    <th className="w-12 px-2 py-3 text-center">ردیف</th>
                    <th className="px-3 py-3 text-center">کد</th>
                    <th className="px-3 py-3">عنوان</th>
                    <th className="px-3 py-3">شعبه</th>
                    <th className="px-3 py-3">شماره حساب</th>
                    <th className="px-3 py-3">شماره شبا</th>
                    <th className="px-3 py-3">شماره کارت</th>
                    <th className="px-3 py-3">صاحب حساب</th>
                    <th className="px-3 py-3">شماره پوز</th>
                    <th className="px-3 py-3">ارز</th>
                    <th className="px-3 py-3 text-center">وضعیت</th>
                    <th className="px-3 py-3 text-center">پیش‌فرض</th>
                    <th className="px-3 py-3 text-left">موجودی</th>
                    <th className="px-3 py-3 text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((acc, index) => {
                    const isSelected = selectedIds.includes(acc.id);
                    const isNegative = (acc.balance ?? 0) < 0;
                    const rowNumber = (page - 1) * pageSize + index + 1;

                    return (
                      <tr
                        key={acc.id}
                        className={`transition hover:bg-slate-50/80 ${
                          isSelected ? "bg-blue-50/50" : ""
                        }`}
                      >
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(acc.id)}
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                        </td>
                        <td className="px-2 py-3 text-center text-slate-500">
                          {rowNumber.toLocaleString("fa-IR")}
                        </td>
                        <td className="px-3 py-3 text-center font-mono text-slate-600">
                          {acc.code || "—"}
                        </td>
                        <td className="px-3 py-3 font-medium">
                          <Link
                            href={buildBusinessPath(
                              businessId,
                              `reports/kardex?bank_account_ids=${acc.id}`
                            )}
                            className="text-blue-600 underline decoration-blue-300 underline-offset-4 hover:text-blue-800"
                          >
                            {acc.name}
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{acc.branch || "—"}</td>
                        <td className="px-3 py-3 font-mono text-slate-700">
                          {acc.account_number || "—"}
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-700">
                          {acc.sheba_number || "—"}
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-700">
                          {acc.card_number || "—"}
                        </td>
                        <td className="px-3 py-3 text-slate-700">{acc.owner_name || "—"}</td>
                        <td className="px-3 py-3 font-mono text-slate-600">
                          {acc.pos_number || "—"}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {acc.currency_id != null
                            ? currencyMap[acc.currency_id] ?? "نامشخص"
                            : "—"}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              acc.is_active !== false
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {acc.is_active !== false ? "فعال" : "غیرفعال"}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              acc.is_default
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {acc.is_default ? "بله" : "خیر"}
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
                              {formatBalance(acc.balance)}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(acc)}
                              title="ویرایش"
                              className="rounded-md p-1.5 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(acc)}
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
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingAccount ? "ویرایش حساب بانکی" : "افزودن حساب بانکی"}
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
                    عنوان حساب <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="مثلاً: بانک ملت - شعبه مرکزی"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">کد حساب</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="کد اختیاری"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شعبه</label>
                  <input
                    type="text"
                    value={form.branch}
                    onChange={(e) => setForm({ ...form, branch: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">نام صاحب حساب</label>
                  <input
                    type="text"
                    value={form.owner_name}
                    onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره حساب</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.account_number}
                    onChange={(e) => setForm({ ...form, account_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left font-mono text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره شبا</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.sheba_number}
                    onChange={(e) => setForm({ ...form, sheba_number: e.target.value })}
                    placeholder="IR..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left font-mono text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره کارت</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.card_number}
                    onChange={(e) => setForm({ ...form, card_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left font-mono text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره پوز</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.pos_number}
                    onChange={(e) => setForm({ ...form, pos_number: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left font-mono text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شناسه پرداخت</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.payment_id}
                    onChange={(e) => setForm({ ...form, payment_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left font-mono text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">ارز</label>
                  <select
                    value={form.currency_id}
                    onChange={(e) => setForm({ ...form, currency_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="">انتخاب ارز...</option>
                    {currencies.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.title} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">توضیحات</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  حساب فعال است
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.is_default}
                    onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  حساب پیش‌فرض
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
                  className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? "در حال ذخیره..." : editingAccount ? "ذخیره تغییرات" : "ثبت حساب بانکی"}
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
            <h3 className="text-base font-bold text-slate-900">حذف حساب بانکی</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف حساب بانکی <span className="font-semibold text-slate-900">«{deleteTarget.name}»</span> اطمینان دارید؟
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
            <h3 className="text-base font-bold text-slate-900">حذف گروهی حساب‌های بانکی</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف {selectedIds.length.toLocaleString("fa-IR")} حساب بانکی انتخاب‌شده اطمینان دارید؟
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
