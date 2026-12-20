"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DataTable } from "@/components/common/DataTable";
import { useTopBarSticky } from "@/lib/use-topbar-sticky";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Landmark,
  MoreVertical,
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
  const topBarSticky = useTopBarSticky();
  const businessId = useRequiredBusinessId();

  const [items, setItems] = useState<TreasuryAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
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
  const [openRowMenuId, setOpenRowMenuId] = useState<number | null>(null);
  const [rowMenuPos, setRowMenuPos] = useState<{ top: number; right: number } | null>(null);
  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [autoFitKey, setAutoFitKey] = useState(0);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = window.localStorage.getItem(`accounts_hidden_columns_${businessId}`);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const toggleColumnVisibility = (key: string) => {
    setHiddenColumns((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      try {
        window.localStorage.setItem(`accounts_hidden_columns_${businessId}`, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetVisibleColumns = () => {
    setHiddenColumns([]);
    try {
      window.localStorage.removeItem(`accounts_hidden_columns_${businessId}`);
    } catch {
      // ignore storage errors
    }
  };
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

            <button
              type="button"
              onClick={() => setShowColumnsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Columns3 className="h-3.5 w-3.5" />
              تنظیمات ستون‌ها
            </button>
            <button
              type="button"
              onClick={() => setAutoFitKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              متعادل‌سازی ستون‌ها
            </button>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-clip rounded-2xl border border-slate-200 bg-white shadow-sm">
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
            <DataTable
              data={items}
              rowKey={(acc) => acc.id}
              loading={loading}
              emptyMessage="حساب بانکی یافت نشد."
              page={page}
              pageSize={pageSize}
              total={total}
              autoFitKey={autoFitKey}
              onPageChange={setPage}
              onPageSizeChange={(s) => {
                setPage(1);
                setPageSize(s);
              }}
              columns={([
                {
                  key: "select",
                  width: 44,
                  sortable: false,
                  headerClassName: "text-center",
                  className: "text-center",
                  header: (
                    <input
                      type="checkbox"
                      checked={items.length > 0 && selectedIds.length === items.length}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                  ),
                  render: (acc: TreasuryAccount) => (
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(acc.id)}
                      onChange={() => toggleSelectRow(acc.id)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                  ),
                },
                {
                  key: "actions",
                  header: "عملیات",
                  width: 64,
                  sortable: false,
                  headerClassName: "text-center",
                  className: "text-center",
                  render: (acc: TreasuryAccount) => (
                    <div className="relative inline-flex justify-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          if (openRowMenuId === acc.id) {
                            setOpenRowMenuId(null);
                            setRowMenuPos(null);
                          } else {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setRowMenuPos({
                              top: rect.bottom + 4,
                              right: window.innerWidth - rect.right,
                            });
                            setOpenRowMenuId(acc.id);
                          }
                        }}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-200"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openRowMenuId === acc.id && rowMenuPos && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              setRowMenuPos(null);
                            }}
                          />
                          <div
                            style={{ top: rowMenuPos.top, right: rowMenuPos.right }}
                            className="fixed z-50 w-32 rounded-lg border border-slate-200 bg-white py-1 text-right shadow-lg"
                          >
                            <Link
                              href={buildBusinessPath(
                                businessId,
                                `reports/kardex?bank_account_ids=${acc.id}`
                              )}
                              onClick={() => {
                                setOpenRowMenuId(null);
                                setRowMenuPos(null);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              مشاهده گردش
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenRowMenuId(null);
                                setRowMenuPos(null);
                                openEditModal(acc);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              ویرایش
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenRowMenuId(null);
                                setRowMenuPos(null);
                                setDeleteTarget(acc);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              حذف
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ),
                },
                {
                  key: "row",
                  header: "ردیف",
                  width: 56,
                  sortable: false,
                  className: "text-center text-slate-500",
                  render: (_acc: TreasuryAccount, index: number) =>
                    ((page - 1) * pageSize + index + 1).toLocaleString("fa-IR"),
                },
                {
                  key: "code",
                  header: "کد",
                  width: 80,
                  className: "text-center font-mono text-slate-700",
                  render: (acc: TreasuryAccount) => acc.code ?? "—",
                },
                {
                  key: "name",
                  header: "عنوان",
                  width: 170,
                  render: (acc: TreasuryAccount) => (
                    <Link
                      href={buildBusinessPath(
                        businessId,
                        `reports/kardex?bank_account_ids=${acc.id}`
                      )}
                      className="font-medium text-blue-600 hover:underline"
                    >
                      {acc.name}
                    </Link>
                  ),
                },
                {
                  key: "branch",
                  header: "شعبه",
                  width: 120,
                  className: "text-slate-600",
                  render: (acc: TreasuryAccount) => acc.branch || "—",
                },
                {
                  key: "account_number",
                  header: "شماره حساب",
                  width: 140,
                  className: "font-mono text-slate-700",
                  render: (acc: TreasuryAccount) => acc.account_number || "—",
                },
                {
                  key: "sheba_number",
                  header: "شماره شبا",
                  width: 180,
                  className: "font-mono text-slate-600",
                  render: (acc: TreasuryAccount) => acc.sheba_number || "—",
                },
                {
                  key: "card_number",
                  header: "شماره کارت",
                  width: 150,
                  className: "font-mono text-slate-600",
                  render: (acc: TreasuryAccount) => acc.card_number || "—",
                },
                {
                  key: "account_owner",
                  header: "صاحب حساب",
                  width: 130,
                  className: "text-slate-700",
                  render: () => "—",
                },
                {
                  key: "pos_number",
                  header: "شماره پوز",
                  width: 120,
                  className: "font-mono text-slate-600",
                  render: (acc: TreasuryAccount) => acc.pos_number || "—",
                },
                {
                  key: "currency_id",
                  header: "ارز",
                  width: 80,
                  render: (acc: TreasuryAccount) => acc.currency_id ?? "—",
                },
                {
                  key: "is_active",
                  header: "وضعیت",
                  width: 90,
                  className: "text-center",
                  render: (acc: TreasuryAccount) => (
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        acc.is_active !== false
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {acc.is_active !== false ? "فعال" : "غیرفعال"}
                    </span>
                  ),
                },
                {
                  key: "is_default",
                  header: "پیش‌فرض",
                  width: 80,
                  className: "text-center",
                  render: (acc: TreasuryAccount) => (acc.is_default ? "بله" : "—"),
                },
                {
                  key: "balance",
                  header: "موجودی",
                  width: 140,
                  className: "text-left",
                  render: (acc: TreasuryAccount) => {
                    const isNegative = (acc.balance ?? 0) < 0;
                    return (
                      <div className="flex items-center justify-end gap-1">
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
                    );
                  },
                },
              ]).filter((col) => col.key === "select" || col.key === "actions" || !hiddenColumns.includes(col.key))}
            />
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
      {showColumnsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setShowColumnsModal(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Columns3 className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">تنظیمات ستون‌ها</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowColumnsModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 overflow-y-auto p-5 text-xs sm:grid-cols-2">
              {[
                { key: "row", label: "ردیف", hasData: items.length > 0 },
                { key: "code", label: "کد", hasData: items.some((a) => Boolean(a.code)) },
                { key: "name", label: "عنوان", hasData: items.some((a) => Boolean(a.name)) },
                { key: "branch", label: "شعبه", hasData: items.some((a) => Boolean(a.branch)) },
                {
                  key: "account_number",
                  label: "شماره حساب",
                  hasData: items.some((a) => Boolean(a.account_number)),
                },
                {
                  key: "sheba_number",
                  label: "شماره شبا",
                  hasData: items.some((a) => Boolean(a.sheba_number)),
                },
                {
                  key: "card_number",
                  label: "شماره کارت",
                  hasData: items.some((a) => Boolean(a.card_number)),
                },
                { key: "account_owner", label: "صاحب حساب", hasData: false },
                {
                  key: "pos_number",
                  label: "شماره پوز",
                  hasData: items.some((a) => Boolean(a.pos_number)),
                },
                {
                  key: "currency_id",
                  label: "ارز",
                  hasData: items.some((a) => a.currency_id != null),
                },
                { key: "is_active", label: "وضعیت", hasData: items.length > 0 },
                { key: "is_default", label: "پیش‌فرض", hasData: items.length > 0 },
                {
                  key: "balance",
                  label: "موجودی",
                  hasData: items.some((a) => a.balance != null && Number(a.balance) !== 0),
                },
              ].map((col) => {
                const visible = !hiddenColumns.includes(col.key);
                return (
                  <label
                    key={col.key}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-slate-700 hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={visible}
                        onChange={() => toggleColumnVisibility(col.key)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                      />
                      <span>{col.label}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        col.hasData
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {col.hasData ? "دارای داده" : "بدون داده"}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs">
              <button
                type="button"
                onClick={resetVisibleColumns}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
              >
                نمایش همه
              </button>
              <button
                type="button"
                onClick={() => setShowColumnsModal(false)}
                className="rounded-lg bg-blue-600 px-4 py-1.5 font-semibold text-white hover:bg-blue-700"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
