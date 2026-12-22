"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Coins,
  FileText,
  Loader2,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  aiApi,
  type AiDailyRow,
  type AiInvoice,
  type AiTableResponse,
  type AiUsageLog,
  type AiUsageStats,
} from "@/lib/api/ai";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("fa-IR", { year: "numeric", month: "2-digit", day: "2-digit" });
}

function invoiceStatusLabel(status: string): string {
  switch (status) {
    case "paid":
      return "پرداخت‌شده";
    case "issued":
      return "صادرشده";
    case "pending":
      return "در انتظار";
    case "cancelled":
      return "لغوشده";
    case "unpaid":
      return "پرداخت‌نشده";
    default:
      return status;
  }
}

function isInvoicePayable(status: string): boolean {
  return ["issued", "pending", "unpaid"].includes(status);
}

function todayIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const LOGS_PAGE_SIZE = 20;

export default function AiUsagePage() {
  const businessId = useRequiredBusinessId();

  const [startDate, setStartDate] = useState(todayIsoDate(-30));
  const [endDate, setEndDate] = useState(todayIsoDate(0));
  const [appliedRange, setAppliedRange] = useState({ start: todayIsoDate(-30), end: todayIsoDate(0) });

  const [stats, setStats] = useState<AiUsageStats | null>(null);
  const [daily, setDaily] = useState<AiTableResponse<AiDailyRow> | null>(null);
  const [dailyPage, setDailyPage] = useState(0);
  const [logs, setLogs] = useState<AiUsageLog[]>([]);
  const [logsPage, setLogsPage] = useState(0);
  const [invoices, setInvoices] = useState<AiInvoice[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingTables, setLoadingTables] = useState(false);
  const [payingId, setPayingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const rangeStartIso = `${appliedRange.start}T00:00:00`;
  const rangeEndIso = `${appliedRange.end}T23:59:59`;

  const loadStats = useCallback(async () => {
    if (businessId == null) return;
    try {
      const [s, inv] = await Promise.all([
        aiApi.usage.getStats(businessId, {
          start_date: rangeStartIso,
          end_date: rangeEndIso,
        }),
        aiApi.usage.listInvoices(businessId, { limit: 50 }).catch(() => [] as AiInvoice[]),
      ]);
      setStats(s);
      setInvoices(inv);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت آمار استفاده");
    }
  }, [businessId, rangeStartIso, rangeEndIso]);

  const loadDaily = useCallback(
    async (page: number) => {
      if (businessId == null) return;
      try {
        const res = await aiApi.usage.getDailyTable({
          business_id: businessId,
          start_date: rangeStartIso,
          end_date: rangeEndIso,
          take: 10,
          skip: page * 10,
        });
        setDaily(res);
      } catch (err) {
        setDaily(null);
        setError(err instanceof Error ? err.message : "خطا در دریافت آمار روزانه");
      }
    },
    [businessId, rangeStartIso, rangeEndIso]
  );

  const loadLogs = useCallback(
    async (page: number) => {
      if (businessId == null) return;
      try {
        const list = await aiApi.usage.getLogs(businessId, {
          limit: LOGS_PAGE_SIZE,
          skip: page * LOGS_PAGE_SIZE,
          start_date: rangeStartIso,
          end_date: rangeEndIso,
        });
        setLogs(list);
      } catch (err) {
        setLogs([]);
        setError(err instanceof Error ? err.message : "خطا در دریافت لاگ‌ها");
      }
    },
    [businessId, rangeStartIso, rangeEndIso]
  );

  const loadAll = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    await Promise.all([loadStats(), loadDaily(dailyPage), loadLogs(logsPage)]);
    setLoading(false);
  }, [businessId, loadStats, loadDaily, loadLogs, dailyPage, logsPage]);

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId, appliedRange.start, appliedRange.end]);

  useEffect(() => {
    if (businessId == null) return;
    let cancelled = false;
    setLoadingTables(true);
    Promise.all([loadDaily(dailyPage), loadLogs(logsPage)])
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoadingTables(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyPage, logsPage]);

  function applyRange(e: React.FormEvent) {
    e.preventDefault();
    if (!startDate || !endDate) {
      setError("بازه تاریخ را مشخص کنید");
      return;
    }
    setDailyPage(0);
    setLogsPage(0);
    setAppliedRange({ start: startDate, end: endDate });
  }

  async function handlePayInvoice(invoice: AiInvoice) {
    if (businessId == null) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `فاکتور #${invoice.id} به مبلغ ${formatCurrency(invoice.amount)} از کیف پول پرداخت شود؟`
      )
    ) {
      return;
    }
    setPayingId(invoice.id);
    setError(null);
    setNotice(null);
    try {
      await aiApi.usage.payInvoice(invoice.id, businessId);
      setNotice(`فاکتور #${invoice.id} با موفقیت پرداخت شد.`);
      await loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در پرداخت فاکتور");
    } finally {
      setPayingId(null);
    }
  }

  if (businessId == null) return null;

  const total = stats?.total;
  const summaryCards = [
    {
      label: "کل توکن مصرفی",
      value: formatNumber(total?.total_tokens ?? 0),
      hint: `ورودی ${formatNumber(total?.input_tokens ?? 0)} · خروجی ${formatNumber(
        total?.output_tokens ?? 0
      )}`,
      icon: Coins,
      color: "text-indigo-600",
    },
    {
      label: "تعداد درخواست‌ها",
      value: formatNumber(total?.total_requests ?? 0),
      hint: "در بازه انتخابی",
      icon: Activity,
      color: "text-sky-600",
    },
    {
      label: "هزینه مصرف",
      value: formatCurrency(total?.total_cost ?? 0),
      hint: "مجموع هزینه ثبت‌شده",
      icon: Wallet,
      color: "text-emerald-600",
    },
    {
      label: "مدل‌های استفاده‌شده",
      value: formatNumber(stats?.by_model?.length ?? 0),
      hint: "تعداد مدل متمایز",
      icon: BarChart3,
      color: "text-amber-600",
    },
  ];

  const dailyPagination = daily?.pagination;

  return (
    <DashboardShell
      pageTitle="آمار استفاده"
      onRefresh={() => void loadAll()}
      isLoading={loading}
    >
      <div className="space-y-5">
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-white px-2.5 py-1 hover:bg-rose-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              تلاش مجدد
            </button>
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700">
            {notice}
          </div>
        )}

        {/* Date filter */}
        <Card>
          <CardContent className="p-4">
            <form onSubmit={applyRange} className="flex flex-wrap items-end gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium">از تاریخ</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">تا تاریخ</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                اعمال بازه
              </button>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                بروزرسانی
              </button>
              <p className="ms-auto text-[10px] text-muted-foreground">
                بازه فعلی: {formatDate(appliedRange.start)} تا {formatDate(appliedRange.end)}
              </p>
            </form>
          </CardContent>
        </Card>

        {/* Summary */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summaryCards.map((c) => {
            const Icon = c.icon;
            return (
              <Card key={c.label}>
                <CardContent className="flex items-start justify-between p-5">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{c.label}</p>
                    <p className="text-xl font-bold">{c.value}</p>
                    <p className="text-[11px] text-muted-foreground">{c.hint}</p>
                  </div>
                  <div className={cn("rounded-xl bg-secondary p-2", c.color)}>
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Daily table + by model */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">آمار روزانه مصرف</CardTitle>
              {loadingTables && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
            </CardHeader>
            <CardContent>
              {!daily || daily.items.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  در این بازه آماری ثبت نشده است.
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto overscroll-x-contain rounded-xl border">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-secondary/60 text-[11px] text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 font-medium">تاریخ</th>
                          <th className="px-3 py-2 font-medium">درخواست‌ها</th>
                          <th className="px-3 py-2 font-medium">توکن</th>
                          <th className="px-3 py-2 font-medium">هزینه</th>
                        </tr>
                      </thead>
                      <tbody>
                        {daily.items.map((row) => (
                          <tr key={row.date} className="border-t">
                            <td className="px-3 py-2">{formatDate(row.date)}</td>
                            <td className="px-3 py-2">{formatNumber(row.requests)}</td>
                            <td className="px-3 py-2">{formatNumber(row.tokens)}</td>
                            <td className="px-3 py-2">{formatCurrency(row.cost)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      صفحه {formatNumber(dailyPagination?.page ?? 1)} از{" "}
                      {formatNumber(Math.max(1, dailyPagination?.total_pages ?? 1))} (
                      {formatNumber(dailyPagination?.total ?? 0)} روز)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDailyPage((p) => Math.max(0, p - 1))}
                        disabled={!dailyPagination?.has_prev || loadingTables}
                        className="rounded-lg border p-1.5 hover:bg-secondary disabled:opacity-40"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDailyPage((p) => p + 1)}
                        disabled={!dailyPagination?.has_next || loadingTables}
                        className="rounded-lg border p-1.5 hover:bg-secondary disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">مصرف بر اساس مدل</CardTitle>
            </CardHeader>
            <CardContent>
              {!stats || stats.by_model.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  داده‌ای برای نمایش نیست.
                </p>
              ) : (
                <div className="space-y-2">
                  {stats.by_model.map((m) => (
                    <div
                      key={m.model}
                      className="rounded-xl border bg-background px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium" dir="ltr">
                          {m.model || "—"}
                        </span>
                        <span className="shrink-0 text-muted-foreground">
                          {formatNumber(m.requests)} درخواست
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{formatNumber(m.tokens)} توکن</span>
                        <span>{formatCurrency(m.cost)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Logs */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">لاگ درخواست‌ها</CardTitle>
            <div className="flex items-center gap-2">
              {logsPage > 0 && (
                <button
                  type="button"
                  onClick={() => setLogsPage((p) => Math.max(0, p - 1))}
                  disabled={loadingTables}
                  className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] hover:bg-secondary disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                  صفحه قبل
                </button>
              )}
              <button
                type="button"
                onClick={() => setLogsPage((p) => p + 1)}
                disabled={loadingTables || logs.length < LOGS_PAGE_SIZE}
                className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] hover:bg-secondary disabled:opacity-40"
              >
                صفحه بعد
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          </CardHeader>
          <CardContent>
            {logs.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                لاگی در این بازه ثبت نشده است.
              </p>
            ) : (
              <div className="overflow-x-auto overscroll-x-contain rounded-xl border">
                <table className="w-full text-right text-xs">
                  <thead className="bg-secondary/60 text-[11px] text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">زمان</th>
                      <th className="px-3 py-2 font-medium">مدل</th>
                      <th className="px-3 py-2 font-medium">ارائه‌دهنده</th>
                      <th className="px-3 py-2 font-medium">توکن ورودی</th>
                      <th className="px-3 py-2 font-medium">توکن خروجی</th>
                      <th className="px-3 py-2 font-medium">هزینه</th>
                      <th className="px-3 py-2 font-medium">روش پرداخت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr key={log.id} className="border-t">
                        <td className="whitespace-nowrap px-3 py-2">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="px-3 py-2" dir="ltr">
                          {log.model || "—"}
                        </td>
                        <td className="px-3 py-2">{log.provider || "—"}</td>
                        <td className="px-3 py-2">{formatNumber(log.input_tokens)}</td>
                        <td className="px-3 py-2">{formatNumber(log.output_tokens)}</td>
                        <td className="px-3 py-2">{formatCurrency(log.cost)}</td>
                        <td className="px-3 py-2">{log.payment_method || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Invoices */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-primary" />
              فاکتورهای AI
            </CardTitle>
          </CardHeader>
          <CardContent>
            {invoices.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                فاکتوری ثبت نشده است.
              </p>
            ) : (
              <div className="overflow-x-auto overscroll-x-contain rounded-xl border">
                <table className="w-full text-right text-xs">
                  <thead className="bg-secondary/60 text-[11px] text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">شناسه</th>
                      <th className="px-3 py-2 font-medium">نوع</th>
                      <th className="px-3 py-2 font-medium">مبلغ</th>
                      <th className="px-3 py-2 font-medium">وضعیت</th>
                      <th className="px-3 py-2 font-medium">تاریخ صدور</th>
                      <th className="px-3 py-2 font-medium">تاریخ پرداخت</th>
                      <th className="px-3 py-2 font-medium">عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="border-t">
                        <td className="px-3 py-2">#{formatNumber(inv.id)}</td>
                        <td className="px-3 py-2">{inv.invoice_type || "—"}</td>
                        <td className="px-3 py-2">{formatCurrency(inv.amount)}</td>
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px]",
                              inv.status === "paid"
                                ? "bg-emerald-500/10 text-emerald-700"
                                : isInvoicePayable(inv.status)
                                  ? "bg-amber-500/10 text-amber-700"
                                  : "bg-secondary text-muted-foreground"
                            )}
                          >
                            {invoiceStatusLabel(inv.status)}
                          </span>
                        </td>
                        <td className="px-3 py-2">{formatDateTime(inv.created_at)}</td>
                        <td className="px-3 py-2">{formatDateTime(inv.paid_at)}</td>
                        <td className="px-3 py-2">
                          {isInvoicePayable(inv.status) ? (
                            <button
                              type="button"
                              onClick={() => void handlePayInvoice(inv)}
                              disabled={payingId !== null}
                              className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                            >
                              {payingId === inv.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Wallet className="h-3.5 w-3.5" />
                              )}
                              پرداخت از کیف پول
                            </button>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
