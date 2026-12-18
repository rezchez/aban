"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  HardDrive,
  Loader2,
  PlugZap,
  Radar,
  Save,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath } from "@/lib/business-route";
import { apiRequest } from "@/lib/api/client";
import {
  businessSettingsBApi,
  type FtpBackupSettings,
} from "@/lib/api/business-settings-b";

interface JobStatus {
  id?: string;
  job_id?: string;
  status?: string;
  result?: unknown;
  error?: string | null;
  message?: string | null;
}

export default function FtpBackupSettingsPage() {
  const { businessId } = useBusiness();
  const [config, setConfig] = useState<FtpBackupSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [jobInfo, setJobInfo] = useState<string | null>(null);

  const [host, setHost] = useState("");
  const [port, setPort] = useState("21");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remotePath, setRemotePath] = useState("/");
  const [passive, setPassive] = useState(true);
  const [useFtps, setUseFtps] = useState(false);
  const [useSftp, setUseSftp] = useState(false);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await businessSettingsBApi.getFtpSettings(businessId);
      setConfig(data);
      setHost(data.host || "");
      setPort(String(data.port ?? 21));
      setUsername(data.username || "");
      setPassword("");
      setRemotePath(data.remote_path || "/");
      setPassive(data.passive !== false);
      setUseFtps(Boolean(data.use_ftps));
      setUseSftp(Boolean(data.use_sftp));
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت تنظیمات FTP");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const pollJob = async (jobId: string) => {
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const res = await apiRequest<JobStatus | { job?: JobStatus }>(
          `/api/v1/jobs/${encodeURIComponent(jobId)}`,
          { method: "GET" }
        );
        const job = (res as { job?: JobStatus })?.job ?? (res as JobStatus);
        if (job?.status) {
          setJobInfo(
            `وضعیت کار ${jobId}: ${job.status}${
              job.error ? ` — ${job.error}` : job.message ? ` — ${job.message}` : ""
            }`
          );
          if (["succeeded", "success", "failed", "error", "completed"].includes(job.status)) {
            if (job.status === "failed" || job.status === "error") {
              setError(job.error || "عملیات ناموفق بود");
            } else {
              setSuccess("عملیات با موفقیت انجام شد.");
            }
            return;
          }
        }
      } catch {
        // ignore polling errors
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!host.trim() || !username.trim()) {
      setError("هاست و نام کاربری الزامی است.");
      return;
    }
    if (!password.trim() && !config?.configured) {
      setError("برای اولین ذخیره، رمز عبور FTP الزامی است.");
      return;
    }
    setSaving(true);
    try {
      const saved = await businessSettingsBApi.saveFtpSettings(businessId, {
        host: host.trim(),
        port: Number(port) || 21,
        username: username.trim(),
        password: password.trim() || undefined,
        remote_path: remotePath.trim() || "/",
        passive,
        use_ftps: useSftp ? false : useFtps,
        use_sftp: useSftp,
      });
      setConfig(saved);
      setPassword("");
      setSuccess("تنظیمات پشتیبان‌گیری FTP ذخیره شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات FTP");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setError(null);
    setSuccess(null);
    setJobInfo(null);
    try {
      const res = await businessSettingsBApi.testFtp(businessId, { use_saved: true });
      const jobId = String((res as { job_id?: string }).job_id ?? "");
      if (jobId) {
        setJobInfo(`تست اتصال آغاز شد (شناسه کار: ${jobId})...`);
        void pollJob(jobId);
      } else {
        setSuccess("تست اتصال آغاز شد.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تست اتصال FTP");
    } finally {
      setTesting(false);
    }
  };

  const handleScan = async () => {
    setScanning(true);
    setError(null);
    setSuccess(null);
    setJobInfo(null);
    try {
      const res = await businessSettingsBApi.scanFtpUsage(businessId);
      const jobId = String((res as { job_id?: string }).job_id ?? "");
      if (jobId) {
        setJobInfo(`اسکن فضای FTP آغاز شد (شناسه کار: ${jobId})...`);
        void pollJob(jobId);
      } else {
        setSuccess("اسکن فضای FTP آغاز شد.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در اسکن فضای FTP");
    } finally {
      setScanning(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    setSuccess(null);
    try {
      await businessSettingsBApi.deleteFtpSettings(businessId);
      setSuccess("تنظیمات FTP حذف شد.");
      await loadConfig();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف تنظیمات FTP");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardShell pageTitle="پشتیبان‌گیری خودکار (FTP)">
      <div className="mx-auto max-w-3xl space-y-4" dir="rtl">
        <Link
          href={buildBusinessPath(businessId, "settings")}
          className="text-xs font-medium text-slate-500 hover:text-indigo-600"
        >
          بازگشت به تنظیمات کسب‌وکار
        </Link>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}
        {jobInfo && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-800">
            {jobInfo}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
            <Loader2 className="ml-2 h-5 w-5 animate-spin text-indigo-600" />
            در حال بارگذاری...
          </div>
        ) : (
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="h-5 w-5 text-indigo-600" />
                <div>
                  <h1 className="text-base font-bold text-slate-900">
                    پشتیبان‌گیری خودکار (FTP)
                  </h1>
                  <p className="text-xs text-slate-500">
                    ارسال نسخه پشتیبان دیتابیس به سرور FTP/FTPS/SFTP شما
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  config?.configured
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {config?.configured ? "پیکربندی شده" : "پیکربندی نشده"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  هاست <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="ftp.example.com"
                  dir="ltr"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">پورت</label>
                <input
                  type="number"
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  dir="ltr"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  نام کاربری <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  dir="ltr"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  رمز عبور {config?.configured ? "(خالی = بدون تغییر)" : "*"}
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={config?.configured ? "••••••••" : ""}
                  dir="ltr"
                  autoComplete="off"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  مسیر مقصد
                </label>
                <input
                  type="text"
                  value={remotePath}
                  onChange={(e) => setRemotePath(e.target.value)}
                  placeholder="/backups"
                  dir="ltr"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs">
              <label className="flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={passive}
                  onChange={(e) => setPassive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                حالت Passive
              </label>
              <label className="flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={useFtps}
                  disabled={useSftp}
                  onChange={(e) => setUseFtps(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 disabled:opacity-40"
                />
                FTPS (TLS)
              </label>
              <label className="flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={useSftp}
                  onChange={(e) => {
                    setUseSftp(e.target.checked);
                    if (e.target.checked) setUseFtps(false);
                    if (e.target.checked && port === "21") setPort("22");
                    if (!e.target.checked && port === "22") setPort("21");
                  }}
                  className="h-4 w-4 rounded border-slate-300"
                />
                SFTP (SSH)
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleTest()}
                  disabled={testing || !config?.configured}
                  title={!config?.configured ? "ابتدا تنظیمات را ذخیره کنید" : undefined}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {testing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <PlugZap className="h-3.5 w-3.5" />
                  )}
                  تست اتصال
                </button>
                <button
                  type="button"
                  onClick={() => void handleScan()}
                  disabled={scanning || !config?.configured}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {scanning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Radar className="h-3.5 w-3.5" />
                  )}
                  اسکن فضای FTP
                </button>
                {config?.configured && (
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    disabled={deleting}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    {deleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    حذف تنظیمات
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                ذخیره تنظیمات
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardShell>
  );
}
