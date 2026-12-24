"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  BookOpen,
  Gift,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Trash2,
  UserSearch,
  Wallet,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId } from "@/lib/business-route";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { personsApi } from "@/lib/api/persons";
import type { PersonRecord } from "@/types/person";
import {
  customerClubApi,
  type CustomerClubBalance,
  type CustomerClubLedgerItem,
  type CustomerClubSettings,
  type CustomerClubTier,
  type RfmPerson,
  type RfmSortField,
  type RfmSummary,
} from "@/lib/api/customer-club";

type TabKey = "rfm" | "ledger" | "balance" | "tiers" | "settings";

const TABS: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "rfm", label: "تحلیل RFM", icon: BarChart3 },
  { key: "ledger", label: "دفتر امتیاز", icon: BookOpen },
  { key: "balance", label: "موجودی و اصلاح دستی", icon: Wallet },
  { key: "tiers", label: "سطوح باشگاه", icon: Award },
  { key: "settings", label: "تنظیمات", icon: Settings2 },
];

const TX_LABELS: Record<string, string> = {
  adjustment: "اصلاح دستی",
  earn: "کسب امتیاز",
  redeem: "مصرف امتیاز",
  invoice_delete_reversal: "برگشت امتیاز به دلیل حذف فاکتور",
};

function personLabel(p: PersonRecord): string {
  return p.alias_name || p.name || p.company_name || p.nikename || `#${p.id}`;
}

function numOrNull(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

export default function CustomerClubPage() {
  const businessId = useRequiredBusinessId();
  const [tab, setTab] = useState<TabKey>("rfm");
  const [banner, setBanner] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [persons, setPersons] = useState<PersonRecord[]>([]);

  /* settings (shared by overview banner + settings tab) */
  const [settings, setSettings] = useState<CustomerClubSettings | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<Record<string, string | boolean>>({});
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);

  /* RFM */
  const [summary, setSummary] = useState<RfmSummary | null>(null);
  const [rfmRows, setRfmRows] = useState<RfmPerson[]>([]);
  const [rfmTotal, setRfmTotal] = useState(0);
  const [rfmLoading, setRfmLoading] = useState(false);
  const [rfmSkip, setRfmSkip] = useState(0);
  const [rfmQ, setRfmQ] = useState("");
  const [rfmSegment, setRfmSegment] = useState<string>("");
  const [rfmSort, setRfmSort] = useState<RfmSortField>("monetary_total");
  const [rfmSortDir, setRfmSortDir] = useState<"asc" | "desc">("desc");
  const [recalculating, setRecalculating] = useState(false);
  const RFM_LIMIT = 25;

  /* Ledger */
  const [ledgerRows, setLedgerRows] = useState<CustomerClubLedgerItem[]>([]);
  const [ledgerTotal, setLedgerTotal] = useState(0);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerSkip, setLedgerSkip] = useState(0);
  const [ledgerPersonId, setLedgerPersonId] = useState("");
  const LEDGER_LIMIT = 50;

  /* Balance & adjustment */
  const [balancePersonId, setBalancePersonId] = useState("");
  const [balance, setBalance] = useState<CustomerClubBalance | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [deltaPoints, setDeltaPoints] = useState("");
  const [adjustDesc, setAdjustDesc] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  /* Tiers */
  const [tiers, setTiers] = useState<CustomerClubTier[]>([]);
  const [tiersLoading, setTiersLoading] = useState(false);
  const [tiersSaving, setTiersSaving] = useState(false);

  const notify = (type: "error" | "success", text: string) => {
    setBanner({ type, text });
  };

  const loadSettings = useCallback(async () => {
    if (businessId == null) return;
    setSettingsLoading(true);
    try {
      const s = await customerClubApi.getSettings(businessId);
      setSettings(s);
      setSettingsDraft({
        enabled: s.enabled,
        earn_mode: s.earn_mode,
        amount_basis: s.amount_basis,
        percent_of_basis: s.percent_of_basis != null ? String(s.percent_of_basis) : "",
        step_currency_amount: s.step_currency_amount != null ? String(s.step_currency_amount) : "",
        points_per_step: s.points_per_step != null ? String(s.points_per_step) : "",
        rounding_mode: s.rounding_mode,
        max_points_per_invoice:
          s.max_points_per_invoice != null ? String(s.max_points_per_invoice) : "",
        min_basis_amount: String(s.min_basis_amount ?? 0),
        require_customer_person_type: s.require_customer_person_type,
        currency_value_per_point:
          s.currency_value_per_point != null ? String(s.currency_value_per_point) : "",
        max_redeem_points_per_invoice:
          s.max_redeem_points_per_invoice != null
            ? String(s.max_redeem_points_per_invoice)
            : "",
        points_expire_after_days:
          s.points_expire_after_days != null ? String(s.points_expire_after_days) : "",
        rfm_analytics_enabled: s.rfm_analytics_enabled,
        clv_analytics_enabled: s.clv_analytics_enabled,
        rfm_analysis_window_months: String(s.rfm_analysis_window_months ?? 12),
        rfm_monetary_basis: s.rfm_monetary_basis,
        rfm_scoring_method: s.rfm_scoring_method,
      });
    } catch (e) {
      notify("error", errMsg(e, "خطا در دریافت تنظیمات باشگاه مشتریان"));
    } finally {
      setSettingsLoading(false);
    }
  }, [businessId, notify]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (businessId == null) return;
    personsApi
      .listPersons(businessId, { limit: 200 })
      .then((res) => setPersons(res.items ?? []))
      .catch(() => setPersons([]));
  }, [businessId]);

  const loadSummary = useCallback(async () => {
    if (businessId == null) return;
    try {
      setSummary(await customerClubApi.getRfmSummary(businessId));
    } catch (e) {
      notify("error", errMsg(e, "خطا در دریافت خلاصه RFM"));
    }
  }, [businessId, notify]);

  const loadRfmPersons = useCallback(async () => {
    if (businessId == null) return;
    setRfmLoading(true);
    try {
      const res = await customerClubApi.listRfmPersons(businessId, {
        skip: rfmSkip,
        limit: RFM_LIMIT,
        segment_label: rfmSegment || undefined,
        q: rfmQ.trim() || undefined,
        sort: rfmSort,
        sort_dir: rfmSortDir,
      });
      setRfmRows(res.items ?? []);
      setRfmTotal(res.total ?? 0);
    } catch (e) {
      notify("error", errMsg(e, "خطا در دریافت لیست مشتریان RFM"));
    } finally {
      setRfmLoading(false);
    }
  }, [businessId, rfmSkip, rfmSegment, rfmQ, rfmSort, rfmSortDir, notify]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (tab === "rfm") void loadRfmPersons();
  }, [tab, loadRfmPersons]);

  const loadLedger = useCallback(async () => {
    if (businessId == null) return;
    setLedgerLoading(true);
    try {
      const res = await customerClubApi.listLedger(businessId, {
        person_id: ledgerPersonId ? Number(ledgerPersonId) : undefined,
        limit: LEDGER_LIMIT,
        skip: ledgerSkip,
      });
      setLedgerRows(res.items ?? []);
      setLedgerTotal(res.total ?? 0);
    } catch (e) {
      notify("error", errMsg(e, "خطا در دریافت دفتر امتیاز"));
    } finally {
      setLedgerLoading(false);
    }
  }, [businessId, ledgerPersonId, ledgerSkip, notify]);

  useEffect(() => {
    if (tab === "ledger") void loadLedger();
  }, [tab, loadLedger]);

  const loadBalance = useCallback(
    async (pid: number) => {
      if (businessId == null) return;
      setBalanceLoading(true);
      try {
        const b = await customerClubApi.getBalance(businessId, pid);
        setBalance(b);
      } catch (e) {
        setBalance(null);
        notify("error", errMsg(e, "خطا در دریافت موجودی امتیاز"));
      } finally {
        setBalanceLoading(false);
      }
    },
    [businessId, notify]
  );

  useEffect(() => {
    if (tab !== "balance" || !balancePersonId) return;
    void loadBalance(Number(balancePersonId));
  }, [tab, balancePersonId, loadBalance]);

  const loadTiers = useCallback(async () => {
    if (businessId == null) return;
    setTiersLoading(true);
    try {
      setTiers(await customerClubApi.listTiers(businessId));
    } catch (e) {
      notify("error", errMsg(e, "خطا در دریافت سطوح باشگاه"));
    } finally {
      setTiersLoading(false);
    }
  }, [businessId, notify]);

  useEffect(() => {
    if (tab === "tiers") void loadTiers();
  }, [tab, loadTiers]);

  async function handleRecalculate() {
    if (businessId == null) return;
    setRecalculating(true);
    setBanner(null);
    try {
      const res = await customerClubApi.recalculateRfm(businessId);
      notify(
        "success",
        `محاسبه مجدد انجام شد؛ ${formatNumber(res.persons_computed)} مشتری در بازه ${res.window_start} تا ${res.window_end}`
      );
      await Promise.all([loadSummary(), loadRfmPersons()]);
    } catch (e) {
      notify("error", errMsg(e, "خطا در محاسبه مجدد RFM"));
    } finally {
      setRecalculating(false);
    }
  }

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!balancePersonId) {
      notify("error", "ابتدا شخص را انتخاب کنید");
      return;
    }
    const delta = Number(deltaPoints);
    if (!Number.isFinite(delta) || delta === 0) {
      notify("error", "مقدار تغییر امتیاز باید عددی غیرصفر باشد");
      return;
    }
    if (!adjustDesc.trim()) {
      notify("error", "توضیح اصلاح امتیاز الزامی است");
      return;
    }
    setAdjusting(true);
    setBanner(null);
    try {
      const res = await customerClubApi.adjustPoints(businessId, {
        person_id: Number(balancePersonId),
        delta_points: delta,
        description: adjustDesc.trim(),
      });
      setBalance(res);
      setDeltaPoints("");
      setAdjustDesc("");
      notify("success", "امتیاز با موفقیت اصلاح شد");
      if (tab === "ledger") await loadLedger();
    } catch (err) {
      notify("error", errMsg(err, "خطا در اصلاح امتیاز"));
    } finally {
      setAdjusting(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    setSettingsSaving(true);
    setBanner(null);
    try {
      const payload: Partial<CustomerClubSettings> = {
        enabled: Boolean(settingsDraft.enabled),
        earn_mode: settingsDraft.earn_mode as CustomerClubSettings["earn_mode"],
        amount_basis: settingsDraft.amount_basis as CustomerClubSettings["amount_basis"],
        percent_of_basis: numOrNull(String(settingsDraft.percent_of_basis ?? "")),
        step_currency_amount: numOrNull(String(settingsDraft.step_currency_amount ?? "")),
        points_per_step: numOrNull(String(settingsDraft.points_per_step ?? "")),
        rounding_mode: settingsDraft.rounding_mode as CustomerClubSettings["rounding_mode"],
        max_points_per_invoice: numOrNull(String(settingsDraft.max_points_per_invoice ?? "")),
        min_basis_amount: numOrNull(String(settingsDraft.min_basis_amount ?? "")) ?? 0,
        require_customer_person_type: Boolean(settingsDraft.require_customer_person_type),
        currency_value_per_point: numOrNull(String(settingsDraft.currency_value_per_point ?? "")),
        max_redeem_points_per_invoice: numOrNull(
          String(settingsDraft.max_redeem_points_per_invoice ?? "")
        ),
        points_expire_after_days: numOrNull(String(settingsDraft.points_expire_after_days ?? "")),
        rfm_analytics_enabled: Boolean(settingsDraft.rfm_analytics_enabled),
        clv_analytics_enabled: Boolean(settingsDraft.clv_analytics_enabled),
        rfm_analysis_window_months: numOrNull(
          String(settingsDraft.rfm_analysis_window_months ?? "")
        ) ?? 12,
        rfm_monetary_basis: settingsDraft.rfm_monetary_basis as CustomerClubSettings["rfm_monetary_basis"],
        rfm_scoring_method: settingsDraft.rfm_scoring_method as CustomerClubSettings["rfm_scoring_method"],
      };
      const updated = await customerClubApi.updateSettings(businessId, payload);
      setSettings(updated);
      notify("success", "تنظیمات باشگاه مشتریان ذخیره شد");
      await loadSummary();
    } catch (err) {
      notify("error", errMsg(err, "خطا در ذخیره تنظیمات"));
    } finally {
      setSettingsSaving(false);
    }
  }

  async function handleSaveTiers() {
    if (businessId == null) return;
    setTiersSaving(true);
    setBanner(null);
    try {
      const payload: CustomerClubTier[] = tiers.map((t, idx) => ({
        sort_order: t.sort_order ?? idx,
        name: t.name.trim(),
        min_balance_points: Number(t.min_balance_points) || 0,
        min_rfm_normalized:
          t.min_rfm_normalized == null || Number.isNaN(Number(t.min_rfm_normalized))
            ? null
            : Number(t.min_rfm_normalized),
        earn_multiplier: Number(t.earn_multiplier) || 1,
      }));
      if (payload.some((t) => !t.name)) {
        notify("error", "نام همه سطوح الزامی است");
        setTiersSaving(false);
        return;
      }
      const saved = await customerClubApi.replaceTiers(businessId, payload);
      setTiers(saved);
      notify("success", "سطوح باشگاه مشتریان ذخیره شد");
    } catch (err) {
      notify("error", errMsg(err, "خطا در ذخیره سطوح"));
    } finally {
      setTiersSaving(false);
    }
  }

  const rfmEnabled = (settingsDraft.rfm_analytics_enabled ?? settings?.rfm_analytics_enabled) === true;
  const personOptions = useMemo(
    () =>
      persons.map((p) => (
        <option key={p.id} value={p.id}>
          {personLabel(p)}
        </option>
      )),
    [persons]
  );

  if (businessId == null) return null;

  const rfmFrom = rfmTotal === 0 ? 0 : rfmSkip + 1;
  const rfmTo = Math.min(rfmSkip + RFM_LIMIT, rfmTotal);

  return (
    <DashboardShell
      pageTitle="باشگاه مشتریان"
      onRefresh={() => {
        void loadSettings();
        void loadSummary();
        if (tab === "rfm") void loadRfmPersons();
        if (tab === "ledger") void loadLedger();
        if (tab === "tiers") void loadTiers();
      }}
      isLoading={settingsLoading}
    >
      <div className="space-y-4">
        {banner && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              banner.type === "error"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-700"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
            }`}
          >
            {banner.text}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  setBanner(null);
                }}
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

        {/* ------------------------------ RFM ------------------------------ */}
        {tab === "rfm" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <p className="text-[11px] text-muted-foreground">تعداد مشتریان تحلیل‌شده</p>
                  <p className="mt-1 text-xl font-bold">
                    {summary ? formatNumber(summary.total_persons) : "—"}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-[11px] text-muted-foreground">بازه تحلیل (ماه)</p>
                  <p className="mt-1 text-xl font-bold">
                    {summary ? formatNumber(summary.window.months) : "—"}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-[11px] text-muted-foreground">RFM / CLV</p>
                  <p className="mt-1 text-sm font-bold">
                    {summary
                      ? `${summary.rfm_enabled ? "RFM فعال" : "RFM غیرفعال"} / ${
                          summary.clv_enabled ? "CLV فعال" : "CLV غیرفعال"
                        }`
                      : "—"}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-[11px] text-muted-foreground">آخرین محاسبه</p>
                  <p className="mt-1 font-mono text-xs">
                    {summary?.computed_at ? summary.computed_at.slice(0, 16).replace("T", " ") : "—"}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Gift className="h-4 w-4 text-primary" />
                  سگمنت‌های RFM
                </CardTitle>
                <button
                  type="button"
                  onClick={() => void handleRecalculate()}
                  disabled={recalculating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {recalculating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  محاسبه مجدد RFM
                </button>
              </CardHeader>
              <CardContent>
                {!rfmEnabled && (
                  <p className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700">
                    تحلیل RFM در تنظیمات غیرفعال است؛ برای مشاهده سگمنت‌ها آن را فعال کنید.
                  </p>
                )}
                {summary && summary.segments.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {summary.segments.map((s) => (
                      <button
                        key={s.label || "none"}
                        type="button"
                        onClick={() => {
                          setRfmSegment(rfmSegment === s.label ? "" : s.label);
                          setRfmSkip(0);
                        }}
                        className={`rounded-full border px-3 py-1 text-[11px] transition ${
                          rfmSegment === s.label
                            ? "border-primary bg-primary text-primary-foreground"
                            : "hover:bg-secondary"
                        }`}
                      >
                        {s.label || "بدون سگمنت"}: {formatNumber(s.count)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    هنوز سگمنتی محاسبه نشده است. دکمه «محاسبه مجدد RFM» را بزنید.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="space-y-3">
                <CardTitle className="text-base">مشتریان بر اساس RFM</CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={rfmQ}
                      onChange={(e) => {
                        setRfmQ(e.target.value);
                        setRfmSkip(0);
                      }}
                      placeholder="جستجوی نام یا کد مشتری"
                      className="rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <select
                    value={rfmSegment}
                    onChange={(e) => {
                      setRfmSegment(e.target.value);
                      setRfmSkip(0);
                    }}
                    className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">همه سگمنت‌ها</option>
                    {(summary?.segments ?? []).map((s) => (
                      <option key={s.label} value={s.label}>
                        {s.label || "بدون سگمنت"}
                      </option>
                    ))}
                  </select>
                  <select
                    value={rfmSort}
                    onChange={(e) => setRfmSort(e.target.value as RfmSortField)}
                    className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="monetary_total">مرتب‌سازی: مبلغ خرید</option>
                    <option value="recency_days">مرتب‌سازی: روزهای اخیر</option>
                    <option value="frequency_count">مرتب‌سازی: تعداد خرید</option>
                    <option value="clv_estimate">مرتب‌سازی: CLV</option>
                    <option value="composite_score">مرتب‌سازی: امتیاز ترکیبی</option>
                    <option value="segment_label">مرتب‌سازی: سگمنت</option>
                  </select>
                  <select
                    value={rfmSortDir}
                    onChange={(e) => setRfmSortDir(e.target.value as "asc" | "desc")}
                    className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="desc">نزولی</option>
                    <option value="asc">صعودی</option>
                  </select>
                </div>
              </CardHeader>
              <CardContent>
                {rfmLoading ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : rfmRows.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    داده‌ای برای نمایش وجود ندارد.
                  </p>
                ) : (
                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full text-right text-xs">
                      <thead className="border-b text-muted-foreground">
                        <tr>
                          <th className="px-2 py-2 font-medium">مشتری</th>
                          <th className="px-2 py-2 font-medium">سگمنت</th>
                          <th className="px-2 py-2 font-medium">R / F / M</th>
                          <th className="px-2 py-2 font-medium">روز از آخرین خرید</th>
                          <th className="px-2 py-2 font-medium">تعداد خرید</th>
                          <th className="px-2 py-2 font-medium">مبلغ خرید</th>
                          <th className="px-2 py-2 font-medium">CLV</th>
                          <th className="px-2 py-2 font-medium">امتیاز باشگاه</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {rfmRows.map((r) => (
                          <tr key={r.person_id} className="hover:bg-secondary/40">
                            <td className="px-2 py-2">
                              <p className="font-medium">
                                {r.person_name || r.company_name || `#${r.person_id}`}
                              </p>
                              {r.person_code != null && (
                                <p className="text-[10px] text-muted-foreground">
                                  کد: {r.person_code}
                                </p>
                              )}
                            </td>
                            <td className="px-2 py-2">{r.segment_label || "—"}</td>
                            <td className="px-2 py-2 font-mono">
                              {r.r_score ?? "—"} / {r.f_score ?? "—"} / {r.m_score ?? "—"}
                            </td>
                            <td className="px-2 py-2">{formatNumber(r.recency_days)}</td>
                            <td className="px-2 py-2">{formatNumber(r.frequency_count)}</td>
                            <td className="px-2 py-2 font-mono">
                              {formatCurrency(r.monetary_total)}
                            </td>
                            <td className="px-2 py-2 font-mono">
                              {r.clv_estimate != null ? formatCurrency(r.clv_estimate) : "—"}
                            </td>
                            <td className="px-2 py-2 font-mono">
                              {r.loyalty_balance_points != null
                                ? formatNumber(r.loyalty_balance_points)
                                : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    نمایش {formatNumber(rfmFrom)} تا {formatNumber(rfmTo)} از{" "}
                    {formatNumber(rfmTotal)}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={rfmSkip === 0}
                      onClick={() => setRfmSkip(Math.max(0, rfmSkip - RFM_LIMIT))}
                      className="rounded-lg border px-3 py-1 hover:bg-secondary disabled:opacity-40"
                    >
                      قبلی
                    </button>
                    <button
                      type="button"
                      disabled={rfmSkip + RFM_LIMIT >= rfmTotal}
                      onClick={() => setRfmSkip(rfmSkip + RFM_LIMIT)}
                      className="rounded-lg border px-3 py-1 hover:bg-secondary disabled:opacity-40"
                    >
                      بعدی
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ----------------------------- Ledger ---------------------------- */}
        {tab === "ledger" && (
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">دفتر امتیازها ({formatNumber(ledgerTotal)})</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={ledgerPersonId}
                  onChange={(e) => {
                    setLedgerPersonId(e.target.value);
                    setLedgerSkip(0);
                  }}
                  className="max-w-56 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="">همه اشخاص</option>
                  {personOptions}
                </select>
                <button
                  type="button"
                  onClick={() => void loadLedger()}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  بروزرسانی
                </button>
              </div>
            </CardHeader>
            <CardContent>
              {ledgerLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : ledgerRows.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  تراکنشی ثبت نشده است.
                </p>
              ) : (
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full text-right text-xs">
                    <thead className="border-b text-muted-foreground">
                      <tr>
                        <th className="px-2 py-2 font-medium">تاریخ</th>
                        <th className="px-2 py-2 font-medium">شخص</th>
                        <th className="px-2 py-2 font-medium">نوع تراکنش</th>
                        <th className="px-2 py-2 font-medium">تغییر</th>
                        <th className="px-2 py-2 font-medium">موجودی پس از</th>
                        <th className="px-2 py-2 font-medium">توضیح</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {ledgerRows.map((r) => (
                        <tr key={r.id} className="hover:bg-secondary/40">
                          <td className="px-2 py-2 font-mono">
                            {r.created_at ? r.created_at.slice(0, 16).replace("T", " ") : "—"}
                          </td>
                          <td className="px-2 py-2">
                            {(() => {
                              const p = persons.find((x) => x.id === r.person_id);
                              return p ? personLabel(p) : `#${r.person_id}`;
                            })()}
                          </td>
                          <td className="px-2 py-2">
                            {TX_LABELS[r.transaction_type] || r.transaction_type}
                          </td>
                          <td
                            className={`px-2 py-2 font-mono font-semibold ${
                              r.delta_points >= 0 ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            {r.delta_points >= 0 ? "+" : ""}
                            {formatNumber(r.delta_points)}
                          </td>
                          <td className="px-2 py-2 font-mono">{formatNumber(r.balance_after)}</td>
                          <td className="px-2 py-2 text-muted-foreground">
                            {r.description || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  نمایش {formatNumber(ledgerRows.length === 0 ? 0 : ledgerSkip + 1)} تا{" "}
                  {formatNumber(Math.min(ledgerSkip + LEDGER_LIMIT, ledgerTotal))} از{" "}
                  {formatNumber(ledgerTotal)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={ledgerSkip === 0}
                    onClick={() => setLedgerSkip(Math.max(0, ledgerSkip - LEDGER_LIMIT))}
                    className="rounded-lg border px-3 py-1 hover:bg-secondary disabled:opacity-40"
                  >
                    قبلی
                  </button>
                  <button
                    type="button"
                    disabled={ledgerSkip + LEDGER_LIMIT >= ledgerTotal}
                    onClick={() => setLedgerSkip(ledgerSkip + LEDGER_LIMIT)}
                    className="rounded-lg border px-3 py-1 hover:bg-secondary disabled:opacity-40"
                  >
                    بعدی
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ---------------------------- Balance ---------------------------- */}
        {tab === "balance" && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserSearch className="h-4 w-4 text-primary" />
                  استعلام موجودی امتیاز
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">انتخاب شخص</label>
                  <select
                    value={balancePersonId}
                    onChange={(e) => {
                      setBalancePersonId(e.target.value);
                      setBalance(null);
                    }}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">انتخاب کنید...</option>
                    {personOptions}
                  </select>
                </div>
                {balanceLoading && (
                  <div className="flex justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  </div>
                )}
                {balance && !balanceLoading && (
                  <div className="rounded-xl border bg-secondary/30 p-4 text-xs">
                    <p className="text-muted-foreground">موجودی امتیاز</p>
                    <p className="mt-1 text-2xl font-bold text-primary">
                      {formatNumber(balance.balance_points)}
                    </p>
                    <div className="mt-3 space-y-1 text-muted-foreground">
                      <p>
                        حالت یکپارچگی وفاداری/RFM:{" "}
                        <span className="text-foreground">{balance.loyalty_rfm_integration_mode}</span>
                      </p>
                      {balance.rfm_normalized_score != null && (
                        <p>
                          امتیاز نرمال RFM:{" "}
                          <span className="text-foreground">
                            {formatNumber(balance.rfm_normalized_score)}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Plus className="h-4 w-4 text-primary" />
                  اصلاح دستی امتیاز
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAdjust} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">شخص *</label>
                    <select
                      value={balancePersonId}
                      onChange={(e) => setBalancePersonId(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      required
                    >
                      <option value="">انتخاب کنید...</option>
                      {personOptions}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      تغییر امتیاز (مثبت برای افزایش، منفی برای کاهش) *
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={deltaPoints}
                      onChange={(e) => setDeltaPoints(e.target.value)}
                      placeholder="مثال: 100 یا -50"
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">توضیح *</label>
                    <textarea
                      rows={2}
                      value={adjustDesc}
                      onChange={(e) => setAdjustDesc(e.target.value)}
                      placeholder="دلیل اصلاح امتیاز"
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={adjusting}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {adjusting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    ثبت اصلاح امتیاز
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ----------------------------- Tiers ----------------------------- */}
        {tab === "tiers" && (
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="h-4 w-4 text-primary" />
                سطوح باشگاه مشتریان
              </CardTitle>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTiers((prev) => [
                      ...prev,
                      {
                        sort_order: prev.length,
                        name: "",
                        min_balance_points: 0,
                        min_rfm_normalized: null,
                        earn_multiplier: 1,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                >
                  <Plus className="h-3.5 w-3.5" />
                  افزودن سطح
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveTiers()}
                  disabled={tiersSaving}
                  className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {tiersSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  ذخیره سطوح
                </button>
              </div>
            </CardHeader>
            <CardContent>
              {tiersLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : tiers.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  سطحی تعریف نشده است. با دکمه «افزودن سطح» شروع کنید.
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="hidden grid-cols-12 gap-2 px-2 text-[11px] text-muted-foreground md:grid">
                    <span className="col-span-4">نام سطح</span>
                    <span className="col-span-2">حداقل امتیاز</span>
                    <span className="col-span-3">حداقل RFM نرمال (۰ تا ۱)</span>
                    <span className="col-span-2">ضریب کسب امتیاز</span>
                    <span className="col-span-1" />
                  </div>
                  {tiers.map((t, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2">
                      <input
                        value={t.name}
                        onChange={(e) =>
                          setTiers((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                          )
                        }
                        placeholder="مثال: طلایی"
                        className="col-span-12 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary md:col-span-4"
                      />
                      <input
                        type="number"
                        step="any"
                        value={t.min_balance_points}
                        onChange={(e) =>
                          setTiers((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, min_balance_points: Number(e.target.value) }
                                : x
                            )
                          )
                        }
                        className="col-span-4 rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary md:col-span-2"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        max={1}
                        value={t.min_rfm_normalized ?? ""}
                        onChange={(e) =>
                          setTiers((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, min_rfm_normalized: numOrNull(e.target.value) }
                                : x
                            )
                          )
                        }
                        placeholder="اختیاری"
                        className="col-span-4 rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary md:col-span-3"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={t.earn_multiplier}
                        onChange={(e) =>
                          setTiers((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, earn_multiplier: Number(e.target.value) } : x
                            )
                          )
                        }
                        className="col-span-3 rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary md:col-span-2"
                      />
                      <button
                        type="button"
                        onClick={() => setTiers((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 rounded-lg p-2 text-rose-600 hover:bg-rose-500/10"
                        title="حذف سطح"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* ---------------------------- Settings --------------------------- */}
        {tab === "settings" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Settings2 className="h-4 w-4 text-primary" />
                تنظیمات باشگاه مشتریان
              </CardTitle>
            </CardHeader>
            <CardContent>
              {settingsLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.enabled)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, enabled: e.target.checked }))
                        }
                      />
                      باشگاه مشتریان فعال باشد
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.require_customer_person_type)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            require_customer_person_type: e.target.checked,
                          }))
                        }
                      />
                      فقط برای اشخاص مشتری امتیاز محاسبه شود
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.rfm_analytics_enabled)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            rfm_analytics_enabled: e.target.checked,
                          }))
                        }
                      />
                      تحلیل RFM فعال
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.clv_analytics_enabled)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            clv_analytics_enabled: e.target.checked,
                          }))
                        }
                      />
                      تحلیل CLV فعال
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">روش کسب امتیاز</label>
                      <select
                        value={String(settingsDraft.earn_mode ?? "percent_basis")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, earn_mode: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="percent_basis">درصدی از مبنا</option>
                        <option value="points_per_currency">امتیاز به ازای مبلغ</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">مبنای محاسبه مبلغ</label>
                      <select
                        value={String(settingsDraft.amount_basis ?? "net")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, amount_basis: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="net">خالص</option>
                        <option value="total_with_tax">مبلغ با مالیات</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">نحوه گرد کردن</label>
                      <select
                        value={String(settingsDraft.rounding_mode ?? "floor")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, rounding_mode: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="floor">رو به پایین</option>
                        <option value="ceil">رو به بالا</option>
                        <option value="round">گرد کردن عادی</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">درصد از مبنا</label>
                      <input
                        type="number"
                        step="any"
                        value={String(settingsDraft.percent_of_basis ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, percent_of_basis: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">مبلغ هر پله</label>
                      <input
                        type="number"
                        step="any"
                        value={String(settingsDraft.step_currency_amount ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            step_currency_amount: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">امتیاز هر پله</label>
                      <input
                        type="number"
                        step="any"
                        value={String(settingsDraft.points_per_step ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, points_per_step: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        حداکثر امتیاز هر فاکتور
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={String(settingsDraft.max_points_per_invoice ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            max_points_per_invoice: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">حداقل مبلغ مبنا</label>
                      <input
                        type="number"
                        step="any"
                        value={String(settingsDraft.min_basis_amount ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, min_basis_amount: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        ارزش ریالی هر امتیاز
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={String(settingsDraft.currency_value_per_point ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            currency_value_per_point: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        حداکثر امتیاز مصرفی هر فاکتور
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={String(settingsDraft.max_redeem_points_per_invoice ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            max_redeem_points_per_invoice: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        انقضای امتیاز (روز)
                      </label>
                      <input
                        type="number"
                        value={String(settingsDraft.points_expire_after_days ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            points_expire_after_days: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div className="border-t pt-4">
                    <p className="mb-3 text-xs font-semibold">تنظیمات تحلیل RFM / CLV</p>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium">بازه تحلیل (ماه)</label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={String(settingsDraft.rfm_analysis_window_months ?? "")}
                          onChange={(e) =>
                            setSettingsDraft((d) => ({
                              ...d,
                              rfm_analysis_window_months: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium">
                          مبنای مبلغ تحلیل
                        </label>
                        <select
                          value={String(settingsDraft.rfm_monetary_basis ?? "net")}
                          onChange={(e) =>
                            setSettingsDraft((d) => ({
                              ...d,
                              rfm_monetary_basis: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                        >
                          <option value="net">خالص</option>
                          <option value="total_with_tax">مبلغ با مالیات</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium">روش امتیازدهی</label>
                        <select
                          value={String(settingsDraft.rfm_scoring_method ?? "quintiles")}
                          onChange={(e) =>
                            setSettingsDraft((d) => ({
                              ...d,
                              rfm_scoring_method: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                        >
                          <option value="quintiles">پنجک‌ها (Quintiles)</option>
                          <option value="weighted">وزنی (Weighted)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={settingsSaving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {settingsSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    ذخیره تنظیمات
                  </button>
                </form>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
