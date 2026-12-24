"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  Check,
  Loader2,
  Map as MapIcon,
  Package,
  RefreshCw,
  RotateCcw,
  Route,
  Settings,
  ShoppingCart,
  Tag,
  Target,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId } from "@/lib/business-route";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { useCachedQuery } from "@/lib/use-cached-query";
import {
  distributionApi,
} from "@/lib/api/distribution";
import { Banner, btnB, daysAgoIso, todayIso } from "@/components/distribution/shared";

const SectionFallback = () => (
  <div className="flex min-h-[240px] items-center justify-center rounded-2xl border bg-card">
    <Loader2 className="h-5 w-5 animate-spin text-primary" />
  </div>
);

const OrdersSection = dynamic(
  () => import("@/components/distribution/OrdersSection").then((m) => m.OrdersSection),
  { loading: SectionFallback }
);
const RoutesSection = dynamic(
  () => import("@/components/distribution/RoutesSection").then((m) => m.RoutesSection),
  { loading: SectionFallback }
);
const VansSection = dynamic(
  () => import("@/components/distribution/VansSection").then((m) => m.VansSection),
  { loading: SectionFallback }
);
const TripsSection = dynamic(
  () => import("@/components/distribution/TripsSection").then((m) => m.TripsSection),
  { loading: SectionFallback }
);
const VisitsSection = dynamic(
  () => import("@/components/distribution/VisitsSection").then((m) => m.VisitsSection),
  { loading: SectionFallback }
);
const SettlementsSection = dynamic(
  () => import("@/components/distribution/SettlementsSection").then((m) => m.SettlementsSection),
  { loading: SectionFallback }
);
const ReturnsSection = dynamic(
  () => import("@/components/distribution/ReturnsSection").then((m) => m.ReturnsSection),
  { loading: SectionFallback }
);
const PromotionsSection = dynamic(
  () => import("@/components/distribution/PromotionsSection").then((m) => m.PromotionsSection),
  { loading: SectionFallback }
);
const TargetsSection = dynamic(
  () => import("@/components/distribution/TargetsSection").then((m) => m.TargetsSection),
  { loading: SectionFallback }
);
const SettingsSection = dynamic(
  () => import("@/components/distribution/SettingsSection").then((m) => m.SettingsSection),
  { loading: SectionFallback }
);

type TabKey =
  | "orders"
  | "routes"
  | "vans"
  | "trips"
  | "visits"
  | "settlements"
  | "returns"
  | "promotions"
  | "targets"
  | "settings";

const TABS: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "orders", label: "سفارش‌ها", icon: ShoppingCart },
  { key: "routes", label: "مسیرها و مناطق", icon: Route },
  { key: "vans", label: "ون‌ها", icon: Truck },
  { key: "trips", label: "سفرهای تحویل", icon: Package },
  { key: "visits", label: "ویزیت‌ها", icon: MapIcon },
  { key: "settlements", label: "تسویه‌ها", icon: Wallet },
  { key: "returns", label: "مرجوعی‌ها", icon: RotateCcw },
  { key: "promotions", label: "تخفیف‌ها", icon: Tag },
  { key: "targets", label: "اهداف فروش", icon: Target },
  { key: "settings", label: "تنظیمات", icon: Settings },
];

export default function DistributionPage() {
  const businessId = useRequiredBusinessId();
  const [tab, setTab] = useState<TabKey>("orders");
  const [fromDate, setFromDate] = useState(daysAgoIso(30));
  const [toDate, setToDate] = useState(todayIso());

  const {
    data: summary = null,
    isLoading: loading,
    error: summaryError,
    refresh: loadSummary,
  } = useCachedQuery(
    businessId != null ? `/api/v1/distribution/business/${businessId}:summary` : null,
    () => distributionApi.getSummary(businessId!),
    { enabled: businessId != null, staleTimeMs: 15_000 }
  );

  const validDateRange = Boolean(fromDate && toDate && fromDate <= toDate);
  const {
    data: report = null,
    isLoading: reportLoading,
    error: reportError,
    refresh: loadReport,
  } = useCachedQuery(
    businessId != null && validDateRange
      ? `/api/v1/distribution/business/${businessId}:report:${fromDate}:${toDate}`
      : null,
    () => distributionApi.getDashboardReport(businessId!, fromDate, toDate),
    { enabled: businessId != null && validDateRange, staleTimeMs: 20_000 }
  );

  const error = summaryError?.message || reportError?.message || null;

  const kpis = useMemo(
    () => [
      {
        label: "ویزیت‌های امروز",
        value: summary ? formatNumber(summary.visits_today) : "—",
        icon: MapIcon,
      },
      {
        label: "ویزیت‌های تکمیل‌شده امروز",
        value: summary ? formatNumber(summary.completed_visits_today) : "—",
        icon: Check,
      },
      {
        label: "مسیرهای فعال",
        value: summary ? formatNumber(summary.active_routes) : "—",
        icon: Route,
      },
      {
        label: "مرجوعی‌های در انتظار",
        value: summary ? formatNumber(summary.pending_return_requests) : "—",
        icon: RotateCcw,
      },
    ],
    [summary]
  );

  if (businessId == null) return null;

  return (
    <DashboardShell
      pageTitle="پخش مویرگی و ویزیتوری"
      onRefresh={() => {
        void loadSummary();
        void loadReport();
      }}
      isLoading={loading}
    >
      <div className="space-y-4">
        {error && <Banner type="error" text={error} />}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <Card key={k.label}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-[11px] text-muted-foreground">{k.label}</p>
                    <p className="mt-1 text-xl font-bold">{k.value}</p>
                  </div>
                  <Icon className="h-5 w-5 text-primary" />
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" />
              گزارش عملکرد بازه
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border bg-background px-2 py-1.5 font-mono text-xs outline-none"
              />
              <span className="text-xs text-muted-foreground">تا</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border bg-background px-2 py-1.5 font-mono text-xs outline-none"
              />
              <button type="button" className={btnB} onClick={() => void loadReport()}>
                {reportLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </CardHeader>
          <CardContent>
            {reportLoading && !report ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : report ? (
              <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4">
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">ویزیت‌ها (تکمیل / کل)</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatNumber(report.visits.completed)} /{" "}
                    {formatNumber(report.visits.total_records)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">نرخ سفارش</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {report.visits.order_rate_percent != null
                      ? `${formatNumber(report.visits.order_rate_percent)}%`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">پوشش مسیر</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {report.visits.coverage_percent != null
                      ? `${formatNumber(report.visits.coverage_percent)}%`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">فروش لینک‌شده</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatCurrency(report.visits.sales_linked_net_total)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">مرجوعی (در انتظار / تأیید / رد)</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatNumber(report.returns.pending)} / {formatNumber(report.returns.approved)}{" "}
                    / {formatNumber(report.returns.rejected)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">تسویه‌ها (پیش‌نویس / تأییدشده)</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatNumber(report.settlements.draft_count)} /{" "}
                    {formatNumber(report.settlements.confirmed_count)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">جمع وصولی تأییدشده</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatCurrency(report.settlements.confirmed_collected_total)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">مغایرت مطلق تأییدشده</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatCurrency(report.settlements.confirmed_variance_abs_total)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-muted-foreground">
                بازه تاریخ معتبر نیست.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  tab === t.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-secondary"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "orders" && <OrdersSection businessId={businessId} />}
        {tab === "routes" && <RoutesSection businessId={businessId} />}
        {tab === "vans" && <VansSection businessId={businessId} />}
        {tab === "trips" && <TripsSection businessId={businessId} />}
        {tab === "visits" && <VisitsSection businessId={businessId} />}
        {tab === "settlements" && <SettlementsSection businessId={businessId} />}
        {tab === "returns" && <ReturnsSection businessId={businessId} />}
        {tab === "promotions" && <PromotionsSection businessId={businessId} />}
        {tab === "targets" && <TargetsSection businessId={businessId} />}
        {tab === "settings" && <SettingsSection businessId={businessId} />}
      </div>
    </DashboardShell>
  );
}
