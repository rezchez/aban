"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Loader2,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  crmApi,
  type CrmEmployeePerformanceRow,
  type CrmLeadFunnelRow,
  type CrmLeadSourceRow,
  type CrmPipelineReportRow,
  type CrmProcessDefinition,
  type CrmReasonReportRow,
  type CrmSalesTrendRow,
  type CrmWeightedForecast,
} from "@/lib/api/crm";
import { formatCurrency, formatNumber } from "@/lib/utils";

function BarRow({
  label,
  value,
  max,
  valueText,
  color = "bg-primary",
}: {
  label: string;
  value: number;
  max: number;
  valueText: string;
  color?: string;
}) {
  const pct = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-[11px] text-muted-foreground">{valueText}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function CrmReportsPage() {
  const businessId = useRequiredBusinessId();

  const [pipelineDefs, setPipelineDefs] = useState<CrmProcessDefinition[]>([]);
  const [funnelDefs, setFunnelDefs] = useState<CrmProcessDefinition[]>([]);

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [funnelProcessId, setFunnelProcessId] = useState("");
  const [pipelineProcessId, setPipelineProcessId] = useState("");
  const [trendPeriod, setTrendPeriod] = useState("month");
  const [trendMonths, setTrendMonths] = useState("6");

  const [pipeline, setPipeline] = useState<CrmPipelineReportRow[]>([]);
  const [funnel, setFunnel] = useState<CrmLeadFunnelRow[]>([]);
  const [sources, setSources] = useState<CrmLeadSourceRow[]>([]);
  const [forecast, setForecast] = useState<CrmWeightedForecast | null>(null);
  const [employees, setEmployees] = useState<CrmEmployeePerformanceRow[]>([]);
  const [trend, setTrend] = useState<CrmSalesTrendRow[]>([]);
  const [wonReasons, setWonReasons] = useState<CrmReasonReportRow[]>([]);
  const [lostReasons, setLostReasons] = useState<CrmReasonReportRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDefs = useCallback(async () => {
    if (businessId == null) return;
    try {
      const [p, f] = await Promise.all([
        crmApi.listProcessDefinitions(businessId, { process_type: "sales_pipeline" }),
        crmApi.listProcessDefinitions(businessId, { process_type: "lead_funnel" }),
      ]);
      setPipelineDefs(p);
      setFunnelDefs(f);
    } catch {
      // ignore
    }
  }, [businessId]);

  const loadReports = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const [
        pipelineRes,
        funnelRes,
        sourcesRes,
        forecastRes,
        employeesRes,
        trendRes,
        wonRes,
        lostRes,
      ] = await Promise.all([
        crmApi.getPipelineReport(businessId, {
          process_definition_id: pipelineProcessId ? Number(pipelineProcessId) : undefined,
          from_date: fromDate || undefined,
          to_date: toDate || undefined,
        }),
        crmApi.getLeadFunnelReport(businessId, {
          process_definition_id: funnelProcessId ? Number(funnelProcessId) : undefined,
          from_date: fromDate || undefined,
          to_date: toDate || undefined,
        }),
        crmApi.getLeadSourcesReport(businessId),
        crmApi.getWeightedForecast(
          businessId,
          pipelineProcessId ? Number(pipelineProcessId) : undefined
        ),
        crmApi.getEmployeePerformance(businessId),
        crmApi.getSalesTrend(businessId, {
          period: trendPeriod,
          months: Number(trendMonths || 6),
        }),
        crmApi.getWonReasonsReport(businessId),
        crmApi.getLostReasonsReport(businessId),
      ]);
      setPipeline(pipelineRes);
      setFunnel(funnelRes);
      setSources(sourcesRes);
      setForecast(forecastRes);
      setEmployees(employeesRes);
      setTrend(trendRes);
      setWonReasons(wonRes);
      setLostReasons(lostRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت گزارشات CRM");
    } finally {
      setLoading(false);
    }
  }, [
    businessId,
    pipelineProcessId,
    funnelProcessId,
    fromDate,
    toDate,
    trendPeriod,
    trendMonths,
  ]);

  useEffect(() => {
    void loadDefs();
  }, [loadDefs]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  if (businessId == null) return null;

  const maxFunnel = Math.max(1, ...funnel.map((f) => f.lead_count));
  const maxPipeline = Math.max(1, ...pipeline.map((p) => p.deal_count));
  const maxSource = Math.max(1, ...sources.map((s) => s.count));
  const maxTrend = Math.max(1, ...trend.map((t) => t.amount));

  return (
    <DashboardShell
      pageTitle="گزارشات CRM"
      onRefresh={() => void loadReports()}
      isLoading={loading}
    >
      <div className="space-y-6">
        <Card>
          <CardContent className="pt-5">
            <div className="flex flex-wrap items-end gap-3 text-xs">
              <div>
                <label className="mb-1 block text-muted-foreground">از تاریخ</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="rounded-lg border bg-background px-2 py-1.5 font-mono text-xs outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-muted-foreground">تا تاریخ</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-lg border bg-background px-2 py-1.5 font-mono text-xs outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-muted-foreground">قیف سرنخ</label>
                <select
                  value={funnelProcessId}
                  onChange={(e) => setFunnelProcessId(e.target.value)}
                  className="rounded-lg border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                >
                  <option value="">همه</option>
                  {funnelDefs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-muted-foreground">پایپلاین فروش</label>
                <select
                  value={pipelineProcessId}
                  onChange={(e) => setPipelineProcessId(e.target.value)}
                  className="rounded-lg border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                >
                  <option value="">همه</option>
                  {pipelineDefs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-muted-foreground">دوره روند فروش</label>
                <select
                  value={trendPeriod}
                  onChange={(e) => setTrendPeriod(e.target.value)}
                  className="rounded-lg border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                >
                  <option value="month">ماهانه</option>
                  <option value="week">هفتگی</option>
                  <option value="day">روزانه</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-muted-foreground">ماه‌های گذشته</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={trendMonths}
                  onChange={(e) => setTrendMonths(e.target.value)}
                  className="w-20 rounded-lg border bg-background px-2 py-1.5 font-mono text-xs outline-none focus:border-primary"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadReports()}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 hover:bg-secondary"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                به‌روزرسانی
              </button>
            </div>
          </CardContent>
        </Card>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Forecast summary */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground">پیش‌بینی درآمد موزون</p>
              <p className="mt-1 text-xl font-bold">
                {formatCurrency(forecast?.weighted_total ?? 0)}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                مجموع مبلغ فرصت‌های باز × احتمال موفقیت
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground">مبلغ کل فرصت‌های باز</p>
              <p className="mt-1 text-xl font-bold">
                {formatCurrency(forecast?.total_amount ?? 0)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground">تعداد فرصت‌های باز</p>
              <p className="mt-1 text-xl font-bold">
                {formatNumber(forecast?.deal_count ?? 0)}
              </p>
            </CardContent>
          </Card>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Lead funnel */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">قیف سرنخ</CardTitle>
                </CardHeader>
                <CardContent>
                  {funnel.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      داده‌ای برای نمایش وجود ندارد.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {funnel.map((f) => (
                        <BarRow
                          key={f.stage_id}
                          label={f.stage_name}
                          value={f.lead_count}
                          max={maxFunnel}
                          valueText={`${formatNumber(f.lead_count)} سرنخ`}
                          color="bg-sky-500"
                        />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Pipeline */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">پایپلاین فروش</CardTitle>
                </CardHeader>
                <CardContent>
                  {pipeline.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      داده‌ای برای نمایش وجود ندارد.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {pipeline.map((p) => (
                        <BarRow
                          key={p.stage_id}
                          label={p.stage_name}
                          value={p.deal_count}
                          max={maxPipeline}
                          valueText={`${formatNumber(p.deal_count)} فرصت • ${formatCurrency(
                            p.total_amount
                          )}`}
                          color="bg-indigo-500"
                        />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Lead sources */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">منابع سرنخ</CardTitle>
                </CardHeader>
                <CardContent>
                  {sources.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      داده‌ای برای نمایش وجود ندارد.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {sources.map((s) => (
                        <BarRow
                          key={s.source_code}
                          label={s.source_code}
                          value={s.count}
                          max={maxSource}
                          valueText={`${formatNumber(s.count)} سرنخ`}
                          color="bg-emerald-500"
                        />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Sales trend */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    روند فروش
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {trend.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      داده‌ای برای نمایش وجود ندارد.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {trend.map((t) => (
                        <BarRow
                          key={t.period}
                          label={t.period}
                          value={t.amount}
                          max={maxTrend}
                          valueText={`${formatNumber(t.count)} معامله • ${formatCurrency(
                            t.amount
                          )}`}
                          color="bg-amber-500"
                        />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Won reasons */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">دلایل برد</CardTitle>
                </CardHeader>
                <CardContent>
                  {wonReasons.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      معامله برده‌ای با دلیل ثبت نشده است.
                    </div>
                  ) : (
                    <div className="overflow-x-auto overscroll-x-contain">
                      <table className="w-full text-right text-xs">
                        <thead className="border-b bg-secondary/50 text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 font-medium">دلیل</th>
                            <th className="px-3 py-2 font-medium">تعداد</th>
                            <th className="px-3 py-2 font-medium">مبلغ کل</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {wonReasons.map((r) => (
                            <tr key={r.reason_code}>
                              <td className="px-3 py-2">{r.reason_name}</td>
                              <td className="px-3 py-2 font-mono">
                                {formatNumber(r.count)}
                              </td>
                              <td className="px-3 py-2 font-mono">
                                {formatCurrency(r.total_amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Lost reasons */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">دلایل باخت</CardTitle>
                </CardHeader>
                <CardContent>
                  {lostReasons.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      معامله باخته‌ای با دلیل ثبت نشده است.
                    </div>
                  ) : (
                    <div className="overflow-x-auto overscroll-x-contain">
                      <table className="w-full text-right text-xs">
                        <thead className="border-b bg-secondary/50 text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 font-medium">دلیل</th>
                            <th className="px-3 py-2 font-medium">تعداد</th>
                            <th className="px-3 py-2 font-medium">مبلغ کل</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {lostReasons.map((r) => (
                            <tr key={r.reason_code}>
                              <td className="px-3 py-2">{r.reason_name}</td>
                              <td className="px-3 py-2 font-mono">
                                {formatNumber(r.count)}
                              </td>
                              <td className="px-3 py-2 font-mono">
                                {formatCurrency(r.total_amount)}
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

            {/* Employee performance */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-primary" />
                  عملکرد کارمندان
                </CardTitle>
              </CardHeader>
              <CardContent>
                {employees.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    داده‌ای برای نمایش وجود ندارد.
                  </div>
                ) : (
                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full min-w-[720px] text-right text-xs">
                      <thead className="border-b bg-secondary/50 text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 font-medium">کارمند</th>
                          <th className="px-3 py-2 font-medium">سرنخ‌ها</th>
                          <th className="px-3 py-2 font-medium">تبدیل‌شده</th>
                          <th className="px-3 py-2 font-medium">نرخ تبدیل</th>
                          <th className="px-3 py-2 font-medium">فرصت‌ها</th>
                          <th className="px-3 py-2 font-medium">بسته‌شده</th>
                          <th className="px-3 py-2 font-medium">مبلغ کل</th>
                          <th className="px-3 py-2 font-medium">فعالیت‌ها</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {employees.map((e) => (
                          <tr key={e.user_id} className="hover:bg-secondary/30">
                            <td className="px-3 py-2 font-medium">{e.user_name}</td>
                            <td className="px-3 py-2 font-mono">
                              {formatNumber(e.leads_count)}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {formatNumber(e.converted_leads)}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {formatNumber(e.conversion_rate)}٪
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {formatNumber(e.deals_count)}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {formatNumber(e.closed_deals)}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {formatCurrency(e.total_amount)}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {formatNumber(e.activities_count)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
