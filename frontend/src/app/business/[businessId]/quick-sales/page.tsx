"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId } from "@/lib/business-route";
import { apiRequest } from "@/lib/api/client";

interface ProductItem {
  id: number;
  name: string;
  code?: string;
  sell_price?: number;
  price?: number;
}

interface CartItem {
  product: ProductItem;
  qty: number;
}

export default function QuickSalesPage() {
  const businessId = useRequiredBusinessId();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProducts = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ items?: ProductItem[] } | ProductItem[]>(
        `/api/v1/products/business/${businessId}/search`,
        { method: "POST", body: JSON.stringify({ take: 50, skip: 0 }) }
      );
      setProducts(Array.isArray(res) ? res : res.items ?? []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const addToCart = (product: ProductItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) => (c.product.id === product.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  };

  const total = cart.reduce(
    (sum, item) => sum + (item.product.sell_price ?? item.product.price ?? 0) * item.qty,
    0
  );

  const filtered = products.filter((p) =>
    !search.trim() ? true : p.name?.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <DashboardShell title="فروش سریع (صندوق)">
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی کالا یا بارکد..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-4 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
              در حال بارگذاری کالاها...
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {filtered.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  className="flex flex-col items-start justify-between rounded-xl border border-slate-200 bg-white p-4 text-right transition hover:border-indigo-300 hover:shadow-sm"
                >
                  <div className="font-semibold text-slate-800">{p.name}</div>
                  <div className="mt-2 flex w-full items-center justify-between text-xs">
                    <span className="font-mono font-bold text-indigo-600">
                      {(p.sell_price ?? p.price ?? 0).toLocaleString("fa-IR")} ریال
                    </span>
                    <Plus className="h-4 w-4 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShoppingCart className="h-5 w-5 text-indigo-600" />
            <h3 className="font-bold text-slate-800">سبد فروش</h3>
          </div>
          <div className="flex-1 space-y-2">
            {cart.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">سبد خالی است.</div>
            ) : (
              cart.map((item) => (
                <div key={item.product.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{item.product.name}</div>
                    <div className="text-slate-500">تعداد: {item.qty.toLocaleString("fa-IR")}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.product.id)}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="mt-4 border-t border-slate-200 pt-4">
            <div className="mb-3 flex items-center justify-between text-sm font-bold">
              <span>جمع کل:</span>
              <span className="font-mono text-indigo-700">{total.toLocaleString("fa-IR")} ریال</span>
            </div>
            <button
              type="button"
              disabled={cart.length === 0}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              ثبت فروش
            </button>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
