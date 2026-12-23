"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  distributionApi,
  type SalesTarget,
} from "@/lib/api/distribution";
import { inp, btnP, todayIso, errMsg, Banner } from "./shared";

export function TargetsSection({ businessId }: { businessId: number }) {
  const [items, setItems] = useState<SalesTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [userId, setUserId] = useState("");
  const [periodType, setPeriodType] = useState<"day" | "month">("month");
  const [periodStart, setPeriodStart] = useState(todayIso());
  const [amount, setAmount] = useState("");
  const [metric, setMetric] = useState<"amount" | "visits" | "sku_qty" | "coverage_pct">("amount");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await distributionApi.listTargets(businessId));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت اهداف فروش"));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addTarget(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || Number(amount) <= 0) {
      setError("شناسه کاربر و مبلغ هدف الزامی است");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await distributionApi.upsertTarget(businessId, {
        user_id: Number(userId),
        period_type: periodType,
        period_start: periodStart,
        target_amount: Number(amount),
        metric,
        notes: notes.trim() || undefined,
      });
      setUserId("");
      setAmount("");
      setNotes("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت هدف فروش"));
    } finally {
      setBusy(false);
    }
  }

  async function removeTarget(id: number) {
    if (!window.confirm("این هدف حذف شود؟")) return;
    setBusy(true);
    try {
      await distributionApi.deleteTarget(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در حذف هدف"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">اهداف فروش ({formatNumber(items.length)})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        <form onSubmit={addTarget} className="grid grid-cols-12 gap-2 rounded-xl border p-3">
          <input
            type="number"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="شناسه کاربر ویزیتور"
            className={`${inp} col-span-2 font-mono`}
          />
          <select
            value={periodType}
            onChange={(e) => setPeriodType(e.target.value as "day" | "month")}
            className={`${inp} col-span-2`}
          >
            <option value="month">ماهانه</option>
            <option value="day">روزانه</option>
          </select>
          <input
            type="date"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
            className={`${inp} col-span-2 font-mono`}
          />
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="مبلغ هدف"
            className={`${inp} col-span-2 font-mono`}
          />
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as typeof metric)}
            className={`${inp} col-span-2`}
          >
            <option value="amount">مبلغ</option>
            <option value="visits">تعداد ویزیت</option>
            <option value="sku_qty">تعداد کالا</option>
            <option value="coverage_pct">درصد پوشش</option>
          </select>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="توضیحات"
            className={`${inp} col-span-2`}
          />
          <button type="submit" disabled={busy} className={`${btnP} col-span-12`}>
            <Plus className="h-3.5 w-3.5" />
            ثبت هدف
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">هدفی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">ویزیتور</th>
                  <th className="px-2 py-2 font-medium">دوره</th>
                  <th className="px-2 py-2 font-medium">شاخص</th>
                  <th className="px-2 py-2 font-medium">هدف</th>
                  <th className="px-2 py-2 font-medium">تحقق</th>
                  <th className="px-2 py-2 font-medium">درصد</th>
                  <th className="px-2 py-2 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((t) => (
                  <tr key={t.id}>
                    <td className="px-2 py-2">{t.user_name || `#${t.user_id}`}</td>
                    <td className="px-2 py-2 font-mono">
                      {t.period_type === "month" ? "ماهانه" : "روزانه"} — {t.period_start}
                    </td>
                    <td className="px-2 py-2">{t.metric}</td>
                    <td className="px-2 py-2 font-mono">{formatCurrency(t.target_amount)}</td>
                    <td className="px-2 py-2 font-mono">
                      {t.actual_amount != null ? formatCurrency(t.actual_amount) : "—"}
                    </td>
                    <td className="px-2 py-2 font-mono">
                      {t.achievement_percent != null ? `${formatNumber(t.achievement_percent)}%` : "—"}
                    </td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void removeTarget(t.id)}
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
