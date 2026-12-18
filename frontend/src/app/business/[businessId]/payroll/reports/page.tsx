"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, FileSpreadsheet, RefreshCw } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { DataTable } from "@/components/common/DataTable";
import { Button } from "@/components/ui/button";
import { getPayrollReport } from "@/lib/api/payroll";
import { ApiError } from "@/lib/api/client";

function formatNumber(val: unknown): string {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return "-";
  return new Intl.NumberFormat("fa-IR").format(num);
}

const ITEM_KIND_LABELS: Record<string, string> = {
  earning: "مزایا / دریافتی",
  deduction: "کسورات",
  employer_contribution: "سهم کارفرما",
  base: "حقوق پایه",
};

type ReportType =
  | "item-summary"
  | "employee-summary"
  | "statutory-summary"
  | "period-overview";

const REPORT_TABS: { key: ReportType; label: string }[] = [
  { key: "item-summary", label: "خلاصه عوامل حقوقی" },
  { key: "employee-summary", label: "خلاصه کارکنان" },
  { key: "statutory-summary", label: "خلاصه کسورات قانونی (بیمه و مالیات)" },
  { key: "period-overview", label: "نمای کلی دوره‌ها" },
];

export default function PayrollReportsPage() {
  const params = useParams<{ businessId: string }>();
  const businessId = Number(params?.businessId ?? 0);

  const [reportType, setReportType] = useState<ReportType>("item-summary");
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getPayrollReport(businessId, reportType);
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در دریافت گزارش حقوق و دستمزد"
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, reportType]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <DashboardShell title="گزارش‌های حقوق و دستمزد">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                گزارش‌های حقوق و دستمزد
              </h1>
              <p className="text-xs text-slate-500">
                مشاهده خلاصه عوامل، کارکنان، بیمه و مالیات
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadReport}
              disabled={loading}
            >
              <RefreshCw
                className={`ml-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              بروزرسانی
            </Button>
            <Link href={`/business/${businessId}/payroll`}>
              <Button variant="outline" size="sm">
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                بازگشت
              </Button>
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {REPORT_TABS.map((t) => (
            <Button
              key={t.key}
              size="sm"
              variant={reportType === t.key ? "default" : "outline"}
              onClick={() => setReportType(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">
              در حال دریافت گزارش...
            </div>
          ) : !data ? (
            <div className="py-10 text-center text-sm text-slate-500">
              داده‌ای برای نمایش وجود ندارد.
            </div>
          ) : reportType === "item-summary" ? (
            <DataTable
              data={
                ((Array.isArray(data.items) ? data.items : Array.isArray(data) ? data : []) as Record<string, unknown>[])
              }
              rowKey={(row, idx) => String(row.item_id ?? row.item_code ?? idx)}
              emptyMessage="موردی یافت نشد."
              columns={[
                {
                  key: "item_name",
                  header: "نام عامل",
                  sortValue: (row) => String(row.item_name ?? row.item_code ?? ""),
                  render: (row) => String(row.item_name ?? row.item_code ?? "-"),
                },
                {
                  key: "item_kind",
                  header: "نوع عامل",
                  sortValue: (row) => String(row.item_kind ?? ""),
                  render: (row) =>
                    ITEM_KIND_LABELS[String(row.item_kind ?? "")] ??
                    String(row.item_kind ?? "-"),
                },
                {
                  key: "total_amount",
                  header: "جمع کل",
                  className: "font-medium text-slate-900",
                  sortValue: (row) => Number(row.total_amount ?? 0),
                  render: (row) => formatNumber(row.total_amount ?? 0),
                },
              ]}
            />
          ) : reportType === "employee-summary" ? (
            <DataTable
              data={
                ((Array.isArray(data.items) ? data.items : Array.isArray(data.employees) ? data.employees : Array.isArray(data) ? data : []) as Record<string, unknown>[])
              }
              rowKey={(row, idx) => String(row.employee_id ?? row.employee_code ?? idx)}
              emptyMessage="کارمندی یافت نشد."
              columns={[
                {
                  key: "employee_code",
                  header: "کد پرسنلی",
                  className: "font-mono text-xs text-slate-600",
                  sortValue: (row) => String(row.employee_code ?? ""),
                  render: (row) => String(row.employee_code ?? "-"),
                },
                {
                  key: "person_name",
                  header: "نام و نام خانوادگی",
                  className: "font-medium text-slate-900",
                  sortValue: (row) => String(row.person_name ?? ""),
                  render: (row) => String(row.person_name ?? "-"),
                },
                {
                  key: "gross_total",
                  header: "جمع ناخالص",
                  sortValue: (row) => Number(row.gross_total ?? 0),
                  render: (row) => formatNumber(row.gross_total ?? 0),
                },
                {
                  key: "deduction_total",
                  header: "جمع کسورات",
                  className: "text-rose-600",
                  sortValue: (row) => Number(row.deduction_total ?? 0),
                  render: (row) => formatNumber(row.deduction_total ?? 0),
                },
                {
                  key: "net_total",
                  header: "خالص پرداختی",
                  className: "font-bold text-emerald-700",
                  sortValue: (row) => Number(row.net_total ?? 0),
                  render: (row) => formatNumber(row.net_total ?? 0),
                },
              ]}
            />
          ) : reportType === "period-overview" ? (
            <DataTable
              data={
                ((Array.isArray(data.items) ? data.items : Array.isArray(data.periods) ? data.periods : Array.isArray(data) ? data : []) as Record<string, unknown>[])
              }
              rowKey={(row, idx) => String(row.period_id ?? row.id ?? idx)}
              emptyMessage="دوره‌ای یافت نشد."
              columns={[
                {
                  key: "title",
                  header: "دوره",
                  className: "font-medium text-slate-900",
                  sortValue: (row) => String(row.title ?? row.period_title ?? ""),
                  render: (row) => String(row.title ?? row.period_title ?? "-"),
                },
                {
                  key: "run_count",
                  header: "تعداد لیست‌ها",
                  sortValue: (row) => Number(row.run_count ?? 0),
                  render: (row) => formatNumber(row.run_count ?? 0),
                },
                {
                  key: "gross_total",
                  header: "جمع ناخالص",
                  sortValue: (row) => Number(row.gross_total ?? 0),
                  render: (row) => formatNumber(row.gross_total ?? 0),
                },
                {
                  key: "net_total",
                  header: "خالص پرداختی",
                  className: "font-bold text-emerald-700",
                  sortValue: (row) => Number(row.net_total ?? 0),
                  render: (row) => formatNumber(row.net_total ?? 0),
                },
              ]}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(data).map(([k, v]) => (
                <div
                  key={k}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="text-xs text-slate-500">{k}</div>
                  <div className="mt-1 text-base font-bold text-slate-900">
                    {typeof v === "number" ? formatNumber(v) : String(v ?? "-")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
