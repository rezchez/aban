"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Banknote } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface PayoutItem {
  id: number;
  business_name?: string;
  amount?: number;
  status?: string;
  iban?: string;
  created_at?: string;
}

export default function WalletPayoutsAdminPage() {
  const [payouts, setPayouts] = useState<PayoutItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadPayouts = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<PayoutItem[] | { items?: PayoutItem[]; payouts?: PayoutItem[] }>(
        "/api/v1/admin/wallets/payouts/table",
        {
          method: "POST",
          body: JSON.stringify({ page: 1, page_size: 50 }),
        }
      );
      setPayouts(Array.isArray(data) ? data : data?.items || data?.payouts || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت درخواست‌های تسویه");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayouts();
  }, [loadPayouts]);

  async function handleApprove(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/wallets/payouts/${id}/approve`, { method: "PUT" });
      setSuccess("درخواست تسویه تأیید شد.");
      await loadPayouts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تأیید تسویه");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  async function handleSettle(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/wallets/payouts/${id}/settle`, { method: "PUT" });
      setSuccess("درخواست تسویه به عنوان پرداخت‌شده ثبت شد.");
      await loadPayouts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ثبت تسویه");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="تسویه حساب کیف پول"
      description="بررسی، تأیید و تسویه درخواست‌های برداشت کیف پول"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadPayouts}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست درخواست‌های تسویه ({payouts.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {payouts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">درخواست تسویه‌ای یافت نشد.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {payouts.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-medium text-slate-900">
                      {p.business_name || `درخواست #${p.id}`} — {p.amount ?? 0}
                    </div>
                    <div className="text-xs text-slate-500" dir="ltr">
                      {p.iban || "—"} | وضعیت: {p.status || "pending"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApprove(p.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-100"
                    >
                      <Check className="h-3.5 w-3.5" />
                      تأیید
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSettle(p.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <Banknote className="h-3.5 w-3.5" />
                      تسویه
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminSectionShell>
  );
}
