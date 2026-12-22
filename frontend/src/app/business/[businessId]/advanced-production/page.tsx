"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Factory, Plus, RefreshCw, AlertTriangle } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { ApiError, apiRequest } from "@/lib/api/client";

interface ProductionLine {
  id: number;
  name: string;
  code?: string | null;
  capacity_per_day?: number;
  is_active?: boolean;
}

interface BomItem {
  id: number;
  code: string;
  product_name: string;
  output_quantity?: number;
  estimated_cost?: number;
}

interface ProductionOrder {
  id: number;
  order_number: string;
  product_name: string;
  planned_quantity?: number;
  produced_quantity?: number;
  waste_quantity?: number;
  total_cost?: number;
  status?: string;
}

export default function AdvancedProductionPage() {
  const businessId = useRequiredBusinessId();
  const [tab, setTab] = useState<"orders" | "boms" | "lines">("orders");
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [boms, setBoms] = useState<BomItem[]>([]);
  const [lines, setLines] = useState<ProductionLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [newLine, setNewLine] = useState({
    name: "",
    code: "",
    capacity_per_day: "",
  });
  const [newBom, setNewBom] = useState({
    product_name: "",
    code: "",
    output_quantity: "1",
    estimated_cost: "0",
  });
  const [newOrder, setNewOrder] = useState({
    product_name: "",
    bom_id: "",
    line_id: "",
    planned_quantity: "1",
  });

  const loadData = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const [lineRes, bomRes, orderRes] = await Promise.all([
        apiRequest<ProductionLine[]>(
          `/api/v1/businesses/${businessId}/advanced-production/lines`,
          { method: "GET" }
        ),
        apiRequest<BomItem[]>(
          `/api/v1/businesses/${businessId}/advanced-production/boms`,
          { method: "GET" }
        ),
        apiRequest<ProductionOrder[]>(
          `/api/v1/businesses/${businessId}/advanced-production/orders`,
          { method: "GET" }
        ),
      ]);
      setLines(Array.isArray(lineRes) ? lineRes : []);
      setBoms(Array.isArray(bomRes) ? bomRes : []);
      setOrders(Array.isArray(orderRes) ? orderRes : []);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorStatus(err.status);
      } else {
        setError("خطا در دریافت اطلاعات تولید پیشرفته.");
      }
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateLine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null || !newLine.name.trim()) return;
    setSubmitting(true);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/advanced-production/lines`,
        {
          method: "POST",
          body: JSON.stringify({
            name: newLine.name.trim(),
            code: newLine.code.trim() || undefined,
            capacity_per_day: Number(newLine.capacity_per_day || 0),
          }),
        }
      );
      setNewLine({ name: "", code: "", capacity_per_day: "" });
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "ثبت خط تولید ناموفق بود."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null || !newBom.product_name.trim()) return;
    setSubmitting(true);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/advanced-production/boms`,
        {
          method: "POST",
          body: JSON.stringify({
            product_name: newBom.product_name.trim(),
            code: newBom.code.trim() || undefined,
            output_quantity: Number(newBom.output_quantity || 1),
            estimated_cost: Number(newBom.estimated_cost || 0),
          }),
        }
      );
      setNewBom({
        product_name: "",
        code: "",
        output_quantity: "1",
        estimated_cost: "0",
      });
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "ثبت فرمول ساخت ناموفق بود."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null || !newOrder.product_name.trim()) return;
    setSubmitting(true);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/advanced-production/orders`,
        {
          method: "POST",
          body: JSON.stringify({
            product_name: newOrder.product_name.trim(),
            bom_id: newOrder.bom_id ? Number(newOrder.bom_id) : null,
            line_id: newOrder.line_id ? Number(newOrder.line_id) : null,
            planned_quantity: Number(newOrder.planned_quantity || 1),
          }),
        }
      );
      setNewOrder({
        product_name: "",
        bom_id: "",
        line_id: "",
        planned_quantity: "1",
      });
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "ثبت سفارش تولید ناموفق بود."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell title="تولید پیشرفته">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Factory className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                تولید پیشرفته
              </h1>
              <p className="text-xs text-slate-500">
                مدیریت خطوط تولید، فرمول ساخت (BOM) و سفارش‌های تولید
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            بروزرسانی
          </button>
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            {errorStatus === 403 && businessId != null && (
              <Link
                href={buildBusinessPath(businessId, "plugin-marketplace")}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
              >
                مشاهده فروشگاه افزونه‌ها
              </Link>
            )}
          </div>
        )}

        <div className="flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setTab("orders")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === "orders"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500"
            }`}
          >
            سفارش‌های تولید ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("boms")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === "boms"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500"
            }`}
          >
            فرمول ساخت / BOM ({boms.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("lines")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === "lines"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500"
            }`}
          >
            خطوط تولید ({lines.length})
          </button>
        </div>

        {tab === "orders" && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateOrder}
              className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-5"
            >
              <input
                type="text"
                required
                placeholder="نام محصول *"
                value={newOrder.product_name}
                onChange={(e) =>
                  setNewOrder((s) => ({ ...s, product_name: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={newOrder.bom_id}
                onChange={(e) =>
                  setNewOrder((s) => ({ ...s, bom_id: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">فرمول ساخت (اختیاری)</option>
                {boms.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.product_name} ({b.code})
                  </option>
                ))}
              </select>
              <select
                value={newOrder.line_id}
                onChange={(e) =>
                  setNewOrder((s) => ({ ...s, line_id: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">خط تولید (اختیاری)</option>
                {lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="تعداد برنامه‌ریزی‌شده"
                value={newOrder.planned_quantity}
                onChange={(e) =>
                  setNewOrder((s) => ({
                    ...s,
                    planned_quantity: e.target.value,
                  }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                ثبت سفارش
              </button>
            </form>
            <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">شماره سفارش</th>
                    <th className="px-4 py-3">محصول</th>
                    <th className="px-4 py-3">برنامه‌ریزی</th>
                    <th className="px-4 py-3">تولیدشده</th>
                    <th className="px-4 py-3">ضایعات</th>
                    <th className="px-4 py-3">هزینه کل</th>
                    <th className="px-4 py-3">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        سفارش تولیدی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    orders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono text-xs">
                          {o.order_number}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {o.product_name}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {o.planned_quantity ?? 0}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {o.produced_quantity ?? 0}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {o.waste_quantity ?? 0}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {Number(o.total_cost || 0).toLocaleString("fa-IR")}
                        </td>
                        <td className="px-4 py-3 text-xs">{o.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "boms" && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateBom}
              className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <input
                type="text"
                required
                placeholder="نام محصول نهایی *"
                value={newBom.product_name}
                onChange={(e) =>
                  setNewBom((s) => ({ ...s, product_name: e.target.value }))
                }
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="کد BOM"
                value={newBom.code}
                onChange={(e) =>
                  setNewBom((s) => ({ ...s, code: e.target.value }))
                }
                className="w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="مقدار خروجی"
                value={newBom.output_quantity}
                onChange={(e) =>
                  setNewBom((s) => ({ ...s, output_quantity: e.target.value }))
                }
                className="w-32 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="هزینه برآوردی"
                value={newBom.estimated_cost}
                onChange={(e) =>
                  setNewBom((s) => ({ ...s, estimated_cost: e.target.value }))
                }
                className="w-40 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                ثبت فرمول
              </button>
            </form>
            <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">کد</th>
                    <th className="px-4 py-3">محصول نهایی</th>
                    <th className="px-4 py-3">مقدار خروجی</th>
                    <th className="px-4 py-3">هزینه برآوردی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {boms.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        فرمول ساختی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    boms.map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3 font-mono text-xs">{b.code}</td>
                        <td className="px-4 py-3 font-medium">
                          {b.product_name}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {b.output_quantity ?? 1}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {Number(b.estimated_cost || 0).toLocaleString("fa-IR")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "lines" && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateLine}
              className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <input
                type="text"
                required
                placeholder="نام خط تولید *"
                value={newLine.name}
                onChange={(e) =>
                  setNewLine((s) => ({ ...s, name: e.target.value }))
                }
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="کد خط"
                value={newLine.code}
                onChange={(e) =>
                  setNewLine((s) => ({ ...s, code: e.target.value }))
                }
                className="w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="ظرفیت روزانه"
                value={newLine.capacity_per_day}
                onChange={(e) =>
                  setNewLine((s) => ({
                    ...s,
                    capacity_per_day: e.target.value,
                  }))
                }
                className="w-40 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                ثبت خط
              </button>
            </form>
            <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">نام خط</th>
                    <th className="px-4 py-3">کد</th>
                    <th className="px-4 py-3">ظرفیت روزانه</th>
                    <th className="px-4 py-3">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        خط تولیدی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    lines.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3 font-medium">{l.name}</td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {l.code || "-"}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {l.capacity_per_day ?? 0}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {l.is_active ? "فعال" : "غیرفعال"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
