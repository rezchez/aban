"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/utils";
import {
  distributionApi,
  type DistributionVisit,
} from "@/lib/api/distribution";
import { btnB, errMsg, fmt, Banner } from "./shared";

export function VisitsSection({ businessId }: { businessId: number }) {
  const [visits, setVisits] = useState<DistributionVisit[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await distributionApi.listVisits(businessId, {
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        limit: 100,
      });
      setVisits(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت ویزیت‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId, fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">ویزیت‌های میدانی ({formatNumber(total)})</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border bg-background px-2 py-1.5 font-mono text-xs outline-none"
          />
          <span className="text-xs text-muted-foreground">تا</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border bg-background px-2 py-1.5 font-mono text-xs outline-none"
          />
          <button type="button" className={btnB} onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : visits.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">ویزیتی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">شخص</th>
                  <th className="px-2 py-2 font-medium">وضعیت</th>
                  <th className="px-2 py-2 font-medium">نتیجه</th>
                  <th className="px-2 py-2 font-medium">شروع</th>
                  <th className="px-2 py-2 font-medium">پایان</th>
                  <th className="px-2 py-2 font-medium">مدت (ثانیه)</th>
                  <th className="px-2 py-2 font-medium">سند</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visits.map((v) => (
                  <tr key={v.id}>
                    <td className="px-2 py-2">{v.person_name || `#${v.person_id}`}</td>
                    <td className="px-2 py-2">{v.status}</td>
                    <td className="px-2 py-2">{v.outcome || "—"}</td>
                    <td className="px-2 py-2 font-mono">{fmt(v.started_at)}</td>
                    <td className="px-2 py-2 font-mono">{fmt(v.ended_at)}</td>
                    <td className="px-2 py-2 font-mono">
                      {v.time_in_store_seconds != null
                        ? formatNumber(v.time_in_store_seconds)
                        : "—"}
                    </td>
                    <td className="px-2 py-2 font-mono">{v.document_id ?? "—"}</td>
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
