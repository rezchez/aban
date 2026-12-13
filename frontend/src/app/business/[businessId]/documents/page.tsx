"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Layers,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { apiRequest } from "@/lib/api/client";

interface AccountingDocument {
  id: number;
  code?: string | number | null;
  document_code?: string | number | null;
  document_date?: string | null;
  document_date_raw?: string | null;
  document_type?: string | null;
  document_type_name?: string | null;
  description?: string | null;
  total_debit?: number | null;
  total_credit?: number | null;
  amount?: number | null;
  status?: string | null;
  is_balanced?: boolean;
}

interface DocumentsResponse {
  items?: AccountingDocument[];
  total?: number;
  pagination?: {
    total?: number;
    page?: number;
    per_page?: number;
  };
}

function formatMoney(val: number | null | undefined): string {
  if (val == null || Number.isNaN(val)) return "—";
  return val.toLocaleString("fa-IR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export default function DocumentsPage() {
  const businessId = useRequiredBusinessId();

  const [items, setItems] = useState<AccountingDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Selection
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Delete modals
  const [deleteTarget, setDeleteTarget] = useState<AccountingDocument | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Document details modal
  const [detailDoc, setDetailDoc] = useState<AccountingDocument | null>(null);
  const [detailLines, setDetailLines] = useState<
    Array<{
      id?: number;
      account_code?: string;
      account_name?: string;
      tafsil_name?: string;
      person_name?: string;
      description?: string;
      debit?: number;
      credit?: number;
    }>
  >([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const openDocumentDetails = async (doc: AccountingDocument) => {
    if (businessId == null) return;
    setDetailDoc(doc);
    setDetailLines([]);
    setDetailLoading(true);
    try {
      const res = await apiRequest<{
        lines?: Array<{
          id?: number;
          account_code?: string;
          account_name?: string;
          tafsil_name?: string;
          person_name?: string;
          description?: string;
          debit?: number;
          credit?: number;
        }>;
        items?: Array<{
          id?: number;
          account_code?: string;
          account_name?: string;
          tafsil_name?: string;
          person_name?: string;
          description?: string;
          debit?: number;
          credit?: number;
        }>;
      }>(`/api/v1/businesses/${businessId}/documents/${doc.id}`, {
        method: "GET",
      });
      setDetailLines(res.lines ?? res.items ?? []);
    } catch {
      setDetailLines([]);
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadDocuments = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DocumentsResponse>(
        `/api/v1/businesses/${businessId}/documents`,
        {
          method: "POST",
          body: JSON.stringify({
            page,
            page_size: pageSize,
            take: pageSize,
            skip: (page - 1) * pageSize,
            ...(searchQuery ? { search: searchQuery } : {}),
            ...(fromDate ? { from_date: fromDate } : {}),
            ...(toDate ? { to_date: toDate } : {}),
          }),
        }
      );
      const list = res.items ?? [];
      setItems(list);
      setTotal(res.pagination?.total ?? res.total ?? list.length);
      setSelectedIds([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت اسناد حسابداری");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, pageSize, searchQuery, fromDate, toDate]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const handleDeleteSingle = async () => {
    if (businessId == null || !deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/v1/businesses/${businessId}/documents/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      showSuccess("سند با موفقیت حذف شد.");
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف سند");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (businessId == null || selectedIds.length === 0) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/v1/businesses/${businessId}/documents/bulk-delete`, {
        method: "POST",
        body: JSON.stringify({ ids: selectedIds }),
      });
      setBulkDeleteOpen(false);
      showSuccess(`${selectedIds.length.toLocaleString("fa-IR")} سند حذف شد.`);
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف گروهی اسناد");
      setBulkDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = (type: "excel" | "pdf") => {
    if (businessId == null) return;
    const url = `/api/v1/businesses/${businessId}/documents/export/${type}?business_id=${businessId}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const totalDebit = useMemo(
    () => items.reduce((s, r) => s + (r.total_debit ?? r.amount ?? 0), 0),
    [items]
  );
  const totalCredit = useMemo(
    () => items.reduce((s, r) => s + (r.total_credit ?? r.amount ?? 0), 0),
    [items]
  );
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (businessId == null) return null;

  return (
    <DashboardShell
      pageTitle="اسناد حسابداری"
      onRefresh={() => void loadDocuments()}
      isLoading={loading}
    >
      <div dir="rtl" className="mx-auto max-w-[1440px] space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Layers className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">اسناد حسابداری</h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {total.toLocaleString("fa-IR")} سند
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                مشاهده، جستجو، فیلتر و مدیریت اسناد حسابداری ثبت‌شده
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={buildBusinessPath(businessId, "chart-of-accounts")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              سرفصل حساب‌ها
            </Link>
            <Link
              href={buildBusinessPath(businessId, "reports/kardex")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              گزارش کاردکس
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
              onClick={() => void loadDocuments()}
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
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">تعداد کل اسناد</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {total.toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">جمع بدهکار (این صفحه)</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600">
              {formatMoney(totalDebit)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">جمع بستانکار (این صفحه)</div>
            <div className="mt-1 text-2xl font-bold text-rose-600">
              {formatMoney(totalCredit)}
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

        {/* Search & Date Filters */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="جستجو در کد سند، نوع سند یا توضیحات..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPage(1);
                setFromDate(e.target.value);
              }}
              title="از تاریخ"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-500"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPage(1);
                setToDate(e.target.value);
              }}
              title="تا تاریخ"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
              <span>در حال بارگذاری اسناد...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              هیچ سندی یافت نشد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={items.length > 0 && selectedIds.length === items.length}
                        onChange={() =>
                          setSelectedIds(
                            selectedIds.length === items.length ? [] : items.map((i) => i.id)
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                    </th>
                    <th className="w-12 px-2 py-3 text-center">ردیف</th>
                    <th className="px-3 py-3 text-center">کد سند</th>
                    <th className="px-3 py-3">تاریخ</th>
                    <th className="px-3 py-3">نوع سند</th>
                    <th className="px-3 py-3">توضیحات</th>
                    <th className="px-3 py-3 text-left">بدهکار</th>
                    <th className="px-3 py-3 text-left">بستانکار</th>
                    <th className="px-3 py-3 text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((doc, idx) => {
                    const rowNumber = (page - 1) * pageSize + idx + 1;
                    const isSelected = selectedIds.includes(doc.id);
                    return (
                      <tr
                        key={doc.id}
                        className={`transition hover:bg-slate-50/80 ${
                          isSelected ? "bg-blue-50/40" : ""
                        }`}
                      >
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(doc.id)
                                  ? prev.filter((x) => x !== doc.id)
                                  : [...prev, doc.id]
                              )
                            }
                            className="h-4 w-4 rounded border-slate-300 text-blue-600"
                          />
                        </td>
                        <td className="px-2 py-3 text-center text-slate-500">
                          {rowNumber.toLocaleString("fa-IR")}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => void openDocumentDetails(doc)}
                            className="inline-flex rounded-md border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono font-semibold text-blue-700 transition hover:bg-blue-100"
                          >
                            {doc.document_code ?? doc.code ?? "—"}
                          </button>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-700">
                          {doc.document_date || doc.document_date_raw || "—"}
                        </td>
                        <td className="px-3 py-3 text-slate-700">
                          {doc.document_type_name || doc.document_type || "—"}
                        </td>
                        <td className="max-w-xs truncate px-3 py-3 text-slate-600" title={doc.description ?? ""}>
                          {doc.description || "—"}
                        </td>
                        <td className="px-3 py-3 text-left font-mono text-emerald-700">
                          {formatMoney(doc.total_debit ?? doc.amount)}
                        </td>
                        <td className="px-3 py-3 text-left font-mono text-rose-700">
                          {formatMoney(doc.total_credit ?? doc.amount)}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(doc)}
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

      {/* Document Details Modal */}
      {detailDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  جزئیات سند حسابداری #{detailDoc.document_code ?? detailDoc.code ?? detailDoc.id}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  تاریخ: {detailDoc.document_date || detailDoc.document_date_raw || "—"} | نوع:{" "}
                  {detailDoc.document_type_name || detailDoc.document_type || "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailDoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailDoc.description && (
              <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <span className="font-semibold">توضیحات: </span>
                {detailDoc.description}
              </div>
            )}

            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              {detailLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                  <RefreshCw className="h-4 w-4 animate-spin text-blue-600" />
                  <span>در حال بارگذاری آرتیکل‌های سند...</span>
                </div>
              ) : detailLines.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  آرتیکلی برای این سند ثبت نشده است.
                </div>
              ) : (
                <table className="w-full text-right text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-center">ردیف</th>
                      <th className="px-3 py-2.5">حساب</th>
                      <th className="px-3 py-2.5">تفصیلی</th>
                      <th className="px-3 py-2.5">شرح</th>
                      <th className="px-3 py-2.5 text-left">بدهکار</th>
                      <th className="px-3 py-2.5 text-left">بستانکار</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detailLines.map((line, i) => (
                      <tr key={line.id ?? i} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 text-center text-slate-500">
                          {(i + 1).toLocaleString("fa-IR")}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-800">
                          {line.account_code ? `${line.account_code} - ` : ""}
                          {line.account_name || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {line.tafsil_name || line.person_name || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{line.description || "—"}</td>
                        <td className="px-3 py-2.5 text-left font-mono text-emerald-700">
                          {line.debit ? formatMoney(line.debit) : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-left font-mono text-rose-700">
                          {line.credit ? formatMoney(line.credit) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailDoc(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">حذف سند حسابداری</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف این سند حسابداری اطمینان دارید؟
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
            <h3 className="text-base font-bold text-slate-900">حذف گروهی اسناد</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف {selectedIds.length.toLocaleString("fa-IR")} سند انتخاب‌شده اطمینان دارید؟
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
