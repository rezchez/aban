"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Save, Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { productsApi } from "@/lib/api/products";
import { buildBusinessPath } from "@/lib/business-route";

export default function NewBusinessProductPage() {
  const router = useRouter();
  const { businessId } = useBusiness();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [unit, setUnit] = useState("عدد");
  const [priceBuy, setPriceBuy] = useState("");
  const [priceSell, setPriceSell] = useState("");
  const [isService, setIsService] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("نام کالا / خدمت الزامی است");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await productsApi.createProduct(businessId, {
        name: name.trim(),
        code: code.trim() || undefined,
        unit: unit.trim() || "عدد",
        price_buy: priceBuy ? Number(priceBuy) : undefined,
        price_sell: priceSell ? Number(priceSell) : undefined,
        is_service: isService,
      });
      router.push(buildBusinessPath(businessId, "products"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ثبت کالا");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell pageTitle="ثبت کالا / خدمت جدید">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href={buildBusinessPath(businessId, "products")}
            className="inline-flex items-center gap-1 rounded-xl border bg-card px-3 py-2 text-xs font-medium hover:bg-secondary"
          >
            <ArrowRight className="h-4 w-4" />
            لیست کالاها
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">اطلاعات کالا یا خدمت</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium">
                  نام کالا / خدمت *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="مثال: لپ‌تاپ لنوو ThinkPad"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">کد کالا</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">واحد شمارش</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    قیمت خرید (ریال)
                  </label>
                  <input
                    type="number"
                    dir="ltr"
                    value={priceBuy}
                    onChange={(e) => setPriceBuy(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    قیمت فروش (ریال)
                  </label>
                  <input
                    type="number"
                    dir="ltr"
                    value={priceSell}
                    onChange={(e) => setPriceSell(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={isService}
                  onChange={(e) => setIsService(e.target.checked)}
                />
                این مورد «خدمت» است (بدون موجودی انبار)
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Link
                  href={buildBusinessPath(businessId, "products")}
                  className="rounded-xl border px-4 py-2 text-xs font-medium hover:bg-secondary"
                >
                  انصراف
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  ذخیره کالا
                </button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
