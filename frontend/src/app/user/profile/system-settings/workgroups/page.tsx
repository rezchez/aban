"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Copy, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface Workgroup {
  id: number;
  name: string;
  description?: string;
  members_count?: number;
  permissions?: string[];
  is_active?: boolean;
}

export default function WorkgroupsPage() {
  const [workgroups, setWorkgroups] = useState<Workgroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const loadWorkgroups = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<Workgroup[] | { items?: Workgroup[]; workgroups?: Workgroup[] }>(
        "/api/v1/admin/general-manager/workgroups"
      );
      const list = Array.isArray(data) ? data : data?.items || data?.workgroups || [];
      setWorkgroups(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت گروه‌های کاری");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkgroups();
  }, [loadWorkgroups]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/general-manager/workgroups", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), description: description.trim() }),
      });
      setName("");
      setDescription("");
      setSuccess("گروه کاری جدید ایجاد شد.");
      await loadWorkgroups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ایجاد گروه کاری");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClone(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/general-manager/workgroups/${id}/clone`, { method: "POST" });
      setSuccess("گروه کاری با موفقیت کپی شد.");
      await loadWorkgroups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در کپی گروه کاری");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/general-manager/workgroups/${id}`, { method: "DELETE" });
      setSuccess("گروه کاری حذف شد.");
      await loadWorkgroups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف گروه کاری");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="گروه‌های کاری و نقش‌های دسترسی"
      description="تعریف گروه‌های کاری، مجوزهای متمرکز و مدیریت اعضا"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadWorkgroups}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">ایجاد گروه کاری جدید</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-3">
            <input
              type="text"
              required
              placeholder="نام گروه کاری"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="توضیحات (اختیاری)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              ایجاد گروه کاری
            </button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست گروه‌های کاری ({workgroups.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {workgroups.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">گروه کاری ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {workgroups.map((wg) => (
                <div key={wg.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="font-medium text-slate-900">{wg.name}</div>
                    {wg.description && <div className="text-xs text-slate-500">{wg.description}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleClone(wg.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      کپی
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(wg.id)}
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
