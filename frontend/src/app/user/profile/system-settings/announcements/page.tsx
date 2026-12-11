"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Send, Trash2, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface Announcement {
  id: number;
  title: string;
  body?: string;
  is_published?: boolean;
}

export default function AnnouncementsAdminPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<Announcement[] | { items?: Announcement[]; announcements?: Announcement[] }>(
        "/api/v1/admin/announcements"
      );
      setItems(Array.isArray(data) ? data : data?.items || data?.announcements || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعیه‌ها");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/announcements", {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), body: body.trim() }),
      });
      setTitle("");
      setBody("");
      setSuccess("اطلاعیه جدید ثبت شد.");
      await loadAnnouncements();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ثبت اطلاعیه");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePublish(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/announcements/${id}/publish`, { method: "POST" });
      setSuccess("اطلاعیه منتشر شد.");
      await loadAnnouncements();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در انتشار اطلاعیه");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/announcements/${id}`, { method: "DELETE" });
      setSuccess("اطلاعیه حذف شد.");
      await loadAnnouncements();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف اطلاعیه");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="اطلاعیه‌ها"
      description="ایجاد، انتشار و مدیریت اطلاعیه‌های عمومی سیستم"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadAnnouncements}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">ایجاد اطلاعیه جدید</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-3">
            <input
              type="text"
              required
              placeholder="عنوان اطلاعیه"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              placeholder="متن اطلاعیه"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              ثبت اطلاعیه
            </button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست اطلاعیه‌ها ({items.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ اطلاعیه‌ای ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-medium text-slate-900">{a.title}</div>
                    {a.body && <div className="mt-0.5 text-xs text-slate-500">{a.body}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    {!a.is_published && (
                      <button
                        type="button"
                        onClick={() => handlePublish(a.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-100"
                      >
                        <Send className="h-3.5 w-3.5" />
                        انتشار
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(a.id)}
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
