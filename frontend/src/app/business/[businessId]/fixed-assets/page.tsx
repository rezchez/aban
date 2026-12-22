"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Plus, RefreshCw, AlertTriangle } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { ApiError, apiRequest } from "@/lib/api/client";

interface AssetCategory {
  id: number;
  name: string;
  depreciation_method?: string;
  useful_life_months?: number;
  depreciation_rate?: number;
}

interface FixedAsset {
  id: number;
  plaque_number: string;
  name: string;
  category_id?: number | null;
  location?: string | null;
  custodian_name?: string | null;
  purchase_cost: number;
  salvage_value: number;
  accumulated_depreciation: number;
  book_value: number;
  status: string;
}

export default function FixedAssetsPage() {
  const businessId = useRequiredBusinessId();
  const [tab, setTab] = useState<"assets" | "categories">("assets");
  const [assets, setAssets] = useState<FixedAsset[]>([]);
  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [newAsset, setNewAsset] = useState({
    name: "",
    plaque_number: "",
    category_id: "",
    location: "",
    custodian_name: "",
    purchase_cost: "",
    salvage_value: "",
  });
  const [newCategory, setNewCategory] = useState({
    name: "",
    useful_life_months: "60",
    depreciation_rate: "20",
  });

  const loadData = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const [catRes, assetRes] = await Promise.all([
        apiRequest<AssetCategory[]>(
          `/api/v1/businesses/${businessId}/fixed-assets/categories`,
          { method: "GET" }
        ),
        apiRequest<FixedAsset[]>(
          `/api/v1/businesses/${businessId}/fixed-assets/assets`,
          { method: "GET" }
        ),
      ]);
      setCategories(Array.isArray(catRes) ? catRes : []);
      setAssets(Array.isArray(assetRes) ? assetRes : []);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorStatus(err.status);
      } else {
        setError("خطا در دریافت اطلاعات اموال و دارایی ثابت.");
      }
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null || !newAsset.name.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/businesses/${businessId}/fixed-assets/assets`, {
        method: "POST",
        body: JSON.stringify({
          name: newAsset.name.trim(),
          plaque_number: newAsset.plaque_number.trim() || undefined,
          category_id: newAsset.category_id ? Number(newAsset.category_id) : null,
          location: newAsset.location.trim() || undefined,
          custodian_name: newAsset.custodian_name.trim() || undefined,
          purchase_cost: Number(newAsset.purchase_cost || 0),
          salvage_value: Number(newAsset.salvage_value || 0),
        }),
      });
      setNewAsset({
        name: "",
        plaque_number: "",
        category_id: "",
        location: "",
        custodian_name: "",
        purchase_cost: "",
        salvage_value: "",
      });
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "ثبت دارایی با خطا مواجه شد."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null || !newCategory.name.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/fixed-assets/categories`,
        {
          method: "POST",
          body: JSON.stringify({
            name: newCategory.name.trim(),
            useful_life_months: Number(newCategory.useful_life_months || 60),
            depreciation_rate: Number(newCategory.depreciation_rate || 20),
          }),
        }
      );
      setNewCategory({
        name: "",
        useful_life_months: "60",
        depreciation_rate: "20",
      });
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "ثبت گروه دارایی با خطا مواجه شد."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeedDefaults = async () => {
    if (businessId == null) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/fixed-assets/categories/seed-defaults`,
        { method: "POST" }
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "ایجاد گروه‌های پیش‌فرض با خطا مواجه شد."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const totalBookValue = assets.reduce(
    (sum, a) => sum + Number(a.book_value || 0),
    0
  );

  return (
    <DashboardShell title="اموال و دارایی ثابت">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                کنترل اموال و دارایی ثابت
              </h1>
              <p className="text-xs text-slate-500">
                ارزش دفتری کل:{" "}
                <span className="font-mono font-semibold text-slate-800">
                  {totalBookValue.toLocaleString("fa-IR")} ریال
                </span>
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
            onClick={() => setTab("assets")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === "assets"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            فهرست دارایی‌ها ({assets.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("categories")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === "categories"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            گروه‌های دارایی ({categories.length})
          </button>
        </div>

        {tab === "assets" ? (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateAsset}
              className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4"
            >
              <input
                type="text"
                required
                placeholder="نام دارایی *"
                value={newAsset.name}
                onChange={(e) =>
                  setNewAsset((s) => ({ ...s, name: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="شماره پلاک (خودکار اگر خالی باشد)"
                value={newAsset.plaque_number}
                onChange={(e) =>
                  setNewAsset((s) => ({ ...s, plaque_number: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={newAsset.category_id}
                onChange={(e) =>
                  setNewAsset((s) => ({ ...s, category_id: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">انتخاب گروه دارایی</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="بهای خرید (ریال)"
                value={newAsset.purchase_cost}
                onChange={(e) =>
                  setNewAsset((s) => ({ ...s, purchase_cost: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="محل استقرار"
                value={newAsset.location}
                onChange={(e) =>
                  setNewAsset((s) => ({ ...s, location: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="تحویل‌گیرنده"
                value={newAsset.custodian_name}
                onChange={(e) =>
                  setNewAsset((s) => ({ ...s, custodian_name: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="ارزش اسقاط"
                value={newAsset.salvage_value}
                onChange={(e) =>
                  setNewAsset((s) => ({ ...s, salvage_value: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                ثبت دارایی
              </button>
            </form>

            <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">پلاک</th>
                    <th className="px-4 py-3">نام دارایی</th>
                    <th className="px-4 py-3">محل</th>
                    <th className="px-4 py-3">تحویل‌گیرنده</th>
                    <th className="px-4 py-3">بهای تمام‌شده</th>
                    <th className="px-4 py-3">استهلاک انباشته</th>
                    <th className="px-4 py-3">ارزش دفتری</th>
                    <th className="px-4 py-3">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        در حال بارگذاری...
                      </td>
                    </tr>
                  ) : assets.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        دارایی ثابتی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    assets.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs">
                          {a.plaque_number}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {a.name}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {a.location || "-"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {a.custodian_name || "-"}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {Number(a.purchase_cost || 0).toLocaleString("fa-IR")}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {Number(a.accumulated_depreciation || 0).toLocaleString(
                            "fa-IR"
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold">
                          {Number(a.book_value || 0).toLocaleString("fa-IR")}
                        </td>
                        <td className="px-4 py-3 text-xs">{a.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateCategory}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <input
                type="text"
                required
                placeholder="نام گروه دارایی *"
                value={newCategory.name}
                onChange={(e) =>
                  setNewCategory((s) => ({ ...s, name: e.target.value }))
                }
                className="min-w-[200px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="عمر مفید (ماه)"
                value={newCategory.useful_life_months}
                onChange={(e) =>
                  setNewCategory((s) => ({
                    ...s,
                    useful_life_months: e.target.value,
                  }))
                }
                className="w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="نرخ استهلاک (%)"
                value={newCategory.depreciation_rate}
                onChange={(e) =>
                  setNewCategory((s) => ({
                    ...s,
                    depreciation_rate: e.target.value,
                  }))
                }
                className="w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                افزودن گروه
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSeedDefaults}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                ایجاد گروه‌های پیش‌فرض
              </button>
            </form>

            <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">نام گروه</th>
                    <th className="px-4 py-3">روش استهلاک</th>
                    <th className="px-4 py-3">عمر مفید (ماه)</th>
                    <th className="px-4 py-3">نرخ استهلاک (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {categories.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        گروه دارایی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    categories.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium">{c.name}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {c.depreciation_method || "straight_line"}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {c.useful_life_months ?? "-"}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          {c.depreciation_rate ?? 0}%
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
