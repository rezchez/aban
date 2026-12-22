"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath } from "@/lib/business-route";
import {
  INVOICE_TYPE_OPTIONS,
  invoicesApi,
  invoiceTypeLabel,
  type InvoiceDetail,
  type InvoiceListItem,
} from "@/lib/api/invoices";
import { toApiDate } from "@/lib/jalali";
import { formatNumber } from "@/lib/utils";

export default function BusinessInvoicePage() {
  const { businessId, selectedFiscalYearId: fiscalYearId, canAddSection } = useBusiness();

  const [items, setItems] = useState<InvoiceListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"" | "final" | "proforma">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [detailId, setDetailId] = useState<number | null>(null);
  const [detail, setDetail] = useState<InvoiceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<InvoiceListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fromApi = fromDate.trim() ? toApiDate(fromDate) : null;
      const toApi = toDate.trim() ? toApiDate(toDate) : null;
      if (fromDate.trim() && !fromApi) {
        setError("فرمت تاریخ «از» نامعتبر است. مثال: 1405/01/01");
        setLoading(false);
        return;
      }
      if (toDate.trim() && !toApi) {
        setError("فرمت تاریخ «تا» نامعتبر است. مثال: 1405/12/29");
        setLoading(false);
        return;
      }
      const res = await invoicesApi.searchInvoices(businessId, {
        page,
        limit: pageSize,
        search: searchQuery || undefined,
        documentType: typeFilter || undefined,
        isProforma:
          statusFilter === "final" ? false : statusFilter === "proforma" ? true : undefined,
        fromDate: fromApi || undefined,
        toDate: toApi || undefined,
        fiscalYearId,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت فاکتورها");
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [
    businessId,
    page,
    pageSize,
    searchQuery,
    typeFilter,
    statusFilter,
    fromDate,
    toDate,
    fiscalYearId,
  ]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const openDetails = async (id: number) => {
    setDetailId(id);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await invoicesApi.getInvoice(businessId, id, fiscalYearId);
      setDetail(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت جزئیات فاکتور");
      setDetailId(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDownloadPdf = async (invoice: InvoiceListItem | InvoiceDetail) => {
    setDownloadingId(invoice.id);
    setError(null);
    try {
      await invoicesApi.downloadPdf(businessId, invoice.id, fiscalYearId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت خروجی PDF");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await invoicesApi.deleteInvoice(businessId, deleteTarget.id, fiscalYearId);
      setDeleteTarget(null);
      setSuccess("فاکتور با موفقیت حذف شد.");
      setTimeout(() => setSuccess(null), 3000);
      await loadInvoices();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف فاکتور");
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const detailTotals = useMemo(() => {
    const lines = detail?.product_lines ?? [];
    let gross = 0;
    let discount = 0;
    let tax = 0;
    let net = 0;
    for (const ln of lines) {
      const qty = Number(ln.quantity ?? 0);
      const unitPrice = Number(ln.unit_price ?? 0);
      const lineTotal = Number(ln.line_total ?? qty * unitPrice);
      gross += qty * unitPrice;
      discount += Number(ln.line_discount ?? 0);
      tax += Number(ln.tax_amount ?? 0);
      net += lineTotal;
    }
    return { gross, discount, tax, net };
  }, [detail]);

  return (
    <DashboardShell pageTitle="فاکتورهای خرید و فروش">
      <div className="space-y-4" dir="rtl">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
            {success}
          </div>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">فاکتورهای خرید و فروش</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              لیست، جستجو، مشاهده و ثبت فاکتورهای فروش، خرید، برگشتی‌ها و تولید
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadInvoices()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>
            {canAddSection("invoices") && (
              <Link
                href={buildBusinessPath(businessId, "invoice/new")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                فاکتور جدید
              </Link>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="جستجوی شماره فاکتور، طرف حساب یا توضیحات..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-xs outline-none focus:border-indigo-400 focus:bg-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | "final" | "proforma");
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 outline-none"
            >
              <option value="">همه وضعیت‌ها</option>
              <option value="final">قطعی</option>
              <option value="proforma">پیش‌نویس</option>
            </select>
            <input
              type="text"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              placeholder="از تاریخ 1405/01/01"
              dir="ltr"
              className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-400"
            />
            <input
              type="text"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              placeholder="تا تاریخ 1405/12/29"
              dir="ltr"
              className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-400"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => {
                setTypeFilter("");
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                typeFilter === ""
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              همه فاکتورها
            </button>
            {INVOICE_TYPE_OPTIONS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => {
                  setTypeFilter(t.value);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  typeFilter === t.value
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">شماره</th>
                  <th className="px-4 py-3 font-semibold">نوع</th>
                  <th className="px-4 py-3 font-semibold">طرف حساب</th>
                  <th className="px-4 py-3 font-semibold">تاریخ</th>
                  <th className="px-4 py-3 font-semibold">مبلغ کل</th>
                  <th className="px-4 py-3 font-semibold">پرداخت‌شده</th>
                  <th className="px-4 py-3 font-semibold">مانده</th>
                  <th className="px-4 py-3 font-semibold">وضعیت</th>
                  <th className="px-4 py-3 font-semibold">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-indigo-600" />
                      در حال بارگذاری فاکتورها...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-14 text-center text-slate-400">
                      <FileText className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                      فاکتوری یافت نشد.
                      {canAddSection("invoices") && (
                        <div className="mt-3">
                          <Link
                            href={buildBusinessPath(businessId, "invoice/new")}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            ثبت اولین فاکتور
                          </Link>
                        </div>
                      )}
                    </td>
                  </tr>
                ) : (
                  items.map((inv) => {
                    const isProforma = Boolean(inv.is_proforma);
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-bold text-indigo-700">
                          {inv.code ?? inv.id}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {inv.document_type_name || invoiceTypeLabel(inv.document_type)}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {inv.counterparty || inv.person_name || "—"}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600">
                          {inv.document_date || "—"}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                          {formatNumber(Math.round(Number(inv.total_amount ?? 0)))}
                        </td>
                        <td className="px-4 py-3 font-mono text-emerald-700">
                          {inv.paid_amount != null
                            ? formatNumber(Math.round(Number(inv.paid_amount)))
                            : "—"}
                        </td>
                        <td className="px-4 py-3 font-mono text-rose-600">
                          {inv.remaining_amount != null
                            ? formatNumber(Math.round(Number(inv.remaining_amount)))
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              isProforma
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {isProforma ? "پیش‌نویس" : "قطعی"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void openDetails(inv.id)}
                              title="مشاهده"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <Link
                              href={buildBusinessPath(businessId, `invoice/${inv.id}/edit`)}
                              title="ویرایش"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => void handleDownloadPdf(inv)}
                              title="خروجی PDF"
                              disabled={downloadingId === inv.id}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 disabled:opacity-40"
                            >
                              {downloadingId === inv.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(inv)}
                              title="حذف"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {!loading && total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <div>
                نمایش {(page - 1) * pageSize + 1} تا{" "}
                {Math.min(page * pageSize, total).toLocaleString("fa-IR")} از{" "}
                {total.toLocaleString("fa-IR")} فاکتور
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none"
                >
                  <option value={10}>۱۰ ردیف</option>
                  <option value={20}>۲۰ ردیف</option>
                  <option value={50}>۵۰ ردیف</option>
                  <option value={100}>۱۰۰ ردیف</option>
                </select>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 p-1 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <span className="px-1 font-medium">
                  صفحه {page.toLocaleString("fa-IR")} از {totalPages.toLocaleString("fa-IR")}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-200 p-1 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detail modal */}
      {detailId != null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          dir="rtl"
        >
          <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">
                جزئیات فاکتور {detail?.code ?? detailId}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setDetailId(null);
                  setDetail(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {detailLoading || !detail ? (
                <div className="flex items-center justify-center py-12 text-sm text-slate-500">
                  <Loader2 className="ml-2 h-5 w-5 animate-spin text-indigo-600" />
                  در حال بارگذاری جزئیات...
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-4">
                    <div>
                      <div className="text-slate-500">نوع فاکتور</div>
                      <div className="mt-0.5 font-semibold text-slate-800">
                        {invoiceTypeLabel(detail.document_type)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">تاریخ</div>
                      <div className="mt-0.5 font-semibold text-slate-800">
                        {detail.document_date || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">طرف حساب</div>
                      <div className="mt-0.5 font-semibold text-slate-800">
                        {detail.counterparty ||
                          detail.person_name ||
                          (detail.extra_info?.person_id
                            ? `شخص #${detail.extra_info.person_id}`
                            : "—")}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">وضعیت</div>
                      <div className="mt-0.5 font-semibold text-slate-800">
                        {detail.is_proforma ? "پیش‌نویس" : "قطعی"}
                      </div>
                    </div>
                  </div>

                  {detail.description && (
                    <div className="rounded-xl border border-slate-200 px-4 py-3">
                      <span className="text-slate-500">شرح: </span>
                      <span className="text-slate-800">{detail.description}</span>
                    </div>
                  )}

                  <div className="overflow-x-auto overscroll-x-contain rounded-xl border border-slate-200">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 font-semibold">#</th>
                          <th className="px-3 py-2 font-semibold">کالا / خدمت</th>
                          <th className="px-3 py-2 font-semibold">تعداد</th>
                          <th className="px-3 py-2 font-semibold">قیمت واحد</th>
                          <th className="px-3 py-2 font-semibold">تخفیف</th>
                          <th className="px-3 py-2 font-semibold">مالیات</th>
                          <th className="px-3 py-2 font-semibold">جمع</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(detail.product_lines ?? []).map((ln, idx) => (
                          <tr key={ln.id ?? idx}>
                            <td className="px-3 py-2 text-slate-500">
                              {(idx + 1).toLocaleString("fa-IR")}
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-medium text-slate-800">
                                {ln.product_name || ln.description || "—"}
                              </div>
                              {ln.product_code ? (
                                <div className="text-[10px] text-slate-400">
                                  {ln.product_code}
                                </div>
                              ) : null}
                              {ln.description && ln.product_name ? (
                                <div className="text-[10px] text-slate-500">
                                  {ln.description}
                                </div>
                              ) : null}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {formatNumber(Number(ln.quantity ?? 0))}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {formatNumber(Math.round(Number(ln.unit_price ?? 0)))}
                            </td>
                            <td className="px-3 py-2 font-mono text-rose-600">
                              {formatNumber(Math.round(Number(ln.line_discount ?? 0)))}
                            </td>
                            <td className="px-3 py-2 font-mono text-amber-600">
                              {formatNumber(Math.round(Number(ln.tax_amount ?? 0)))}
                            </td>
                            <td className="px-3 py-2 font-mono font-semibold text-slate-800">
                              {formatNumber(Math.round(Number(ln.line_total ?? 0)))}
                            </td>
                          </tr>
                        ))}
                        {(detail.product_lines ?? []).length === 0 && (
                          <tr>
                            <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                              ردیفی ثبت نشده است.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-4 sm:grid-cols-4">
                    <div className="flex items-center justify-between sm:block">
                      <span className="text-slate-500">جمع ناخالص</span>
                      <div className="font-mono font-semibold text-slate-800">
                        {formatNumber(Math.round(detailTotals.gross))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:block">
                      <span className="text-slate-500">تخفیف</span>
                      <div className="font-mono font-semibold text-rose-600">
                        {formatNumber(Math.round(detailTotals.discount))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:block">
                      <span className="text-slate-500">مالیات</span>
                      <div className="font-mono font-semibold text-amber-600">
                        {formatNumber(Math.round(detailTotals.tax))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:block">
                      <span className="text-slate-500">مبلغ قابل پرداخت</span>
                      <div className="font-mono font-bold text-indigo-700">
                        {formatNumber(
                          Math.round(Number(detail.total_amount ?? detailTotals.net ?? 0))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
              <div className="flex items-center gap-2">
                {detail && (
                  <>
                    <Link
                      href={buildBusinessPath(businessId, `invoice/${detail.id}/edit`)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      ویرایش فاکتور
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleDownloadPdf(detail)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Download className="h-3.5 w-3.5" />
                      خروجی PDF
                    </button>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailId(null);
                  setDetail(null);
                }}
                className="rounded-lg bg-slate-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          dir="rtl"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">حذف فاکتور</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف فاکتور{" "}
              <span className="font-semibold">{deleteTarget.code ?? deleteTarget.id}</span>{" "}
              اطمینان دارید؟ این عملیات قابل بازگشت نیست.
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
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                حذف فاکتور
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
