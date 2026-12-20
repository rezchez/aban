"use client";

import { memo } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  LineChart,
  Loader2,
  Package,
  Receipt,
  TrendingDown,
  TrendingUp,
  Trash2,
  Users,
  Wallet,
  AlertTriangle,
} from "lucide-react";
import { QuickLinksWidget } from "@/components/dashboard/QuickLinksWidget";
import type { DashboardLayoutItem, DashboardWidgetDefinition } from "@/types/dashboard";

interface DashboardWidgetCardProps {
  item: DashboardLayoutItem;
  definition?: DashboardWidgetDefinition;
  data: unknown;
  isLoading: boolean;
  editMode: boolean;
  businessId: number;
  currencySymbol: string;
  salesChartType: "bar" | "line";
  salesChartGroup: "day" | "week" | "month";
  onChangeSalesChartType: (t: "bar" | "line") => void;
  onChangeSalesChartGroup: (g: "day" | "week" | "month") => void;
  onMove: (widgetKey: string, direction: -1 | 1) => void;
  onResize: (widgetKey: string, colSpan: number) => void;
  onRemove: (widgetKey: string) => void;
  onCrmMonthChange?: (delta: -1 | 1) => void;
  onRefresh?: () => void;
}

function formatMoney(val: unknown, currencySymbol: string): string {
  const num = Number(val ?? 0);
  if (Number.isNaN(num)) return `0 ${currencySymbol}`;
  return `${Math.round(num).toLocaleString("fa-IR")} ${currencySymbol}`;
}

function formatNumber(val: unknown): string {
  const num = Number(val ?? 0);
  if (Number.isNaN(num)) return "0";
  return num.toLocaleString("fa-IR");
}

function extractList(
  data: unknown,
  keys: string[] = [
    "items",
    "list",
    "rows",
    "data",
    "invoices",
    "products",
    "checks",
    "records",
    "entries",
    "debtors",
    "creditors",
    "customers",
    "suppliers",
    "events",
    "tasks",
    "series",
    "points",
    "bars",
  ]
): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    for (const k of keys) {
      if (Array.isArray(obj[k])) return obj[k] as Record<string, unknown>[];
    }
    for (const val of Object.values(obj)) {
      if (Array.isArray(val) && val.length > 0 && typeof val[0] === "object") {
        return val as Record<string, unknown>[];
      }
    }
  }
  return [];
}

function getWidgetTitle(key: string, def?: DashboardWidgetDefinition): string {
  if (def?.title) return def.title;
  const fallback: Record<string, string> = {
    quick_links: "دسترسی سریع",
    sales_bar_chart: "نمودار فروش",
    top_selling_products: "پرفروش‌ترین کالاها",
    latest_sales_invoices: "آخرین فاکتورهای فروش",
    latest_purchase_invoices: "آخرین فاکتورهای خرید",
    latest_receipts_payments: "آخرین دریافت و پرداخت‌ها",
    checks_today: "چک‌های امروز",
    checks_tomorrow: "چک‌های فردا",
    checks_this_month: "چک‌های این ماه",
    checks_overdue: "چک‌های سررسید گذشته",
    debtors_summary: "بدهکاران برتر",
    creditors_summary: "بستانکاران برتر",
    top_customers: "مشتریان برتر",
    top_suppliers: "تأمین‌کنندگان برتر",
    pnl_summary: "خلاصه سود و زیان",
    crm_calendar: "تقویم CRM",
  };
  return fallback[key] ?? key;
}

export const DashboardWidgetCard = memo(function DashboardWidgetCard({
  item,
  definition,
  data,
  isLoading,
  editMode,
  businessId,
  currencySymbol,
  salesChartType,
  salesChartGroup,
  onChangeSalesChartType,
  onChangeSalesChartGroup,
  onMove,
  onResize,
  onRemove,
  onCrmMonthChange,
  onRefresh,
}: DashboardWidgetCardProps) {
  const key = item.widget_key;
  const title = getWidgetTitle(key, definition);

  const colSpanClass =
    item.col_span >= 4
      ? "lg:col-span-4 md:col-span-2"
      : item.col_span === 3
      ? "lg:col-span-3 md:col-span-2"
      : item.col_span === 2
      ? "lg:col-span-2 md:col-span-2"
      : "lg:col-span-1 md:col-span-1";

  return (
    <div
      className={`${colSpanClass} flex flex-col rounded-xl border border-border/60 bg-card transition-colors ${
        editMode ? "ring-1 ring-primary/40 border-primary/40" : ""
      }`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-5 py-3.5">
        <h3 className="truncate text-sm font-medium text-foreground">{title}</h3>

        {editMode ? (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onMove(key, -1)}
              title="جابجایی به قبل"
              className="rounded-lg border border-border/60 p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => onMove(key, 1)}
              title="جابجایی به بعد"
              className="rounded-lg border border-border/60 p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <select
              value={item.col_span}
              onChange={(e) => onResize(key, Number(e.target.value))}
              className="h-7 rounded-lg border border-border/60 bg-background px-1.5 text-xs outline-none focus:border-primary"
              title="عرض ویجت"
            >
              <option value={1}>۱ ستون</option>
              <option value={2}>۲ ستون</option>
              <option value={3}>۳ ستون</option>
              <option value={4}>تمام عرض</option>
            </select>
            <button
              type="button"
              onClick={() => onRemove(key)}
              title="حذف ویجت"
              className="rounded-lg border border-negative/30 p-1 text-negative transition-colors hover:bg-negative/10"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        ) : key === "sales_bar_chart" ? (
          <div className="flex items-center gap-1.5">
            <div className="flex rounded-lg border border-border/60 bg-muted/40 p-0.5 text-xs">
              {(["day", "week", "month"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onChangeSalesChartGroup(g)}
                  className={`rounded-md px-2 py-0.5 transition-colors ${
                    salesChartGroup === g
                      ? "bg-background font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {g === "day" ? "روزانه" : g === "week" ? "هفتگی" : "ماهانه"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeSalesChartType(salesChartType === "bar" ? "line" : "bar")
              }
              className="rounded-lg border border-border/60 p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              title={salesChartType === "bar" ? "نمایش خطی" : "نمایش میله‌ای"}
            >
              {salesChartType === "bar" ? (
                <LineChart className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <BarChart3 className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        ) : key === "crm_calendar" && onCrmMonthChange ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onCrmMonthChange(-1)}
              className="rounded-lg border p-1 text-muted-foreground hover:bg-muted"
              title="ماه قبل"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onCrmMonthChange(1)}
              className="rounded-lg border p-1 text-muted-foreground hover:bg-muted"
              title="ماه بعد"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Card Body */}
      <div className="flex-1 p-4">
        {isLoading && !data && key !== "quick_links" ? (
          <div className="flex h-36 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : (
          renderWidgetBody({
            key,
            data,
            businessId,
            editMode,
            onRefresh,
            currencySymbol,
            salesChartType,
          })
        )}
      </div>
    </div>
  );
});

function renderWidgetBody({
  key,
  data,
  businessId,
  editMode,
  onRefresh,
  currencySymbol,
  salesChartType,
}: {
  key: string;
  data: unknown;
  businessId: number;
  editMode: boolean;
  onRefresh?: () => void;
  currencySymbol: string;
  salesChartType: "bar" | "line";
}) {
  if (key === "quick_links") {
    return (
      <QuickLinksWidget
        businessId={businessId}
        data={data}
        editMode={editMode}
        onRefresh={onRefresh}
      />
    );
  }

  if (key === "sales_bar_chart") {
    const points = extractList(data, ["series", "items", "points", "data"]);
    if (points.length === 0) {
      return <EmptyState text="داده‌ای برای نمودار فروش ثبت نشده است." />;
    }
    const maxVal = Math.max(
      1,
      ...points.map((p) => Number(p.total ?? p.amount ?? p.value ?? 0))
    );
    return (
      <div className="space-y-3">
        <div className="flex h-44 items-end gap-1.5 overflow-x-auto pt-4 pb-1">
          {points.slice(-14).map((p, idx) => {
            const val = Number(p.total ?? p.amount ?? p.value ?? 0);
            const pct = Math.max(4, Math.round((val / maxVal) * 100));
            const label = String(p.label ?? p.date ?? p.period ?? idx + 1);
            return (
              <div
                key={idx}
                className="group flex min-w-[28px] flex-1 flex-col items-center gap-1.5"
                title={`${label}: ${formatMoney(val, currencySymbol)}`}
              >
                <div className="relative flex h-32 w-full items-end justify-center">
                  {salesChartType === "bar" ? (
                    <div
                      className="w-full max-w-[28px] rounded-t-md bg-primary/80 transition-all group-hover:bg-primary"
                      style={{ height: `${pct}%` }}
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-end">
                      <div
                        className="h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-primary/20"
                        style={{ marginBottom: `${Math.max(0, pct - 8)}%` }}
                      />
                    </div>
                  )}
                </div>
                <span className="max-w-full truncate text-[10px] text-muted-foreground">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (key === "pnl_summary") {
    const raw = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
    const obj = (
      raw.summary && typeof raw.summary === "object" ? raw.summary : raw
    ) as Record<string, unknown>;
    const revenue = Number(
      obj.total_revenue ?? obj.revenue ?? obj.total_income ?? obj.sales ?? 0
    );
    const expense = Number(obj.total_expense ?? obj.expense ?? obj.cost ?? 0);
    const net = Number(
      obj.net_profit_loss ??
        obj.net_profit_after_tax ??
        obj.net_profit ??
        obj.net ??
        revenue - expense
    );
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="min-w-0 rounded-xl border bg-emerald-500/5 p-3">
          <div className="flex items-center gap-1.5 text-xs text-emerald-700">
            <TrendingUp className="h-4 w-4 shrink-0" />
            <span>درآمد</span>
          </div>
          <p className="mt-1.5 break-words text-xs font-bold tabular-nums text-emerald-800 sm:text-[13px]">
            {formatMoney(revenue, currencySymbol)}
          </p>
        </div>
        <div className="min-w-0 rounded-xl border bg-rose-500/5 p-3">
          <div className="flex items-center gap-1.5 text-xs text-rose-700">
            <TrendingDown className="h-4 w-4 shrink-0" />
            <span>هزینه</span>
          </div>
          <p className="mt-1.5 break-words text-xs font-bold tabular-nums text-rose-800 sm:text-[13px]">
            {formatMoney(expense, currencySymbol)}
          </p>
        </div>
        <div className="min-w-0 rounded-xl border bg-primary/5 p-3">
          <div className="flex items-center gap-1.5 text-xs text-primary">
            <Wallet className="h-4 w-4 shrink-0" />
            <span>سود / زیان خالص</span>
          </div>
          <p className="mt-1.5 break-words text-xs font-bold tabular-nums sm:text-[13px]">
            {formatMoney(net, currencySymbol)}
          </p>
        </div>
      </div>
    );
  }

  if (
    key === "latest_sales_invoices" ||
    key === "latest_purchase_invoices"
  ) {
    const items = extractList(data);
    if (items.length === 0) {
      return <EmptyState text="فاکتوری یافت نشد." />;
    }
    const isSales = key === "latest_sales_invoices";
    return (
      <div className="divide-y">
        {items.slice(0, 6).map((inv, idx) => (
          <div
            key={String(inv.id ?? idx)}
            className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`rounded-lg p-1.5 ${
                  isSales
                    ? "bg-emerald-500/10 text-emerald-600"
                    : "bg-amber-500/10 text-amber-600"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {String(inv.person_name ?? inv.customer_name ?? inv.supplier_name ?? `فاکتور #${inv.number ?? inv.id ?? idx + 1}`)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  شماره {String(inv.number ?? inv.code ?? inv.id ?? "-")} •{" "}
                  {String(inv.date ?? inv.jalali_date ?? "")}
                </p>
              </div>
            </div>
            <span className="shrink-0 font-semibold">
              {formatMoney(inv.total_amount ?? inv.amount ?? inv.total, currencySymbol)}
            </span>
          </div>
        ))}
        <div className="pt-2.5 text-left">
          <Link
            href={`/business/${businessId}/${isSales ? "sell" : "buy"}`}
            className="text-[11px] font-medium text-primary hover:underline"
          >
            مشاهده همه ←
          </Link>
        </div>
      </div>
    );
  }

  if (key === "latest_receipts_payments") {
    const items = extractList(data);
    if (items.length === 0) {
      return <EmptyState text="تراکنش دریافت یا پرداختی یافت نشد." />;
    }
    return (
      <div className="divide-y">
        {items.slice(0, 6).map((row, idx) => {
          const isReceipt =
            row.document_type === "receipt" ||
            row.type === "receipt" ||
            row.kind === "receipt" ||
            row.is_receipt === true;
          const title =
            (row.person_names && row.person_names !== "نامشخص" ? row.person_names : null) ??
            row.person_name ??
            row.title ??
            row.description ??
            row.code ??
            "تراکنش";
          const dateVal = row.jalali_date ?? row.date ?? row.document_date ?? "";
          const amountVal = row.total_amount ?? row.amount ?? 0;
          return (
            <div
              key={String(row.id ?? idx)}
              className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`rounded-lg p-1.5 ${
                    isReceipt
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "bg-rose-500/10 text-rose-600"
                  }`}
                >
                  {isReceipt ? (
                    <ArrowDownLeft className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {String(title)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {isReceipt ? "دریافت" : "پرداخت"} • {String(dateVal)}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-semibold">
                {formatMoney(amountVal, currencySymbol)}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  if (
    key === "checks_today" ||
    key === "checks_tomorrow" ||
    key === "checks_this_month" ||
    key === "checks_overdue"
  ) {
    const items = extractList(data);
    if (items.length === 0) {
      return <EmptyState text="چکی در این بازه ثبت نشده است." />;
    }
    const isOverdue = key === "checks_overdue";
    return (
      <div className="divide-y">
        {items.slice(0, 5).map((chk, idx) => (
          <div
            key={String(chk.id ?? idx)}
            className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`rounded-lg p-1.5 ${
                  isOverdue
                    ? "bg-rose-500/10 text-rose-600"
                    : "bg-blue-500/10 text-blue-600"
                }`}
              >
                {isOverdue ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <Receipt className="h-3.5 w-3.5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {String(chk.person_name ?? chk.bank_name ?? `چک #${chk.sayad_id ?? chk.serial ?? idx + 1}`)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  سررسید: {String(chk.due_date ?? chk.jalali_due_date ?? "-")}
                </p>
              </div>
            </div>
            <span className="shrink-0 font-semibold">
              {formatMoney(chk.amount, currencySymbol)}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (key === "top_selling_products") {
    const items = extractList(data);
    if (items.length === 0) {
      return <EmptyState text="کالایی یافت نشد." />;
    }
    return (
      <div className="divide-y">
        {items.slice(0, 6).map((p, idx) => (
          <div
            key={String(p.id ?? idx)}
            className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
                {formatNumber(idx + 1)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {String(p.name ?? p.title ?? "کالا")}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  تعداد: {formatNumber(p.quantity ?? p.qty ?? 0)}
                </p>
              </div>
            </div>
            <span className="shrink-0 font-semibold">
              {formatMoney(p.total_amount ?? p.total ?? p.amount, currencySymbol)}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (
    key === "debtors_summary" ||
    key === "creditors_summary" ||
    key === "top_customers" ||
    key === "top_suppliers"
  ) {
    const items = extractList(data);
    if (items.length === 0) {
      return <EmptyState text="موردی یافت نشد." />;
    }
    return (
      <div className="divide-y">
        {items.slice(0, 6).map((person, idx) => (
          <div
            key={String(person.id ?? idx)}
            className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="rounded-lg bg-muted p-1.5 text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
              </div>
              <p className="truncate font-medium">
                {String(person.name ?? person.title ?? "شخص")}
              </p>
            </div>
            <span className="shrink-0 font-semibold">
              {formatMoney(
                person.balance ?? person.amount ?? person.total_amount ?? person.total,
                currencySymbol
              )}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (key === "crm_calendar") {
    const obj = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
    const events = extractList(data, ["events", "items", "tasks"]);
    const monthLabel = String(obj.month_name ?? obj.label ?? "تقویم ماه جاری");
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            <Calendar className="h-4 w-4 text-primary" />
            {monthLabel}
          </span>
          <span>{formatNumber(events.length)} رویداد</span>
        </div>
        {events.length === 0 ? (
          <EmptyState text="رویداد یا پیگیری CRM برای این ماه ثبت نشده است." />
        ) : (
          <div className="divide-y">
            {events.slice(0, 5).map((ev, idx) => (
              <div
                key={String(ev.id ?? idx)}
                className="flex items-center justify-between gap-2 py-2 text-xs"
              >
                <span className="truncate font-medium">
                  {String(ev.title ?? ev.subject ?? "رویداد")}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {String(ev.date ?? ev.jalali_date ?? "")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return <EmptyState text="ویجت آماده نمایش است." />;
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex h-28 flex-col items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
      <Package className="h-5 w-5 opacity-40" />
      <span>{text}</span>
    </div>
  );
}
