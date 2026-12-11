"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface NotificationTemplate {
  id: number;
  key?: string;
  name?: string;
  channel?: string;
  subject?: string;
}

export default function NotificationTemplatesPage() {
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<NotificationTemplate[] | { items?: NotificationTemplate[]; templates?: NotificationTemplate[] }>(
        "/api/v1/admin/notification-templates"
      );
      setTemplates(Array.isArray(data) ? data : data?.items || data?.templates || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت قالب‌های اعلان");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  async function handleDelete(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/notification-templates/${id}`, { method: "DELETE" });
      setSuccess("قالب اعلان حذف شد.");
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف قالب");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="قالب‌های اعلان"
      description="مدیریت قالب‌های پیامک، ایمیل و اعلان‌های سیستمی"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadTemplates}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست قالب‌ها ({templates.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {templates.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ قالبی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {templates.map((tpl) => (
                <div key={tpl.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium text-slate-900">{tpl.name || tpl.key || `قالب #${tpl.id}`}</div>
                    <div className="text-xs text-slate-500">
                      کانال: {tpl.channel || "—"} {tpl.subject ? `| موضوع: ${tpl.subject}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(tpl.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminSectionShell>
  );
}
