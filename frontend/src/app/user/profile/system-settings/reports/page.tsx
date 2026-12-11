"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

export default function SystemReportsPage() {
  const [servicesStatus, setServicesStatus] = useState<Record<string, unknown> | null>(null);
  const [perfOverview, setPerfOverview] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const [services, perf] = await Promise.all([
        adminRequest<Record<string, unknown>>("/api/v1/admin/monitoring/services/status"),
        adminRequest<Record<string, unknown>>("/api/v1/admin/monitoring/performance/overview"),
      ]);
      setServicesStatus(services);
      setPerfOverview(perf);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت گزارش‌های سیستم");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  return (
    <AdminSectionShell
      title="گزارش‌های سیستم"
      description="پایش وضعیت سرویس‌ها و شاخص‌های عملکردی سرور"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      onRefresh={loadReports}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">وضعیت سرویس‌ها</CardTitle>
          </CardHeader>
          <CardContent>
            {servicesStatus ? (
              <div className="space-y-2 text-sm">
                {Object.entries(servicesStatus).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between border-b border-slate-100 py-1.5">
                    <span className="font-medium text-slate-700">{k}</span>
                    <span className="text-slate-600" dir="ltr">{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">داده‌ای موجود نیست.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">نمای کلی عملکرد</CardTitle>
          </CardHeader>
          <CardContent>
            {perfOverview ? (
              <div className="space-y-2 text-sm">
                {Object.entries(perfOverview).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between border-b border-slate-100 py-1.5">
                    <span className="font-medium text-slate-700">{k}</span>
                    <span className="text-slate-600" dir="ltr">{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">داده‌ای موجود نیست.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminSectionShell>
  );
}
