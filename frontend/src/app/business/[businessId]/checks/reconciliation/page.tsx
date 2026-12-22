"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiRequest } from "@/lib/api/client";
import { buildBusinessPath, parseBusinessId } from "@/lib/business-route";

interface ReconciliationRecord {
  id: number;
  title?: string;
  reconciliation_date?: string;
  date?: string;
  status?: string;
  total_checks?: number;
  total_amount?: number;
  difference_amount?: number;
  notes?: string;
  [key: string]: unknown;
}

interface RawListResponse {
  items?: ReconciliationRecord[];
  data?: ReconciliationRecord[] | { items?: ReconciliationRecord[] };
}

function extractItems(res: RawListResponse | ReconciliationRecord[]): ReconciliationRecord[] {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.items)) return res.items;
  if (Array.isArray(res.data)) return res.data;
  if (res.data && typeof res.data === "object" && Array.isArray(res.data.items)) {
    return res.data.items;
  }
  return [];
}

function formatAmount(value: unknown): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "-";
  return num.toLocaleString("fa-IR");
}

export default function CheckReconciliationPage() {
  const params = useParams();
  const businessId = parseBusinessId(params?.businessId);

  const [items, setItems] = useState<ReconciliationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");

  const loadList = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<RawListResponse | ReconciliationRecord[]>(
        `/api/v1/checks/businesses/${businessId}/checks/reconciliations/list`,
        { method: "POST", body: JSON.stringify({ skip: 0, limit: 50 }) }
      );
      setItems(extractItems(res));
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت لیست مغایرت‌گیری چک‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleCalculateAndSave = async () => {
    if (businessId == null) return;
    setCalculating(true);
    setError(null);
    setNotice(null);
    try {
      const calc = await apiRequest<Record<string, unknown>>(
        `/api/v1/checks/businesses/${businessId}/checks/reconciliations/calculate`,
        { method: "POST", body: JSON.stringify({}) }
      );
      await apiRequest(`/api/v1/checks/businesses/${businessId}/checks/reconciliations`, {
        method: "POST",
        body: JSON.stringify({
          ...calc,
          title: title.trim() || `مغایرت‌گیری ${new Date().toLocaleDateString("fa-IR")}`,
          notes: notes.trim() || undefined,
        }),
      });
      setTitle("");
      setNotes("");
      setNotice("مغایرت‌گیری چک‌ها با موفقیت محاسبه و ثبت شد.");
      await loadList();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در محاسبه یا ثبت مغایرت‌گیری چک‌ها");
    } finally {
      setCalculating(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("آیا از حذف این رکورد مغایرت‌گیری مطمئن هستید؟")) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/v1/checks/reconciliations/${id}`, { method: "DELETE" });
      setNotice("رکورد مغایرت‌گیری حذف شد.");
      await loadList();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف رکورد مغایرت‌گیری");
    }
  };

  if (businessId == null) return null;

  return (
    <div dir="rtl" className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">مغایرت‌گیری چک‌ها</h1>
          <p className="mt-1 text-sm text-slate-600">
            محاسبه و نگهداری سوابق مغایرت‌گیری چک‌ها (معادل صفحه مغایرت‌گیری چک در Flutter)
          </p>
        </div>
        <Link
          href={buildBusinessPath(businessId, "checks")}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
        >
          بازگشت به چک‌ها
        </Link>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">عنوان</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثلاً: مغایرت‌گیری پایان ماه"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">یادداشت</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="توضیحات اختیاری..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={handleCalculateAndSave}
          disabled={calculating}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {calculating ? "در حال محاسبه..." : "محاسبه و ثبت جدید"}
        </button>
      </div>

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
              <th className="px-4 py-3 text-right font-semibold text-slate-700">شناسه</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">عنوان</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">تاریخ</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">تعداد چک</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">جمع مبلغ</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">اختلاف</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  در حال بارگذاری...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  سابقه‌ای برای مغایرت‌گیری چک‌ها ثبت نشده است.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2.5 text-slate-600">{row.id}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">
                    {row.title ?? `مغایرت‌گیری #${row.id}`}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {row.reconciliation_date ?? row.date ?? "-"}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{row.total_checks ?? "-"}</td>
                  <td className="px-4 py-2.5 text-slate-700">{formatAmount(row.total_amount)}</td>
                  <td className="px-4 py-2.5 text-slate-700">
                    {formatAmount(row.difference_amount)}
                  </td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(row.id)}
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
