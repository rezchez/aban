"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Database,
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
  type HamoonBackupPreview,
  type RestoreMode,
} from "@/lib/api/business-backup";

type RestoreSource = "stored" | "file" | "external";
type ExternalSoftware = "hamoon" | "holoo" | "sepidar";

const EXTERNAL_SOFTWARE_OPTIONS: Array<{
  id: ExternalSoftware;
  name: string;
  description: string;
  available: boolean;
}> = [
  {
    id: "hamoon",
    name: "هامون",
    description: "بکاپ نرم‌افزار مالی هامون (.bak یا .zip)",
    available: true,
  },
  {
    id: "holoo",
    name: "هلو",
    description: "بکاپ نرم‌افزار مالی هلو (.zip یا .bak)",
    available: true,
  },
  {
    id: "sepidar",
    name: "سپیدار",
    description: "به‌زودی",
    available: false,
  },
];

function BusinessRestoreContent() {
  const { businessId } = useBusiness();
  const searchParams = useSearchParams();
  const initialBackupId = searchParams.get("backupId");

  const [source, setSource] = useState<RestoreSource>("stored");
  const [externalSoftware, setExternalSoftware] = useState<ExternalSoftware>("hamoon");
  const [mode, setMode] = useState<RestoreMode>("new_business");
  const [items, setItems] = useState<BusinessBackupItem[]>([]);
  const [selectedBackupId, setSelectedBackupId] = useState<string>(initialBackupId ?? "");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [hamoonPreview, setHamoonPreview] = useState<HamoonBackupPreview | null>(null);
  const [hamoonPreviewLoading, setHamoonPreviewLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorModalOpen, setErrorModalOpen] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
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
    (source === "stored"
      ? Boolean(selectedBackupId)
      : source === "file"
      ? Boolean(selectedFile)
      : (externalSoftware === "hamoon" || externalSoftware === "holoo") &&
        Boolean(selectedFile));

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
      if (source === "external" && selectedFile) {
        if (externalSoftware === "hamoon") {
          await businessBackupApi.importHamoonBackup(businessId, selectedFile, mode);
          setSuccess("بازیابی اطلاعات از فایل بکاپ هامون با موفقیت انجام شد.");
          return;
        }
        if (externalSoftware === "holoo") {
          await businessBackupApi.importHolooBackup(businessId, selectedFile, mode);
          setSuccess("بازیابی اطلاعات از فایل بکاپ هلو با موفقیت انجام شد.");
          return;
        }
      }

      let newJobId = "";
      if (source === "file" && selectedFile) {
        newJobId = await businessBackupApi.startRestoreFromFileAsync(
          businessId,
          selectedFile,
          mode
        );
      } else if (source === "stored" && selectedBackupId) {
        newJobId = await businessBackupApi.startRestoreFromBackupIdAsync(
          businessId,
          selectedBackupId,
          mode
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
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
                    انتخاب فایل با پسوند .abn یا .hbx / .zip از سیستم
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSource("external");
                  setSelectedFile(null);
                }}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-right transition ${
                  source === "external"
                    ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <ArrowLeftRight className="h-5 w-5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">ریستور از سایر نرم‌افزارها</div>
                  <div className="text-[11px] opacity-75">
                    انتقال اطلاعات از هامون، هلو و سپیدار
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
          ) : source === "file" ? (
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
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-700">
                  انتخاب نرم‌افزار مبدأ
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {EXTERNAL_SOFTWARE_OPTIONS.map((sw) => {
                    const selected = externalSoftware === sw.id;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        disabled={!sw.available}
                        onClick={() => {
                          setExternalSoftware(sw.id);
                          setSelectedFile(null);
                          setHamoonPreview(null);
                          setError(null);
                        }}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3.5 text-right transition ${
                          !sw.available
                            ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                            : selected
                            ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Database className="h-5 w-5 shrink-0" />
                          <div>
                            <div className="text-xs font-semibold">{sw.name}</div>
                            <div className="text-[11px] opacity-75">{sw.description}</div>
                          </div>
                        </div>
                        {!sw.available && (
                          <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                            به‌زودی
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {(externalSoftware === "hamoon" || externalSoftware === "holoo") && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs">
                    <div className="text-slate-700">
                      <span className="font-semibold text-emerald-900">
                        ابزار تبدیل بکاپ{" "}
                        {externalSoftware === "holoo" ? "هلو" : "هامون"} به فرمت .abn
                      </span>
                      <span className="mr-1.5 text-[11px] text-slate-500">
                        (اجرا روی سیستم شخصی بدون نیاز به نصب SQL Server روی سرور)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href="/next/installers/aban-migrator-1.0.0-x64.msi"
                        download="aban-migrator-1.0.0-x64.msi"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-700 px-3 py-1.5 text-[11px] font-medium text-white transition hover:bg-emerald-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        دانلود برای ویندوز ۶۴ بیتی (.msi)
                      </a>
                      <a
                        href="/next/installers/aban-migrator_1.0.0_amd64.deb"
                        download="aban-migrator_1.0.0_amd64.deb"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-white px-3 py-1.5 text-[11px] font-medium text-emerald-800 transition hover:bg-emerald-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        دانلود برای دبیان (.deb)
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {(externalSoftware === "hamoon" || externalSoftware === "holoo") && (
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-700">
                    {externalSoftware === "holoo"
                      ? "آپلود فایل بکاپ هلو"
                      : "آپلود فایل بکاپ هامون"}
                  </label>
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center transition hover:border-emerald-500 hover:bg-emerald-50/30">
                    <Upload className="h-7 w-7 text-slate-400" />
                    <span className="text-xs font-medium text-slate-700">
                      {selectedFile
                        ? selectedFile.name
                        : externalSoftware === "holoo"
                        ? "برای انتخاب فایل بکاپ هلو کلیک کنید"
                        : "برای انتخاب فایل بکاپ هامون کلیک کنید"}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {selectedFile
                        ? formatBackupSize(selectedFile.size)
                        : externalSoftware === "holoo"
                        ? "فرمت‌های مجاز: .zip / .Zip (مثل AutoHoloo1_*.Zip) و .bak"
                        : "فرمت‌های مجاز: .bak (SQL Server) و .zip"}
                    </span>
                    <input
                      type="file"
                      accept=".bak,.zip,.Zip,application/zip,application/octet-stream"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setSelectedFile(file);
                        setHamoonPreview(null);
                        setError(null);
                        if (file && businessId != null) {
                          setHamoonPreviewLoading(true);
                          const req =
                            externalSoftware === "holoo"
                              ? businessBackupApi.previewHolooBackup(businessId, file)
                              : businessBackupApi.previewHamoonBackup(businessId, file);
                          void req
                            .then((res) => setHamoonPreview(res))
                            .catch((err) => {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : "خطا در بررسی ساختار فایل بکاپ"
                              );
                            })
                            .finally(() => setHamoonPreviewLoading(false));
                        }
                      }}
                    />
                  </label>

                  {hamoonPreviewLoading && (
                    <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {externalSoftware === "holoo"
                        ? "در حال بررسی ساختار فایل بکاپ هلو..."
                        : "در حال بررسی ساختار فایل بکاپ هامون..."}
                    </div>
                  )}

                  {hamoonPreview && (
                    <div className="mt-3 space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-emerald-900">
                          {externalSoftware === "holoo"
                            ? "پیش‌نمایش بکاپ هلو: "
                            : "پیش‌نمایش بکاپ هامون: "}
                          {hamoonPreview.database_name || hamoonPreview.bak_filename}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] text-slate-600">
                          {hamoonPreview.sql_server_version_hint || "SQL Server"}
                        </span>
                      </div>

                      {hamoonPreview.detected_tables.length > 0 && (
                        <div>
                          <div className="mb-1.5 text-[11px] text-slate-600">
                            جداول شناسایی‌شده ({hamoonPreview.detected_tables.length}
                            {hamoonPreview.total_tables_found
                              ? ` از ${hamoonPreview.total_tables_found}`
                              : ""}
                            ):
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {hamoonPreview.detected_tables.map((t) => (
                              <span
                                key={t.table}
                                title={t.target}
                                className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 text-[10px] text-emerald-900"
                              >
                                {t.table} ← {t.target}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {hamoonPreview.warnings.length > 0 && (
                        <div className="space-y-1">
                          {hamoonPreview.warnings.map((w, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900"
                            >
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                              <span>{w}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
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
