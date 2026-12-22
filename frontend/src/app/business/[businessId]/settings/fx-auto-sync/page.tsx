"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { buildBusinessPath } from "@/lib/business-route";
import { formatNumber } from "@/lib/utils";
import {
  getFxAutoSyncSettings,
  previewFxAutoSync,
  runFxAutoSyncNow,
  updateFxAutoSyncSettings,
  type FxAutoSyncPayload,
  type FxAutoSyncPreviewItem,
  type FxAutoSyncRule,
  type FxAutoSyncSettings,
} from "@/lib/api/business-settings";

function fmtDateTime(raw?: string | null): string {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString("fa-IR", { dateStyle: "short", timeStyle: "short" });
}

function statusBadge(status?: string) {
  switch (status) {
    case "ok":
      return <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700">آماده</span>;
    case "stale":
      return <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700">کهنه</span>;
    case "missing_snapshot":
      return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">بدون اسنپ‌شات</span>;
    default:
      return <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-700">{status || "—"}</span>;
  }
}

export default function FxAutoSyncSettingsPage() {
  const { businessId } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hasSettings, setHasSettings] = useState(false);

  const [enabled, setEnabled] = useState(false);
  const [scheduleMode, setScheduleMode] = useState("interval");
  const [intervalHours, setIntervalHours] = useState(6);
  const [dailyTimes, setDailyTimes] = useState<string[]>([]);
  const [newTime, setNewTime] = useState("");
  const [timezone, setTimezone] = useState("Asia/Tehran");
  const [skipIfUnchanged, setSkipIfUnchanged] = useState(true);
  const [minChangePercent, setMinChangePercent] = useState("0.01");
  const [blockIfStale, setBlockIfStale] = useState(true);
  const [staleAfterHours, setStaleAfterHours] = useState("24");
  const [allowedIntervals, setAllowedIntervals] = useState<number[]>([1, 2, 3, 6, 12, 24]);
  const [maxPercentOffset, setMaxPercentOffset] = useState("50");
  const [rules, setRules] = useState<FxAutoSyncRule[]>([]);
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);
  const [lastRunAtRaw, setLastRunAtRaw] = useState<string | null>(null);
  const [lastRunStatus, setLastRunStatus] = useState<string | null>(null);
  const [lastRunMessage, setLastRunMessage] = useState<string | null>(null);
  const [nextRunAtRaw, setNextRunAtRaw] = useState<string | null>(null);

  const [previewItems, setPreviewItems] = useState<Record<number, FxAutoSyncPreviewItem>>({});
  const [previewWarning, setPreviewWarning] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const payloadFrom = useCallback(
    (settings: FxAutoSyncSettings): FxAutoSyncPayload => ({
      enabled: settings.enabled,
      schedule_mode: settings.schedule_mode || "interval",
      interval_hours: settings.interval_hours ?? 6,
      daily_times: settings.daily_times ?? [],
      timezone: settings.timezone ?? null,
      skip_if_unchanged: settings.skip_if_unchanged,
      min_change_percent: settings.min_change_percent ?? "0.01",
      block_if_stale: settings.block_if_stale,
      stale_after_hours: settings.stale_after_hours ?? 24,
      rules: (settings.rules ?? []).map((r) => ({
        currency_id: r.currency_id,
        enabled: r.enabled,
        offset_type: r.offset_type,
        offset_direction: r.offset_direction,
        offset_value: String(r.offset_value ?? "0"),
      })),
    }),
    []
  );

  const applySettings = useCallback((s: FxAutoSyncSettings) => {
    setEnabled(Boolean(s.enabled));
    setScheduleMode(s.schedule_mode || "interval");
    setIntervalHours(s.interval_hours ?? 6);
    setDailyTimes(s.daily_times ?? []);
    setTimezone(s.timezone ?? "Asia/Tehran");
    setSkipIfUnchanged(s.skip_if_unchanged !== false);
    setMinChangePercent(String(s.min_change_percent ?? "0.01"));
    setBlockIfStale(s.block_if_stale !== false);
    setStaleAfterHours(String(s.stale_after_hours ?? 24));
    if (s.allowed_interval_hours?.length) setAllowedIntervals(s.allowed_interval_hours);
    setMaxPercentOffset(String(s.max_percent_offset ?? "50"));
    setRules(s.rules ?? []);
    setLastRunAt(s.last_run_at ?? null);
    setLastRunAtRaw(s.last_run_at_raw ?? null);
    setLastRunStatus(s.last_run_status ?? null);
    setLastRunMessage(s.last_run_message ?? null);
    setNextRunAtRaw(s.next_run_at_raw ?? null);
  }, []);

  const runPreview = useCallback(
    async (payload: FxAutoSyncPayload) => {
      setPreviewing(true);
      try {
        const res = await previewFxAutoSync(businessId, payload);
        setPreviewWarning(res.warning ?? null);
        const map: Record<number, FxAutoSyncPreviewItem> = {};
        for (const item of res.items ?? []) {
          map[item.currency_id] = item;
        }
        setPreviewItems(map);
      } catch (e) {
        setError(e instanceof Error ? e.message : "خطا در پیش‌نمایش نرخ‌ها");
      } finally {
        setPreviewing(false);
      }
    },
    [businessId]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await getFxAutoSyncSettings(businessId);
      applySettings(s);
      setHasSettings(true);
      await runPreview(payloadFrom(s));
    } catch (e) {
      setHasSettings(false);
      setError(e instanceof Error ? e.message : "خطا در دریافت تنظیمات همگام‌سازی نرخ");
    } finally {
      setLoading(false);
    }
  }, [businessId, applySettings, payloadFrom, runPreview]);

  useEffect(() => {
    void load();
  }, [load]);

  function buildPayload(): FxAutoSyncPayload {
    return {
      enabled,
      schedule_mode: scheduleMode,
      interval_hours: intervalHours,
      daily_times: dailyTimes,
      timezone: timezone.trim() || null,
      skip_if_unchanged: skipIfUnchanged,
      min_change_percent: minChangePercent.trim() || "0.01",
      block_if_stale: blockIfStale,
      stale_after_hours: Number(staleAfterHours) || 24,
      rules: rules.map((r) => ({
        currency_id: r.currency_id,
        enabled: r.enabled,
        offset_type: r.offset_type,
        offset_direction: r.offset_direction,
        offset_value: String(r.offset_value ?? "0").trim() || "0",
      })),
    };
  }

  function updateRule(currencyId: number, patch: Partial<FxAutoSyncRule>) {
    setRules((prev) =>
      prev.map((r) => (r.currency_id === currencyId ? { ...r, ...patch } : r))
    );
  }

  function addDailyTime() {
    const raw = newTime.trim();
    const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(raw);
    if (!m) {
      setError("ساعت را در قالب HH:MM وارد کنید (مثال: 09:30)");
      return;
    }
    const norm = `${m[1].padStart(2, "0")}:${m[2]}`;
    if (!dailyTimes.includes(norm)) {
      setDailyTimes((prev) => [...prev, norm].sort());
    }
    setNewTime("");
    setError(null);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const payload = buildPayload();
      const saved = await updateFxAutoSyncSettings(businessId, payload);
      applySettings(saved);
      showToast("تنظیمات همگام‌سازی خودکار ذخیره شد");
      await runPreview(payloadFrom(saved));
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ذخیره تنظیمات");
    } finally {
      setSaving(false);
    }
  }

  async function handleRunNow() {
    setRunning(true);
    setError(null);
    try {
      const payload = buildPayload();
      await updateFxAutoSyncSettings(businessId, payload);
      const res = await runFxAutoSyncNow(businessId);
      showToast(res.message || "اجرای فوری انجام شد");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در اجرای فوری");
    } finally {
      setRunning(false);
    }
  }

  return (
    <DashboardShell pageTitle="همگام‌سازی خودکار نرخ ارز">
      <div dir="rtl" className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">همگام‌سازی خودکار نرخ ارز</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                ثبت زمان‌بندی‌شده نرخ ارزها از اسنپ‌شات مرکزی با آفست اختصاصی هر ارز
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs hover:bg-slate-50"
              title="بروزرسانی"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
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
            {!hasSettings && !loading && (
              <div className="mt-2">
                <Link
                  href={buildBusinessPath(businessId, "settings/currencies")}
                  className="font-medium underline"
                >
                  مدیریت ارزهای کسب‌وکار
                </Link>
              </div>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-slate-500" />
          </div>
        ) : hasSettings ? (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">زمان‌بندی و رفتار</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">فعال بودن همگام‌سازی خودکار</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      نرخ‌ها از اسنپ‌شات مرکزی سیستم (نه API خارجی) خوانده می‌شوند.
                    </p>
                  </div>
                  <Switch checked={enabled} onCheckedChange={setEnabled} />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <Label className="mb-1 block">حالت زمان‌بندی</Label>
                    <select
                      value={scheduleMode}
                      onChange={(e) => setScheduleMode(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="interval">فاصله زمانی ثابت</option>
                      <option value="daily_times">ساعت‌های مشخص روز</option>
                    </select>
                  </div>
                  {scheduleMode === "interval" ? (
                    <div>
                      <Label className="mb-1 block">فاصله (ساعت)</Label>
                      <select
                        value={intervalHours}
                        onChange={(e) => setIntervalHours(Number(e.target.value))}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                      >
                        {allowedIntervals.map((h) => (
                          <option key={h} value={h}>
                            هر {formatNumber(h)} ساعت
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="sm:col-span-2">
                      <Label className="mb-1 block">ساعت‌های روزانه</Label>
                      <div className="flex flex-wrap items-center gap-2">
                        {dailyTimes.map((t) => (
                          <span
                            key={t}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
                            dir="ltr"
                          >
                            {t}
                            <button
                              type="button"
                              onClick={() => setDailyTimes((prev) => prev.filter((x) => x !== t))}
                              className="text-slate-400 hover:text-rose-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                        <Input
                          value={newTime}
                          onChange={(e) => setNewTime(e.target.value)}
                          placeholder="09:30"
                          className="w-24"
                          dir="ltr"
                        />
                        <button
                          type="button"
                          onClick={addDailyTime}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs hover:bg-slate-50"
                        >
                          افزودن
                        </button>
                      </div>
                    </div>
                  )}
                  <div>
                    <Label className="mb-1 block">منطقه زمانی</Label>
                    <Input
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      dir="ltr"
                      placeholder="Asia/Tehran"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-700">
                    رد نرخ بدون تغییر
                    <Switch checked={skipIfUnchanged} onCheckedChange={setSkipIfUnchanged} />
                  </label>
                  <div>
                    <Label className="mb-1 block">حداقل درصد تغییر</Label>
                    <Input
                      value={minChangePercent}
                      onChange={(e) => setMinChangePercent(e.target.value)}
                      dir="ltr"
                    />
                  </div>
                  <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-700">
                    توقف در اسنپ‌شات کهنه
                    <Switch checked={blockIfStale} onCheckedChange={setBlockIfStale} />
                  </label>
                  <div>
                    <Label className="mb-1 block">آستانه کهنگی (ساعت)</Label>
                    <Input
                      value={staleAfterHours}
                      onChange={(e) => setStaleAfterHours(e.target.value)}
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] text-slate-500">آخرین اجرا</p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      {fmtDateTime(lastRunAtRaw ?? lastRunAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">وضعیت آخرین اجرا</p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      {lastRunStatus || "—"}
                      {lastRunMessage ? ` — ${lastRunMessage}` : ""}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">اجرای بعدی</p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      {fmtDateTime(nextRunAtRaw)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <CardTitle className="text-base">
                  آفست و پیش‌نمایش نرخ ارزهای جانبی
                </CardTitle>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={previewing}
                    onClick={() => void runPreview(buildPayload())}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    {previewing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    پیش‌نمایش
                  </button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {previewWarning && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800">
                    {previewWarning}
                  </div>
                )}
                {rules.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    ارز جانبی فعالی برای این کسب‌وکار وجود ندارد. ابتدا از بخش ارزهای کسب‌وکار،
                    ارز جانبی اضافه کنید.
                  </p>
                ) : (
                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full text-right text-xs">
                      <thead className="border-b text-slate-500">
                        <tr>
                          <th className="py-2 pr-2 font-medium">ارز</th>
                          <th className="py-2 font-medium">فعال</th>
                          <th className="py-2 font-medium">نوع آفست</th>
                          <th className="py-2 font-medium">جهت</th>
                          <th className="py-2 font-medium">مقدار</th>
                          <th className="py-2 font-medium">نرخ مرجع</th>
                          <th className="py-2 font-medium">نرخ نهایی</th>
                          <th className="py-2 pl-2 font-medium">وضعیت</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rules.map((r) => {
                          const item = previewItems[r.currency_id];
                          return (
                            <tr key={r.currency_id}>
                              <td className="py-2.5 pr-2">
                                <p className="font-medium text-slate-800" dir="ltr">
                                  {r.currency?.code ?? r.currency_id}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  {r.currency?.title ?? ""}
                                </p>
                              </td>
                              <td className="py-2.5">
                                <Switch
                                  checked={r.enabled}
                                  onCheckedChange={(v) =>
                                    updateRule(r.currency_id, { enabled: v })
                                  }
                                />
                              </td>
                              <td className="py-2.5">
                                <select
                                  value={r.offset_type}
                                  onChange={(e) =>
                                    updateRule(r.currency_id, { offset_type: e.target.value })
                                  }
                                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                                >
                                  <option value="none">بدون آفست</option>
                                  <option value="percent">درصدی</option>
                                  <option value="amount">مبلغ ثابت</option>
                                </select>
                              </td>
                              <td className="py-2.5">
                                <select
                                  value={r.offset_direction}
                                  onChange={(e) =>
                                    updateRule(r.currency_id, { offset_direction: e.target.value })
                                  }
                                  disabled={r.offset_type === "none"}
                                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs disabled:opacity-50"
                                >
                                  <option value="up">افزایش</option>
                                  <option value="down">کاهش</option>
                                </select>
                              </td>
                              <td className="py-2.5">
                                <Input
                                  value={String(r.offset_value ?? "0")}
                                  onChange={(e) =>
                                    updateRule(r.currency_id, { offset_value: e.target.value })
                                  }
                                  disabled={r.offset_type === "none"}
                                  dir="ltr"
                                  className="h-8 w-24"
                                  title={`حداکثر آفست درصدی: ${maxPercentOffset}٪`}
                                />
                              </td>
                              <td className="py-2.5 text-slate-600" dir="ltr">
                                {item?.reference_rate ?? "—"}
                                {item?.age_hours != null && (
                                  <span className="mr-1 block text-[10px] text-slate-400">
                                    {formatNumber(Math.round(item.age_hours))} ساعت پیش
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 font-medium text-slate-800" dir="ltr">
                                {item?.final_rate ?? "—"}
                              </td>
                              <td className="py-2.5 pl-2">
                                <div className="flex flex-col items-start gap-1">
                                  {statusBadge(item?.status)}
                                  {item?.message && (
                                    <span className="text-[10px] text-slate-500">
                                      {item.message}
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => void handleRunNow()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    {running ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                    اجرای فوری
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    ذخیره تنظیمات
                  </button>
                </div>
              </CardContent>
            </Card>
          </>
        ) : null}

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
