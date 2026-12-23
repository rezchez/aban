"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/utils";
import { personsApi } from "@/lib/api/persons";
import { productsApi } from "@/lib/api/products";
import type { PersonRecord } from "@/types/person";
import type { ProductRecord } from "@/types/product";
import {
  distributionApi,
  type ReturnRequest,
} from "@/lib/api/distribution";
import { inp, btnP, errMsg, personLabel, fmt, Banner } from "./shared";

export function ReturnsSection({ businessId }: { businessId: number }) {
  const [items, setItems] = useState<ReturnRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [personId, setPersonId] = useState("");
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("1");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await distributionApi.listReturnRequests(businessId, statusFilter || undefined));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت مرجوعی‌ها"));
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

  async function createReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!personId || !productId || Number(qty) <= 0) {
      setError("شخص، کالا و تعداد معتبر الزامی است");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await distributionApi.createReturnRequest(businessId, {
        person_id: Number(personId),
        lines: [
          {
            product_id: Number(productId),
            quantity: Number(qty),
            reason: reason.trim() || undefined,
          },
        ],
      });
      setPersonId("");
      setProductId("");
      setQty("1");
      setReason("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت درخواست مرجوعی"));
    } finally {
      setBusy(false);
    }
  }

  async function resolve(id: number, status: "approved" | "rejected") {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.resolveReturnRequest(businessId, id, { status });
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در بررسی مرجوعی"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">درخواست‌های مرجوعی ({formatNumber(items.length)})</CardTitle>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border bg-background px-3 py-2 text-xs outline-none"
        >
          <option value="">همه</option>
          <option value="pending">در انتظار</option>
          <option value="approved">تأییدشده</option>
          <option value="rejected">ردشده</option>
        </select>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        <form onSubmit={createReturn} className="grid grid-cols-12 gap-2 rounded-xl border p-3">
          <select value={personId} onChange={(e) => setPersonId(e.target.value)} className={`${inp} col-span-4`}>
            <option value="">شخص...</option>
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {personLabel(p)}
              </option>
            ))}
          </select>
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className={`${inp} col-span-4`}>
            <option value="">کالا...</option>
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
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="تعداد"
            className={`${inp} col-span-2 font-mono`}
          />
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="دلیل"
            className={`${inp} col-span-2`}
          />
          <button type="submit" disabled={busy} className={`${btnP} col-span-12`}>
            <Plus className="h-3.5 w-3.5" />
            ثبت درخواست مرجوعی
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">درخواستی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">شخص</th>
                  <th className="px-2 py-2 font-medium">وضعیت</th>
                  <th className="px-2 py-2 font-medium">اقلام</th>
                  <th className="px-2 py-2 font-medium">ثبت‌کننده</th>
                  <th className="px-2 py-2 font-medium">تاریخ</th>
                  <th className="px-2 py-2 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="px-2 py-2">{r.person_name || `#${r.person_id}`}</td>
                    <td className="px-2 py-2">
                      {r.status === "pending"
                        ? "در انتظار"
                        : r.status === "approved"
                          ? "تأییدشده"
                          : "ردشده"}
                    </td>
                    <td className="px-2 py-2">{formatNumber((r.lines ?? []).length)}</td>
                    <td className="px-2 py-2">{r.created_by_user_name || "—"}</td>
                    <td className="px-2 py-2 font-mono">{fmt(r.created_at)}</td>
                    <td className="px-2 py-2">
                      {r.status === "pending" && (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void resolve(r.id, "approved")}
                            className="rounded-lg border border-emerald-300 px-2 py-1 text-[11px] text-emerald-700 hover:bg-emerald-500/10"
                          >
                            تأیید
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void resolve(r.id, "rejected")}
                            className="rounded-lg border border-rose-300 px-2 py-1 text-[11px] text-rose-700 hover:bg-rose-500/10"
                          >
                            رد
                          </button>
                        </div>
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
