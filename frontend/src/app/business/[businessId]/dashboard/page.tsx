"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { QuickLinksWidget } from "@/components/dashboard/QuickLinksWidget";
import { ChecksSummaryWidget } from "@/components/dashboard/ChecksSummaryWidget";
import { TopProductsWidget } from "@/components/dashboard/TopProductsWidget";
import { RecentActivitiesWidget } from "@/components/dashboard/RecentActivitiesWidget";
import { useBusiness } from "@/components/business/BusinessContext";
import { dashboardApi } from "@/lib/api/dashboard";
import type {
  BusinessDashboardResponse,
  CheckSummary,
  TopProductItem,
} from "@/types/dashboard";

export default function BusinessDashboardPage() {
  const { businessId, selectedFiscalYearId, businessName, reload } = useBusiness();
  const [dashboard, setDashboard] = useState<BusinessDashboardResponse | null>(null);
  const [checksSummary, setChecksSummary] = useState<CheckSummary | null>(null);
  const [topProducts, setTopProducts] = useState<TopProductItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dashData, batch] = await Promise.all([
        dashboardApi.getDashboard(businessId, selectedFiscalYearId),
        dashboardApi
          .getWidgetsBatchData(
            businessId,
            ["checks_summary", "top_products"],
            selectedFiscalYearId
          )
          .catch(() => ({} as Record<string, unknown>)),
      ]);
      setDashboard(dashData);
      if (batch.checks_summary) {
        setChecksSummary(batch.checks_summary as CheckSummary);
      }
      if (Array.isArray(batch.top_products)) {
        setTopProducts(batch.top_products as TopProductItem[]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در دریافت اطلاعات داشبورد"
      );
    } finally {
      setIsLoading(false);
    }
  }, [businessId, selectedFiscalYearId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleRefresh = () => {
    void reload();
    void loadDashboard();
  };

  const currencySymbol = dashboard?.statistics?.currency?.symbol || "ریال";

  return (
    <DashboardShell
      pageTitle="داشبورد مدیریت"
      onRefresh={handleRefresh}
      isLoading={isLoading}
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {isLoading && !dashboard ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : dashboard ? (
          <>
            <KpiCards statistics={dashboard.statistics} />

            <QuickLinksWidget />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {checksSummary && (
                <ChecksSummaryWidget
                  summary={checksSummary}
                  currencySymbol={currencySymbol}
                />
              )}
              {topProducts.length > 0 && (
                <TopProductsWidget
                  products={topProducts}
                  currencySymbol={currencySymbol}
                />
              )}
            </div>

            <RecentActivitiesWidget
              activities={dashboard.recent_activities || []}
            />
          </>
        ) : (
          <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
            اطلاعاتی برای {businessName} یافت نشد.
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
