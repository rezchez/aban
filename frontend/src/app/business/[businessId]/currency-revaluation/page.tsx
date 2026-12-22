"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  FilePlus2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildBusinessPath } from "@/lib/business-route";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  createPeriodEndFxRevaluation,
  getFxRevaluationReport,
  previewPeriodEndFxRevaluation,
  type FxRevaluationReportResponse,
  type PeriodEndFxPreview,
} from "@/lib/api/business-settings";

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fmtAmount(v: string | number | undefined | null): string {
  if (v == null || v === "") return "—";
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  return formatCurrency(n);
}

function fmtRate(v: string | number | undefined | null): string {
  if (v == null || v === "") return "—";
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  return n.toLocaleString("fa-IR", { maximumFractionDigits: 6 });
}

const KIND_LABELS: Record<string, string> = {
  bank_account: "بانک",
  cash_register: "صندوق",
  petty_cash: "تنخواه",
  person: "شخص",
  check: "چک",
};

export default function CurrencyRevaluationPage() {
  const { businessId, selectedFiscalYearId } = useBusiness();
  const [toast, setToast] = useState<string | null>(null);

  const [preview, setPreview] = useState<PeriodEndFxPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [report, setReport] = useState<FxRevaluationReportResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(true);
  const [reportError, setReportError] = useState<string | null>(null);

  const [documentDate, setDocumentDate] = useState(todayIso());
  const [asOf, setAsOf] = useState("");
  const [description, setDescription] = useState("");
  const [executing, setExecuting] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const loadPreview = useCallback(async () => {
    setLoadingPreview(true);
    setPreviewError(null);
    try {
      const data = await previewPeriodEndFxRevaluation(
        businessId,
        selectedFiscalYearId
      );
      setPreview(data);
    } catch (e) {
      setPreview(null);
      setPreviewError(
        e instanceof Error ? e.message : "خطا در پیش‌نمایش تسعیر پایان دوره"
      );
    } finally {
      setLoadingPreview(false);
    }
  }, [businessId, selectedFiscalYearId]);

  const loadReport = useCallback(async () => {
    setLoadingReport(true);
    setReportError(null);
    try {
      const data = await getFxRevaluationReport(businessId, {
        fiscal_year_id: selectedFiscalYearId,
        skip: 0,
        take: 50,
      });
      setReport(data);
    } catch (e) {
      setReport(null);
      setReportError(e instanceof Error ? e.message : "خطا در دریافت گزارش تسعیر ارز");
    } finally {
      setLoadingReport(false);
    }
  }, [businessId, selectedFiscalYearId]);

  useEffect(() => {
    void loadPreview();
    void loadReport();
  }, [loadPreview, loadReport]);

  async function handleExecute(e: FormEvent) {
    e.preventDefault();
    if (
      !window.confirm(
        "سند تسعیر پایان دوره با نرخ‌های فعلی ایجاد می‌شود. ادامه می‌دهید؟"
      )
    ) {
      return;
    }
    setExecuting(true);
    setPreviewError(null);
    try {
      const res = await createPeriodEndFxRevaluation(businessId, {
        fiscal_year_id: selectedFiscalYearId ?? null,
        as_of: asOf ? new Date(asOf).toISOString() : null,
        document_date: documentDate || null,
        description: description.trim() || null,
      });
      const doc = res.document;
      const code =
        doc && typeof doc === "object"
          ? String((doc as Record<string, unknown>).code ?? (doc as Record<string, unknown>).id ?? "")
          : "";
      showToast(code ? `سند تسعیر با کد ${code} ایجاد شد` : "سند تسعیر پایان دوره ایجاد شد");
      setDescription("");
      await Promise.all([loadPreview(), loadReport()]);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : "خطا در ایجاد سند تسعیر");
    } finally {
      setExecuting(false);
    }
  }

  const positions = preview?.positions ?? [];
  const reportItems = report?.items ?? [];

  return (
    <DashboardShell pageTitle="تسعیر ارز">
      <div dir="rtl" className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Coins className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">تسعیر ارز</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                پیش‌نمایش و ایجاد سند تسعیر پایان دوره حساب‌های پولی ارزی و گزارش سود / زیان تسعیر
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void loadPreview();
                void loadReport();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs hover:bg-slate-50"
              title="بروزرسانی"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <Link
              href={buildBusinessPath(businessId, "settings/currencies")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              ارزها و نرخ‌ها
            </Link>
            <Link
              href={buildBusinessPath(businessId, "settings/fx-revaluation")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              تنظیمات تسعیر
            </Link>
            <Link
              href={buildBusinessPath(businessId, "settings")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowRight className="h-4 w-4" />
              تنظیمات
            </Link>
          </div>
        </div>

        {previewError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {previewError}
            <div className="mt-2">
              <Link
                href={buildBusinessPath(businessId, "settings/currencies")}
                className="font-medium underline"
              >
                مدیریت ارزهای کسب‌وکار
              </Link>
            </div>
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">پیش‌نمایش تسعیر پایان دوره</CardTitle>
            {preview && (
              <span className="text-[11px] text-slate-500">
                ارز پایه: {preview.base_currency?.code ?? "—"} · زمان محاسبه:{" "}
                {preview.as_of ? new Date(preview.as_of).toLocaleString("fa-IR") : "—"}
              </span>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {loadingPreview ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
              </div>
            ) : !preview ? (
              <p className="py-6 text-center text-sm text-slate-500">
                پیش‌نمایشی برای نمایش وجود ندارد.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">اقلام قابل تسعیر</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {formatNumber(preview.adjustable_count ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">سود تسعیر تحقق‌نیافته</p>
                    <p className="mt-1 text-sm font-bold text-emerald-700">
                      {fmtAmount(preview.total_unrealized_gain_base)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">زیان تسعیر تحقق‌نیافته</p>
                    <p className="mt-1 text-sm font-bold text-rose-700">
                      {fmtAmount(preview.total_unrealized_loss_base)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">خالص اثر</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {fmtAmount(
                        Number(preview.total_unrealized_gain_base || 0) -
                          Number(preview.total_unrealized_loss_base || 0)
                      )}
                    </p>
                  </div>
                </div>

                {positions.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    مانده ارزی قابل تسعیری یافت نشد.
                  </p>
                ) : (
                  <div className="max-h-96 overflow-auto rounded-xl border border-slate-200">
                    <table className="w-full text-right text-xs">
                      <thead className="sticky top-0 border-b bg-slate-50 text-slate-500">
                        <tr>
                          <th className="py-2 pr-3 font-medium">نام</th>
                          <th className="py-2 font-medium">نوع</th>
                          <th className="py-2 font-medium">ارز</th>
                          <th className="py-2 font-medium">مانده بومی</th>
                          <th className="py-2 font-medium">ارزش دفتری پایه</th>
                          <th className="py-2 font-medium">نرخ بستن</th>
                          <th className="py-2 font-medium">ارزش تسعیرشده</th>
                          <th className="py-2 font-medium">تعدیل</th>
                          <th className="py-2 pl-3 font-medium">وضعیت</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {positions.map((p, idx) => (
                          <tr key={`${p.kind}-${p.ref_id}-${idx}`}>
                            <td className="py-2 pr-3 font-medium text-slate-800">{p.name}</td>
                            <td className="py-2 text-slate-600">
                              {KIND_LABELS[p.kind] ?? p.kind}
                            </td>
                            <td className="py-2 text-slate-600" dir="ltr">
                              {p.currency_code ?? p.currency_id}
                            </td>
                            <td className="py-2 text-slate-700" dir="ltr">
                              {fmtRate(p.native_balance)}
                            </td>
                            <td className="py-2 text-slate-700" dir="ltr">
                              {fmtAmount(p.book_base)}
                            </td>
                            <td className="py-2 text-slate-700" dir="ltr">
                              {fmtRate(p.closing_rate)}
                            </td>
                            <td className="py-2 text-slate-700" dir="ltr">
                              {fmtAmount(p.revalued_base)}
                            </td>
                            <td
                              className={`py-2 font-medium ${
                                Number(p.adjustment_base ?? 0) >= 0
                                  ? "text-emerald-700"
                                  : "text-rose-700"
                              }`}
                              dir="ltr"
                            >
                              {fmtAmount(p.adjustment_base)}
                            </td>
                            <td className="py-2 pl-3">
                              {p.error ? (
                                <span
                                  className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-700"
                                  title={p.error}
                                >
                                  خطا: {p.error}
                                </span>
                              ) : p.skipped ? (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                  بدون تعدیل
                                </span>
                              ) : (
                                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700">
                                  {p.needs_backfill_warning ? "نیازمند تسعیر" : "قابل تسعیر"}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <form
                  onSubmit={handleExecute}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-4"
                >
                  <div>
                    <Label className="mb-1 block">تاریخ سند</Label>
                    <Input
                      type="date"
                      value={documentDate}
                      onChange={(e) => setDocumentDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">زمان محاسبه (اختیاری)</Label>
                    <Input
                      type="datetime-local"
                      value={asOf}
                      onChange={(e) => setAsOf(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">شرح سند</Label>
                    <Input
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="تسعیر پایان دوره"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={executing || (preview.adjustable_count ?? 0) === 0}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                    >
                      {executing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <FilePlus2 className="h-4 w-4" />
                      )}
                      ایجاد سند تسعیر
                    </button>
                  </div>
                </form>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">گزارش تسعیر ارز</CardTitle>
            <button
              type="button"
              disabled={loadingReport}
              onClick={() => void loadReport()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingReport ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              بروزرسانی گزارش
            </button>
          </CardHeader>
          <CardContent className="space-y-4">
            {reportError ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
                {reportError}
              </div>
            ) : loadingReport ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
              </div>
            ) : !report ? (
              <p className="py-6 text-center text-sm text-slate-500">گزارشی موجود نیست.</p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">تعداد اسناد تسعیر</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {formatNumber(report.summary?.total_count ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">جمع سود تسعیر</p>
                    <p className="mt-1 text-sm font-bold text-emerald-700">
                      {fmtAmount(report.summary?.total_fx_gain)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">جمع زیان تسعیر</p>
                    <p className="mt-1 text-sm font-bold text-rose-700">
                      {fmtAmount(report.summary?.total_fx_loss)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">خالص</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {fmtAmount(report.summary?.net_fx)}
                    </p>
                  </div>
                </div>

                {reportItems.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    هنوز سند تسعیر پایان دوره‌ای ثبت نشده است.
                  </p>
                ) : (
                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full text-right text-xs">
                      <thead className="border-b text-slate-500">
                        <tr>
                          <th className="py-2 pr-2 font-medium">کد سند</th>
                          <th className="py-2 font-medium">تاریخ سند</th>
                          <th className="py-2 font-medium">شرح</th>
                          <th className="py-2 font-medium">سود تسعیر</th>
                          <th className="py-2 font-medium">زیان تسعیر</th>
                          <th className="py-2 pl-2 font-medium">خالص</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportItems.map((item) => (
                          <tr key={item.document_id}>
                            <td className="py-2.5 pr-2 font-medium text-slate-800" dir="ltr">
                              {item.document_code || `#${item.document_id}`}
                            </td>
                            <td className="py-2.5 text-slate-600" dir="ltr">
                              {item.document_date || "—"}
                            </td>
                            <td className="max-w-[280px] truncate py-2.5 text-slate-600">
                              {item.description || "—"}
                            </td>
                            <td className="py-2.5 text-emerald-700" dir="ltr">
                              {fmtAmount(item.fx_gain)}
                            </td>
                            <td className="py-2.5 text-rose-700" dir="ltr">
                              {fmtAmount(item.fx_loss)}
                            </td>
                            <td className="py-2.5 pl-2 font-medium text-slate-800" dir="ltr">
                              {fmtAmount(item.net_fx)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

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
