"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  CloudUpload,
  Download,
  HardDrive,
  History,
  Laptop,
  Loader2,
  Plus,
  RefreshCw,
  Server,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath } from "@/lib/business-route";
import {
  businessBackupApi,
  extractJobErrorMessage,
  formatBackupDate,
  formatBackupSize,
  isJobFailedState,
  isJobSuccessState,
  normalizeJobState,
  type BusinessBackupItem,
} from "@/lib/api/business-backup";
import { businessSettingsBApi } from "@/lib/api/business-settings-b";

export default function BusinessBackupPage() {
  const { businessId } = useBusiness();
  const [items, setItems] = useState<BusinessBackupItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [ftpConfigured, setFtpConfigured] = useState(false);
  const [uploadToFtp, setUploadToFtp] = useState(false);
  const [backupTarget, setBackupTarget] = useState<"local" | "server">("local");

  const [jobRunning, setJobRunning] = useState(false);
  const [jobProgress, setJobProgress] = useState(0);
  const [jobMessage, setJobMessage] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const loadData = useCallback(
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
      } catch (e) {
        setError(e instanceof Error ? e.message : "خطا در دریافت لیست بکاپ‌ها");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }

      try {
        const ftp = await businessSettingsBApi.getFtpSettings(businessId);
        setFtpConfigured(Boolean(ftp?.configured));
      } catch {
        setFtpConfigured(false);
      }
    },
    [businessId]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const startPolling = useCallback(
    (activeJobId: string) => {
      stopPolling();
      setJobId(activeJobId);
      setJobRunning(true);
      setJobProgress(5);
      setJobMessage("در حال آماده‌سازی عملیات پشتیبان‌گیری...");

      pollTimerRef.current = setInterval(async () => {
        try {
          const status = await businessBackupApi.getJobStatus(activeJobId);
          const state = normalizeJobState(status);
          if (typeof status.progress === "number") {
            setJobProgress((prev) => Math.max(prev, Math.min(100, status.progress!)));
          }
          if (typeof status.message === "string" && status.message.trim()) {
            setJobMessage(status.message);
          }

          if (isJobSuccessState(state)) {
            stopPolling();
            setJobRunning(false);
            setJobProgress(100);
            setJobMessage("نسخه پشتیبان با موفقیت ایجاد شد.");
            setSuccess("نسخه پشتیبان با موفقیت ساخته و ذخیره شد.");
            await loadData(true);
          } else if (isJobFailedState(state)) {
            stopPolling();
            setJobRunning(false);
            const msg = extractJobErrorMessage(status, "ایجاد نسخه پشتیبان ناموفق بود.");
            setError(msg);
            setJobMessage(msg);
          }
        } catch {
          // Ignore transient polling errors
        }
      }, 1500);
    },
    [loadData, stopPolling]
  );

  const handleCreateBackup = async () => {
    if (businessId == null) return;
    setError(null);
    setSuccess(null);

    if (backupTarget === "local") {
      setCreating(true);
      try {
        await businessBackupApi.downloadDirect(
          businessId,
          `business_${businessId}_backup.abn`
        );
        setSuccess("فایل پشتیبان (.abn) با موفقیت آماده و روی سیستم شما دانلود شد.");
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "خطا در تهیه و دانلود مستقیم فایل بکاپ"
        );
      } finally {
        setCreating(false);
      }
      return;
    }

    if (uploadToFtp && !ftpConfigured) {
      setError("ابتدا تنظیمات FTP را در بخش پشتیبان‌گیری خودکار (FTP) ذخیره کنید.");
      return;
    }

    setCreating(true);
    try {
      const newJobId = await businessBackupApi.startBackupAsync(businessId, uploadToFtp);
      if (!newJobId) {
        setSuccess("درخواست پشتیبان‌گیری ثبت شد.");
        await loadData(true);
      } else {
        startPolling(newJobId);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در شروع عملیات پشتیبان‌گیری");
    } finally {
      setCreating(false);
    }
  };

  const handleDownload = async (item: BusinessBackupItem) => {
    if (businessId == null) return;
    setError(null);
    setDownloadingId(item.id);
    try {
      await businessBackupApi.download(businessId, item.id, item.filename || "backup.abn");
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دانلود فایل بکاپ");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (item: BusinessBackupItem) => {
    if (businessId == null) return;
    const confirmed = window.confirm(
      `آیا از حذف نسخه پشتیبان «${item.filename}» مطمئن هستید؟ این عمل قابل بازگشت نیست.`
    );
    if (!confirmed) return;

    setError(null);
    setSuccess(null);
    setDeletingId(item.id);
    try {
      await businessBackupApi.remove(businessId, item.id);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setSuccess("نسخه پشتیبان با موفقیت حذف شد.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف نسخه پشتیبان");
    } finally {
      setDeletingId(null);
    }
  };

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="پشتیبان‌گیری از کسب‌وکار">
      <div dir="rtl" className="mx-auto max-w-[1200px] space-y-5">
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
              <span className="text-slate-700">پشتیبان‌گیری</span>
            </div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Archive className="h-5 w-5 text-emerald-700" />
              پشتیبان‌گیری از کسب‌وکار
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              تهیه نسخه پشتیبان کامل از داده‌های این کسب‌وکار، دانلود و مدیریت نسخه‌های ذخیره‌شده
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={buildBusinessPath(businessId, "settings/restore")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <History className="h-4 w-4 text-slate-500" />
              بازیابی بکاپ
            </Link>
            <Link
              href={buildBusinessPath(businessId, "settings/ftp-backup")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <HardDrive className="h-4 w-4 text-slate-500" />
              تنظیمات FTP
            </Link>
          </div>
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

        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              ایجاد نسخه پشتیبان جدید
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              انتخاب کنید نسخه پشتیبان (.abn) مستقیم روی سیستم شخصی شما دانلود شود یا در فضای ذخیره‌سازی سرور نگهداری شود.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                backupTarget === "local"
                  ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="backupTarget"
                checked={backupTarget === "local"}
                onChange={() => setBackupTarget("local")}
                disabled={creating || jobRunning}
                className="mt-0.5 h-4 w-4 text-emerald-700 focus:ring-emerald-600"
              />
              <Laptop className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-semibold">
                  ذخیره روی سیستم شخصی (دانلود مستقیم .abn)
                </div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  فایل بکاپ بدون ذخیره روی سرور و بدون نیاز به تنظیم فضای ذخیره‌سازی، مستقیم روی سیستم شما دانلود می‌شود.
                </div>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                backupTarget === "server"
                  ? "border-emerald-600 bg-emerald-50/70 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="backupTarget"
                checked={backupTarget === "server"}
                onChange={() => setBackupTarget("server")}
                disabled={creating || jobRunning}
                className="mt-0.5 h-4 w-4 text-emerald-700 focus:ring-emerald-600"
              />
              <Server className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-semibold">ذخیره روی سرور</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  در پس‌زمینه ساخته شده و در لیست زیر نگهداری می‌شود (نیازمند تنظیم فضای ذخیره‌سازی سیستم).
                </div>
              </div>
            </label>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {backupTarget === "server" ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={uploadToFtp}
                    onChange={(e) => setUploadToFtp(e.target.checked)}
                    disabled={!ftpConfigured || creating || jobRunning}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 disabled:opacity-50"
                  />
                  <span>
                    ارسال خودکار به سرور FTP پس از ایجاد
                    {!ftpConfigured && (
                      <span className="mr-1 text-slate-400">
                        (ابتدا FTP را پیکربندی کنید)
                      </span>
                    )}
                  </span>
                </label>
              ) : (
                <span className="text-[11px] text-slate-500">
                  خروجی به‌صورت فایل <span className="font-mono">.abn</span> در مرورگر دانلود خواهد شد.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadData(true)}
                disabled={refreshing || loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                بروزرسانی
              </button>
              <button
                type="button"
                onClick={() => void handleCreateBackup()}
                disabled={creating || jobRunning}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {creating || jobRunning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : backupTarget === "local" ? (
                  <Download className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {backupTarget === "local"
                  ? creating
                    ? "در حال آماده‌سازی فایل..."
                    : "دانلود بکاپ روی سیستم (.abn)"
                  : jobRunning
                  ? "در حال پشتیبان‌گیری..."
                  : "تهیه بکاپ روی سرور"}
              </button>
            </div>
          </div>

          {(jobRunning || (jobId && jobProgress === 100)) && (
            <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50/60 p-3">
              <div className="mb-1.5 flex items-center justify-between text-xs text-emerald-900">
                <span className="flex items-center gap-1.5 font-medium">
                  {jobRunning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  )}
                  {jobMessage || "در حال اجرا..."}
                </span>
                <span className="font-mono">{jobProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${jobProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              نسخه‌های پشتیبان ذخیره‌شده
            </h2>
            <span className="text-xs text-slate-500">
              {items.length.toLocaleString("fa-IR")} مورد
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              در حال دریافت لیست...
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-slate-500">
              <Archive className="h-8 w-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">
                هنوز نسخه پشتیبانی ثبت نشده است
              </p>
              <p className="text-xs text-slate-500">
                برای ساخت اولین نسخه پشتیبان روی دکمه «تهیه بکاپ جدید» کلیک کنید.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[680px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">نام فایل</th>
                    <th className="px-4 py-3 font-medium">تاریخ ایجاد</th>
                    <th className="px-4 py-3 font-medium">حجم</th>
                    <th className="px-4 py-3 font-medium">وضعیت FTP</th>
                    <th className="px-4 py-3 text-left font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-800">
                        {item.filename}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatBackupDate(item.created_at)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatBackupSize(item.size)}
                      </td>
                      <td className="px-4 py-3">
                        {item.ftp_uploaded ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            <CloudUpload className="h-3 w-3" />
                            ارسال شده
                            {item.ftp_transport ? ` (${item.ftp_transport.toUpperCase()})` : ""}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDownload(item)}
                            disabled={downloadingId === item.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            {downloadingId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            دانلود
                          </button>
                          <Link
                            href={`${buildBusinessPath(businessId, "settings/restore")}?backupId=${encodeURIComponent(item.id)}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            <History className="h-3.5 w-3.5" />
                            بازیابی
                          </Link>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item)}
                            disabled={deletingId === item.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            {deletingId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
