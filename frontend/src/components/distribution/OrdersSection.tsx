"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { personsApi } from "@/lib/api/persons";
import { productsApi } from "@/lib/api/products";
import type { PersonRecord } from "@/types/person";
import type { ProductRecord } from "@/types/product";
import {
  distributionApi,
  type DistributionOrder,
  type OrderStatus,
} from "@/lib/api/distribution";
import { ORDER_STATUS, ORDER_STATUSES, inp, btnP, btnB, errMsg, personLabel, fmt, Banner } from "./shared";

export function OrdersSection({ businessId }: { businessId: number }) {
  const [orders, setOrders] = useState<DistributionOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);

  const [personId, setPersonId] = useState("");
  const [lines, setLines] = useState<{ productId: string; qty: string; price: string }[]>([
    { productId: "", qty: "1", price: "" },
  ]);
  const [notes, setNotes] = useState("");
  const [confirmNow, setConfirmNow] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOrders(await distributionApi.listOrders(businessId, { status: statusFilter || undefined }));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت سفارش‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    personsApi
      .listPersons(businessId, { limit: 100 })
      .then((r) => setPersons(r.items ?? []))
      .catch(() => setPersons([]));
    productsApi
      .searchProducts(businessId, { limit: 100 })
      .then((r) => setProducts(r ?? []))
      .catch(() => setProducts([]));
  }, [businessId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!personId) {
      setError("شخص را انتخاب کنید");
      return;
    }
    const payloadLines = lines
      .filter((l) => l.productId && Number(l.qty) > 0)
      .map((l) => ({
        product_id: Number(l.productId),
        quantity: Number(l.qty),
        ...(l.price.trim() ? { unit_price: Number(l.price) } : {}),
      }));
    if (payloadLines.length === 0) {
      setError("حداقل یک قلم کالا با تعداد معتبر لازم است");
      return;
    }
    setBusy(true);
    try {
      await distributionApi.createOrder(businessId, {
        person_id: Number(personId),
        lines: payloadLines,
        notes: notes.trim() || undefined,
        confirm: confirmNow,
      });
      setShowForm(false);
      setPersonId("");
      setLines([{ productId: "", qty: "1", price: "" }]);
      setNotes("");
      setConfirmNow(false);
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت سفارش"));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm(order: DistributionOrder) {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.confirmOrder(businessId, order.id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تأیید سفارش"));
    } finally {
      setBusy(false);
    }
  }

  async function handleStatus(order: DistributionOrder, status: OrderStatus) {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.setOrderStatus(businessId, order.id, status);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تغییر وضعیت سفارش"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">سفارش‌های ویزیت ({formatNumber(orders.length)})</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
          >
            <option value="">همه وضعیت‌ها</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS[s]}
              </option>
            ))}
          </select>
          <button type="button" className={btnB} onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
            بروزرسانی
          </button>
          <button type="button" className={btnP} onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-3.5 w-3.5" />
            سفارش جدید
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}

        {showForm && (
          <form onSubmit={handleCreate} className="space-y-3 rounded-xl border p-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">شخص *</label>
                <select value={personId} onChange={(e) => setPersonId(e.target.value)} className={inp}>
                  <option value="">انتخاب کنید...</option>
                  {persons.map((p) => (
                    <option key={p.id} value={p.id}>
                      {personLabel(p)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">توضیحات</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inp} />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">اقلام سفارش</span>
                <button
                  type="button"
                  className={btnB}
                  onClick={() =>
                    setLines((prev) => [...prev, { productId: "", qty: "1", price: "" }])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  افزودن قلم
                </button>
              </div>
              {lines.map((ln, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <select
                    value={ln.productId}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, productId: e.target.value } : x))
                      )
                    }
                    className={`${inp} col-span-6`}
                  >
                    <option value="">انتخاب کالا...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={ln.qty}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, qty: e.target.value } : x))
                      )
                    }
                    placeholder="تعداد"
                    className={`${inp} col-span-2 font-mono`}
                  />
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={ln.price}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, price: e.target.value } : x))
                      )
                    }
                    placeholder="قیمت واحد (اختیاری)"
                    className={`${inp} col-span-3 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 rounded-lg p-2 text-rose-600 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={confirmNow}
                onChange={(e) => setConfirmNow(e.target.checked)}
              />
              تأیید فوری سفارش پس از ثبت
            </label>
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className={btnP}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                ثبت سفارش
              </button>
              <button type="button" className={btnB} onClick={() => setShowForm(false)}>
                انصراف
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : orders.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">سفارشی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">شخص</th>
                  <th className="px-2 py-2 font-medium">ویزیتور</th>
                  <th className="px-2 py-2 font-medium">وضعیت</th>
                  <th className="px-2 py-2 font-medium">اقلام</th>
                  <th className="px-2 py-2 font-medium">تخفیف</th>
                  <th className="px-2 py-2 font-medium">مبلغ خالص</th>
                  <th className="px-2 py-2 font-medium">تاریخ</th>
                  <th className="px-2 py-2 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-secondary/40">
                    <td className="px-2 py-2">{o.person_name || `#${o.person_id}`}</td>
                    <td className="px-2 py-2">{o.user_name || `#${o.user_id}`}</td>
                    <td className="px-2 py-2">
                      <select
                        value={o.status}
                        disabled={busy}
                        onChange={(e) => void handleStatus(o, e.target.value as OrderStatus)}
                        className="rounded-lg border bg-background px-2 py-1 text-[11px] outline-none"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {ORDER_STATUS[s]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-2">{formatNumber((o.lines ?? []).length)}</td>
                    <td className="px-2 py-2 font-mono">{formatCurrency(o.discount_total)}</td>
                    <td className="px-2 py-2 font-mono font-semibold">
                      {formatCurrency(o.net_total)}
                    </td>
                    <td className="px-2 py-2 font-mono">{fmt(o.created_at)}</td>
                    <td className="px-2 py-2">
                      {o.status === "draft" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleConfirm(o)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2 py-1 text-[11px] text-emerald-700 hover:bg-emerald-500/10 disabled:opacity-40"
                        >
                          <Check className="h-3.5 w-3.5" />
                          تأیید
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
