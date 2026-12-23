"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  distributionApi,
  type Settlement,
  type SettlementPreview,
} from "@/lib/api/distribution";
import { inp, btnP, btnB, todayIso, errMsg, Banner } from "./shared";

export function SettlementsSection({ businessId }: { businessId: number }) {
  const [items, setItems] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [settlementDate, setSettlementDate] = useState(todayIso());
  const [preview, setPreview] = useState<SettlementPreview | null>(null);
  const [cash, setCash] = useState("");
  const [cheque, setCheque] = useState("");
  const [card, setCard] = useState("");
  const [other, setOther] = useState("");
  const [expenses, setExpenses] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await distributionApi.listSettlements(businessId));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت تسویه‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function loadPreview() {
    setBusy(true);
    setError(null);
    try {
      const p = await distributionApi.previewSettlement(businessId, {
        settlement_date: settlementDate,
      });
      setPreview(p);
      if (p.existing) {
        setCash(String(p.existing.cash_collected ?? ""));
        setCheque(String(p.existing.cheque_collected ?? ""));
        setCard(String(p.existing.card_collected ?? ""));
        setOther(String(p.existing.other_collected ?? ""));
        setExpenses(String(p.existing.expenses ?? ""));
        setNotes(p.existing.notes || "");
      }
    } catch (e) {
      setError(errMsg(e, "خطا در پیش‌نمایش تسویه"));
    } finally {
      setBusy(false);
    }
  }

  async function saveSettlement(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await distributionApi.upsertSettlement(businessId, {
        settlement_date: settlementDate,
        cash_collected: Number(cash) || 0,
        cheque_collected: Number(cheque) || 0,
        card_collected: Number(card) || 0,
        other_collected: Number(other) || 0,
        expenses: Number(expenses) || 0,
      });
      setPreview(null);
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت تسویه"));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(id: number) {
    if (!window.confirm("تأیید تسویه انجام شود؟")) return;
    setBusy(true);
    setError(null);
    try {
      await distributionApi.confirmSettlement(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تأیید تسویه"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Banner type="error" text={error} />}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">تسویه روزانه ({formatNumber(items.length)})</CardTitle>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={settlementDate}
              onChange={(e) => setSettlementDate(e.target.value)}
              className="rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none"
            />
            <button type="button" disabled={busy} onClick={() => void loadPreview()} className={btnP}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              پیش‌نمایش
            </button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {preview && (
            <form onSubmit={saveSettlement} className="space-y-3 rounded-xl border p-3">
              <div className="grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
                <div className="rounded-lg bg-secondary/40 p-2">
                  <p className="text-muted-foreground">فروش مورد انتظار</p>
                  <p className="mt-1 font-mono font-semibold">
                    {formatCurrency(preview.expected_sales)}
                  </p>
                </div>
                <div className="rounded-lg bg-secondary/40 p-2">
                  <p className="text-muted-foreground">تعداد بازدید</p>
                  <p className="mt-1 font-mono font-semibold">
                    {formatNumber(preview.visit_snapshot.length)}
                  </p>
                </div>
                <div className="rounded-lg bg-secondary/40 p-2">
                  <p className="text-muted-foreground">ویزیتور</p>
                  <p className="mt-1 font-semibold">{preview.user_name}</p>
                </div>
                <div className="rounded-lg bg-secondary/40 p-2">
                  <p className="text-muted-foreground">تسویه موجود</p>
                  <p className="mt-1 font-semibold">
                    {preview.existing ? preview.existing.status : "جدید"}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium">نقد</label>
                  <input type="number" value={cash} onChange={(e) => setCash(e.target.value)} className={`${inp} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">چک</label>
                  <input type="number" value={cheque} onChange={(e) => setCheque(e.target.value)} className={`${inp} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">کارت</label>
                  <input type="number" value={card} onChange={(e) => setCard(e.target.value)} className={`${inp} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">سایر</label>
                  <input type="number" value={other} onChange={(e) => setOther(e.target.value)} className={`${inp} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">هزینه‌ها</label>
                  <input type="number" value={expenses} onChange={(e) => setExpenses(e.target.value)} className={`${inp} font-mono`} />
                </div>
              </div>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="توضیحات"
                className={inp}
              />
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className={btnP}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  ثبت / بروزرسانی تسویه
                </button>
                <button type="button" className={btnB} onClick={() => setPreview(null)}>
                  انصراف
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">تسویه‌ای ثبت نشده است.</p>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-xs">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="px-2 py-2 font-medium">تاریخ</th>
                    <th className="px-2 py-2 font-medium">ویزیتور</th>
                    <th className="px-2 py-2 font-medium">وضعیت</th>
                    <th className="px-2 py-2 font-medium">فروش مورد انتظار</th>
                    <th className="px-2 py-2 font-medium">جمع دریافتی</th>
                    <th className="px-2 py-2 font-medium">مغایرت</th>
                    <th className="px-2 py-2 font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((s) => (
                    <tr key={s.id}>
                      <td className="px-2 py-2 font-mono">{s.settlement_date || "—"}</td>
                      <td className="px-2 py-2">{s.user_name || `#${s.user_id}`}</td>
                      <td className="px-2 py-2">{s.status === "confirmed" ? "تأییدشده" : "پیش‌نویس"}</td>
                      <td className="px-2 py-2 font-mono">{formatCurrency(s.expected_sales)}</td>
                      <td className="px-2 py-2 font-mono">{formatCurrency(s.total_collected)}</td>
                      <td className="px-2 py-2 font-mono">{formatCurrency(s.variance)}</td>
                      <td className="px-2 py-2">
                        {s.status !== "confirmed" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void confirm(s.id)}
                            className="rounded-lg border border-emerald-300 px-2 py-1 text-[11px] text-emerald-700 hover:bg-emerald-500/10"
                          >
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
    </div>
  );
}
