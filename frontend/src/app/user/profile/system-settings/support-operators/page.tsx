"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface OperatorItem {
  id: number;
  name?: string;
  email?: string;
  mobile?: string;
}

export default function SupportOperatorsPage() {
  const [operators, setOperators] = useState<OperatorItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadOperators = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<OperatorItem[] | { items?: OperatorItem[]; operators?: OperatorItem[] }>(
        "/api/v1/admin/users/operators"
      );
      setOperators(Array.isArray(data) ? data : data?.items || data?.operators || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت فهرست اپراتورهای پشتیبانی");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOperators();
  }, [loadOperators]);

  async function handleRemove(userId: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/users/operators/${userId}`, { method: "DELETE" });
      setSuccess("اپراتور پشتیبانی حذف شد.");
      await loadOperators();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف اپراتور");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="اپراتورهای پشتیبانی"
      description="مدیریت کاربران دارای نقش اپراتور پشتیبانی"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadOperators}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست اپراتورها ({operators.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {operators.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ اپراتور پشتیبانی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {operators.map((op) => (
                <div key={op.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium text-slate-900">{op.name || `کاربر #${op.id}`}</div>
                    <div className="text-xs text-slate-500" dir="ltr">{op.email || op.mobile || "—"}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(op.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف نقش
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
