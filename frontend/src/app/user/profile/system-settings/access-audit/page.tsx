"use client";

import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface AuditLogItem {
  id: number;
  action?: string;
  actor_email?: string;
  actor_name?: string;
  target?: string;
  ip_address?: string;
  created_at?: string;
}

export default function AccessAuditPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const data = await adminRequest<AuditLogItem[] | { items?: AuditLogItem[]; logs?: AuditLogItem[] }>(
        `/api/v1/admin/general-manager/audit-logs${qs}`
      );
      const list = Array.isArray(data) ? data : data?.items || data?.logs || [];
      setLogs(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت لاگ ممیزی دسترسی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <AdminSectionShell
      title="آنالیزور دسترسی و لاگ ممیزی"
      description="مشاهده تاریخچه تغییرات دسترسی، ورودها و عملیات مدیریتی"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      onRefresh={loadLogs}
    >
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-base">رویدادهای ممیزی ({logs.length})</CardTitle>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="جستجو در رویدادها..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-200 py-1.5 pr-9 pl-3 text-sm"
            />
          </div>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ رویداد ممیزی یافت نشد.</p>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-sm">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 font-medium">عملیات</th>
                    <th className="py-2.5 font-medium">کاربر</th>
                    <th className="py-2.5 font-medium">هدف</th>
                    <th className="py-2.5 font-medium">IP</th>
                    <th className="py-2.5 font-medium">زمان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 font-medium text-slate-900">{log.action || "—"}</td>
                      <td className="py-2.5 text-slate-700">{log.actor_name || log.actor_email || "—"}</td>
                      <td className="py-2.5 text-slate-600">{log.target || "—"}</td>
                      <td className="py-2.5 font-mono text-xs text-slate-500" dir="ltr">
                        {log.ip_address || "—"}
                      </td>
                      <td className="py-2.5 text-xs text-slate-500" dir="ltr">
                        {log.created_at || "—"}
                      </td>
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
