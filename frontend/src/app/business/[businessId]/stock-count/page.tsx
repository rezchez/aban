"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { warehousesApi, type Warehouse } from "@/lib/api/warehouses";

export default function StockCountPage() {
  const businessId = useRequiredBusinessId();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [description, setDescription] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (businessId == null) return;
    warehousesApi
      .list(businessId)
      .then((list) => {
        setWarehouses(list);
        if (list.length > 0) setWarehouseId(list[0].id);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "خطا در دریافت انبارها")
      );
  }, [businessId]);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null || warehouseId === "") return;
    setSubmitting(true);
    setError(null);
    setStatusMsg(null);
    try {
      await warehousesApi.startStockCount(businessId, {
        warehouse_id: Number(warehouseId),
        description: description.trim() || undefined,
      });
      setStatusMsg("شمارش انبارگردانی با موفقیت آغاز شد.");
      setDescription("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در شروع انبارگردانی");
    } finally {
      setSubmitting(false);
    }
  }

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="انبارگردانی">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">انبارگردانی</h1>
          <Link
            href={buildBusinessPath(businessId, "warehouse-docs")}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
          >
            اسناد انبار
          </Link>
        </div>

        <form
          onSubmit={handleStart}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              انتخاب انبار
            </label>
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              توضیحات
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="شرح انبارگردانی..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || warehouseId === ""}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? "در حال شروع..." : "شروع انبارگردانی"}
          </button>
        </form>

        {statusMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            {statusMsg}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
