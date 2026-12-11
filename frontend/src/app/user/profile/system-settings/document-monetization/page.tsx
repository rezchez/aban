"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface DocPlan {
  id: number;
  name: string;
  price?: number;
  document_limit?: number;
}

export default function DocumentMonetizationPage() {
  const [plans, setPlans] = useState<DocPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<DocPlan[] | { items?: DocPlan[]; plans?: DocPlan[] }>(
        "/api/v1/admin/document-monetization/subscription-plans"
      );
      setPlans(Array.isArray(data) ? data : data?.items || data?.plans || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت پلن‌های درآمدزایی اسناد");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleDelete(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/document-monetization/subscription-plans/${id}`, {
        method: "DELETE",
      });
      setSuccess("پلن با موفقیت حذف شد.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف پلن");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="درآمدزایی اسناد"
      description="تعرفه‌گذاری، محدودیت صدور اسناد و پلن‌های اشتراک"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadData}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">پلن‌های اشتراک اسناد ({plans.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {plans.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ پلنی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {plans.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      مبلغ: {p.price ?? 0} | سقف اسناد: {p.document_limit ?? "نامحدود"}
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
