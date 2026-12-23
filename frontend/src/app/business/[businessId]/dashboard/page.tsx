"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { DashboardWidgetCard } from "@/components/dashboard/DashboardWidgetCard";
import { useBusiness } from "@/components/business/BusinessContext";
import { dashboardApi } from "@/lib/api/dashboard";
import type {
  BusinessDashboardResponse,
  DashboardLayoutItem,
  DashboardWidgetDefinition,
} from "@/types/dashboard";

const HEAVY_WIDGET_KEYS = new Set(["top_selling_products", "sales_bar_chart"]);

const FALLBACK_LAYOUT_ITEMS: DashboardLayoutItem[] = [
  { widget_key: "quick_links", col_span: 4, order: 0, visible: true },
  { widget_key: "sales_bar_chart", col_span: 2, order: 1, visible: true },
  { widget_key: "top_selling_products", col_span: 2, order: 2, visible: true },
  { widget_key: "latest_sales_invoices", col_span: 2, order: 3, visible: true },
  { widget_key: "latest_receipts_payments", col_span: 2, order: 4, visible: true },
  { widget_key: "checks_today", col_span: 2, order: 5, visible: true },
  { widget_key: "pnl_summary", col_span: 2, order: 6, visible: true },
];

export default function BusinessDashboardPage() {
  const {
    businessId,
    selectedFiscalYearId,
    businessName,
    loading: businessLoading,
    reload,
  } = useBusiness();

  const [dashboard, setDashboard] = useState<BusinessDashboardResponse | null>(null);
  const [definitions, setDefinitions] = useState<DashboardWidgetDefinition[]>([]);
  const [layoutItems, setLayoutItems] = useState<DashboardLayoutItem[]>([]);
  const [widgetData, setWidgetData] = useState<Record<string, unknown>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [widgetsLoading, setWidgetsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editMode, setEditMode] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [salesChartType, setSalesChartType] = useState<"bar" | "line">("bar");
  const [salesChartGroup, setSalesChartGroup] = useState<"day" | "week" | "month">("day");
  const [crmMonthOffset, setCrmMonthOffset] = useState(0);

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const salesChartGroupRef = useRef(salesChartGroup);
  salesChartGroupRef.current = salesChartGroup;
  const crmMonthOffsetRef = useRef(crmMonthOffset);
  crmMonthOffsetRef.current = crmMonthOffset;

  const definitionMap = useMemo(() => {
    const map: Record<string, DashboardWidgetDefinition> = {};
    for (const d of definitions) {
      map[d.key] = d;
    }
    return map;
  }, [definitions]);

  const loadWidgetData = useCallback(
    async (items: DashboardLayoutItem[], group: string, monthOffset: number) => {
      const keys = items.filter((i) => i.visible !== false).map((i) => i.widget_key);
      if (keys.length === 0) return;

      setWidgetsLoading(true);
      const filters: Record<string, unknown> = { group };
      if (monthOffset !== 0) {
        filters.crm_calendar_month_offset = monthOffset;
      }

      const lightKeys = keys.filter((k) => !HEAVY_WIDGET_KEYS.has(k));
      const heavyKeys = keys.filter((k) => HEAVY_WIDGET_KEYS.has(k));

      try {
        await Promise.all([
          lightKeys.length > 0
            ? dashboardApi
                .getWidgetsData(businessId, lightKeys, filters, selectedFiscalYearId)
                .then((res) => setWidgetData((prev) => ({ ...prev, ...res })))
                .catch(() => undefined)
            : Promise.resolve(),
          heavyKeys.length > 0
            ? dashboardApi
                .getWidgetsData(businessId, heavyKeys, filters, selectedFiscalYearId)
                .then((res) => setWidgetData((prev) => ({ ...prev, ...res })))
                .catch(() => undefined)
            : Promise.resolve(),
        ]);
      } finally {
        setWidgetsLoading(false);
      }
    },
    [businessId, selectedFiscalYearId]
  );

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dashData, defsRes, layoutRes] = await Promise.all([
        dashboardApi.getDashboard(businessId, selectedFiscalYearId),
        dashboardApi.getWidgetDefinitions(businessId).catch(() => ({ widgets: [] })),
        dashboardApi.getLayoutProfile(businessId, "lg").catch(() => ({ breakpoint: "lg", items: [] })),
      ]);

      setDashboard(dashData);
      const defs = defsRes?.widgets ?? [];
      setDefinitions(defs);

      const items =
        layoutRes?.items && layoutRes.items.length > 0
          ? [...layoutRes.items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          : FALLBACK_LAYOUT_ITEMS;

      setLayoutItems(items);
      void loadWidgetData(
        items,
        salesChartGroupRef.current,
        crmMonthOffsetRef.current
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در دریافت اطلاعات داشبورد"
      );
    } finally {
      setIsLoading(false);
    }
  }, [businessId, selectedFiscalYearId, loadWidgetData]);

  // Warm independent metadata requests in parallel with BusinessProvider.
  useEffect(() => {
    void dashboardApi.getWidgetDefinitions(businessId).catch(() => undefined);
    void dashboardApi.getLayoutProfile(businessId, "lg").catch(() => undefined);
  }, [businessId]);

  useEffect(() => {
    if (businessLoading) return;
    void loadDashboard();
  }, [businessLoading, loadDashboard]);

  const persistLayout = useCallback(
    (nextItems: DashboardLayoutItem[]) => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        const normalized = nextItems.map((item, idx) => ({
          ...item,
          order: idx,
        }));
        void dashboardApi.putLayoutProfile(businessId, "lg", normalized).catch(() => undefined);
      }, 450);
    },
    [businessId]
  );

  const handleMoveWidget = (widgetKey: string, direction: -1 | 1) => {
    setLayoutItems((prev) => {
      const idx = prev.findIndex((i) => i.widget_key === widgetKey);
      if (idx < 0) return prev;
      const target = idx + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      persistLayout(copy);
      return copy;
    });
  };

  const handleResizeWidget = (widgetKey: string, colSpan: number) => {
    setLayoutItems((prev) => {
      const next = prev.map((i) =>
        i.widget_key === widgetKey ? { ...i, col_span: colSpan } : i
      );
      persistLayout(next);
      return next;
    });
  };

  const handleRemoveWidget = (widgetKey: string) => {
    setLayoutItems((prev) => {
      const next = prev.filter((i) => i.widget_key !== widgetKey);
      persistLayout(next);
      return next;
    });
  };

  const handleAddWidget = (def: DashboardWidgetDefinition) => {
    setLayoutItems((prev) => {
      if (prev.some((i) => i.widget_key === def.key)) return prev;
      const next: DashboardLayoutItem[] = [
        ...prev,
        {
          widget_key: def.key,
          col_span: Math.min(4, Math.max(1, def.default_col_span ?? 2)),
          order: prev.length,
          visible: true,
        },
      ];
      persistLayout(next);
      void loadWidgetData([next[next.length - 1]], salesChartGroup, crmMonthOffset);
      return next;
    });
    setShowAddModal(false);
  };

  const handleResetLayout = async () => {
    try {
      const defLayout = await dashboardApi.getDefaultLayout(businessId, "lg");
      const items =
        defLayout?.items && defLayout.items.length > 0
          ? defLayout.items
          : FALLBACK_LAYOUT_ITEMS;
      setLayoutItems(items);
      persistLayout(items);
      void loadWidgetData(items, salesChartGroup, crmMonthOffset);
    } catch {
      setLayoutItems(FALLBACK_LAYOUT_ITEMS);
      persistLayout(FALLBACK_LAYOUT_ITEMS);
    }
  };

  const handleRefresh = () => {
    void reload();
    void loadDashboard();
  };

  const availableToAdd = useMemo(() => {
    const activeKeys = new Set(layoutItems.map((i) => i.widget_key));
    return definitions.filter((d) => !activeKeys.has(d.key));
  }, [definitions, layoutItems]);

  const currencySymbol = dashboard?.statistics?.currency?.symbol || "ریال";

  return (
    <DashboardShell
      pageTitle="داشبورد مدیریت"
      onRefresh={handleRefresh}
      isLoading={isLoading}
    >
      <div className="space-y-6">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
          <div className="flex items-center gap-2.5">
            <LayoutGrid className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
            <h2 className="text-base font-medium text-foreground">
              نمای کلی {businessName || "کسب‌وکار"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {editMode && (
              <>
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.5} />
                  افزودن ویجت
                </button>
                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-card px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
                >
                  <RotateCcw className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                  بازنشانی پیش‌فرض
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              aria-label={editMode ? "اتمام ویرایش" : "ویرایش چیدمان"}
              title={editMode ? "اتمام ویرایش" : "ویرایش چیدمان"}
              className={`inline-flex items-center gap-1.5 rounded-lg border p-2 text-xs font-medium transition-colors sm:px-3 sm:py-2 ${
                editMode
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/60 bg-card text-foreground hover:bg-muted/60"
              }`}
            >
              {editMode ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                  اتمام ویرایش
                </>
              ) : (
                <>
                  <Pencil className="h-4 w-4 text-muted-foreground sm:hidden" strokeWidth={1.5} />
                  <SlidersHorizontal className="hidden h-4 w-4 text-muted-foreground sm:block" strokeWidth={1.5} />
                  <span className="hidden sm:inline">ویرایش چیدمان</span>
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-negative/30 bg-negative/10 px-4 py-3 text-xs text-negative">
            {error}
          </div>
        )}

        {isLoading && !dashboard ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : dashboard ? (
          <>

            {/* Dynamic Widget Grid */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
              {layoutItems
                .filter((item) => item.visible !== false)
                .map((item, idx) => (
                  <DashboardWidgetCard
                    key={item.widget_key ? `${item.widget_key}-${idx}` : `widget-${idx}`}
                    item={item}
                    definition={definitionMap[item.widget_key]}
                    data={widgetData[item.widget_key]}
                    isLoading={widgetsLoading && widgetData[item.widget_key] === undefined}
                    editMode={editMode}
                    onRefresh={handleRefresh}
                    businessId={businessId}
                    currencySymbol={currencySymbol}
                    salesChartType={salesChartType}
                    salesChartGroup={salesChartGroup}
                    onChangeSalesChartType={setSalesChartType}
                    onChangeSalesChartGroup={(g) => {
                      setSalesChartGroup(g);
                      void loadWidgetData(
                        layoutItems.filter((i) => i.widget_key === "sales_bar_chart"),
                        g,
                        crmMonthOffset
                      );
                    }}
                    onMove={handleMoveWidget}
                    onResize={handleResizeWidget}
                    onRemove={handleRemoveWidget}
                    onCrmMonthChange={(delta) => {
                      const nextOffset = crmMonthOffset + delta;
                      setCrmMonthOffset(nextOffset);
                      void loadWidgetData(
                        layoutItems.filter((i) => i.widget_key === "crm_calendar"),
                        salesChartGroup,
                        nextOffset
                      );
                    }}
                  />
                ))}
            </div>
          </>
        ) : (
          <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
            اطلاعاتی برای {businessName} یافت نشد.
          </div>
        )}
      </div>

      {/* Add Widget Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-border/60 bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <h3 className="text-sm font-medium text-foreground">افزودن ویجت به داشبورد</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
              {availableToAdd.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  همه ویجت‌های موجود در داشبورد اضافه شده‌اند
                </p>
              ) : (
                availableToAdd.map((def) => (
                  <button
                    key={def.key}
                    type="button"
                    onClick={() => handleAddWidget(def)}
                    className="flex w-full items-center justify-between rounded-lg border border-border/60 p-3 text-start transition-colors hover:bg-muted/60"
                  >
                    <div>
                      <p className="text-xs font-medium text-foreground">{def.title}</p>
                      {def.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {def.description}
                        </p>
                      )}
                    </div>
                    <Plus className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.5} />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
