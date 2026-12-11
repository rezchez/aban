"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Package, Trash2, Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { productsApi } from "@/lib/api/products";
import { buildBusinessPath } from "@/lib/business-route";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { ProductRecord } from "@/types/product";

export default function BusinessProductsPage() {
  const { businessId, canAddSection } = useBusiness();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadProducts = useCallback(
    async (q?: string) => {
      setLoading(true);
      setError(null);
      try {
        const list = await productsApi.searchProducts(businessId, { search: q });
        setProducts(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : "خطا در دریافت لیست کالاها");
      } finally {
        setLoading(false);
      }
    },
    [businessId]
  );

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  async function handleDelete(id: number) {
    setDeletingId(id);
    setError(null);
    try {
      await productsApi.deleteProduct(businessId, id);
      await loadProducts(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف کالا");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <DashboardShell
      pageTitle="کالاها و خدمات"
      onRefresh={() => void loadProducts(search)}
      isLoading={loading}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            مدیریت کالاها، خدمات، قیمت فروش و موجودی انبار
          </p>
          {canAddSection("products") && (
            <Link
              href={buildBusinessPath(businessId, "products/new")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              کالا / خدمت جدید
            </Link>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4 text-primary" />
              فهرست کالاها و خدمات ({formatNumber(products.length)})
            </CardTitle>
            <div className="relative w-full sm:w-72">
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="جستجو نام یا کد کالا..."
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  void loadProducts(val);
                }}
                className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : products.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                هیچ کالا یا خدمتی یافت نشد.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="py-3 font-medium">کد</th>
                      <th className="py-3 font-medium">نام کالا / خدمت</th>
                      <th className="py-3 font-medium">واحد</th>
                      <th className="py-3 font-medium">قیمت فروش</th>
                      <th className="py-3 font-medium">موجودی</th>
                      <th className="py-3 font-medium text-left">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {products.map((p) => (
                      <tr key={p.id} className="hover:bg-secondary/40">
                        <td className="py-3 font-mono text-xs text-muted-foreground">
                          {p.code || "—"}
                        </td>
                        <td className="py-3 font-medium">
                          {p.name}
                          {p.is_service && (
                            <span className="mr-2 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-600">
                              خدمت
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-xs text-muted-foreground">
                          {p.unit || "عدد"}
                        </td>
                        <td className="py-3 font-semibold">
                          {formatCurrency(p.price_sell || 0)} ریال
                        </td>
                        <td className="py-3">
                          {p.is_service ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                              {formatNumber(p.stock || 0)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-left">
                          <button
                            type="button"
                            disabled={deletingId === p.id}
                            onClick={() => void handleDelete(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
                          >
                            {deletingId === p.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            حذف
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
