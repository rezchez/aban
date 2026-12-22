"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiRequest } from "@/lib/api/client";
import { buildBusinessPath, parseBusinessId } from "@/lib/business-route";

interface WarehouseItem {
  id: number;
  name: string;
  code?: string;
}

interface LocationItem {
  id: number;
  name: string;
  code?: string;
  description?: string;
  parent_id?: number | null;
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === "object") {
    const obj = res as { items?: unknown; data?: unknown };
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (obj.data && typeof obj.data === "object") {
      const inner = obj.data as { items?: unknown };
      if (Array.isArray(inner.items)) return inner.items as T[];
    }
  }
  return [];
}

export default function WarehouseLocationsPage() {
  const params = useParams();
  const businessId = parseBusinessId(params?.businessId);

  const [warehouses, setWarehouses] = useState<WarehouseItem[]>([]);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number | null>(null);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");

  const loadWarehouses = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/v1/warehouses/business/${businessId}`);
      const list = extractArray<WarehouseItem>(res);
      setWarehouses(list);
      if (list.length > 0 && selectedWarehouseId == null) {
        setSelectedWarehouseId(list[0].id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت لیست انبارها");
    } finally {
      setLoading(false);
    }
  }, [businessId, selectedWarehouseId]);

  const loadLocations = useCallback(async () => {
    if (businessId == null || selectedWarehouseId == null) {
      setLocations([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest(
        `/api/v1/warehouses/business/${businessId}/${selectedWarehouseId}/locations`
      );
      setLocations(extractArray<LocationItem>(res));
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت موقعیت‌های انبار");
    } finally {
      setLoading(false);
    }
  }, [businessId, selectedWarehouseId]);

  useEffect(() => {
    loadWarehouses();
  }, [loadWarehouses]);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null || selectedWarehouseId == null || !name.trim()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(
        `/api/v1/warehouses/business/${businessId}/${selectedWarehouseId}/locations`,
        {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            code: code.trim() || undefined,
            description: description.trim() || undefined,
          }),
        }
      );
      setName("");
      setCode("");
      setDescription("");
      setNotice("موقعیت انبار با موفقیت ثبت شد.");
      await loadLocations();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ثبت موقعیت انبار");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (locationId: number) => {
    if (businessId == null || selectedWarehouseId == null) return;
    if (!confirm("آیا از حذف این موقعیت انبار مطمئن هستید؟")) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(
        `/api/v1/warehouses/business/${businessId}/${selectedWarehouseId}/locations/${locationId}`,
        { method: "DELETE" }
      );
      setNotice("موقعیت انبار حذف شد.");
      await loadLocations();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف موقعیت انبار");
    }
  };

  if (businessId == null) return null;

  return (
    <div dir="rtl" className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">موقعیت‌های انبار</h1>
          <p className="mt-1 text-sm text-slate-600">
            مدیریت راهرو، قفسه و جایگاه کالا در انبار (معادل صفحه موقعیت‌های انبار در Flutter)
          </p>
        </div>
        <Link
          href={buildBusinessPath(businessId, "warehouses")}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
        >
          بازگشت به انبارها
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <label className="mb-1.5 block text-xs font-medium text-slate-600">انتخاب انبار</label>
        <select
          value={selectedWarehouseId ?? ""}
          onChange={(e) => setSelectedWarehouseId(e.target.value ? Number(e.target.value) : null)}
          className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        >
          {warehouses.length === 0 ? (
            <option value="">انباری یافت نشد</option>
          ) : (
            warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} {w.code ? `(${w.code})` : ""}
              </option>
            ))
          )}
        </select>
      </div>

      <form
        onSubmit={handleCreate}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4"
      >
        <div className="min-w-[180px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">نام موقعیت *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثلاً: قفسه A-1"
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="w-40">
          <label className="mb-1 block text-xs font-medium text-slate-600">کد</label>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="A-01"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="min-w-[180px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">توضیحات</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="اختیاری..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving || selectedWarehouseId == null || !name.trim()}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? "در حال ثبت..." : "افزودن موقعیت"}
        </button>
      </form>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {notice}
        </div>
      ) : null}

      <div className="overflow-x-auto overscroll-x-contain rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">کد</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">نام موقعیت</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">توضیحات</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  در حال بارگذاری...
                </td>
              </tr>
            ) : locations.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  موقعیتی برای این انبار ثبت نشده است.
                </td>
              </tr>
            ) : (
              locations.map((loc) => (
                <tr key={loc.id}>
                  <td className="px-4 py-2.5 text-slate-600">{loc.code ?? loc.id}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{loc.name}</td>
                  <td className="px-4 py-2.5 text-slate-600">{loc.description ?? "-"}</td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(loc.id)}
                      className="text-xs font-medium text-red-600 hover:text-red-800"
                    >
                      حذف
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
