import { apiDownloadFile, apiRequest } from "@/lib/api/client";

export interface BusinessBackupItem {
  id: string;
  filename: string;
  size: number | null;
  created_at: string | null;
  checksum?: string | null;
  mime_type?: string | null;
  ftp_uploaded?: boolean;
  ftp_remote_filename?: string | null;
  ftp_transport?: string | null;
}

export type RestoreMode = "new_business" | "replace";

export interface BackupJobStatus {
  id?: string;
  job_id?: string;
  state?: string;
  status?: string;
  progress?: number;
  message?: string | null;
  error?: unknown;
  error_data?: {
    error?: string;
    message?: string;
  } | null;
  result?: Record<string, unknown> | null;
}

export function normalizeJobState(job: BackupJobStatus | null | undefined): string {
  return String(job?.state ?? job?.status ?? "").toLowerCase();
}

export function isJobSuccessState(state: string): boolean {
  const s = state.toLowerCase();
  return s === "success" || s === "succeeded" || s === "completed" || s === "done" || s === "finished";
}

export function isJobFailedState(state: string): boolean {
  const s = state.toLowerCase();
  return s === "failed" || s === "error" || s === "cancelled" || s === "canceled";
}

export function extractJobErrorMessage(
  job: BackupJobStatus | null | undefined,
  fallback = "عملیات ناموفق بود."
): string {
  if (!job) return fallback;
  const errData = job.error_data;
  if (errData && typeof errData === "object" && typeof errData.message === "string" && errData.message.trim()) {
    return errData.message;
  }
  if (typeof job.error === "string" && job.error.trim()) {
    return job.error;
  }
  if (job.error && typeof job.error === "object") {
    const maybeMsg = (job.error as { message?: unknown }).message;
    if (typeof maybeMsg === "string" && maybeMsg.trim()) return maybeMsg;
  }
  return fallback;
}

export function formatBackupSize(bytes: number | null | undefined): string {
  if (bytes == null || Number.isNaN(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes.toLocaleString("fa-IR")} بایت`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} کیلوبایت`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toLocaleString("fa-IR", { maximumFractionDigits: 2 })} مگابایت`;
  const gb = mb / 1024;
  return `${gb.toLocaleString("fa-IR", { maximumFractionDigits: 2 })} گیگابایت`;
}

export function formatBackupDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

const BACKUP_RESTORE_TIMEOUT_MS = 10 * 60 * 1000;

export const businessBackupApi = {
  async list(businessId: number): Promise<BusinessBackupItem[]> {
    const data = await apiRequest<{ items?: BusinessBackupItem[] }>(
      `/api/v1/businesses/${businessId}/backups`,
      { cacheTtlMs: 15000, method: "GET" }
    );
    return Array.isArray(data?.items) ? data.items : [];
  },

  async startBackupAsync(businessId: number, uploadToFtp = false): Promise<string> {
    const data = await apiRequest<{ job_id?: string }>(
      `/api/v1/businesses/${businessId}/backups?async_mode=true`,
      { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
        method: "POST",
        body: JSON.stringify({ upload_to_ftp: uploadToFtp }),
      }
    );
    return data?.job_id ?? "";
  },

  async downloadDirect(businessId: number, fallbackFilename = "backup.abn"): Promise<void> {
    await apiDownloadFile(
      `/api/v1/businesses/${businessId}/backups/direct-download`,
      { method: "POST" },
      fallbackFilename
    );
  },

  async download(businessId: number, backupId: string, fallbackFilename = "backup.abn"): Promise<void> {
    await apiDownloadFile(
      `/api/v1/businesses/${businessId}/backups/${encodeURIComponent(backupId)}/download`,
      { method: "GET" },
      fallbackFilename
    );
  },

  async remove(businessId: number, backupId: string): Promise<boolean> {
    const data = await apiRequest<{ deleted?: boolean }>(
      `/api/v1/businesses/${businessId}/backups/${encodeURIComponent(backupId)}`,
      { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "DELETE" }
    );
    return Boolean(data?.deleted);
  },

  async previewFromFile(
    businessId: number,
    file: File
  ): Promise<{
    current_business_name: string;
    backup_business_name: string;
    migrated_from?: { software?: string; database?: string; tool?: string } | null;
    schema_version?: string;
    fiscal_years: Array<{
      id: number;
      title: string;
      start_date?: string | null;
      end_date?: string | null;
    }>;
    counts: Record<string, number>;
  }> {
    const form = new FormData();
    form.append("file", file, file.name || "backup.abn");
    return apiRequest(`/api/v1/businesses/${businessId}/backups/preview`, {
      method: "POST",
      body: form,
      timeoutMs: BACKUP_RESTORE_TIMEOUT_MS,
    });
  },

  async startRestoreFromBackupIdAsync(
    businessId: number,
    backupId: string,
    mode: RestoreMode = "new_business",
    options?: {
      businessNameChoice?: "keep" | "backup";
      fiscalYearId?: number | null;
      skipExisting?: boolean;
    }
  ): Promise<string> {
    const data = await apiRequest<{ job_id?: string }>(
      `/api/v1/businesses/${businessId}/backups/restore?async_mode=true`,
      { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
        method: "POST",
        body: JSON.stringify({
          backup_id: backupId,
          mode,
          business_name_choice: options?.businessNameChoice ?? "keep",
          fiscal_year_id: options?.fiscalYearId ?? null,
          skip_existing: options?.skipExisting ?? true,
        }),
        timeoutMs: BACKUP_RESTORE_TIMEOUT_MS,
      }
    );
    return data?.job_id ?? "";
  },

  async startRestoreFromFileAsync(
    businessId: number,
    file: File,
    mode: RestoreMode = "new_business",
    options?: {
      businessNameChoice?: "keep" | "backup";
      fiscalYearId?: number | null;
      skipExisting?: boolean;
    }
  ): Promise<string> {
    const form = new FormData();
    form.append("mode", mode);
    form.append("business_name_choice", options?.businessNameChoice ?? "keep");
    form.append("skip_existing", String(options?.skipExisting ?? true));
    if (options?.fiscalYearId != null) {
      form.append("fiscal_year_id", String(options.fiscalYearId));
    }
    form.append("file", file, file.name || "backup.abn");
    const data = await apiRequest<{ job_id?: string }>(
      `/api/v1/businesses/${businessId}/backups/restore?async_mode=true`,
      { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
        method: "POST",
        body: form,
        timeoutMs: BACKUP_RESTORE_TIMEOUT_MS,
      }
    );
    return data?.job_id ?? "";
  },

  async getJobStatus(jobId: string): Promise<BackupJobStatus> {
    const res = await apiRequest<BackupJobStatus | { job?: BackupJobStatus }>(
      `/api/v1/jobs/${encodeURIComponent(jobId)}`,
      { method: "GET" }
    );
    return (res as { job?: BackupJobStatus })?.job ?? (res as BackupJobStatus);
  },

  async previewHamoonBackup(businessId: number, file: File): Promise<HamoonBackupPreview> {
    const form = new FormData();
    form.append("file", file, file.name || "hamoon.bak");
    return apiRequest<HamoonBackupPreview>(
      `/api/v1/businesses/${businessId}/backups/external/hamoon/preview`,
      { method: "POST", body: form, timeoutMs: BACKUP_RESTORE_TIMEOUT_MS }
    );
  },

  async importHamoonBackup(
    businessId: number,
    file: File,
    mode: RestoreMode = "new_business"
  ): Promise<Record<string, unknown>> {
    const form = new FormData();
    form.append("mode", mode);
    form.append("file", file, file.name || "hamoon.bak");
    return apiRequest<Record<string, unknown>>(
      `/api/v1/businesses/${businessId}/backups/external/hamoon/import`,
      {
        invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
        method: "POST",
        body: form,
        timeoutMs: BACKUP_RESTORE_TIMEOUT_MS,
      }
    );
  },

  async previewHolooBackup(businessId: number, file: File): Promise<HamoonBackupPreview> {
    const form = new FormData();
    form.append("file", file, file.name || "AutoHoloo1.zip");
    return apiRequest<HamoonBackupPreview>(
      `/api/v1/businesses/${businessId}/backups/external/holoo/preview`,
      { method: "POST", body: form, timeoutMs: BACKUP_RESTORE_TIMEOUT_MS }
    );
  },

  async importHolooBackup(
    businessId: number,
    file: File,
    mode: RestoreMode = "new_business"
  ): Promise<Record<string, unknown>> {
    const form = new FormData();
    form.append("mode", mode);
    form.append("file", file, file.name || "AutoHoloo1.zip");
    return apiRequest<Record<string, unknown>>(
      `/api/v1/businesses/${businessId}/backups/external/holoo/import`,
      {
        invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
        method: "POST",
        body: form,
        timeoutMs: BACKUP_RESTORE_TIMEOUT_MS,
      }
    );
  },
};

export interface HamoonBackupPreview {
  software: string;
  source_filename: string;
  bak_filename: string;
  file_size: number;
  database_name: string | null;
  sql_server_version_hint: string | null;
  mdf_path: string | null;
  ldf_path: string | null;
  detected_tables: Array<{ table: string; target: string }>;
  total_tables_found?: number;
  sql_server_configured: boolean;
  warnings: string[];
}
