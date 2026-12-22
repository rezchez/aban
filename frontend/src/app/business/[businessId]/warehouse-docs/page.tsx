"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { warehousesApi, type WarehouseDoc } from "@/lib/api/warehouses";

export default function WarehouseDocsPage() {
  const businessId = useRequiredBusinessId();
  const [items, setItems] = useState<WarehouseDoc[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await warehousesApi.searchDocs(businessId, {
        search: search.trim() || undefined,
      });
      setItems(res.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت اسناد انبار");
    } finally {
      setLoading(false);
    }
  }, [businessId, search]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handlePost(whId: number) {
    if (businessId == null) return;
    try {
      await warehousesApi.postDoc(businessId, whId);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در قطعی‌سازی سند");
    }
  }

  async function handleCancel(whId: number) {
    if (businessId == null) return;
    try {
      await warehousesApi.cancelDoc(businessId, whId);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ابطال سند");
    }
  }

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="اسناد و حواله‌های انبار">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">
            اسناد و حواله‌های انبار
          </h1>
          <div className="flex gap-2">
            <Link
              href={buildBusinessPath(businessId, "warehouses")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              انبارها
            </Link>
            <Link
              href={buildBusinessPath(businessId, "stock-count")}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              انبارگردانی
            </Link>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="جستجو در اسناد انبار..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <button
            onClick={() => load()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            جستجو
          </button>
        </div>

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
              سندی یافت نشد.
            </div>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3">شماره</th>
                    <th className="px-4 py-3">نوع</th>
                    <th className="px-4 py-3">وضعیت</th>
                    <th className="px-4 py-3">تاریخ</th>
                    <th className="px-4 py-3">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((doc) => (
                    <tr key={doc.id}>
                      <td className="px-4 py-3 font-medium">
                        {doc.number || `#${doc.id}`}
                      </td>
                      <td className="px-4 py-3">{doc.doc_type || "—"}</td>
                      <td className="px-4 py-3">{doc.status || "—"}</td>
                      <td className="px-4 py-3">{doc.date || "—"}</td>
                      <td className="flex gap-3 px-4 py-3">
                        <button
                          onClick={() => handlePost(doc.id)}
                          className="text-xs text-emerald-600 hover:underline"
                        >
                          قطعی‌سازی
                        </button>
                        <button
                          onClick={() => handleCancel(doc.id)}
                          className="text-xs text-red-600 hover:underline"
                        >
                          ابطال
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
