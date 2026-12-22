"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface InvoiceItem {
  id: number;
  business_name?: string;
  amount?: number;
  status?: string;
  created_at?: string;
}

export default function SupportBillingStatsPage() {
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const [statsRes, invRes] = await Promise.all([
        adminRequest<Record<string, unknown>>("/api/v1/admin/support-billing/stats"),
        adminRequest<InvoiceItem[] | { items?: InvoiceItem[]; invoices?: InvoiceItem[] }>(
          "/api/v1/admin/support-billing/invoices"
        ),
      ]);
      setStats(statsRes);
      setInvoices(Array.isArray(invRes) ? invRes : invRes?.items || invRes?.invoices || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت آمار مالی پشتیبانی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AdminSectionShell
      title="آمار مالی پشتیبانی"
      description="گزارش درآمد، صورت‌حساب‌ها و وضعیت اشتراک‌های پشتیبانی"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      onRefresh={loadData}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">خلاصه آمار</CardTitle>
        </CardHeader>
        <CardContent>
          {stats ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(stats).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">{k}</div>
                  <div className="mt-1 text-lg font-bold text-slate-900" dir="ltr">
                    {typeof v === "object" ? JSON.stringify(v) : String(v)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">آماری موجود نیست.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">صورت‌حساب‌های پشتیبانی ({invoices.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">صورت‌حسابی یافت نشد.</p>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-sm">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 font-medium">شناسه</th>
                    <th className="py-2.5 font-medium">کسب‌وکار</th>
                    <th className="py-2.5 font-medium">مبلغ</th>
                    <th className="py-2.5 font-medium">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2.5 text-slate-500">{inv.id}</td>
                      <td className="py-2.5 font-medium text-slate-900">{inv.business_name || "—"}</td>
                      <td className="py-2.5 text-slate-700">{inv.amount ?? 0}</td>
                      <td className="py-2.5 text-xs text-slate-600">{inv.status || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </AdminSectionShell>
  );
}
