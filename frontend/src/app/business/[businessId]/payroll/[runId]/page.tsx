"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import {
  approvePayrollRun,
  cancelPayrollRun,
  deletePayrollRun,
  finalizePayrollRun,
  getPayrollRun,
  type PayrollRunItem,
} from "@/lib/api/payroll";
import { ApiError } from "@/lib/api/client";

function formatNumber(val: unknown): string {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return "-";
  return new Intl.NumberFormat("fa-IR").format(num);
}

export default function PayrollRunDetailPage() {
  const params = useParams<{ businessId: string; runId: string }>();
  const router = useRouter();
  const businessId = Number(params?.businessId ?? 0);
  const runId = Number(params?.runId ?? 0);

  const [run, setRun] = useState<PayrollRunItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRun = useCallback(async () => {
    if (!businessId || !runId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getPayrollRun(businessId, runId);
      setRun(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در دریافت اطلاعات لیست حقوق"
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, runId]);

  useEffect(() => {
    loadRun();
  }, [loadRun]);

  const handleAction = async (
    fn: (bId: number, rId: number) => Promise<PayrollRunItem>
  ) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await fn(businessId, runId);
      setRun(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "خطا در اجرای عملیات");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await deletePayrollRun(businessId, runId);
      router.push(`/business/${businessId}/payroll`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "خطا در حذف لیست حقوق");
      setBusy(false);
    }
  };

  return (
    <DashboardShell title="جزئیات لیست حقوق">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div>
            <h1 className="text-base font-bold text-slate-900">
              {run?.title || `لیست حقوق #${runId}`}
            </h1>
            <p className="text-xs text-slate-500">
              وضعیت: {run?.status || "-"} · دوره:{" "}
              {run?.period_name || run?.period || "-"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/business/${businessId}/payroll`}>
              <Button variant="outline" size="sm">
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                بازگشت
              </Button>
            </Link>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || loading}
              onClick={() => handleAction(finalizePayrollRun)}
            >
              <CheckCircle2 className="ml-1.5 h-3.5 w-3.5" />
              نهایی‌سازی
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || loading}
              onClick={() => handleAction(approvePayrollRun)}
            >
              <ShieldCheck className="ml-1.5 h-3.5 w-3.5" />
              تایید
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || loading}
              onClick={() => handleAction(cancelPayrollRun)}
            >
              <Ban className="ml-1.5 h-3.5 w-3.5" />
              لغو
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || loading}
              onClick={handleDelete}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 className="ml-1.5 h-3.5 w-3.5" />
              حذف
            </Button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            در حال بارگذاری...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">جمع ناخالص</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {formatNumber(run?.total_gross ?? 0)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">جمع کسورات</div>
              <div className="mt-1 text-lg font-bold text-rose-700">
                {formatNumber(run?.total_deductions ?? 0)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">جمع خالص پرداختی</div>
              <div className="mt-1 text-lg font-bold text-emerald-700">
                {formatNumber(run?.total_net ?? 0)}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
