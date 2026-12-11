"use client";

import { useCallback, useEffect, useState } from "react";
import { PlugZap, Trash2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface PaymentGateway {
  id: number;
  name: string;
  provider?: string;
  is_active?: boolean;
  is_sandbox?: boolean;
}

export default function PaymentGatewaysPage() {
  const [gateways, setGateways] = useState<PaymentGateway[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadGateways = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<PaymentGateway[] | { items?: PaymentGateway[]; gateways?: PaymentGateway[] }>(
        "/api/v1/admin/payment-gateways"
      );
      setGateways(Array.isArray(data) ? data : data?.items || data?.gateways || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت درگاه‌های پرداخت");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGateways();
  }, [loadGateways]);

  async function handleTest(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/payment-gateways/${id}/test`, { method: "POST" });
      setSuccess("تست اتصال درگاه پرداخت موفق بود.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تست درگاه");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/payment-gateways/${id}`, { method: "DELETE" });
      setSuccess("درگاه پرداخت حذف شد.");
      await loadGateways();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف درگاه");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="درگاه‌های پرداخت"
      description="پیکربندی درگاه‌های پرداخت آنلاین و تست اتصال"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadGateways}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست درگاه‌های پرداخت ({gateways.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {gateways.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ درگاهی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {gateways.map((gw) => (
                <div key={gw.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium text-slate-900">{gw.name}</div>
                    <div className="text-xs text-slate-500">
                      سرویس: {gw.provider || "—"} | {gw.is_sandbox ? "سندباکس" : "عملیاتی"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTest(gw.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <PlugZap className="h-3.5 w-3.5" />
                      تست
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(gw.id)}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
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
