"use client";

import { useState } from "react";
import { HardDriveDownload, Upload, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

export default function DatabaseBackupPage() {
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleBackup() {
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/system-settings/database-backup", { method: "POST" });
      setSuccess("فرآیند تهیه نسخه پشتیبان دیتابیس با موفقیت آغاز شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تهیه نسخه پشتیبان");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setCreating(false);
    }
  }

  async function handleRestore(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("لطفاً فایل پشتیبان را انتخاب کنید.");
      return;
    }
    setRestoring(true);
    setError(null);
    setSuccess(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      await adminRequest("/api/v1/admin/system-settings/database-restore", {
        method: "POST",
        body: formData,
      });
      setFile(null);
      setSuccess("بازیابی دیتابیس با موفقیت انجام شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بازیابی دیتابیس");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setRestoring(false);
    }
  }

  return (
    <AdminSectionShell
      title="پشتیبان‌گیری دیتابیس"
      description="تهیه نسخه پشتیبان کامل و بازیابی دیتابیس سیستم"
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">تهیه نسخه پشتیبان جدید</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600">
              با کلیک بر روی دکمه زیر، نسخه پشتیبان جدید از پایگاه داده تهیه می‌شود.
            </p>
            <button
              type="button"
              onClick={handleBackup}
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <HardDriveDownload className="h-4 w-4" />}
              شروع پشتیبان‌گیری
            </button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">بازیابی از فایل پشتیبان</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRestore} className="space-y-4">
              <input
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-slate-600 file:ml-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium"
              />
              <button
                type="submit"
                disabled={restoring || !file}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                بازیابی دیتابیس
              </button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AdminSectionShell>
  );
}
