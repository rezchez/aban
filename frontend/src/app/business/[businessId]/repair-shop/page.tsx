"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  REPAIR_STATUS_OPTIONS,
  repairShopApi,
  repairStatusLabel,
  type RepairOrder,
} from "@/lib/api/repair-shop";
import { buildBusinessPath, parseBusinessId } from "@/lib/business-route";

const PAGE_SIZE = 20;

export default function RepairOrdersListPage() {
  const params = useParams();
  const businessId = parseBusinessId(params?.businessId);

  const [orders, setOrders] = useState<RepairOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await repairShopApi.listOrders(businessId, {
        status: statusFilter || undefined,
        search: appliedSearch || undefined,
        offset: (page - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
      });
      const list = Array.isArray(res) ? res : (res.items ?? []);
      setOrders(list);
      setTotal(Array.isArray(res) ? list.length : (res.total ?? list.length));
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت لیست سفارش‌های تعمیر");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, statusFilter, appliedSearch]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  if (businessId == null) return null;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div dir="rtl" className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">مدیریت تعمیرات</h1>
          <p className="mt-1 text-sm text-slate-600">
            لیست سفارش‌های تعمیر (معادل صفحه `repair_orders_list_page.dart` در Flutter)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={buildBusinessPath(businessId, "repair-shop/technicians")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            تکنسین‌ها
          </Link>
          <Link
            href={buildBusinessPath(businessId, "settings/repair-shop")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            تنظیمات تعمیرات
          </Link>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setAppliedSearch(search.trim());
        }}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3"
      >
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجو بر اساس کد، نام مشتری، کالا یا سریال..."
          className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        >
          <option value="">همه وضعیت‌ها</option>
          {REPAIR_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white hover:bg-slate-900"
        >
          جستجو
        </button>
        <span className="mr-auto text-xs text-slate-500">مجموع: {total} سفارش</span>
      </form>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto overscroll-x-contain rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">کد</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">مشتری</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">کالا / دستگاه</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">تکنسین</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">وضعیت</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">هزینه</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  در حال بارگذاری...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  سفارش تعمیری یافت نشد.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{order.code}</td>
                  <td className="px-4 py-2.5 text-slate-700">
                    <div>{order.customer_name}</div>
                    {order.customer_phone ? (
                      <div className="text-xs text-slate-500" dir="ltr">
                        {order.customer_phone}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">
                    <div>{order.product_name}</div>
                    {order.product_serial ? (
                      <div className="text-xs text-slate-500">{order.product_serial}</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{order.technician_name ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {repairStatusLabel(order.status)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">
                    {(order.final_cost ?? order.estimated_cost) != null
                      ? Number(order.final_cost ?? order.estimated_cost).toLocaleString("fa-IR")
                      : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>
          صفحه {page} از {totalPages}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50 disabled:opacity-50"
          >
            قبلی
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50 disabled:opacity-50"
          >
            بعدی
          </button>
        </div>
      </div>
    </div>
  );
}
