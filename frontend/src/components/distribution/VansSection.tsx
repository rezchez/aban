"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  distributionApi,
  type DistributionVan,
  type VanStock,
} from "@/lib/api/distribution";
import { inp, btnP, errMsg, Banner } from "./shared";

export function VansSection({ businessId }: { businessId: number }) {
  const [vans, setVans] = useState<DistributionVan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");
  const [stock, setStock] = useState<VanStock | null>(null);
  const [stockLoading, setStockLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setVans(await distributionApi.listVans(businessId));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت ون‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addVan(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await distributionApi.createVan(businessId, {
        code: code.trim(),
        name: name.trim(),
        plate_number: plate.trim() || undefined,
      });
      setCode("");
      setName("");
      setPlate("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت ون"));
    } finally {
      setBusy(false);
    }
  }

  async function toggleVan(v: DistributionVan) {
    setBusy(true);
    try {
      await distributionApi.updateVan(businessId, v.id, { is_active: !v.is_active });
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تغییر وضعیت ون"));
    } finally {
      setBusy(false);
    }
  }

  async function viewStock(v: DistributionVan) {
    setStockLoading(true);
    setError(null);
    setStock(null);
    try {
      setStock(await distributionApi.getVanStock(businessId, v.id));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت موجودی ون"));
    } finally {
      setStockLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Banner type="error" text={error} />}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">ون‌های توزیع ({formatNumber(vans.length)})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={addVan} className="grid grid-cols-12 gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="کد"
              className={`${inp} col-span-3 font-mono`}
            />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="نام ون"
              className={`${inp} col-span-4`}
            />
            <input
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="شماره پلاک"
              className={`${inp} col-span-3`}
            />
            <button type="submit" disabled={busy} className={`${btnP} col-span-2`}>
              <Plus className="h-3.5 w-3.5" />
              ثبت
            </button>
          </form>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : vans.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">ونی ثبت نشده است.</p>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-xs">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="px-2 py-2 font-medium">کد</th>
                    <th className="px-2 py-2 font-medium">نام</th>
                    <th className="px-2 py-2 font-medium">پلاک</th>
                    <th className="px-2 py-2 font-medium">راننده</th>
                    <th className="px-2 py-2 font-medium">وضعیت</th>
                    <th className="px-2 py-2 font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {vans.map((v) => (
                    <tr key={v.id}>
                      <td className="px-2 py-2 font-mono">{v.code}</td>
                      <td className="px-2 py-2">{v.name}</td>
                      <td className="px-2 py-2 font-mono">{v.plate_number || "—"}</td>
                      <td className="px-2 py-2">{v.user_name || "—"}</td>
                      <td className="px-2 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] ${
                            v.is_active
                              ? "bg-emerald-500/15 text-emerald-700"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {v.is_active ? "فعال" : "غیرفعال"}
                        </span>
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void viewStock(v)}
                            className="rounded-lg border px-2 py-1 text-[11px] hover:bg-secondary"
                          >
                            موجودی
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleVan(v)}
                            className="rounded-lg border px-2 py-1 text-[11px] hover:bg-secondary"
                          >
                            {v.is_active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {(stockLoading || stock) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              موجودی ون {stock?.plate_number ? `(${stock.plate_number})` : ""}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stockLoading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : stock && stock.items.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">موجودی خالی است.</p>
            ) : stock ? (
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full text-right text-xs">
                  <thead className="border-b text-muted-foreground">
                    <tr>
                      <th className="px-2 py-2 font-medium">کالا</th>
                      <th className="px-2 py-2 font-medium">کد</th>
                      <th className="px-2 py-2 font-medium">تعداد</th>
                      <th className="px-2 py-2 font-medium">قیمت واحد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {stock.items.map((it) => (
                      <tr key={it.product_id}>
                        <td className="px-2 py-2">{it.product_name}</td>
                        <td className="px-2 py-2 font-mono">{it.code || "—"}</td>
                        <td className="px-2 py-2 font-mono">{formatNumber(it.quantity)}</td>
                        <td className="px-2 py-2 font-mono">{formatCurrency(it.unit_price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
