"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { personsApi } from "@/lib/api/persons";
import { buildBusinessPath } from "@/lib/business-route";
import type { PersonRecord } from "@/types/person";

function formatBalance(val: number | null | undefined): string {
  if (val == null || Number.isNaN(val)) return "—";
  return Math.abs(val).toLocaleString("fa-IR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export default function BusinessPersonsPage() {
  const { businessId, canAddSection } = useBusiness();

  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Search & filters
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">("all");

  // Selection
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Delete modals
  const [deleteTarget, setDeleteTarget] = useState<PersonRecord | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPersons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await personsApi.listPersonsPaginated(businessId, {
        page,
        page_size: pageSize,
        search: searchQuery || undefined,
        is_active: activeFilter === "all" ? undefined : activeFilter === "true",
      });
      setPersons(res.items);
      setTotal(res.total);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت لیست اشخاص");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, pageSize, searchQuery, activeFilter]);

  useEffect(() => {
    void loadPersons();
  }, [loadPersons]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const handleDeleteSingle = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await personsApi.deletePerson(deleteTarget.id);
      setDeleteTarget(null);
      showSuccess("شخص با موفقیت حذف شد.");
      await loadPersons();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف شخص");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setDeleting(true);
    try {
      await personsApi.bulkDeletePersons(businessId, selectedIds);
      setBulkDeleteOpen(false);
      showSuccess(`${selectedIds.length.toLocaleString("fa-IR")} شخص حذف شد.`);
      await loadPersons();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف گروهی اشخاص");
      setBulkDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = (type: "excel" | "pdf") => {
    const url = `/api/v1/persons/businesses/${businessId}/persons/export/${type}?business_id=${businessId}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const totalBalance = useMemo(
    () => persons.reduce((sum, p) => sum + (p.balance ?? 0), 0),
    [persons]
  );

  return (
    <DashboardShell
      pageTitle="اشخاص و طرف‌حساب‌ها"
      onRefresh={() => void loadPersons()}
      isLoading={loading}
    >
      <div dir="rtl" className="mx-auto max-w-[1440px] space-y-5">
        {/* Top Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">اشخاص و طرف‌حساب‌ها</h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {total.toLocaleString("fa-IR")} مورد
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                مدیریت مشتریان، تامین‌کنندگان، اطلاعات تماس و مانده حساب اشخاص
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              onClick={() => void loadPersons()}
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

            {canAddSection("people") && (
              <Link
                href={buildBusinessPath(businessId, "persons/new")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                ثبت شخص جدید
              </Link>
            )}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">تعداد کل اشخاص</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {total.toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">خالص مانده (در این صفحه)</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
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
            <button type="button" onClick={() => setError(null)}>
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
              placeholder="جستجو بر اساس نام، نام مستعار، کد، موبایل، تلفن یا کد ملی..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white"
            />
          </div>

          <select
            value={activeFilter}
            onChange={(e) => {
              setPage(1);
              setActiveFilter(e.target.value as "all" | "true" | "false");
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="all">وضعیت: همه</option>
            <option value="true">فقط فعال</option>
            <option value="false">فقط غیرفعال</option>
          </select>
        </div>

        {/* Data Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <RefreshCw className="h-6 w-6 animate-spin text-indigo-600" />
              <span>در حال بارگذاری اشخاص...</span>
            </div>
          ) : persons.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              هیچ شخصی یافت نشد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={persons.length > 0 && selectedIds.length === persons.length}
                        onChange={() =>
                          setSelectedIds(
                            selectedIds.length === persons.length
                              ? []
                              : persons.map((p) => p.id)
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                    </th>
                    <th className="w-12 px-2 py-3 text-center">ردیف</th>
                    <th className="px-3 py-3 text-center">کد</th>
                    <th className="px-3 py-3">نام / عنوان</th>
                    <th className="px-3 py-3">موبایل</th>
                    <th className="px-3 py-3">تلفن</th>
                    <th className="px-3 py-3">ایمیل</th>
                    <th className="px-3 py-3 text-left">مانده حساب</th>
                    <th className="px-3 py-3 text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {persons.map((p, idx) => {
                    const rowNumber = (page - 1) * pageSize + idx + 1;
                    const isSelected = selectedIds.includes(p.id);
                    const displayName =
                      p.alias_name || p.nikename || p.name || `شخص #${p.id}`;
                    const balance = p.balance ?? 0;

                    return (
                      <tr
                        key={p.id}
                        className={`transition hover:bg-slate-50/80 ${
                          isSelected ? "bg-indigo-50/40" : ""
                        }`}
                      >
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(p.id)
                                  ? prev.filter((x) => x !== p.id)
                                  : [...prev, p.id]
                              )
                            }
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                          />
                        </td>
                        <td className="px-2 py-3 text-center text-slate-500">
                          {rowNumber.toLocaleString("fa-IR")}
                        </td>
                        <td className="px-3 py-3 text-center font-mono text-slate-600">
                          {p.code || "—"}
                        </td>
                        <td className="px-3 py-3 font-medium">
                          <Link
                            href={buildBusinessPath(
                              businessId,
                              `reports/kardex?person_ids=${p.id}`
                            )}
                            className="text-blue-600 underline decoration-blue-300 underline-offset-4 hover:text-blue-800"
                          >
                            {displayName}
                          </Link>
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-700" dir="ltr">
                          {p.mobile || "—"}
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-700" dir="ltr">
                          {p.phone || p.tel || "—"}
                        </td>
                        <td className="px-3 py-3 text-slate-600">{p.email || "—"}</td>
                        <td className="px-3 py-3 text-left font-mono">
                          <span
                            className={`font-semibold ${
                              balance > 0
                                ? "text-emerald-700"
                                : balance < 0
                                ? "text-rose-700"
                                : "text-slate-700"
                            }`}
                          >
                            {formatBalance(balance)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            title="حذف"
                            className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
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
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                  قبلی
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  بعدی
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">حذف شخص</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف <span className="font-semibold text-slate-900">«{deleteTarget.alias_name || deleteTarget.nikename || deleteTarget.name}»</span> اطمینان دارید؟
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
            <h3 className="text-base font-bold text-slate-900">حذف گروهی اشخاص</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف {selectedIds.length.toLocaleString("fa-IR")} شخص انتخاب‌شده اطمینان دارید؟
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
