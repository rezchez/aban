"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { warehousesApi, type Warehouse } from "@/lib/api/warehouses";

export default function WarehousesPage() {
  const businessId = useRequiredBusinessId();
  const [items, setItems] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const data = await warehousesApi.list(businessId);
      setItems(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت انبارها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null || !name.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await warehousesApi.create(businessId, {
        name: name.trim(),
        code: code.trim() || undefined,
      });
      setName("");
      setCode("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ایجاد انبار");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    if (businessId == null) return;
    try {
      await warehousesApi.remove(businessId, id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف انبار");
    }
  }

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="انبارها">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">انبارها</h1>
          <div className="flex gap-2">
            <Link
              href={buildBusinessPath(businessId, "warehouse-docs")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              اسناد انبار
            </Link>
            <Link
              href={buildBusinessPath(businessId, "dashboard")}
              className="rounded-lg bg-slate-200 px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-300"
            >
              داشبورد
            </Link>
          </div>
        </div>

        <form
          onSubmit={handleCreate}
          className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <input
            type="text"
            placeholder="نام انبار *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <input
            type="text"
            placeholder="کد انبار (اختیاری)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-48 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? "در حال ثبت..." : "افزودن انبار"}
          </button>
        </form>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              در حال بارگذاری...
            </div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              انباری ثبت نشده است.
            </div>
          ) : (
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">کد</th>
                  <th className="px-4 py-3">نام انبار</th>
                  <th className="px-4 py-3">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((w) => (
                  <tr key={w.id}>
                    <td className="px-4 py-3 text-slate-600">{w.code || "—"}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {w.name}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleDelete(w.id)}
                        className="text-xs text-red-600 hover:underline"
                      >
                        حذف
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
