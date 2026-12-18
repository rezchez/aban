"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CreditCard,
  Loader2,
  RefreshCw,
  Rocket,
  Settings2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  aiApi,
  type AiModelInfo,
  type AiModelsResponse,
  type AiPlan,
  type AiSubscription,
  type AiSubscriptionUsageStats,
} from "@/lib/api/ai";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function planPriceText(plan: AiPlan, period: "monthly" | "yearly"): string | null {
  const pc = asRecord(plan.pricing_config);
  if (!pc || Object.keys(pc).length === 0) return null;
  if (plan.plan_type === "free") return "رایگان";

  if (
    plan.plan_type === "subscription" ||
    plan.plan_type === "hybrid" ||
    plan.plan_type === "byok"
  ) {
    const sub = asRecord(pc.platform_fee) || asRecord(pc.subscription);
    if (sub) {
      const raw = period === "yearly" ? sub.yearly_price : sub.monthly_price;
      const n = asNumber(raw);
      if (n != null && n > 0) {
        return `${period === "yearly" ? "سالانه" : "ماهانه"}: ${formatCurrency(n)}`;
      }
      if (plan.plan_type === "byok") return "بدون کارمزد پلتفرم — هزینه مدل با شما";
    }
  }

  if (plan.plan_type === "pay_as_go" || plan.plan_type === "hybrid") {
    const pay = asRecord(pc.pay_as_go);
    if (pay) {
      const inP = asNumber(pay.price_per_1k_input_tokens);
      const outP = asNumber(pay.price_per_1k_output_tokens);
      if (inP != null || outP != null) {
        const parts: string[] = [];
        if (inP != null && inP > 0) parts.push(`ورودی ${formatNumber(inP)}`);
        if (outP != null && outP > 0) parts.push(`خروجی ${formatNumber(outP)}`);
        if (parts.length > 0) return `هر ۱۰۰۰ توکن — ${parts.join("، ")} ریال`;
      }
    }
  }
  return null;
}

function planTypeLabel(type: string): string {
  switch (type) {
    case "free":
      return "رایگان";
    case "pay_as_go":
      return "پرداخت به ازای مصرف";
    case "subscription":
      return "اشتراکی";
    case "hybrid":
      return "ترکیبی";
    case "byok":
      return "ارائه‌دهنده اختصاصی";
    default:
      return type;
  }
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("fa-IR", { year: "numeric", month: "2-digit", day: "2-digit" });
}

function extractFeatures(plan: AiPlan): string[] {
  const out: string[] = [];
  if (plan.description) out.push(plan.description);
  const features = asRecord(plan.features);
  if (features) {
    for (const [key, val] of Object.entries(features)) {
      if (val === true) out.push(key);
      else if (typeof val === "string" && val.trim()) out.push(val);
    }
  }
  return out;
}

export default function AiSubscriptionPage() {
  const businessId = useRequiredBusinessId();

  const [subscription, setSubscription] = useState<AiSubscription | null>(null);
  const [plans, setPlans] = useState<AiPlan[]>([]);
  const [usage, setUsage] = useState<AiSubscriptionUsageStats | null>(null);
  const [models, setModels] = useState<AiModelInfo[]>([]);
  const [preferredModel, setPreferredModel] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">("monthly");

  const loadAll = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const [sub, plansRes, usageRes, modelsRes] = await Promise.all([
        aiApi.subscription.getCurrent(businessId).catch(() => null),
        aiApi.subscription.getPlans(businessId),
        aiApi.subscription.getUsageStats(businessId).catch(() => null),
        aiApi.subscription
          .listModels(businessId)
          .catch(() => ({ models: [] as AiModelInfo[] }) as AiModelsResponse),
      ]);
      setSubscription(sub);
      setPlans(plansRes.plans);
      setUsage(usageRes);
      setModels(modelsRes.models || []);
      setPreferredModel(
        sub?.preferred_model_code ||
          modelsRes.preferred_model_code ||
          modelsRes.plan_default_model ||
          ""
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات اشتراک");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activePlan = useMemo(
    () => subscription?.plan || plans.find((p) => p.id === subscription?.plan_id) || null,
    [subscription, plans]
  );

  async function handlePlanAction(plan: AiPlan) {
    if (businessId == null) return;
    const hasActive = Boolean(subscription?.is_active);
    const actionLabel = hasActive ? "ارتقا به" : "فعال‌سازی";
    const price = planPriceText(plan, billingPeriod);
    const confirmText = `آیا از ${actionLabel} پلن «${plan.name}» اطمینان دارید؟${
      price ? `\n${price}` : ""
    }${
      ["subscription", "hybrid", "byok"].includes(plan.plan_type)
        ? "\nدر صورت وجود هزینه، مبلغ دوره از کیف پول کسب‌وکار کسر می‌شود."
        : ""
    }`;
    if (typeof window !== "undefined" && !window.confirm(confirmText)) return;

    setBusyAction(`plan-${plan.id}`);
    setError(null);
    setNotice(null);
    try {
      const payload = { plan_id: plan.id, period: billingPeriod };
      const result = hasActive
        ? await aiApi.subscription.upgrade(businessId, payload)
        : await aiApi.subscription.subscribe(businessId, payload);
      if (result.invoice) {
        setNotice(
          `پلن فعال شد. صورتحساب #${result.invoice.id} به مبلغ ${formatCurrency(
            result.invoice.total
          )} صادر شد.`
        );
      } else {
        setNotice("پلن با موفقیت فعال شد.");
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در فعال‌سازی پلن");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCancel() {
    if (businessId == null) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm("اشتراک فعال لغو شود؟ پس از لغو امکان استفاده از سهمیه اشتراک وجود ندارد.")
    ) {
      return;
    }
    setBusyAction("cancel");
    setError(null);
    setNotice(null);
    try {
      await aiApi.subscription.cancel(businessId);
      setNotice("اشتراک فعال لغو شد.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در لغو اشتراک");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSavePreferredModel() {
    if (businessId == null || !preferredModel) return;
    setBusyAction("preferred-model");
    setError(null);
    setNotice(null);
    try {
      await aiApi.subscription.setPreferredModel(businessId, preferredModel);
      setNotice("مدل ترجیحی ذخیره شد.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره مدل ترجیحی");
    } finally {
      setBusyAction(null);
    }
  }

  if (businessId == null) return null;

  const tokensUsed = subscription?.tokens_used ?? 0;
  const tokensLimit = subscription?.tokens_limit ?? 0;
  const usagePercent =
    tokensLimit > 0 ? Math.min(100, Math.round((tokensUsed / tokensLimit) * 100)) : 0;

  return (
    <DashboardShell
      pageTitle="اشتراک AI"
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

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Current subscription */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="h-4 w-4 text-primary" />
                اشتراک فعلی
              </CardTitle>
              {subscription?.is_active && (
                <button
                  type="button"
                  onClick={() => void handleCancel()}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-[11px] text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
                >
                  {busyAction === "cancel" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  لغو اشتراک
                </button>
              )}
            </CardHeader>
            <CardContent>
              {subscription?.is_active ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      {activePlan?.name || `پلن #${subscription.plan_id}`}
                    </span>
                    {activePlan && (
                      <span className="rounded-full bg-secondary px-3 py-1 text-[11px] text-muted-foreground">
                        {planTypeLabel(activePlan.plan_type)}
                      </span>
                    )}
                    {subscription.auto_renew && (
                      <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-700">
                        تمدید خودکار
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">مصرف توکن دوره</span>
                      <span className="font-medium">
                        {formatNumber(tokensUsed)} /{" "}
                        {tokensLimit > 0 ? formatNumber(tokensLimit) : "نامحدود"}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          usagePercent >= 90
                            ? "bg-rose-500"
                            : usagePercent >= 70
                              ? "bg-amber-500"
                              : "bg-primary"
                        )}
                        style={{ width: `${tokensLimit > 0 ? usagePercent : 0}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {tokensLimit > 0 ? `${formatNumber(usagePercent)}٪ مصرف شده` : "سهمیه نامحدود"}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border bg-background px-3 py-2.5">
                      <p className="text-[10px] text-muted-foreground">شروع دوره</p>
                      <p className="mt-0.5 text-xs font-medium">
                        {formatDate(subscription.period_start)}
                      </p>
                    </div>
                    <div className="rounded-xl border bg-background px-3 py-2.5">
                      <p className="text-[10px] text-muted-foreground">پایان دوره</p>
                      <p className="mt-0.5 text-xs font-medium">
                        {formatDate(subscription.period_end || subscription.expires_at)}
                      </p>
                    </div>
                    <div className="rounded-xl border bg-background px-3 py-2.5">
                      <p className="text-[10px] text-muted-foreground">مدل ترجیحی</p>
                      <p className="mt-0.5 truncate text-xs font-medium">
                        {subscription.preferred_model_code || "پیش‌فرض پلن"}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 py-4 text-center">
                  <Sparkles className="mx-auto h-8 w-8 text-primary/60" />
                  <p className="text-sm font-medium">اشتراک فعالی ندارید</p>
                  <p className="text-xs text-muted-foreground">
                    برای استفاده از دستیار هوشمند یکی از پلن‌های زیر را انتخاب کنید.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Preferred model + usage */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Settings2 className="h-4 w-4 text-primary" />
                تنظیمات مدل و مصرف
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium">مدل ترجیحی دستیار</label>
                <select
                  value={preferredModel}
                  onChange={(e) => setPreferredModel(e.target.value)}
                  disabled={models.length === 0 || !subscription?.is_active}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary disabled:opacity-50"
                >
                  <option value="">پیش‌فرض پلن</option>
                  {models.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.display_name || m.code}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleSavePreferredModel()}
                  disabled={
                    busyAction !== null || !subscription?.is_active || !preferredModel
                  }
                  className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {busyAction === "preferred-model" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  ذخیره مدل ترجیحی
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border bg-background p-3">
                  <p className="text-[10px] text-muted-foreground">کل درخواست‌ها</p>
                  <p className="mt-1 text-sm font-bold">
                    {formatNumber(usage?.total_requests ?? 0)}
                  </p>
                </div>
                <div className="rounded-xl border bg-background p-3">
                  <p className="text-[10px] text-muted-foreground">کل توکن‌ها</p>
                  <p className="mt-1 text-sm font-bold">
                    {formatNumber(usage?.total_tokens ?? 0)}
                  </p>
                </div>
                <div className="col-span-2 rounded-xl border bg-background p-3">
                  <p className="text-[10px] text-muted-foreground">هزینه تجمعی</p>
                  <p className="mt-1 text-sm font-bold">
                    {formatCurrency(usage?.total_cost ?? 0)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Plans */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">پلن‌های قابل انتخاب</h2>
          <div className="inline-flex rounded-xl border bg-background p-1 text-[11px]">
            {(["monthly", "yearly"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setBillingPeriod(p)}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-medium transition",
                  billingPeriod === p
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-secondary"
                )}
              >
                {p === "monthly" ? "ماهانه" : "سالانه"}
              </button>
            ))}
          </div>
        </div>

        {plans.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-xs text-muted-foreground">
              پلن فعالی توسط مدیر سیستم تعریف نشده است.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent = subscription?.is_active && subscription.plan_id === plan.id;
              const price = planPriceText(plan, billingPeriod);
              const features = extractFeatures(plan);
              return (
                <Card
                  key={plan.id}
                  className={cn(
                    "flex flex-col",
                    isCurrent && "border-primary/60 ring-1 ring-primary/30"
                  )}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{plan.name}</CardTitle>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {planTypeLabel(plan.plan_type)}
                        </p>
                      </div>
                      {isCurrent && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                          پلن فعلی
                        </span>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-3">
                    <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
                      <p className="text-sm font-bold text-primary">
                        {price || "قیمت‌گذاری اختصاصی"}
                      </p>
                      {plan.monthly_tokens_limit != null && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          سقف ماهانه {formatNumber(plan.monthly_tokens_limit)} توکن
                        </p>
                      )}
                      {plan.tokens_limit != null && plan.monthly_tokens_limit == null && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          سقف {formatNumber(plan.tokens_limit)} توکن
                        </p>
                      )}
                    </div>

                    <ul className="flex-1 space-y-1.5">
                      {features.length === 0 ? (
                        <li className="text-[11px] text-muted-foreground">
                          مشخصات بیشتری ثبت نشده است.
                        </li>
                      ) : (
                        features.map((f, idx) => (
                          <li key={idx} className="flex items-start gap-1.5 text-[11px]">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span>{f}</span>
                          </li>
                        ))
                      )}
                    </ul>

                    <button
                      type="button"
                      onClick={() => void handlePlanAction(plan)}
                      disabled={busyAction !== null || isCurrent}
                      className={cn(
                        "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium",
                        isCurrent
                          ? "border bg-secondary text-muted-foreground"
                          : "bg-primary text-primary-foreground hover:opacity-90",
                        busyAction !== null && "opacity-60"
                      )}
                    >
                      {busyAction === `plan-${plan.id}` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isCurrent ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Rocket className="h-3.5 w-3.5" />
                      )}
                      {isCurrent
                        ? "پلن فعلی شما"
                        : subscription?.is_active
                          ? "ارتقا / تغییر به این پلن"
                          : "فعال‌سازی این پلن"}
                    </button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
