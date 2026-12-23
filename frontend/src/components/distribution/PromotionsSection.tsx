"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/utils";
import {
  distributionApi,
  type Promotion,
} from "@/lib/api/distribution";
import { inp, btnP, todayIso, errMsg, Banner } from "./shared";

export function PromotionsSection({ businessId }: { businessId: number }) {
  const [items, setItems] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [includeInactive, setIncludeInactive] = useState(true);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [mechanic, setMechanic] = useState<"percent_off" | "amount_off" | "bxgy" | "foc">("percent_off");
  const [value, setValue] = useState("10");
  const [validFrom, setValidFrom] = useState(todayIso());
  const [validTo, setValidTo] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await distributionApi.listPromotions(businessId, includeInactive));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت تخفیف‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId, includeInactive]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addPromo(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setError("کد و نام تخفیف الزامی است");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const config: Record<string, unknown> =
        mechanic === "percent_off"
          ? { percent: Number(value) || 0 }
          : mechanic === "amount_off"
            ? { amount: Number(value) || 0 }
            : {};
      await distributionApi.createPromotion(businessId, {
        code: code.trim(),
        name: name.trim(),
        mechanic,
        config,
        valid_from: validFrom,
        valid_to: validTo || undefined,
      });
      setCode("");
      setName("");
      setValidTo("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت تخفیف"));
    } finally {
      setBusy(false);
    }
  }

  async function removePromo(id: number) {
    if (!window.confirm("این تخفیف حذف شود؟")) return;
    setBusy(true);
    try {
      await distributionApi.deletePromotion(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در حذف تخفیف"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">تخفیف‌های فروش ({formatNumber(items.length)})</CardTitle>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
          />
          نمایش غیرفعال‌ها
        </label>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        <form onSubmit={addPromo} className="grid grid-cols-12 gap-2 rounded-xl border p-3">
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="کد" className={`${inp} col-span-2 font-mono`} />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام" className={`${inp} col-span-4`} />
          <select
            value={mechanic}
            onChange={(e) => setMechanic(e.target.value as typeof mechanic)}
            className={`${inp} col-span-2`}
          >
            <option value="percent_off">درصدی</option>
            <option value="amount_off">مبلغ ثابت</option>
            <option value="bxgy">خرید X دریافت Y</option>
            <option value="foc">رایگان</option>
          </select>
          <input
            type="number"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="مقدار"
            className={`${inp} col-span-2 font-mono`}
          />
          <input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className={`${inp} col-span-1 font-mono`} />
          <input type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} className={`${inp} col-span-1 font-mono`} />
          <button type="submit" disabled={busy} className={`${btnP} col-span-12`}>
            <Plus className="h-3.5 w-3.5" />
            ثبت تخفیف
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">تخفیفی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">کد</th>
                  <th className="px-2 py-2 font-medium">نام</th>
                  <th className="px-2 py-2 font-medium">مکانیزم</th>
                  <th className="px-2 py-2 font-medium">اعتبار</th>
                  <th className="px-2 py-2 font-medium">وضعیت</th>
                  <th className="px-2 py-2 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((p) => (
                  <tr key={p.id}>
                    <td className="px-2 py-2 font-mono">{p.code}</td>
                    <td className="px-2 py-2">{p.name}</td>
                    <td className="px-2 py-2">{p.mechanic}</td>
                    <td className="px-2 py-2 font-mono">
                      {p.valid_from} → {p.valid_to || "∞"}
                    </td>
                    <td className="px-2 py-2">{p.is_active ? "فعال" : "غیرفعال"}</td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void removePromo(p.id)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
  );
}
