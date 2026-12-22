"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { repairShopApi, type RepairTechnician } from "@/lib/api/repair-shop";
import { buildBusinessPath, parseBusinessId } from "@/lib/business-route";

export default function RepairTechniciansPage() {
  const params = useParams();
  const businessId = parseBusinessId(params?.businessId);

  const [technicians, setTechnicians] = useState<RepairTechnician[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadTechnicians = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const list = await repairShopApi.listTechnicians(businessId);
      setTechnicians(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت لیست تکنسین‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadTechnicians();
  }, [loadTechnicians]);

  const handleDelete = async (techId: number) => {
    if (businessId == null) return;
    if (!confirm("آیا از حذف این تکنسین مطمئن هستید؟")) return;
    setError(null);
    setNotice(null);
    try {
      await repairShopApi.deleteTechnician(businessId, techId);
      setNotice("تکنسین با موفقیت حذف شد.");
      await loadTechnicians();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف تکنسین");
    }
  };

  if (businessId == null) return null;

  return (
    <div dir="rtl" className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">تکنسین‌های تعمیرات</h1>
          <p className="mt-1 text-sm text-slate-600">
            مدیریت تکنسین‌ها (معادل صفحه `repair_technicians_page.dart` در Flutter)
          </p>
        </div>
        <Link
          href={buildBusinessPath(businessId, "repair-shop")}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
        >
          بازگشت به سفارش‌های تعمیر
        </Link>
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
              <th className="px-4 py-3 text-right font-semibold text-slate-700">کد</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">نام تکنسین</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">نوع پورسانت</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">مقدار پورسانت</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">وضعیت</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  در حال بارگذاری...
                </td>
              </tr>
            ) : technicians.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  تکنسینی ثبت نشده است.
                </td>
              </tr>
            ) : (
              technicians.map((tech) => (
                <tr key={tech.id}>
                  <td className="px-4 py-2.5 text-slate-600">{tech.code ?? tech.id}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">
                    {tech.name ?? `شخص #${tech.person_id}`}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{tech.commission_type ?? "—"}</td>
                  <td className="px-4 py-2.5 text-slate-700">{tech.commission_value ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        tech.is_active === false
                          ? "bg-slate-100 text-slate-600"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {tech.is_active === false ? "غیرفعال" : "فعال"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(tech.id)}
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
