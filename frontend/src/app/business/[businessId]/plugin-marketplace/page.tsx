"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Gift,
  History,
  Loader2,
  Puzzle,
  Receipt,
  RefreshCw,
  Search,
  ShoppingCart,
  Store,
  Wallet,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBusiness } from "@/components/business/BusinessContext";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  marketplaceApi,
  type BusinessPluginLicense,
  type MarketplaceInvoice,
  type MarketplaceOrder,
  type MarketplacePlan,
  type MarketplacePlugin,
  type MarketplacePurchaseResult,
  type WalletOverview,
} from "@/lib/api/marketplace";
import { formatNumber } from "@/lib/utils";

type TabKey = "catalog" | "mine" | "orders" | "invoices";

const CATEGORY_LABELS: Record<string, string> = {
  integration: "یکپارچه‌سازی",
  operations: "عملیات",
  product_management: "مدیریت کالا",
  sales: "فروش",
  crm_marketing: "CRM و بازاریابی",
  hr_payroll: "منابع انسانی و حقوق",
  reporting: "گزارش‌گیری",
};

const PERIOD_LABELS: Record<string, string> = {
  monthly: "ماهانه",
  yearly: "سالانه",
  lifetime: "دائمی",
};

const STATUS_LABELS: Record<string, string> = {
  active: "فعال",
  expired: "منقضی",
  pending: "در انتظار",
  paid: "پرداخت‌شده",
  issued: "صادرشده",
  insufficient_funds: "موجودی ناکافی",
  cancelled: "لغوشده",
};

function categoryLabel(category?: string | null): string {
  if (!category) return "عمومی";
  return CATEGORY_LABELS[category] ?? category;
}

function periodLabel(period?: string | null): string {
  if (!period) return "—";
  return PERIOD_LABELS[period] ?? period;
}

function statusLabel(status?: string | null): string {
  if (!status) return "—";
  return STATUS_LABELS[status] ?? status;
}

function planCurrencySymbol(plan: MarketplacePlan, fallback: string): string {
  return plan.currency?.symbol || plan.currency?.code || fallback;
}

function walletSymbol(wallet: WalletOverview | null): string {
  return wallet?.base_currency_symbol || wallet?.base_currency_code || "ریال";
}

function hasUsedTrial(license: BusinessPluginLicense | undefined): boolean {
  if (!license) return false;
  return (
    license.is_trial === true ||
    (license.is_trial === false && license.trial_started_at != null)
  );
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("fa-IR");
}

export default function PluginMarketplacePage() {
  const businessId = useRequiredBusinessId();
  const { isOwner, permissions } = useBusiness();

  const [tab, setTab] = useState<TabKey>("catalog");
  const [plugins, setPlugins] = useState<MarketplacePlugin[]>([]);
  const [businessPlugins, setBusinessPlugins] = useState<BusinessPluginLicense[]>([]);
  const [wallet, setWallet] = useState<WalletOverview | null>(null);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [invoices, setInvoices] = useState<MarketplaceInvoice[]>([]);
  const [invoicesTotal, setInvoicesTotal] = useState(0);
  const [invoicesLoaded, setInvoicesLoaded] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingTab, setLoadingTab] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");

  const [purchaseTarget, setPurchaseTarget] = useState<{
    plugin: MarketplacePlugin;
    plan: MarketplacePlan;
  } | null>(null);
  const [shortfall, setShortfall] = useState<MarketplacePurchaseResult | null>(null);

  const canBuy = useMemo(() => {
    if (isOwner) return true;
    const perms = permissions?.marketplace;
    if (!perms) return false;
    if (typeof perms === "boolean") return perms;
    return Boolean(perms.buy || perms.write || perms.add || perms.all);
  }, [isOwner, permissions]);

  const loadAll = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const [pluginList, licenseList, walletData] = await Promise.all([
        marketplaceApi.listPlugins(),
        marketplaceApi.listBusinessPlugins(businessId).catch(() => [] as BusinessPluginLicense[]),
        marketplaceApi.getWalletOverview(businessId).catch(() => null),
      ]);
      setPlugins(pluginList);
      setBusinessPlugins(licenseList);
      setWallet(walletData);
      setOrdersLoaded(false);
      setInvoicesLoaded(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات فروشگاه افزونه‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadOrders = useCallback(async () => {
    if (businessId == null) return;
    setLoadingTab(true);
    try {
      const res = await marketplaceApi.listOrders(businessId, { limit: 50, skip: 0 });
      setOrders(res.items ?? []);
      setOrdersTotal(res.total ?? 0);
      setOrdersLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت سفارش‌ها");
    } finally {
      setLoadingTab(false);
    }
  }, [businessId]);

  const loadInvoices = useCallback(async () => {
    if (businessId == null) return;
    setLoadingTab(true);
    try {
      const res = await marketplaceApi.listInvoices(businessId, { limit: 50, skip: 0 });
      setInvoices(res.items ?? []);
      setInvoicesTotal(res.total ?? 0);
      setInvoicesLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت صورتحساب‌ها");
    } finally {
      setLoadingTab(false);
    }
  }, [businessId]);

  useEffect(() => {
    if (tab === "orders" && !ordersLoaded) void loadOrders();
    if (tab === "invoices" && !invoicesLoaded) void loadInvoices();
  }, [tab, ordersLoaded, invoicesLoaded, loadOrders, loadInvoices]);

  const licenseByPlugin = useMemo(() => {
    const map = new Map<number, BusinessPluginLicense>();
    for (const bp of businessPlugins) {
      if (!map.has(bp.plugin_id)) map.set(bp.plugin_id, bp);
    }
    return map;
  }, [businessPlugins]);

  const activeCount = useMemo(
    () => businessPlugins.filter((bp) => bp.is_active || bp.is_trial).length,
    [businessPlugins]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of plugins) {
      if (p.plans?.length && p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [plugins]);

  const visiblePlugins = useMemo(() => {
    let list = plugins.filter((p) => (p.plans?.length ?? 0) > 0);
    if (categoryFilter) list = list.filter((p) => p.category === categoryFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((p) =>
        `${p.name} ${p.code} ${p.description ?? ""}`.toLowerCase().includes(q)
      );
    }
    return list;
  }, [plugins, categoryFilter, search]);

  const cheapestPrice = useMemo(() => {
    let min: number | null = null;
    for (const p of plugins) {
      for (const pl of p.plans ?? []) {
        if (min == null || pl.price < min) min = pl.price;
      }
    }
    return min;
  }, [plugins]);

  const walletBalance = wallet?.available_balance ?? 0;
  const lowBalance = cheapestPrice != null && walletBalance < cheapestPrice;

  async function handleStartTrial(plugin: MarketplacePlugin) {
    if (businessId == null) return;
    setBusyKey(`trial-${plugin.id}`);
    setError(null);
    setMessage(null);
    try {
      await marketplaceApi.startTrial(businessId, plugin.id);
      setMessage(`دوره آزمایشی افزونه «${plugin.name}» با موفقیت شروع شد.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در شروع دوره آزمایشی");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleConfirmPurchase() {
    if (businessId == null || !purchaseTarget) return;
    const { plugin, plan } = purchaseTarget;
    setBusyKey(`buy-${plugin.id}-${plan.id}`);
    setError(null);
    setMessage(null);
    try {
      const res = await marketplaceApi.purchase(businessId, {
        plugin_id: plugin.id,
        plan_id: plan.id,
        quantity: 1,
      });
      setPurchaseTarget(null);
      if (res.status === "paid") {
        setMessage(`افزونه «${plugin.name}» با موفقیت خریداری و فعال شد.`);
        await loadAll();
      } else if (res.status === "insufficient_funds") {
        setShortfall(res);
      } else {
        setError(`وضعیت خرید نامشخص است: ${statusLabel(res.status)}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در خرید افزونه");
    } finally {
      setBusyKey(null);
    }
  }

  if (businessId == null) return null;

  const sym = walletSymbol(wallet);

  return (
    <DashboardShell
      pageTitle="فروشگاه افزونه‌ها"
      onRefresh={() => void loadAll()}
      isLoading={loading}
    >
      <div className="space-y-6">
        {error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {message && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {message}
            </span>
            <button type="button" onClick={() => setMessage(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Store className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-base font-bold">بازار افزونه‌های آبان</h1>
              <p className="mt-0.5 text-xs text-muted-foreground">
                افزونه‌های جانبی کسب‌وکار را خریداری، آزمایش و مدیریت کنید.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs ${
                lowBalance
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-700"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
              }`}
            >
              <Wallet className="h-4 w-4" />
              <span>موجودی کیف پول:</span>
              <strong className="font-mono">{formatNumber(walletBalance)}</strong>
              <span>{sym}</span>
              {lowBalance && <AlertTriangle className="h-4 w-4" />}
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              به‌روزرسانی
            </button>
          </div>
        </div>

        {lowBalance && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800">
            موجودی کیف پول برای خرید ارزان‌ترین افزونه کافی نیست. در صورت نیاز از صفحه
            «کیف پول» نسبت به افزایش موجودی اقدام کنید.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b pb-3">
          {(
            [
              { key: "catalog", label: "فروشگاه افزونه‌ها", icon: Puzzle },
              { key: "mine", label: `افزونه‌های من (${formatNumber(activeCount)})`, icon: BadgeCheck },
              { key: "orders", label: "سفارش‌ها", icon: History },
              { key: "invoices", label: "صورتحساب‌ها", icon: Receipt },
            ] as { key: TabKey; label: string; icon: typeof Puzzle }[]
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  tab === t.key
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary/60 text-muted-foreground hover:bg-secondary"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "catalog" && (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجوی افزونه..."
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-sm outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("")}
                  className={`rounded-full border px-3 py-1.5 text-xs ${
                    categoryFilter === "" ? "border-primary bg-primary/10 text-primary" : "hover:bg-secondary"
                  }`}
                >
                  همه
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategoryFilter(c)}
                    className={`rounded-full border px-3 py-1.5 text-xs ${
                      categoryFilter === c ? "border-primary bg-primary/10 text-primary" : "hover:bg-secondary"
                    }`}
                  >
                    {categoryLabel(c)}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
              </div>
            ) : visiblePlugins.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center text-sm text-muted-foreground">
                  افزونه‌ای برای نمایش وجود ندارد.
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {visiblePlugins.map((plugin) => {
                  const license = licenseByPlugin.get(plugin.id);
                  const isActive = license?.is_active === true;
                  const usedTrial = hasUsedTrial(license);
                  return (
                    <Card key={plugin.id} className="flex flex-col">
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                              <Puzzle className="h-5 w-5" />
                            </div>
                            <div>
                              <CardTitle className="text-sm">{plugin.name}</CardTitle>
                              <p className="mt-1 text-[11px] text-muted-foreground">
                                {categoryLabel(plugin.category)}
                              </p>
                            </div>
                          </div>
                          {license && (
                            <span
                              className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-medium ${
                                isActive
                                  ? "bg-emerald-500/15 text-emerald-700"
                                  : "bg-rose-500/15 text-rose-700"
                              }`}
                            >
                              {license.is_trial && isActive
                                ? `آزمایشی${license.trial_remaining_days != null ? ` (${formatNumber(license.trial_remaining_days)} روز)` : ""}`
                                : statusLabel(license.status)}
                            </span>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="flex flex-1 flex-col gap-3">
                        <p className="line-clamp-3 min-h-[3rem] text-xs leading-6 text-muted-foreground">
                          {plugin.description || "بدون توضیحات"}
                        </p>

                        <div className="space-y-2">
                          {(plugin.plans ?? []).map((plan) => {
                            const planSym = planCurrencySymbol(plan, sym);
                            return (
                              <div
                                key={plan.id}
                                className="flex items-center justify-between gap-2 rounded-xl border bg-secondary/30 px-3 py-2"
                              >
                                <div>
                                  <p className="text-xs font-medium">{periodLabel(plan.period)}</p>
                                  <p className="font-mono text-xs text-primary">
                                    {formatNumber(plan.price)} {planSym}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={!canBuy || busyKey != null}
                                  onClick={() => setPurchaseTarget({ plugin, plan })}
                                  className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                                >
                                  {isActive && license?.plan_id === plan.id ? (
                                    <>
                                      <RefreshCw className="h-3 w-3" />
                                      تمدید
                                    </>
                                  ) : (
                                    <>
                                      <ShoppingCart className="h-3 w-3" />
                                      خرید
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        {plugin.trial_allowed && (plugin.trial_days ?? 0) > 0 && (
                          <button
                            type="button"
                            disabled={!canBuy || usedTrial || isActive || busyKey != null}
                            onClick={() => void handleStartTrial(plugin)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-primary/40 px-3 py-2 text-xs font-medium text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {busyKey === `trial-${plugin.id}` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Gift className="h-4 w-4" />
                            )}
                            {usedTrial
                              ? "دوره آزمایشی استفاده شده"
                              : `شروع ${formatNumber(plugin.trial_days ?? 0)} روز آزمایشی`}
                          </button>
                        )}

                        {!canBuy && (
                          <p className="text-[11px] text-muted-foreground">
                            برای خرید یا شروع دوره آزمایشی دسترسی لازم را ندارید.
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === "mine" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BadgeCheck className="h-4 w-4 text-primary" />
                افزونه‌های کسب‌وکار ({formatNumber(businessPlugins.length)})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : businessPlugins.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  هنوز افزونه‌ای برای این کسب‌وکار فعال نشده است.
                </div>
              ) : (
                <div className="divide-y">
                  {businessPlugins.map((bp) => (
                    <div
                      key={bp.license_id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                            bp.is_active
                              ? "bg-emerald-500/15 text-emerald-600"
                              : "bg-rose-500/15 text-rose-600"
                          }`}
                        >
                          <Puzzle className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {bp.plugin_name || bp.plugin_code || `افزونه #${bp.plugin_id}`}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            <span>پلن: {periodLabel(bp.plan_period)}</span>
                            {bp.plan_price != null && (
                              <span>
                                {formatNumber(bp.plan_price)} {sym}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              شروع: {formatDate(bp.starts_at)}
                            </span>
                            <span>پایان: {formatDate(bp.ends_at)}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {bp.is_trial && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-1 text-[10px] font-medium text-amber-700">
                            آزمایشی
                            {bp.trial_remaining_days != null
                              ? ` · ${formatNumber(bp.trial_remaining_days)} روز باقی‌مانده`
                              : ""}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-1 text-[10px] font-medium ${
                            bp.is_active
                              ? "bg-emerald-500/15 text-emerald-700"
                              : "bg-rose-500/15 text-rose-700"
                          }`}
                        >
                          {statusLabel(bp.status)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {tab === "orders" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4 text-primary" />
                سفارش‌های بازار افزونه ({formatNumber(ordersTotal)})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingTab ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : orders.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  سفارشی ثبت نشده است.
                </div>
              ) : (
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full text-right text-xs">
                    <thead className="border-b text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">شناسه</th>
                        <th className="px-3 py-2 font-medium">افزونه</th>
                        <th className="px-3 py-2 font-medium">پلن</th>
                        <th className="px-3 py-2 font-medium">تعداد</th>
                        <th className="px-3 py-2 font-medium">مبلغ کل</th>
                        <th className="px-3 py-2 font-medium">وضعیت</th>
                        <th className="px-3 py-2 font-medium">تاریخ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-3 py-2.5 font-mono">#{formatNumber(o.id)}</td>
                          <td className="px-3 py-2.5">
                            {plugins.find((p) => p.id === o.plugin_id)?.name ||
                              `افزونه #${o.plugin_id}`}
                          </td>
                          <td className="px-3 py-2.5">
                            {periodLabel(
                              plugins
                                .find((p) => p.id === o.plugin_id)
                                ?.plans.find((pl) => pl.id === o.plan_id)?.period ?? null
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono">{formatNumber(o.quantity)}</td>
                          <td className="px-3 py-2.5 font-mono">
                            {formatNumber(o.total_price)}{" "}
                            {o.currency?.symbol || o.currency?.code || sym}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded-full bg-secondary px-2 py-1 text-[10px]">
                              {statusLabel(o.status)}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">{formatDate(o.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {tab === "invoices" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Receipt className="h-4 w-4 text-primary" />
                صورتحساب‌های بازار افزونه ({formatNumber(invoicesTotal)})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingTab ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : invoices.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  صورتحسابی ثبت نشده است.
                </div>
              ) : (
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full text-right text-xs">
                    <thead className="border-b text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">کد صورتحساب</th>
                        <th className="px-3 py-2 font-medium">مبلغ</th>
                        <th className="px-3 py-2 font-medium">وضعیت</th>
                        <th className="px-3 py-2 font-medium">تاریخ صدور</th>
                        <th className="px-3 py-2 font-medium">تاریخ پرداخت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="px-3 py-2.5 font-mono">{inv.code}</td>
                          <td className="px-3 py-2.5 font-mono">
                            {formatNumber(inv.total)}{" "}
                            {inv.currency?.symbol || inv.currency?.code || sym}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded-full bg-secondary px-2 py-1 text-[10px]">
                              {statusLabel(inv.status)}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">{formatDate(inv.issued_at)}</td>
                          <td className="px-3 py-2.5">{formatDate(inv.paid_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {purchaseTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setPurchaseTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold">تأیید خرید افزونه</h3>
              <button type="button" onClick={() => setPurchaseTarget(null)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <p>
                افزونه: <strong>{purchaseTarget.plugin.name}</strong>
              </p>
              <p>
                پلن: <strong>{periodLabel(purchaseTarget.plan.period)}</strong>
              </p>
              <p>
                مبلغ قابل پرداخت:{" "}
                <strong className="font-mono text-primary">
                  {formatNumber(purchaseTarget.plan.price)}{" "}
                  {planCurrencySymbol(purchaseTarget.plan, sym)}
                </strong>
              </p>
              <p>
                موجودی کیف پول:{" "}
                <span className="font-mono">
                  {formatNumber(walletBalance)} {sym}
                </span>
              </p>
              <p className="text-muted-foreground">
                مبلغ از موجودی کیف پول کسب‌وکار کسر می‌شود.
              </p>
            </div>
            <div className="mt-5 flex justify-end gap-2 border-t pt-4">
              <button
                type="button"
                onClick={() => setPurchaseTarget(null)}
                className="rounded-xl border px-4 py-2 text-xs hover:bg-secondary"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={busyKey != null}
                onClick={() => void handleConfirmPurchase()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {busyKey != null ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShoppingCart className="h-4 w-4" />
                )}
                پرداخت از کیف پول
              </button>
            </div>
          </div>
        </div>
      )}

      {shortfall && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShortfall(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center gap-2 border-b pb-3">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <h3 className="text-base font-bold">موجودی کیف پول کافی نیست</h3>
            </div>
            <div className="space-y-2 text-xs">
              <p>سفارش و صورتحساب ثبت شد اما موجودی کیف پول برای پرداخت کافی نبود.</p>
              <p>
                مبلغ مورد نیاز:{" "}
                <strong className="font-mono">
                  {formatNumber(shortfall.required_amount ?? 0)} {sym}
                </strong>
              </p>
              <p>
                موجودی فعلی:{" "}
                <span className="font-mono">
                  {formatNumber(shortfall.available_amount ?? 0)} {sym}
                </span>
              </p>
              <p>
                کمبود:{" "}
                <strong className="font-mono text-rose-600">
                  {formatNumber(shortfall.shortfall ?? 0)} {sym}
                </strong>
              </p>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShortfall(null)}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
