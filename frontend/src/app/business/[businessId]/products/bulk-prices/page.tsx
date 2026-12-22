"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { productsApi } from "@/lib/api/products";
import { buildBusinessPath, parseBusinessId } from "@/lib/business-route";
import type { ProductRecord } from "@/types/product";

const PAGE_SIZE = 40;

function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/,/g, "")
    .trim();
}

function formatNumber(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === "") return "";
  const num = Number(normalizeDigits(String(val)));
  if (!Number.isFinite(num)) return "";
  return num.toLocaleString("en-US");
}

function parseNumber(val: string): number | undefined {
  const cleaned = normalizeDigits(val);
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

export default function ProductBulkPricesPage() {
  const params = useParams();
  const businessId = parseBusinessId(params?.businessId);

  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [rows, setRows] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [salesEdits, setSalesEdits] = useState<Record<number, string>>({});
  const [purchaseEdits, setPurchaseEdits] = useState<Record<number, string>>({});
  const [initialSales, setInitialSales] = useState<Record<number, string>>({});
  const [initialPurchase, setInitialPurchase] = useState<Record<number, string>>({});

  const loadPage = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await productsApi.searchProductsPaginated(businessId, {
        page,
        limit: PAGE_SIZE,
        search: appliedSearch || undefined,
      });
      setRows(res.items);
      setTotal(res.total);

      const sInit: Record<number, string> = {};
      const pInit: Record<number, string> = {};
      for (const item of res.items) {
        const rec = item as ProductRecord & {
          sales_price?: number | string | null;
          purchase_price?: number | string | null;
          price?: number | string | null;
        };
        sInit[rec.id] = formatNumber(rec.sales_price ?? rec.price ?? "");
        pInit[rec.id] = formatNumber(rec.purchase_price ?? "");
      }
      setInitialSales(sInit);
      setInitialPurchase(pInit);
      setSalesEdits(sInit);
      setPurchaseEdits(pInit);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت لیست کالاها");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, appliedSearch]);

  useEffect(() => {
    loadPage();
  }, [loadPage]);

  const changedItems = rows
    .map((item) => {
      const id = item.id;
      const salesChanged = (salesEdits[id] ?? "") !== (initialSales[id] ?? "");
      const purchaseChanged = (purchaseEdits[id] ?? "") !== (initialPurchase[id] ?? "");
      if (!salesChanged && !purchaseChanged) return null;
      const payload: { product_id: number; sales_price?: number; purchase_price?: number } = {
        product_id: id,
      };
      if (salesChanged) {
        const val = parseNumber(salesEdits[id] ?? "");
        if (val !== undefined) payload.sales_price = val;
      }
      if (purchaseChanged) {
        const val = parseNumber(purchaseEdits[id] ?? "");
        if (val !== undefined) payload.purchase_price = val;
      }
      return payload;
    })
    .filter(
      (x): x is { product_id: number; sales_price?: number; purchase_price?: number } =>
        x !== null && (x.sales_price !== undefined || x.purchase_price !== undefined)
    );

  const handleSave = async () => {
    if (businessId == null || changedItems.length === 0) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await productsApi.bulkApplyPrices(businessId, changedItems);
      setNotice(`قیمت ${changedItems.length} کالا با موفقیت ذخیره شد.`);
      await loadPage();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ذخیره گروهی قیمت‌ها");
    } finally {
      setSaving(false);
    }
  };

  if (businessId == null) {
    return null;
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div dir="rtl" className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">ویرایش گروهی قیمت کالاها</h1>
          <p className="mt-1 text-sm text-slate-600">
            تغییر هم‌زمان قیمت فروش و خرید پایه کالاها (معادل صفحه ویرایش گسترده قیمت در Flutter)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={buildBusinessPath(businessId, "products")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            بازگشت به کالاها
          </Link>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || changedItems.length === 0}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving
              ? "در حال ذخیره..."
              : `ذخیره تغییرات${changedItems.length > 0 ? ` (${changedItems.length})` : ""}`}
          </button>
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
          placeholder="جستجو بر اساس نام یا کد کالا..."
          className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white hover:bg-slate-900"
        >
          جستجو
        </button>
        {appliedSearch ? (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setAppliedSearch("");
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            پاک کردن
          </button>
        ) : null}
        <span className="mr-auto text-xs text-slate-500">مجموع: {total} کالا</span>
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
              <th className="px-4 py-3 text-right font-semibold text-slate-700">نام کالا</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">قیمت فروش پایه</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-700">قیمت خرید پایه</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  در حال بارگذاری...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  کالایی یافت نشد.
                </td>
              </tr>
            ) : (
              rows.map((item) => {
                const salesChanged = (salesEdits[item.id] ?? "") !== (initialSales[item.id] ?? "");
                const purchaseChanged =
                  (purchaseEdits[item.id] ?? "") !== (initialPurchase[item.id] ?? "");
                return (
                  <tr
                    key={item.id}
                    className={salesChanged || purchaseChanged ? "bg-amber-50/60" : ""}
                  >
                    <td className="px-4 py-2.5 text-slate-600">{item.code ?? item.id}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{item.name}</td>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        dir="ltr"
                        value={salesEdits[item.id] ?? ""}
                        onChange={(e) =>
                          setSalesEdits((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        onBlur={(e) => {
                          const formatted = formatNumber(e.target.value);
                          setSalesEdits((prev) => ({ ...prev, [item.id]: formatted }));
                        }}
                        className={`w-44 rounded-lg border px-2.5 py-1.5 text-left text-sm focus:border-blue-500 focus:outline-none ${
                          salesChanged ? "border-amber-400 bg-white" : "border-slate-300"
                        }`}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        dir="ltr"
                        value={purchaseEdits[item.id] ?? ""}
                        onChange={(e) =>
                          setPurchaseEdits((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        onBlur={(e) => {
                          const formatted = formatNumber(e.target.value);
                          setPurchaseEdits((prev) => ({ ...prev, [item.id]: formatted }));
                        }}
                        className={`w-44 rounded-lg border px-2.5 py-1.5 text-left text-sm focus:border-blue-500 focus:outline-none ${
                          purchaseChanged ? "border-amber-400 bg-white" : "border-slate-300"
                        }`}
                      />
                    </td>
                  </tr>
                );
              })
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
