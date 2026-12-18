"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Loader2,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent } from "@/components/ui/card";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  zohalApi,
  type ZohalInquiryResultEnvelope,
  type ZohalLog,
  type ZohalRequestProperty,
  type ZohalService,
} from "@/lib/api/zohal";
import { formatNumber } from "@/lib/utils";

type TabKey = "services" | "logs";

const FIELD_LABELS: Record<string, string> = {
  card_number: "شماره کارت",
  iban: "شماره شبا",
  IBAN: "شماره شبا",
  national_code: "کد ملی",
  national_id: "شناسه ملی",
  mobile: "شماره موبایل",
  phone: "شماره تماس",
  postal_code: "کد پستی",
  sayad_id: "شناسه صیاد",
  plate_number: "شماره پلاک",
  region_code: "کد منطقه",
  birth_date: "تاریخ تولد",
  nationality_type: "نوع تابعیت",
  website: "آدرس وب‌سایت",
  persian_text: "متن فارسی",
  bill_id: "شناسه قبض",
  otp: "کد یکبار مصرف",
  reference_id: "شناسه مرجع",
  callback_url: "آدرس بازگشتی",
  name: "نام",
  bank_account: "شماره حساب",
  bank_code: "کد بانک",
  media: "فایل رسانه",
  national_card_serial: "سریال کارت ملی",
};

function fieldLabel(name: string): string {
  return FIELD_LABELS[name] ?? name.replaceAll("_", " ");
}

function toPersianDigits(value: string): string {
  const digits = "۰۱۲۳۴۵۶۷۸۹";
  return value.replace(/\d/g, (d) => digits[Number(d)]);
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fa-IR");
}

function logStatusLabel(status: string): string {
  if (status === "success") return "موفق";
  if (status === "failed") return "ناموفق";
  if (status === "error") return "خطا";
  return status;
}

function logStatusStyle(status: string): string {
  if (status === "success") return "bg-emerald-500/15 text-emerald-700";
  if (status === "failed") return "bg-amber-500/15 text-amber-700";
  return "bg-rose-500/15 text-rose-700";
}

function extractResultData(res: ZohalInquiryResultEnvelope): unknown {
  const env = res.result;
  if (!env) return null;
  const body = env.response_body;
  if (body && typeof body === "object") {
    if ("data" in body) return (body as Record<string, unknown>).data;
    return body;
  }
  return env;
}

function resultErrorMessage(res: ZohalInquiryResultEnvelope): string | null {
  const body = res.result?.response_body;
  if (body && typeof body === "object") {
    const msg = (body as Record<string, unknown>).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  return null;
}

function valueText(value: unknown): string {
  if (value == null) return "—";
  if (typeof value === "boolean") return value ? "بله" : "خیر";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function isComplexField(prop: ZohalRequestProperty): boolean {
  return prop.type === "object" || prop.type === "array" || Boolean(prop.properties);
}

export default function ZohalInquiriesPage() {
  const businessId = useRequiredBusinessId();

  const [tab, setTab] = useState<TabKey>("services");
  const [services, setServices] = useState<ZohalService[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletCurrency, setWalletCurrency] = useState<string>("");
  const [lowBalanceWarning, setLowBalanceWarning] = useState(false);
  const [lowBalanceThreshold, setLowBalanceThreshold] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [selectedService, setSelectedService] = useState<ZohalService | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [inquiryResult, setInquiryResult] = useState<ZohalInquiryResultEnvelope | null>(null);

  const [logs, setLogs] = useState<ZohalLog[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logsSkip, setLogsSkip] = useState(0);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logsServiceId, setLogsServiceId] = useState<number | null>(null);
  const [logsLoaded, setLogsLoaded] = useState(false);

  const [logDetail, setLogDetail] = useState<{
    loading: boolean;
    log: ZohalLog | null;
    error: string | null;
  } | null>(null);

  const logsLimit = 25;

  const loadServices = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await zohalApi.listServices(businessId);
      setServices(res.services ?? []);
      setWalletBalance(res.wallet_balance ?? 0);
      setWalletCurrency(res.wallet_currency ?? "");
      setLowBalanceWarning(Boolean(res.low_balance_warning));
      setLowBalanceThreshold(res.low_balance_threshold ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت سرویس‌های استعلام");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  const loadLogs = useCallback(
    async (skip = 0) => {
      if (businessId == null) return;
      setLogsLoading(true);
      setLogsError(null);
      try {
        const res = await zohalApi.listLogs(businessId, {
          service_id: logsServiceId ?? undefined,
          limit: logsLimit,
          skip,
        });
        setLogs(res.items ?? []);
        setLogsTotal(res.total ?? 0);
        setLogsSkip(skip);
        setLogsLoaded(true);
      } catch (err) {
        setLogsError(err instanceof Error ? err.message : "خطا در دریافت تاریخچه استعلام‌ها");
      } finally {
        setLogsLoading(false);
      }
    },
    [businessId, logsServiceId]
  );

  useEffect(() => {
    if (tab === "logs" && !logsLoaded) void loadLogs(0);
  }, [tab, logsLoaded, loadLogs]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const s of services) {
      if (s.service_category) set.add(s.service_category);
    }
    return Array.from(set);
  }, [services]);

  const filteredServices = useMemo(() => {
    let list = services;
    if (categoryFilter) list = list.filter((s) => s.service_category === categoryFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((s) =>
        `${s.service_name} ${s.service_code} ${s.description ?? ""} ${s.service_category}`
          .toLowerCase()
          .includes(q)
      );
    }
    return list;
  }, [services, categoryFilter, search]);

  const selectedProperties = useMemo(() => {
    const props = selectedService?.request_schema?.properties;
    return props && typeof props === "object" ? props : {};
  }, [selectedService]);

  const selectedRequired = useMemo(
    () => selectedService?.request_schema?.required ?? [],
    [selectedService]
  );

  function openService(service: ZohalService) {
    if (!service.is_active) return;
    setSelectedService(service);
    const initial: Record<string, string> = {};
    for (const key of Object.keys(service.request_schema?.properties ?? {})) {
      initial[key] = "";
    }
    setFormValues(initial);
    setFormError(null);
    setInquiryResult(null);
  }

  function closeService() {
    setSelectedService(null);
    setFormValues({});
    setFormError(null);
    setInquiryResult(null);
  }

  async function submitInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null || !selectedService) return;
    setFormError(null);
    const payload: Record<string, unknown> = {};

    for (const [key, prop] of Object.entries(selectedProperties)) {
      const raw = (formValues[key] ?? "").trim();
      const isRequired = selectedRequired.includes(key);
      if (!raw) {
        if (isRequired) {
          setFormError(`فیلد «${fieldLabel(key)}» الزامی است.`);
          return;
        }
        continue;
      }
      const type = prop.type ?? "string";
      if (isComplexField(prop)) {
        try {
          payload[key] = JSON.parse(raw);
        } catch {
          setFormError(`مقدار فیلد «${fieldLabel(key)}» باید JSON معتبر باشد.`);
          return;
        }
      } else if (type === "integer") {
        const n = Number(raw);
        if (!Number.isInteger(n)) {
          setFormError(`فیلد «${fieldLabel(key)}» باید عدد صحیح باشد.`);
          return;
        }
        payload[key] = n;
      } else if (type === "number") {
        const n = Number(raw);
        if (Number.isNaN(n)) {
          setFormError(`فیلد «${fieldLabel(key)}» باید عدد باشد.`);
          return;
        }
        payload[key] = n;
      } else if (type === "boolean") {
        payload[key] = raw === "true";
      } else {
        payload[key] = raw;
      }
    }

    setSubmitting(true);
    try {
      const res = await zohalApi.executeInquiry(
        businessId,
        selectedService.service_code,
        payload
      );
      setInquiryResult(res);
      if (res.success) {
        setMessage("استعلام با موفقیت انجام شد.");
      } else {
        setError(resultErrorMessage(res) || "استعلام ناموفق بود.");
      }
      await loadServices();
      if (logsLoaded) await loadLogs(logsSkip);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در اجرای استعلام");
    } finally {
      setSubmitting(false);
    }
  }

  async function openLogDetail(logId: number) {
    if (businessId == null) return;
    setLogDetail({ loading: true, log: null, error: null });
    try {
      const log = await zohalApi.getLog(businessId, logId);
      setLogDetail({ loading: false, log, error: null });
    } catch (err) {
      setLogDetail({
        loading: false,
        log: null,
        error: err instanceof Error ? err.message : "خطا در دریافت جزئیات لاگ",
      });
    }
  }

  if (businessId == null) return null;

  const currencyLabel = walletCurrency || "ریال";
  const insufficientForSelected =
    selectedService != null && walletBalance < selectedService.base_price;

  return (
    <DashboardShell
      pageTitle="استعلامات رسمی"
      onRefresh={() => void loadServices()}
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

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-base font-bold">استعلامات رسمی زحل</h1>
              <p className="mt-0.5 text-xs text-muted-foreground">
                استعلام کد ملی، شناسه ملی، شبا، کارت، خودرو و سایر خدمات
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs ${
                lowBalanceWarning
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-700"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
              }`}
            >
              <Wallet className="h-4 w-4" />
              <span>موجودی کیف پول:</span>
              <strong className="font-mono">
                {formatNumber(walletBalance)}
              </strong>
              <span>{currencyLabel}</span>
              {lowBalanceWarning && <AlertTriangle className="h-4 w-4" />}
            </div>
            <button
              type="button"
              onClick={() => void loadServices()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              به‌روزرسانی
            </button>
          </div>
        </div>

        {lowBalanceWarning && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              موجودی کیف پول شما پایین است
              {lowBalanceThreshold != null
                ? ` (کمتر از ${formatNumber(lowBalanceThreshold)} ${currencyLabel})`
                : ""}
              . برای اجرای استعلام‌ها از صفحه «کیف پول» موجودی را افزایش دهید.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b pb-3">
          <button
            type="button"
            onClick={() => setTab("services")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium ${
              tab === "services"
                ? "bg-primary text-primary-foreground"
                : "bg-secondary/60 text-muted-foreground hover:bg-secondary"
            }`}
          >
            <Search className="h-4 w-4" />
            سرویس‌های استعلام ({formatNumber(services.length)})
          </button>
          <button
            type="button"
            onClick={() => setTab("logs")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium ${
              tab === "logs"
                ? "bg-primary text-primary-foreground"
                : "bg-secondary/60 text-muted-foreground hover:bg-secondary"
            }`}
          >
            <History className="h-4 w-4" />
            تاریخچه استعلام‌ها
          </button>
        </div>

        {tab === "services" && (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجوی سرویس استعلام..."
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-sm outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("")}
                  className={`rounded-full border px-3 py-1.5 text-xs ${
                    categoryFilter === ""
                      ? "border-primary bg-primary/10 text-primary"
                      : "hover:bg-secondary"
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
                      categoryFilter === c
                        ? "border-primary bg-primary/10 text-primary"
                        : "hover:bg-secondary"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
              </div>
            ) : filteredServices.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center text-sm text-muted-foreground">
                  سرویس استعلامی برای نمایش وجود ندارد.
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredServices.map((service) => (
                  <Card key={service.id} className="flex flex-col">
                    <CardContent className="flex flex-1 flex-col gap-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <ShieldCheck className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold">{service.service_name}</p>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {service.service_category}
                            </p>
                          </div>
                        </div>
                        {!service.is_active && (
                          <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] text-rose-700">
                            غیرفعال
                          </span>
                        )}
                      </div>
                      {service.description && (
                        <p className="line-clamp-2 text-xs leading-6 text-muted-foreground">
                          {service.description}
                        </p>
                      )}
                      <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {formatNumber(service.base_price)}{" "}
                          {service.currency_code || currencyLabel}
                        </span>
                        <button
                          type="button"
                          disabled={!service.is_active}
                          onClick={() => openService(service)}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                        >
                          اجرای استعلام
                          <ArrowRight className="h-3 w-3 rotate-180" />
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "logs" && (
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium">فیلتر سرویس:</span>
                  <select
                    value={logsServiceId ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLogsServiceId(val ? Number(val) : null);
                      setLogsLoaded(false);
                    }}
                    className="rounded-xl border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
                  >
                    <option value="">همه سرویس‌ها</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.service_name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => void loadLogs(logsSkip)}
                  disabled={logsLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs hover:bg-secondary disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${logsLoading ? "animate-spin" : ""}`} />
                  به‌روزرسانی
                </button>
              </div>

              {logsError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
                  {logsError}
                </div>
              )}

              {logsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : logs.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  تاریخچه‌ای ثبت نشده است.
                </div>
              ) : (
                <div className="divide-y">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-lg ${logStatusStyle(log.status)}`}
                        >
                          <Clock className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">
                            {log.service_name || log.service_code || `سرویس #${log.service_id}`}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] ${logStatusStyle(log.status)}`}
                            >
                              {logStatusLabel(log.status)}
                            </span>
                            <span>
                              مبلغ: {formatNumber(log.amount_charged)}{" "}
                              {log.currency_code || currencyLabel}
                            </span>
                            <span>تاریخ: {formatDate(log.created_at)}</span>
                          </p>
                          {log.error_message && (
                            <p className="mt-1 text-[11px] text-rose-600">
                              {log.error_message}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void openLogDetail(log.id)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] hover:bg-secondary"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        جزئیات
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {logsTotal > logsLimit && (
                <div className="flex items-center justify-between border-t pt-3 text-[11px] text-muted-foreground">
                  <span>
                    نمایش {formatNumber(Math.min(logsSkip + 1, logsTotal))} تا{" "}
                    {formatNumber(Math.min(logsSkip + logs.length, logsTotal))} از{" "}
                    {formatNumber(logsTotal)}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={logsLoading || logsSkip <= 0}
                      onClick={() => void loadLogs(Math.max(0, logsSkip - logsLimit))}
                      className="rounded-lg border px-3 py-1 hover:bg-secondary disabled:opacity-50"
                    >
                      قبلی
                    </button>
                    <button
                      type="button"
                      disabled={logsLoading || logsSkip + logs.length >= logsTotal}
                      onClick={() => void loadLogs(logsSkip + logsLimit)}
                      className="rounded-lg border px-3 py-1 hover:bg-secondary disabled:opacity-50"
                    >
                      بعدی
                    </button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {selectedService && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={closeService}
        >
          <div
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3 border-b pb-3">
              <div>
                <h3 className="text-sm font-bold">{selectedService.service_name}</h3>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {selectedService.service_category} · هزینه:{" "}
                  <span className="font-mono text-primary">
                    {formatNumber(selectedService.base_price)}{" "}
                    {selectedService.currency_code || currencyLabel}
                  </span>
                </p>
              </div>
              <button type="button" onClick={closeService}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            {inquiryResult ? (
              <div className="space-y-4">
                <div
                  className={`rounded-xl border px-4 py-3 text-xs ${
                    inquiryResult.success
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                      : "border-rose-500/30 bg-rose-500/10 text-rose-700"
                  }`}
                >
                  <p className="flex items-center gap-2 font-semibold">
                    {inquiryResult.success ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <AlertTriangle className="h-4 w-4" />
                    )}
                    {inquiryResult.success ? "استعلام موفق" : "استعلام ناموفق"}
                    {inquiryResult.service_name ? ` — ${inquiryResult.service_name}` : ""}
                  </p>
                  <p className="mt-2">
                    مبلغ کسرشده:{" "}
                    <span className="font-mono">
                      {formatNumber(inquiryResult.amount_charged ?? 0)}{" "}
                      {selectedService.currency_code || currencyLabel}
                    </span>
                  </p>
                  {inquiryResult.remaining_balance != null && (
                    <p className="mt-1">
                      موجودی باقی‌مانده:{" "}
                      <span className="font-mono">
                        {formatNumber(inquiryResult.remaining_balance)} {currencyLabel}
                      </span>
                    </p>
                  )}
                  {!inquiryResult.success && resultErrorMessage(inquiryResult) && (
                    <p className="mt-2">{resultErrorMessage(inquiryResult)}</p>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold">نتیجه استعلام</p>
                  {(() => {
                    const data = extractResultData(inquiryResult);
                    if (data == null) {
                      return (
                        <p className="rounded-xl border bg-secondary/30 px-3 py-4 text-center text-xs text-muted-foreground">
                          داده‌ای برای نمایش وجود ندارد.
                        </p>
                      );
                    }
                    if (Array.isArray(data)) {
                      if (data.length === 0) {
                        return (
                          <p className="rounded-xl border bg-secondary/30 px-3 py-4 text-center text-xs text-muted-foreground">
                            لیست نتیجه خالی است.
                          </p>
                        );
                      }
                      return (
                        <div className="space-y-2">
                          {data.map((item, idx) => (
                            <div key={idx} className="rounded-xl border p-3">
                              <p className="mb-2 text-[11px] font-semibold text-muted-foreground">
                                آیتم {toPersianDigits(String(idx + 1))}
                              </p>
                              {item && typeof item === "object" ? (
                                <dl className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                                  {Object.entries(item as Record<string, unknown>).map(
                                    ([k, v]) => (
                                      <div key={k} className="flex gap-2">
                                        <dt className="shrink-0 text-muted-foreground">
                                          {k}:
                                        </dt>
                                        <dd className="break-all font-medium">
                                          {valueText(v)}
                                        </dd>
                                      </div>
                                    )
                                  )}
                                </dl>
                              ) : (
                                <p className="text-xs">{valueText(item)}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    }
                    if (typeof data === "object") {
                      const entries = Object.entries(data as Record<string, unknown>);
                      if (entries.length === 0) {
                        return (
                          <p className="rounded-xl border bg-secondary/30 px-3 py-4 text-center text-xs text-muted-foreground">
                            داده‌ای برای نمایش وجود ندارد.
                          </p>
                        );
                      }
                      return (
                        <dl className="divide-y rounded-xl border">
                          {entries.map(([k, v]) => (
                            <div
                              key={k}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                            >
                              <dt className="text-muted-foreground">{k}</dt>
                              <dd className="break-all font-medium">{valueText(v)}</dd>
                            </div>
                          ))}
                        </dl>
                      );
                    }
                    return (
                      <p className="rounded-xl border bg-secondary/30 px-3 py-3 text-xs">
                        {valueText(data)}
                      </p>
                    );
                  })()}
                </div>

                <div className="flex justify-end gap-2 border-t pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setInquiryResult(null);
                      const reset: Record<string, string> = {};
                      for (const key of Object.keys(selectedProperties)) reset[key] = "";
                      setFormValues(reset);
                      setFormError(null);
                    }}
                    className="rounded-xl border px-4 py-2 text-xs hover:bg-secondary"
                  >
                    استعلام جدید
                  </button>
                  <button
                    type="button"
                    onClick={closeService}
                    className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                  >
                    بستن
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitInquiry} className="space-y-4">
                {selectedService.description && (
                  <p className="text-xs leading-6 text-muted-foreground">
                    {selectedService.description}
                  </p>
                )}
                {formError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
                    {formError}
                  </div>
                )}
                {insufficientForSelected && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    موجودی کیف پول برای اجرای این استعلام کافی نیست. ابتدا کیف پول را
                    شارژ کنید.
                  </div>
                )}

                {Object.keys(selectedProperties).length === 0 ? (
                  <p className="rounded-xl border bg-secondary/30 px-3 py-4 text-center text-xs text-muted-foreground">
                    برای این سرویس فیلد ورودی تعریف نشده است. می‌توانید درخواست را
                    ارسال کنید.
                  </p>
                ) : (
                  Object.entries(selectedProperties).map(([key, prop]) => {
                    const type = prop.type ?? "string";
                    const isRequired = selectedRequired.includes(key);
                    const label = fieldLabel(key);
                    const example =
                      prop.example != null ? String(prop.example) : undefined;
                    const value = formValues[key] ?? "";
                    const setValue = (v: string) =>
                      setFormValues((prev) => ({ ...prev, [key]: v }));

                    if (Array.isArray(prop.enum) && prop.enum.length > 0) {
                      return (
                        <div key={key}>
                          <label className="mb-1 block text-xs font-medium">
                            {label} {isRequired && <span className="text-rose-600">*</span>}
                          </label>
                          <select
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                          >
                            <option value="">انتخاب کنید...</option>
                            {prop.enum.map((opt) => (
                              <option key={String(opt)} value={String(opt)}>
                                {String(opt)}
                              </option>
                            ))}
                          </select>
                          {prop.description && (
                            <p className="mt-1 text-[10px] text-muted-foreground">
                              {String(prop.description)}
                            </p>
                          )}
                        </div>
                      );
                    }

                    if (type === "boolean") {
                      return (
                        <div key={key}>
                          <label className="mb-1 block text-xs font-medium">
                            {label} {isRequired && <span className="text-rose-600">*</span>}
                          </label>
                          <select
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                          >
                            <option value="">انتخاب کنید...</option>
                            <option value="true">بله</option>
                            <option value="false">خیر</option>
                          </select>
                        </div>
                      );
                    }

                    if (isComplexField(prop)) {
                      return (
                        <div key={key}>
                          <label className="mb-1 block text-xs font-medium">
                            {label} (JSON){" "}
                            {isRequired && <span className="text-rose-600">*</span>}
                          </label>
                          <textarea
                            rows={3}
                            dir="ltr"
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            placeholder={example || "{}"}
                            className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                          />
                          {prop.description && (
                            <p className="mt-1 text-[10px] text-muted-foreground">
                              {String(prop.description)}
                            </p>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div key={key}>
                        <label className="mb-1 block text-xs font-medium">
                          {label} {isRequired && <span className="text-rose-600">*</span>}
                        </label>
                        <input
                          type={type === "integer" || type === "number" ? "number" : "text"}
                          value={value}
                          onChange={(e) => setValue(e.target.value)}
                          placeholder={example}
                          dir={type === "integer" || type === "number" ? "ltr" : undefined}
                          className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                        />
                        {prop.description && (
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {String(prop.description)}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}

                <div className="flex justify-end gap-2 border-t pt-4">
                  <button
                    type="button"
                    onClick={closeService}
                    className="rounded-xl border px-4 py-2 text-xs hover:bg-secondary"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || insufficientForSelected}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    ارسال درخواست
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {logDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setLogDetail(null)}
        >
          <div
            className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold">جزئیات استعلام</h3>
              <button type="button" onClick={() => setLogDetail(null)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            {logDetail.loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : logDetail.error ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
                {logDetail.error}
              </div>
            ) : logDetail.log ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] text-muted-foreground">سرویس</p>
                    <p className="mt-1 font-medium">
                      {logDetail.log.service_name || logDetail.log.service_code || "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] text-muted-foreground">وضعیت</p>
                    <p className="mt-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] ${logStatusStyle(logDetail.log.status)}`}
                      >
                        {logStatusLabel(logDetail.log.status)}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] text-muted-foreground">مبلغ کسرشده</p>
                    <p className="mt-1 font-mono">
                      {formatNumber(logDetail.log.amount_charged)}{" "}
                      {logDetail.log.currency_code || currencyLabel}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] text-muted-foreground">تاریخ</p>
                    <p className="mt-1">{formatDate(logDetail.log.created_at)}</p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] text-muted-foreground">تراکنش کیف پول</p>
                    <p className="mt-1 font-mono">
                      {logDetail.log.wallet_transaction_id != null
                        ? `#${formatNumber(logDetail.log.wallet_transaction_id)}`
                        : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] text-muted-foreground">سند حسابداری</p>
                    <p className="mt-1 font-mono">
                      {logDetail.log.document_id != null
                        ? `#${formatNumber(logDetail.log.document_id)}`
                        : "—"}
                    </p>
                  </div>
                </div>

                {logDetail.log.error_message && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-700">
                    خطا: {logDetail.log.error_message}
                  </div>
                )}

                <div>
                  <p className="mb-1.5 font-semibold">داده ارسالی</p>
                  <pre
                    dir="ltr"
                    className="max-h-48 overflow-auto rounded-xl border bg-secondary/40 p-3 font-mono text-[11px] leading-5"
                  >
                    {JSON.stringify(logDetail.log.request_data ?? {}, null, 2)}
                  </pre>
                </div>
                <div>
                  <p className="mb-1.5 font-semibold">پاسخ دریافتی</p>
                  <pre
                    dir="ltr"
                    className="max-h-64 overflow-auto rounded-xl border bg-secondary/40 p-3 font-mono text-[11px] leading-5"
                  >
                    {JSON.stringify(logDetail.log.response_data ?? {}, null, 2)}
                  </pre>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
