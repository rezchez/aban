"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  Download,
  History,
  Loader2,
  RefreshCw,
  Upload,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath } from "@/lib/business-route";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  businessBackupApi,
  extractJobErrorMessage,
  formatBackupDate,
  formatBackupSize,
  isJobFailedState,
  isJobSuccessState,
  normalizeJobState,
  type BusinessBackupItem,
  type RestoreMode,
} from "@/lib/api/business-backup";

type RestoreSource = "stored" | "file";

function BusinessRestoreContent() {
  const { businessId } = useBusiness();
  const searchParams = useSearchParams();
  const initialBackupId = searchParams.get("backupId");

  const [source, setSource] = useState<RestoreSource>("stored");
  const [mode, setMode] = useState<RestoreMode>("new_business");
  const [items, setItems] = useState<BusinessBackupItem[]>([]);
  const [selectedBackupId, setSelectedBackupId] = useState<string>(initialBackupId ?? "");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [backupPreview, setBackupPreview] = useState<{
    current_business_name: string;
    backup_business_name: string;
    fiscal_years: Array<{ id: number; title: string; start_date?: string | null; end_date?: string | null }>;
    counts: Record<string, number>;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [businessNameChoice, setBusinessNameChoice] = useState<"keep" | "backup">("keep");
  const [selectedFiscalYearId, setSelectedFiscalYearId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorModalOpen, setErrorModalOpen] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [jobRunning, setJobRunning] = useState(false);
  const [jobProgress, setJobProgress] = useState(0);
  const [jobStartedAt, setJobStartedAt] = useState<number | null>(null);
  const [jobMessage, setJobMessage] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clampedProgress = Math.max(0, Math.min(100, Math.round(jobProgress)));

  const formatRemainingTime = (): string | null => {
    if (!jobRunning) return null;
    if (clampedProgress <= 0 || !jobStartedAt) {
      return "در حال محاسبه زمان باقی‌مانده...";
    }
    if (clampedProgress >= 100) {
      return "در حال نهایی‌سازی...";
    }
    const elapsedSeconds = Math.max(1, (Date.now() - jobStartedAt) / 1000);
    const remainingSeconds = Math.max(
      1,
      Math.round((elapsedSeconds * (100 - clampedProgress)) / clampedProgress)
    );
    if (remainingSeconds < 60) {
      return `حدود ${remainingSeconds.toLocaleString("fa-IR")} ثانیه باقی مانده`;
    }
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    if (secs === 0) {
      return `حدود ${mins.toLocaleString("fa-IR")} دقیقه باقی مانده`;
    }
    return `حدود ${mins.toLocaleString("fa-IR")} دقیقه و ${secs.toLocaleString("fa-IR")} ثانیه باقی مانده`;
  };

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const loadBackups = useCallback(
    async (silent = false) => {
      if (businessId == null) return;
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const list = await businessBackupApi.list(businessId);
        setItems(list);
        if (initialBackupId && list.some((x) => x.id === initialBackupId)) {
          setSelectedBackupId(initialBackupId);
        } else if (!selectedBackupId && list.length > 0) {
          setSelectedBackupId(list[0].id);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "خطا در دریافت لیست بکاپ‌ها");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [businessId, initialBackupId, selectedBackupId]
  );

  useEffect(() => {
    void loadBackups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadBackups]);

  const startPolling = useCallback(
    (activeJobId: string) => {
      stopPolling();
      setJobId(activeJobId);
      setJobRunning(true);
      setJobProgress(0);
      setJobStartedAt(Date.now());
      setJobMessage("در حال آماده‌سازی عملیات بازیابی...");

      pollTimerRef.current = setInterval(async () => {
        try {
          const status = await businessBackupApi.getJobStatus(activeJobId);
          const state = normalizeJobState(status);
          if (typeof status.progress === "number" && Number.isFinite(status.progress)) {
            setJobProgress(Math.max(0, Math.min(100, status.progress)));
          }
          if (typeof status.message === "string" && status.message.trim()) {
            setJobMessage(status.message);
          }

          if (isJobSuccessState(state)) {
            stopPolling();
            setJobRunning(false);
            setJobProgress(100);
            setJobMessage("عملیات بازیابی با موفقیت انجام شد.");
            setSuccess(
              mode === "new_business"
                ? "کسب‌وکار جدید از روی فایل بکاپ با موفقیت ایجاد شد."
                : "داده‌های کسب‌وکار جاری با موفقیت از روی بکاپ جایگزین شدند."
            );
            setSuccessModalOpen(true);
          } else if (isJobFailedState(state)) {
            stopPolling();
            setJobRunning(false);
            const msg = extractJobErrorMessage(status, "بازیابی نسخه پشتیبان ناموفق بود.");
            setError(msg);
            setErrorModalOpen(true);
            setJobMessage(msg);
          }
        } catch {
          // Ignore transient polling errors
        }
      }, 1500);
    },
    [mode, stopPolling]
  );

  const canSubmit =
    !restoring &&
    !jobRunning &&
    (source === "stored" ? Boolean(selectedBackupId) : Boolean(selectedFile));

  const handleRestore = () => {
    if (businessId == null || !canSubmit) return;
    setError(null);
    setSuccess(null);
    setConfirmOpen(true);
  };

  const confirmRestore = async () => {
    if (businessId == null || !canSubmit) return;
    setConfirmOpen(false);
    setRestoring(true);
    try {
      let newJobId = "";
      const restoreOpts = {
        businessNameChoice,
        fiscalYearId: selectedFiscalYearId,
        skipExisting: true,
      };
      if (source === "file" && selectedFile) {
        newJobId = await businessBackupApi.startRestoreFromFileAsync(
          businessId,
          selectedFile,
          mode,
          restoreOpts
        );
      } else if (source === "stored" && selectedBackupId) {
        newJobId = await businessBackupApi.startRestoreFromBackupIdAsync(
          businessId,
          selectedBackupId,
          mode,
          restoreOpts
        );
      }
      if (!newJobId) {
        setSuccess("درخواست بازیابی ثبت شد.");
      } else {
        startPolling(newJobId);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در شروع عملیات بازیابی");
      setErrorModalOpen(true);
    } finally {
      setRestoring(false);
    }
  };

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="بازیابی نسخه پشتیبان">
      <div dir="rtl" className="mx-auto max-w-[960px] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs text-slate-500">
              <Link
                href={buildBusinessPath(businessId, "settings")}
                className="hover:text-emerald-700"
              >
                تنظیمات کسب‌وکار
              </Link>
              <span>/</span>
              <span className="text-slate-700">بازیابی بکاپ</span>
            </div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <History className="h-5 w-5 text-emerald-700" />
              بازیابی نسخه پشتیبان
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              بازگردانی داده‌ها از بکاپ‌های ذخیره‌شده روی سرور یا آپلود مستقیم فایل بکاپ (.abn / .hbx / .zip)
            </p>
          </div>

          <Link
            href={buildBusinessPath(businessId, "settings/backup")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Archive className="h-4 w-4 text-slate-500" />
            لیست بکاپ‌ها
          </Link>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="mb-2.5 text-sm font-semibold text-slate-900">
              ۱. منبع نسخه پشتیبان
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSource("stored")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-right transition ${
                  source === "stored"
                    ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Archive className="h-5 w-5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">انتخاب از بکاپ‌های سرور</div>
                  <div className="text-[11px] opacity-75">
                    استفاده از نسخه‌های ذخیره‌شده همین کسب‌وکار
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSource("file")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-right transition ${
                  source === "file"
                    ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Upload className="h-5 w-5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">آپلود فایل بکاپ</div>
                  <div className="text-[11px] opacity-75">
                    آپلود .abn / .hbx / .zip یا تبدیل از هامون و هلو
                  </div>
                </div>
              </button>
            </div>
          </div>

          {source === "stored" ? (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">
                  انتخاب نسخه پشتیبان
                </label>
                <button
                  type="button"
                  onClick={() => void loadBackups(true)}
                  disabled={refreshing || loading}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-emerald-700"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                  بروزرسانی لیست
                </button>
              </div>
              {loading ? (
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-4 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  در حال دریافت لیست بکاپ‌ها...
                </div>
              ) : items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                  هیچ بکاپ ذخیره‌شده‌ای یافت نشد. می‌توانید از گزینه «آپلود فایل بکاپ» استفاده کنید.
                </div>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {items.map((item) => {
                    const checked = selectedBackupId === item.id;
                    return (
                      <label
                        key={item.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-xs transition ${
                          checked
                            ? "border-emerald-500 bg-emerald-50/70"
                            : "border-transparent hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="radio"
                            name="selectedBackup"
                            checked={checked}
                            onChange={() => setSelectedBackupId(item.id)}
                            className="h-4 w-4 text-emerald-700 focus:ring-emerald-600"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-mono text-[11px] font-medium text-slate-800">
                              {item.filename}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {formatBackupDate(item.created_at)}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] text-slate-500">
                          {formatBackupSize(item.size)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-700">
                  انتخاب فایل از سیستم
                </label>
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center transition hover:border-emerald-500 hover:bg-emerald-50/30">
                  <Upload className="h-7 w-7 text-slate-400" />
                  <span className="text-xs font-medium text-slate-700">
                    {selectedFile ? selectedFile.name : "برای انتخاب فایل بکاپ کلیک کنید"}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {selectedFile
                      ? formatBackupSize(selectedFile.size)
                      : "فرمت‌های مجاز: .abn، .hbx و .zip"}
                  </span>
                  <input
                    type="file"
                    accept=".abn,.hbx,.zip,application/zip,application/octet-stream"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setSelectedFile(file);
                    }}
                  />
                </label>
              </div>

              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-emerald-900">
                      انتقال بکاپ از نرم‌افزارهای هامون و هلو
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600">
                      تبدیل مستقیم فایل بکاپ به <span className="font-mono">.abn</span> روی سیستم شخصی (بدون نیاز به نصب SQL Server)
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-medium text-slate-500 border border-slate-200">
                    سپیدار: به‌زودی
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="/next/installers/aban-migrator-1.1.0-x64.msi"
                    download="aban-migrator-1.1.0-x64.msi"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-700 px-3.5 py-2 text-[11px] font-medium text-white transition hover:bg-emerald-800"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    دانلود ابزار تبدیل — ویندوز ۶۴ بیتی (.msi)
                  </a>
                  <a
                    href="/next/installers/aban-migrator_1.1.0_amd64.deb"
                    download="aban-migrator_1.1.0_amd64.deb"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-white px-3.5 py-2 text-[11px] font-medium text-emerald-800 transition hover:bg-emerald-50"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    دانلود ابزار تبدیل — دبیان (.deb)
                  </a>
                </div>

                <ol className="list-decimal space-y-1 pr-4 text-[11px] leading-6 text-slate-700">
                  <li>
                    ابزار <strong>Aban Migrator</strong> را متناسب با سیستم‌عامل خود (ویندوز ۶۴ بیتی یا دبیان) دانلود و نصب کنید.
                  </li>
                  <li>
                    فایل بکاپ <strong>هامون</strong> یا <strong>هلو</strong> (<span className="font-mono">.bak</span> یا <span className="font-mono">.zip</span>) را داخل ابزار انتخاب کرده و خروجی <span className="font-mono">.abn</span> بسازید.
                  </li>
                  <li>
                    پس از ساخت فایل <span className="font-mono">.abn</span>، همین‌جا در بخش <strong>«انتخاب فایل از سیستم»</strong> آن را آپلود و بازیابی را شروع کنید.
                  </li>
                </ol>
              </div>
            </div>
          )}

          <div>
            <h2 className="mb-2.5 text-sm font-semibold text-slate-900">
              ۲. روش بازیابی
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                  mode === "new_business"
                    ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="restoreMode"
                  checked={mode === "new_business"}
                  onChange={() => setMode("new_business")}
                  className="mt-0.5 h-4 w-4 text-emerald-700 focus:ring-emerald-600"
                />
                <div>
                  <div className="font-semibold">ایجاد کسب‌وکار جدید (پیشنهادی)</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    اطلاعات بکاپ در یک کسب‌وکار کاملاً جدید بارگذاری می‌شود و به کسب‌وکار فعلی آسیبی نمی‌رسد.
                  </div>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                  mode === "replace"
                    ? "border-amber-500 bg-amber-50 text-amber-950"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="restoreMode"
                  checked={mode === "replace"}
                  onChange={() => setMode("replace")}
                  className="mt-0.5 h-4 w-4 text-amber-600 focus:ring-amber-500"
                />
                <div>
                  <div className="font-semibold">جایگزینی داده‌های کسب‌وکار جاری</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    داده‌های فعلی این کسب‌وکار بازنویسی و با محتوای بکاپ جایگزین می‌شوند.
                  </div>
                </div>
              </label>
            </div>

            {mode === "replace" && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  پیشنهاد می‌شود پیش از جایگزینی، یک نسخه پشتیبان تازه از وضعیت فعلی کسب‌وکار تهیه کنید.
                </span>
              </div>
            )}
          </div>

          {(jobRunning || (jobId && clampedProgress === 100)) && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-emerald-900">
                <span className="flex items-center gap-1.5 font-medium">
                  {jobRunning ? (
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  )}
                  {jobMessage || "در حال بازیابی..."}
                </span>
                <span className="font-mono text-sm font-bold text-emerald-800">
                  {clampedProgress}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={clampedProgress}
                className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-100"
              >
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${clampedProgress}%` }}
                />
              </div>
              {jobRunning && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-800/80">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{formatRemainingTime()}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => void handleRestore()}
              disabled={!canSubmit}
              className={`inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-xs font-medium text-white disabled:opacity-50 ${
                mode === "replace"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-emerald-700 hover:bg-emerald-800"
              }`}
            >
              {restoring || jobRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <History className="h-4 w-4" />
              )}
              {jobRunning ? "در حال بازیابی..." : "شروع بازیابی"}
            </button>
          </div>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              {mode === "replace" ? (
                <>
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                  <span className="text-red-700">هشدار جدی: جایگزینی اطلاعات</span>
                </>
              ) : (
                <span>تایید ایجاد کسب‌وکار جدید</span>
              )}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {mode === "replace"
                ? "با انتخاب حالت «جایگزینی»، داده‌های فعلی این کسب‌وکار با اطلاعات فایل بکاپ جایگزین خواهند شد. آیا کاملاً مطمئن هستید؟"
                : "یک کسب‌وکار جدید از روی نسخه پشتیبان انتخاب‌شده ایجاد خواهد شد. آیا ادامه می‌دهید؟"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction
              onClick={confirmRestore}
              variant={mode === "replace" ? "destructive" : "default"}
            >
              {mode === "replace" ? "بله، جایگزین شود" : "تایید و ادامه"}
            </AlertDialogAction>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
            >
              انصراف
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={errorModalOpen && Boolean(error)} onOpenChange={setErrorModalOpen}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-700">
              <AlertCircle className="h-5 w-5 text-red-600" />
              <span>خطا در بازیابی بکاپ</span>
            </AlertDialogTitle>
            <AlertDialogDescription>{error}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setErrorModalOpen(false)}>
              متوجه شدم
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={successModalOpen && Boolean(success)} onOpenChange={setSuccessModalOpen}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span>مهاجرت و بازیابی با موفقیت انجام شد</span>
            </AlertDialogTitle>
            <AlertDialogDescription>{success}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction
              onClick={() => {
                setSuccessModalOpen(false);
                window.location.reload();
              }}
            >
              تایید و بروزرسانی صفحه
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  );
}

export default function BusinessRestorePage() {
  return (
    <Suspense
      fallback={
        <DashboardShell pageTitle="بازیابی نسخه پشتیبان">
          <div
            dir="rtl"
            className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            در حال بارگذاری...
          </div>
        </DashboardShell>
      }
    >
      <BusinessRestoreContent />
    </Suspense>
  );
}
