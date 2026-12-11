"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface SupportPlan {
  id: number;
  name: string;
  price?: number;
  duration_days?: number;
  is_active?: boolean;
}

export default function SupportPlansAdminPage() {
  const [plans, setPlans] = useState<SupportPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [price, setPrice] = useState(0);
  const [durationDays, setDurationDays] = useState(30);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<SupportPlan[] | { items?: SupportPlan[]; plans?: SupportPlan[] }>(
        "/api/v1/admin/support-billing/plans"
      );
      setPlans(Array.isArray(data) ? data : data?.items || data?.plans || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت پلن‌های پشتیبانی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/support-billing/plans", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), price, duration_days: durationDays, is_active: true }),
      });
      setName("");
      setSuccess("پلن پشتیبانی جدید ایجاد شد.");
      await loadPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ایجاد پلن پشتیبانی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(planId: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/support-billing/plans/${planId}`, { method: "DELETE" });
      setSuccess("پلن پشتیبانی حذف شد.");
      await loadPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف پلن");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="پلن‌های پشتیبانی"
      description="تعریف و مدیریت بسته‌های پشتیبانی و تعرفه‌های مرتبط"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadPlans}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">افزودن پلن پشتیبانی</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-4">
            <input
              type="text"
              required
              placeholder="نام پلن"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              placeholder="مبلغ"
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              placeholder="مدت (روز)"
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              افزودن پلن
            </button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست پلن‌ها ({plans.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {plans.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ پلن پشتیبانی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {plans.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      مبلغ: {p.price ?? 0} | مدت: {p.duration_days ?? 30} روز
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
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
