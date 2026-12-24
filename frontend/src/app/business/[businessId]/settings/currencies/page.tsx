"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildBusinessPath } from "@/lib/business-route";
import { formatNumber } from "@/lib/utils";
import {
  addBusinessCurrency,
  checkCurrencyUsage,
  createCurrencyRate,
  deleteCurrencyRate,
  listBusinessCurrencies,
  listCurrencies,
  listCurrencyRates,
  removeBusinessCurrency,
  updateCurrencyRate,
  type CurrencyOption,
  type CurrencyRateRow,
} from "@/lib/api/business-settings";

function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function nowLocalInput(): string {
  return toLocalInput(new Date().toISOString());
}

function fmtDateTime(row: CurrencyRateRow): string {
  const raw = row.effective_at_raw ?? row.effective_at;
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString("fa-IR", { dateStyle: "short", timeStyle: "short" });
}

function fmtRate(v: string | number | undefined | null): string {
  if (v == null || v === "") return "—";
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  return n.toLocaleString("fa-IR", { maximumFractionDigits: 6 });
}

export default function BusinessCurrenciesPage() {
  const { businessId } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [allCurrencies, setAllCurrencies] = useState<CurrencyOption[]>([]);
  const [businessCurrencies, setBusinessCurrencies] = useState<CurrencyOption[]>([]);
  const [rates, setRates] = useState<CurrencyRateRow[]>([]);
  const [ratesTotal, setRatesTotal] = useState(0);
  const [rateFilter, setRateFilter] = useState("");
  const [loadingRates, setLoadingRates] = useState(false);

  const [addCurrencyId, setAddCurrencyId] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const [editingRateId, setEditingRateId] = useState<number | null>(null);
  const [rateCurrencyId, setRateCurrencyId] = useState("");
  const [rateEffectiveAt, setRateEffectiveAt] = useState(nowLocalInput());
  const [rateValue, setRateValue] = useState("");
  const [rateNote, setRateNote] = useState("");
  const [savingRate, setSavingRate] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const secondary = useMemo(
    () => businessCurrencies.filter((c) => !c.is_default),
    [businessCurrencies]
  );
  const defaultCurrency = useMemo(
    () => businessCurrencies.find((c) => c.is_default) ?? null,
    [businessCurrencies]
  );
  const addable = useMemo(() => {
    const have = new Set(businessCurrencies.map((c) => c.id));
    return allCurrencies.filter((c) => !have.has(c.id));
  }, [allCurrencies, businessCurrencies]);

  const loadRates = useCallback(
    async (filter?: string) => {
      setLoadingRates(true);
      try {
        const res = await listCurrencyRates(businessId, {
          currencyId: filter ? Number(filter) : undefined,
          take: 100,
        });
        setRates(res.items ?? []);
        setRatesTotal(res.total ?? 0);
      } catch (e) {
        setError(e instanceof Error ? e.message : "خطا در دریافت نرخ‌های ارز");
      } finally {
        setLoadingRates(false);
      }
    },
    [businessId]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [all, biz, rateRes] = await Promise.all([
        listCurrencies(),
        listBusinessCurrencies(businessId),
        listCurrencyRates(businessId, { take: 100 }),
      ]);
      setAllCurrencies(all);
      setBusinessCurrencies(biz);
      setRates(rateRes.items ?? []);
      setRatesTotal(rateRes.total ?? 0);
      const firstSecondary = biz.find((c) => !c.is_default);
      if (firstSecondary && !rateCurrencyId) {
        setRateCurrencyId(String(firstSecondary.id));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت ارزهای کسب‌وکار");
    } finally {
      setLoading(false);
    }
  }, [businessId, rateCurrencyId]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => {
    if (!loading) void loadRates(rateFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rateFilter, loading, loadRates]);

  async function handleAddCurrency() {
    if (!addCurrencyId) {
      setError("ارز مورد نظر را انتخاب کنید");
      return;
    }
    setAdding(true);
    setError(null);
    try {
      await addBusinessCurrency(businessId, Number(addCurrencyId));
      setAddCurrencyId("");
      showToast("ارز با موفقیت اضافه شد");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در افزودن ارز");
    } finally {
      setAdding(false);
    }
  }

  async function handleRemoveCurrency(c: CurrencyOption) {
    setRemovingId(c.id);
    setError(null);
    try {
      const usage = await checkCurrencyUsage(businessId, c.id);
      if (!usage.can_delete || usage.is_used) {
        const detail =
          usage.blockers?.length > 0
            ? usage.blockers.join(" | ")
            : `این ارز در ${formatNumber(usage.document_count || 0)} سند استفاده شده است.`;
        setError(`امکان حذف ارز «${c.title ?? c.code}» وجود ندارد: ${detail}`);
        return;
      }
      if (!window.confirm(`ارز «${c.title ?? c.code}» حذف شود؟`)) return;
      await removeBusinessCurrency(businessId, c.id);
      showToast("ارز حذف شد");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف ارز");
    } finally {
      setRemovingId(null);
    }
  }

  function resetRateForm() {
    setEditingRateId(null);
    setRateValue("");
    setRateNote("");
    setRateEffectiveAt(nowLocalInput());
    if (secondary.length > 0) setRateCurrencyId(String(secondary[0].id));
  }

  function startEditRate(row: CurrencyRateRow) {
    setEditingRateId(row.id);
    setRateCurrencyId(String(row.currency_id));
    setRateEffectiveAt(toLocalInput(row.effective_at_raw ?? row.effective_at));
    setRateValue(String(row.rate ?? ""));
    setRateNote(row.note ?? "");
  }

  async function handleSaveRate(e: FormEvent) {
    e.preventDefault();
    if (!rateCurrencyId || !rateEffectiveAt || !rateValue.trim()) {
      setError("ارز، زمان مؤثر و نرخ الزامی است");
      return;
    }
    const numericRate = Number(rateValue.replace(/,/g, ""));
    if (!Number.isFinite(numericRate) || numericRate <= 0) {
      setError("نرخ باید عددی بزرگ‌تر از صفر باشد");
      return;
    }
    const effectiveDate = new Date(rateEffectiveAt);
    if (Number.isNaN(effectiveDate.getTime())) {
      setError("زمان مؤثر نامعتبر است");
      return;
    }
    setSavingRate(true);
    setError(null);
    try {
      const payload = {
        currency_id: Number(rateCurrencyId),
        effective_at: effectiveDate.toISOString(),
        rate: String(numericRate),
        note: rateNote.trim() || null,
      };
      if (editingRateId != null) {
        await updateCurrencyRate(businessId, editingRateId, payload);
        showToast("نرخ ارز ویرایش شد");
      } else {
        await createCurrencyRate(businessId, payload);
        showToast("نرخ ارز ثبت شد");
      }
      resetRateForm();
      await loadRates(rateFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره نرخ ارز");
    } finally {
      setSavingRate(false);
    }
  }

  async function handleDeleteRate(row: CurrencyRateRow) {
    if (!window.confirm("این نرخ ارز حذف شود؟")) return;
    setError(null);
    try {
      await deleteCurrencyRate(businessId, row.id);
      showToast("نرخ ارز حذف شد");
      if (editingRateId === row.id) resetRateForm();
      await loadRates(rateFilter);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف نرخ ارز");
    }
  }

  return (
    <DashboardShell pageTitle="ارزهای کسب‌وکار">
      <div dir="rtl" className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Coins className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">ارزهای کسب‌وکار</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                مدیریت ارز پایه، ارزهای جانبی و تاریخچه نرخ تبدیل ارزها
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={buildBusinessPath(businessId, "currency-revaluation")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              تسعیر ارز پایان دوره
            </Link>
            <Link
              href={buildBusinessPath(businessId, "settings")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowRight className="h-4 w-4" />
              بازگشت به تنظیمات
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-slate-500" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">ارز پایه کسب‌وکار</CardTitle>
                </CardHeader>
                <CardContent>
                  {defaultCurrency ? (
                    <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {defaultCurrency.title ?? defaultCurrency.name ?? defaultCurrency.code}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500" dir="ltr">
                          {defaultCurrency.code} {defaultCurrency.symbol ? `· ${defaultCurrency.symbol}` : ""}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        ارز پیش‌فرض
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">ارز پایه برای این کسب‌وکار تعیین نشده است.</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">افزودن ارز جانبی</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[220px] flex-1">
                      <Label className="mb-1 block">انتخاب ارز</Label>
                      <select
                        value={addCurrencyId}
                        onChange={(e) => setAddCurrencyId(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                      >
                        <option value="">— انتخاب کنید —</option>
                        {addable.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title ?? c.name} ({c.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={adding || !addCurrencyId}
                      onClick={() => void handleAddCurrency()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                    >
                      {adding ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                      افزودن ارز
                    </button>
                  </div>
                  <div className="mt-4 space-y-2">
                    {secondary.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        هنوز ارز جانبی اضافه نشده است. با افزودن ارز جانبی، قابلیت چندارزی فعال می‌شود.
                      </p>
                    ) : (
                      secondary.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
                        >
                          <div>
                            <p className="text-xs font-medium text-slate-800">
                              {c.title ?? c.name}{" "}
                              <span className="text-slate-400" dir="ltr">
                                ({c.code})
                              </span>
                            </p>
                            {c.symbol && (
                              <p className="text-[11px] text-slate-500" dir="ltr">
                                {c.symbol}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={removingId === c.id}
                            onClick={() => void handleRemoveCurrency(c)}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
                            title="حذف ارز"
                          >
                            {removingId === c.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <CardTitle className="text-base">
                  نرخ‌های تبدیل ارز ({formatNumber(ratesTotal)})
                </CardTitle>
                <div className="flex items-center gap-2">
                  <select
                    value={rateFilter}
                    onChange={(e) => setRateFilter(e.target.value)}
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">همه ارزها</option>
                    {secondary.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void loadRates(rateFilter)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs hover:bg-slate-50"
                    title="بروزرسانی"
                  >
                    {loadingRates ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSaveRate}
                  className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-5"
                >
                  <div>
                    <Label className="mb-1 block">ارز</Label>
                    <select
                      value={rateCurrencyId}
                      onChange={(e) => setRateCurrencyId(e.target.value)}
                      disabled={editingRateId != null || secondary.length === 0}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm disabled:opacity-60"
                    >
                      <option value="">—</option>
                      {secondary.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.title ?? c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label className="mb-1 block">تاریخ و زمان مؤثر</Label>
                    <Input
                      type="datetime-local"
                      value={rateEffectiveAt}
                      onChange={(e) => setRateEffectiveAt(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">نرخ به ارز پایه</Label>
                    <Input
                      value={rateValue}
                      onChange={(e) => setRateValue(e.target.value)}
                      dir="ltr"
                      placeholder="مثال: 58500.25"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">یادداشت</Label>
                    <Input value={rateNote} onChange={(e) => setRateNote(e.target.value)} />
                  </div>
                  <div className="flex items-end gap-2">
                    <button
                      type="submit"
                      disabled={savingRate || secondary.length === 0}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#365985] px-3 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                    >
                      {savingRate ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                      {editingRateId != null ? "ذخیره" : "ثبت نرخ"}
                    </button>
                    {editingRateId != null && (
                      <button
                        type="button"
                        onClick={resetRateForm}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs hover:bg-white"
                      >
                        انصراف
                      </button>
                    )}
                  </div>
                </form>

                {secondary.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    ابتدا ارز جانبی اضافه کنید تا بتوانید نرخ تبدیل ثبت کنید.
                  </p>
                ) : rates.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    هیچ نرخ ارزی ثبت نشده است.
                  </p>
                ) : (
                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full text-right text-xs">
                      <thead className="border-b text-slate-500">
                        <tr>
                          <th className="py-2 pr-2 font-medium">زمان مؤثر</th>
                          <th className="py-2 font-medium">ارز</th>
                          <th className="py-2 font-medium">نرخ به پایه</th>
                          <th className="py-2 font-medium">یادداشت</th>
                          <th className="py-2 pl-2 font-medium">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rates.map((row) => (
                          <tr key={row.id}>
                            <td className="py-2.5 pr-2 text-slate-600">
                              {fmtDateTime(row)}
                            </td>
                            <td className="py-2.5 font-medium text-slate-800" dir="ltr">
                              {row.currency?.code ?? row.currency_id}
                            </td>
                            <td className="py-2.5 text-slate-800" dir="ltr">
                              {fmtRate(row.rate)}
                            </td>
                            <td className="max-w-[220px] truncate py-2.5 text-slate-500">
                              {row.note || "—"}
                            </td>
                            <td className="py-2.5 pl-2">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEditRate(row)}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                                  title="ویرایش"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteRate(row)}
                                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                                  title="حذف"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {toast && (
          <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 shadow-lg">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
