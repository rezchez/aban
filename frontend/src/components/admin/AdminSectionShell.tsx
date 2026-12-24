"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, RefreshCw, AlertCircle, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";

interface AdminSectionShellProps {
  title: string;
  description?: string;
  loading?: boolean;
  error?: string | null;
  errorStatus?: number | null;
  successMessage?: string | null;
  onRefresh?: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

export function AdminSectionShell({
  title,
  description,
  loading = false,
  error = null,
  errorStatus = null,
  successMessage = null,
  onRefresh,
  actions,
  children,
}: AdminSectionShellProps) {
  const router = useRouter();

  return (
    <ProfileShell title={title}>
      <div className="space-y-6" dir="rtl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/user/profile/system-settings")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
              title="بازگشت به تنظیمات سیستم"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{title}</h1>
              {description && (
                <p className="mt-0.5 text-sm text-slate-500">{description}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {actions}
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                بروزرسانی
              </button>
            )}
          </div>
        </div>

        {error && (
          <div
            className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
              errorStatus === 401 || errorStatus === 403
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {errorStatus === 401 || errorStatus === 403 ? (
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            )}
            <div className="flex-1">{error}</div>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <span>در حال دریافت اطلاعات...</span>
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </ProfileShell>
  );
}
