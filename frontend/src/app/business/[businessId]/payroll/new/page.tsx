"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Save } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createPayrollRun } from "@/lib/api/payroll";
import { ApiError } from "@/lib/api/client";

export default function NewPayrollRunPage() {
  const params = useParams<{ businessId: string }>();
  const router = useRouter();
  const businessId = Number(params?.businessId ?? 0);

  const [title, setTitle] = useState("");
  const [period, setPeriod] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("عنوان لیست حقوق الزامی است.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await createPayrollRun(businessId, {
        title: title.trim(),
        period: period.trim() || undefined,
        description: description.trim() || undefined,
      });
      router.push(`/business/${businessId}/payroll/${created.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در ایجاد لیست حقوق"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="لیست حقوق جدید">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
          <h1 className="text-base font-bold text-slate-900">
            ایجاد لیست حقوق جدید
          </h1>
          <Link href={`/business/${businessId}/payroll`}>
            <Button variant="outline" size="sm">
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              بازگشت
            </Button>
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">
              عنوان لیست حقوق *
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: حقوق آذر ۱۴۰۵"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">
              دوره (اختیاری)
            </label>
            <Input
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              placeholder="مثال: 1405-09"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">
              توضیحات
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="توضیحات تکمیلی..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Link href={`/business/${businessId}/payroll`}>
              <Button type="button" variant="outline" size="sm">
                انصراف
              </Button>
            </Link>
            <Button type="submit" size="sm" disabled={saving}>
              <Save className="ml-1.5 h-3.5 w-3.5" />
              {saving ? "در حال ثبت..." : "ایجاد لیست حقوق"}
            </Button>
          </div>
        </form>
      </div>
    </DashboardShell>
  );
}
