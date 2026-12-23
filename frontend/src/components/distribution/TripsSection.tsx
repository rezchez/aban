"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Play, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  distributionApi,
  type DeliveryTrip,
} from "@/lib/api/distribution";
import { inp, btnP, todayIso, errMsg, Banner } from "./shared";

export function TripsSection({ businessId }: { businessId: number }) {
  const [trips, setTrips] = useState<DeliveryTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tripDate, setTripDate] = useState(todayIso());
  const [filterDate, setFilterDate] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTrips(await distributionApi.listDeliveryTrips(businessId, filterDate || undefined));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت سفرهای تحویل"));
    } finally {
      setLoading(false);
    }
  }, [businessId, filterDate]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addTrip(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await distributionApi.createDeliveryTrip(businessId, {
        trip_date: tripDate || undefined,
        notes: notes.trim() || undefined,
      });
      setNotes("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت سفر"));
    } finally {
      setBusy(false);
    }
  }

  async function startTrip(id: number) {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.startDeliveryTrip(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در شروع سفر"));
    } finally {
      setBusy(false);
    }
  }

  async function completeStop(stopId: number, status: "delivered" | "failed") {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.completeDeliveryStop(businessId, stopId, { status });
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تکمیل توقف"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">سفرهای تحویل ({formatNumber(trips.length)})</CardTitle>
        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none"
        />
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        <form onSubmit={addTrip} className="grid grid-cols-12 items-center gap-2">
          <input
            type="date"
            value={tripDate}
            onChange={(e) => setTripDate(e.target.value)}
            className={`${inp} col-span-3 font-mono`}
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="توضیحات سفر"
            className={`${inp} col-span-6`}
          />
          <button type="submit" disabled={busy} className={`${btnP} col-span-3`}>
            <Plus className="h-3.5 w-3.5" />
            ثبت سفر
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : trips.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">سفری ثبت نشده است.</p>
        ) : (
          <div className="space-y-3">
            {trips.map((t) => (
              <div key={t.id} className="rounded-xl border p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold">#{t.id}</span>
                    <span className="font-mono">{t.trip_date}</span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">
                      {t.status}
                    </span>
                    {t.driver_name && <span className="text-muted-foreground">{t.driver_name}</span>}
                    <span className="text-muted-foreground">
                      توقف‌ها: {formatNumber((t.stops ?? []).length)}
                    </span>
                  </div>
                  {(t.status === "draft" || t.status === "in_progress") && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void startTrip(t.id)}
                      className={btnP}
                    >
                      <Play className="h-3.5 w-3.5" />
                      شروع سفر
                    </button>
                  )}
                </div>
                {t.notes && <p className="mt-1 text-muted-foreground">{t.notes}</p>}
                {(t.stops ?? []).length > 0 && (
                  <div className="mt-2 overflow-x-auto overscroll-x-contain">
                    <table className="w-full text-right text-[11px]">
                      <thead className="border-b text-muted-foreground">
                        <tr>
                          <th className="px-2 py-1 font-medium">شخص</th>
                          <th className="px-2 py-1 font-medium">وضعیت</th>
                          <th className="px-2 py-1 font-medium">مبلغ</th>
                          <th className="px-2 py-1 font-medium">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(t.stops ?? []).map((s) => (
                          <tr key={s.id}>
                            <td className="px-2 py-1">{s.person_name || `#${s.person_id}`}</td>
                            <td className="px-2 py-1">{s.status}</td>
                            <td className="px-2 py-1 font-mono">
                              {s.net_total != null ? formatCurrency(s.net_total) : "—"}
                            </td>
                            <td className="px-2 py-1">
                              {s.status === "pending" && (
                                <div className="flex gap-1">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void completeStop(s.id, "delivered")}
                                    className="rounded-lg border border-emerald-300 px-2 py-0.5 text-[10px] text-emerald-700 hover:bg-emerald-500/10"
                                  >
                                    تحویل شد
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void completeStop(s.id, "failed")}
                                    className="rounded-lg border border-rose-300 px-2 py-0.5 text-[10px] text-rose-700 hover:bg-rose-500/10"
                                  >
                                    ناموفق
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
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
