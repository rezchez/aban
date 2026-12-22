"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  FileCheck2,
  HelpCircle,
  Info,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getTaxWorkspaceHealth,
  inquireTaxStatusBatch,
  removeBatchFromTaxWorkspace,
  removeSingleFromTaxWorkspace,
  runTaxQuickAction,
  searchTaxWorkspace,
  sendBatchToTaxSystem,
  sendSingleToTaxSystem,
  validateTaxBatch,
  type TaxHealthResponse,
  type TaxWorkspaceRow,
} from "@/lib/api/tax-workspace";
import { ApiError } from "@/lib/api/client";
import { useTopBarSticky } from "@/lib/use-topbar-sticky";
import { useSyncedTableScroll } from "@/lib/use-synced-table-scroll";

const STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  not_sent: {
    label: "ارسال نشده",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  pending: {
    label: "در انتظار",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  sent: {
    label: "ارسال شده",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  finalized: {
    label: "تایید نهایی",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  failed: {
    label: "خطا در ارسال",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  cancelled: {
    label: "ابطال شده",
    className: "bg-zinc-100 text-zinc-600 border-zinc-200",
  },
};

function formatNumber(val: unknown): string {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return "-";
  return new Intl.NumberFormat("fa-IR").format(num);
}

function formatDate(raw: unknown): string {
  if (!raw || typeof raw !== "string") return "-";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export default function TaxWorkspacePage() {
  const params = useParams<{ businessId: string }>();
  const businessId = Number(params?.businessId ?? 0);
  const topBarSticky = useTopBarSticky();
  const {
    headerTableRef: taxHeaderRef,
    bodyScrollRef: taxBodyRef,
    handleBodyScroll: handleTaxBodyScroll,
  } = useSyncedTableScroll();

  const [healthLoading, setHealthLoading] = useState(false);
  const [health, setHealth] = useState<TaxHealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [rows, setRows] = useState<TaxWorkspaceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [documentType, setDocumentType] = useState<string>("");
  const [taxStatus, setTaxStatus] = useState<string>("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [errorModalRow, setErrorModalRow] = useState<TaxWorkspaceRow | null>(
    null
  );
  const [showHelp, setShowHelp] = useState(false);

  const showToast = useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });
      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 4500);
    },
    []
  );

  const loadHealth = useCallback(async () => {
    if (!businessId) return;
    setHealthLoading(true);
    setHealthError(null);
    try {
      const res = await getTaxWorkspaceHealth(businessId);
      setHealth(res);
    } catch (err) {
      setHealthError(
        err instanceof ApiError ? err.message : "خطا در بررسی سلامت سامانه مودیان"
      );
      setHealth({ healthy: false });
    } finally {
      setHealthLoading(false);
    }
  }, [businessId]);

  const loadRows = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const res = await searchTaxWorkspace(businessId, {
        page,
        limit,
        search: search || undefined,
        document_type: documentType || undefined,
        tax_status: taxStatus || undefined,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      });
      setRows(res.items);
      setTotal(res.total);
      setStatusCounts(res.status_counts);
      setSelectedIds([]);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در دریافت لیست کارپوشه"
      );
    } finally {
      setLoading(false);
    }
  }, [
    businessId,
    page,
    limit,
    search,
    documentType,
    taxStatus,
    fromDate,
    toDate,
    showToast,
  ]);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const healthMessage = useMemo(() => {
    if (healthError) return healthError;
    if (!health?.checks) return null;
    const msgs = Object.values(health.checks)
      .map((c) => c?.message)
      .filter((m): m is string => Boolean(m));
    return msgs.length > 0 ? msgs.join(" · ") : null;
  }, [health, healthError]);

  const allSelected =
    rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(rows.map((r) => r.id));
    }
  };

  const toggleSelectRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBatchSend = async () => {
    if (selectedIds.length === 0) return;
    setBusyAction(true);
    try {
      const res = await sendBatchToTaxSystem(businessId, selectedIds);
      showToast(
        "success",
        res.message || `${selectedIds.length} صورتحساب در صف ارسال قرار گرفت.`
      );
      await loadRows();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در ارسال گروهی"
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleBatchInquire = async () => {
    if (selectedIds.length === 0) return;
    setBusyAction(true);
    try {
      const res = await inquireTaxStatusBatch(businessId, selectedIds);
      showToast("success", res.message || "استعلام وضعیت انجام شد.");
      await loadRows();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در استعلام وضعیت"
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleBatchValidate = async () => {
    if (selectedIds.length === 0) return;
    setBusyAction(true);
    try {
      const res = await validateTaxBatch(businessId, selectedIds);
      showToast("success", res.message || "اعتبارسنجی گروهی انجام شد.");
      await loadRows();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در اعتبارسنجی گروهی"
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleBatchRemove = async () => {
    if (selectedIds.length === 0) return;
    setBusyAction(true);
    try {
      const res = await removeBatchFromTaxWorkspace(businessId, selectedIds);
      showToast("success", res.message || "موارد انتخابی از کارپوشه حذف شدند.");
      await loadRows();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در حذف گروهی"
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleSingleSend = async (row: TaxWorkspaceRow) => {
    setBusyAction(true);
    try {
      const res = await sendSingleToTaxSystem(businessId, row.id);
      showToast("success", res.message || "صورتحساب به سامانه مودیان ارسال شد.");
      await loadRows();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در ارسال صورتحساب"
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleSingleRemove = async (row: TaxWorkspaceRow) => {
    setBusyAction(true);
    try {
      const res = await removeSingleFromTaxWorkspace(businessId, row.id);
      showToast("success", res.message || "صورتحساب از کارپوشه حذف شد.");
      await loadRows();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در حذف از کارپوشه"
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleQuickAction = async (action: string) => {
    setBusyAction(true);
    try {
      const res = await runTaxQuickAction(businessId, action);
      showToast("success", res.message || "عملیات با موفقیت انجام شد.");
      await loadRows();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در اجرای عملیات سریع"
      );
    } finally {
      setBusyAction(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <DashboardShell title="کارپوشه سامانه مودیان">
      <div className="space-y-4">
        {toast && (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Header & Health Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                کارپوشه سامانه مودیان
              </h1>
              <p className="text-xs text-slate-500">
                مدیریت ارسال صورتحساب‌های الکترونیکی و استعلام وضعیت در سامانه مودیان
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleQuickAction("inquire_pending")}
              disabled={busyAction}
            >
              <RefreshCw className="ml-1.5 h-3.5 w-3.5" />
              استعلام موارد در انتظار
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowHelp(true)}
            >
              <HelpCircle className="ml-1.5 h-3.5 w-3.5" />
              راهنما
            </Button>
            <Link href={`/business/${businessId}/settings/tax`}>
              <Button variant="outline" size="sm">
                <Settings className="ml-1.5 h-3.5 w-3.5" />
                تنظیمات مودیان
              </Button>
            </Link>
          </div>
        </div>

        {/* Health Check Strip */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
            health?.healthy
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
              : "border-amber-200 bg-amber-50/70 text-amber-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {health?.healthy ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 text-amber-600" />
            )}
            <span className="font-medium">
              {healthLoading
                ? "در حال بررسی اتصال به سامانه مودیان..."
                : health?.healthy
                  ? "اتصال و پیکربندی سامانه مودیان آماده است"
                  : "پیکربندی سامانه مودیان نیاز به بررسی دارد"}
            </span>
            {healthMessage && (
              <span className="text-slate-600">— {healthMessage}</span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={loadHealth}
            disabled={healthLoading}
            className="h-7 px-2 text-xs"
          >
            بررسی مجدد
          </Button>
        </div>

        {/* Status Summary Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTaxStatus("");
              setPage(1);
            }}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              taxStatus === ""
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            همه ({formatNumber(total)})
          </button>
          {Object.entries(STATUS_META).map(([key, meta]) => {
            const count = statusCounts[key] ?? 0;
            const active = taxStatus === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTaxStatus(active ? "" : key);
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {meta.label} ({formatNumber(count)})
              </button>
            );
          })}
        </div>

        {/* Filters & Batch Actions */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setSearch(searchInput.trim());
                    setPage(1);
                  }
                }}
                placeholder="جستجو بر اساس شماره فاکتور یا طرف حساب..."
                className="pr-9 text-sm"
              />
            </div>

            <select
              value={documentType}
              onChange={(e) => {
                setDocumentType(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
            >
              <option value="">همه انواع فاکتور</option>
              <option value="invoice_sales">فاکتور فروش</option>
              <option value="invoice_sales_return">برگشت از فروش</option>
            </select>

            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="text-sm"
              title="از تاریخ"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="text-sm"
              title="تا تاریخ"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={handleBatchSend}
                disabled={selectedIds.length === 0 || busyAction}
              >
                <CloudUpload className="ml-1.5 h-3.5 w-3.5" />
                ارسال انتخاب‌شده‌ها ({selectedIds.length})
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleBatchInquire}
                disabled={selectedIds.length === 0 || busyAction}
              >
                <RefreshCw className="ml-1.5 h-3.5 w-3.5" />
                استعلام وضعیت ({selectedIds.length})
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleBatchValidate}
                disabled={selectedIds.length === 0 || busyAction}
              >
                <ShieldCheck className="ml-1.5 h-3.5 w-3.5" />
                اعتبارسنجی ({selectedIds.length})
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleBatchRemove}
                disabled={selectedIds.length === 0 || busyAction}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="ml-1.5 h-3.5 w-3.5" />
                حذف از کارپوشه ({selectedIds.length})
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearch("");
                  setSearchInput("");
                  setDocumentType("");
                  setTaxStatus("");
                  setFromDate("");
                  setToDate("");
                  setPage(1);
                }}
              >
                پاک‌کردن فیلترها
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={loadRows}
                disabled={loading}
              >
                <RefreshCw
                  className={`ml-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                بروزرسانی
              </Button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="rounded-t-2xl">
            <div
              className={`sticky z-10 overflow-hidden rounded-t-2xl border-b border-slate-200 bg-slate-50/95 backdrop-blur ${
                topBarSticky ? "top-14 sm:top-16" : "top-0"
              }`}
            >
              <table
                ref={taxHeaderRef}
                className="w-full min-w-max sm:min-w-full table-fixed text-right text-sm will-change-transform"
              >
                <colgroup>
                  <col style={{ width: "44px", minWidth: "44px" }} />
                  <col style={{ width: "100px", minWidth: "100px" }} />
                  <col style={{ width: "120px", minWidth: "120px" }} />
                  <col style={{ width: "110px", minWidth: "110px" }} />
                  <col style={{ width: "160px", minWidth: "160px" }} />
                  <col style={{ width: "120px", minWidth: "120px" }} />
                  <col style={{ width: "130px", minWidth: "130px" }} />
                  <col style={{ width: "170px", minWidth: "170px" }} />
                  <col style={{ width: "120px", minWidth: "120px" }} />
                </colgroup>
                <thead className="text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-3">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </th>
                    <th className="px-3 py-3">شماره</th>
                    <th className="px-3 py-3">نوع سند</th>
                    <th className="px-3 py-3">تاریخ</th>
                    <th className="px-3 py-3">طرف حساب</th>
                    <th className="px-3 py-3">مبلغ کل</th>
                    <th className="px-3 py-3">وضعیت مالیاتی</th>
                    <th className="px-3 py-3">شماره مالیاتی / پیگیری</th>
                    <th className="px-3 py-3 text-left">عملیات</th>
                  </tr>
                </thead>
              </table>
            </div>
            <div
              ref={taxBodyRef}
              onScroll={handleTaxBodyScroll}
              className="overflow-x-auto overscroll-x-contain"
            >
              <table className="w-full min-w-max sm:min-w-full table-fixed text-right text-sm">
                <colgroup>
                  <col style={{ width: "44px", minWidth: "44px" }} />
                  <col style={{ width: "100px", minWidth: "100px" }} />
                  <col style={{ width: "120px", minWidth: "120px" }} />
                  <col style={{ width: "110px", minWidth: "110px" }} />
                  <col style={{ width: "160px", minWidth: "160px" }} />
                  <col style={{ width: "120px", minWidth: "120px" }} />
                  <col style={{ width: "130px", minWidth: "130px" }} />
                  <col style={{ width: "170px", minWidth: "170px" }} />
                  <col style={{ width: "120px", minWidth: "120px" }} />
                </colgroup>
                <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      در حال بارگذاری اطلاعات کارپوشه...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      هیچ صورتحسابی در کارپوشه یافت نشد.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const statusKey = row.tax_status ?? "not_sent";
                    const statusMeta = STATUS_META[statusKey] ?? {
                      label: statusKey,
                      className: "bg-slate-100 text-slate-700 border-slate-200",
                    };
                    const canSend =
                      !row.tax_cancelled_in_modian &&
                      statusKey !== "sent" &&
                      statusKey !== "finalized";
                    const canRemove =
                      statusKey !== "sent" && statusKey !== "finalized";
                    const hasError = Boolean(
                      row.tax_error_message ||
                        row.tax_last_error ||
                        row.tax_validation_errors
                    );

                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(row.id)}
                            onChange={() => toggleSelectRow(row.id)}
                            className="h-4 w-4 rounded border-slate-300"
                          />
                        </td>
                        <td className="px-3 py-3 font-medium text-slate-900">
                          {row.code ?? row.id}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {row.document_type_name || row.document_type || "-"}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {formatDate(row.document_date)}
                        </td>
                        <td className="px-3 py-3 text-slate-700">
                          {row.person_name || row.counterparty || "-"}
                        </td>
                        <td className="px-3 py-3 font-medium text-slate-900">
                          {formatNumber(row.total_amount)}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.className}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-slate-500">
                          {row.tax_id || row.reference_number || "-"}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {canSend && (
                              <button
                                type="button"
                                onClick={() => handleSingleSend(row)}
                                disabled={busyAction}
                                title="ارسال به سامانه مودیان"
                                className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50"
                              >
                                <CloudUpload className="h-4 w-4" />
                              </button>
                            )}
                            {hasError && (
                              <button
                                type="button"
                                onClick={() => setErrorModalRow(row)}
                                title="مشاهده جزئیات خطا"
                                className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                              >
                                <Info className="h-4 w-4" />
                              </button>
                            )}
                            {canRemove && (
                              <button
                                type="button"
                                onClick={() => handleSingleRemove(row)}
                                disabled={busyAction}
                                title="حذف از کارپوشه"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                            <Link
                              href={`/business/${businessId}/invoice/${row.id}`}
                              title="باز کردن فاکتور"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>تعداد در صفحه:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
              >
                {[10, 25, 50, 75, 100, 500, 1000].map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <span>
                نمایش {rows.length} از {formatNumber(total)} مورد (صفحه{" "}
                {formatNumber(page)} از {formatNumber(totalPages)})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {page > 1 && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading}
                  onClick={() => setPage(1)}
                >
                  اولین صفحه
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                قبلی
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                بعدی
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages || loading}
                onClick={() => setPage(totalPages)}
              >
                آخرین صفحه
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Error Details Modal */}
      {errorModalRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                جزئیات خطای صورتحساب {errorModalRow.code ?? errorModalRow.id}
              </h3>
              <button
                type="button"
                onClick={() => setErrorModalRow(null)}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 space-y-2 overflow-y-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              {errorModalRow.tax_error_message && (
                <p>{errorModalRow.tax_error_message}</p>
              )}
              {errorModalRow.tax_last_error && (
                <p>{errorModalRow.tax_last_error}</p>
              )}
              {Boolean(errorModalRow.tax_validation_errors) && (
                <pre className="whitespace-pre-wrap font-mono text-[11px] text-rose-700">
                  {JSON.stringify(errorModalRow.tax_validation_errors, null, 2)}
                </pre>
              )}
            </div>
            <div className="mt-4 flex justify-end">
              <Button size="sm" onClick={() => setErrorModalRow(null)}>
                بستن
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                راهنمای کارپوشه سامانه مودیان
              </h3>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs leading-6 text-slate-600">
              <p>
                <strong>ارسال نشده:</strong> فاکتور در کارپوشه قرار دارد ولی هنوز
                به سامانه مودیان ارسال نشده است.
              </p>
              <p>
                <strong>در انتظار / ارسال شده:</strong> فاکتور ارسال شده و منتظر
                تایید نهایی از سوی سامانه مودیان است. می‌توانید با دکمه استعلام
                وضعیت، نتیجه را بروزرسانی کنید.
              </p>
              <p>
                <strong>تایید نهایی:</strong> صورتحساب با موفقیت در سامانه مودیان
                ثبت و تایید شده است.
              </p>
              <p>
                <strong>خطا در ارسال:</strong> ارسال با خطا مواجه شده است؛ روی
                آیکون اطلاعات کلیک کنید تا جزئیات خطا را ببینید.
              </p>
            </div>
            <div className="mt-4 flex justify-end">
              <Button size="sm" onClick={() => setShowHelp(false)}>
                متوجه شدم
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
