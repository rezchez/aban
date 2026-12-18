"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckSquare,
  GitBranch,
  Handshake,
  History,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  TrendingUp,
  UserSearch,
  Users,
  Workflow,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import {
  crmApi,
  type CrmFollowUps,
  type CrmSummary,
  type CrmWorkQueue,
} from "@/lib/api/crm";
import { formatCurrency, formatNumber } from "@/lib/utils";

const QUICK_LINKS = [
  { tail: "crm/leads", label: "سرنخ‌ها", icon: PhoneCall },
  { tail: "crm/deals", label: "فرصت‌های فروش", icon: TrendingUp },
  { tail: "crm/tasks", label: "صف کار", icon: CheckSquare },
  { tail: "crm/activities", label: "فعالیت‌ها", icon: History },
  { tail: "crm/customer-360", label: "نمای ۳۶۰ مشتری", icon: UserSearch },
  { tail: "crm/web-chat", label: "چت وب", icon: MessageSquare },
  { tail: "crm/notes-calendar", label: "یادداشت‌ها و تقویم", icon: Calendar },
  { tail: "crm/reports", label: "گزارشات CRM", icon: BarChart3 },
  { tail: "crm/process-definitions", label: "فرایندها و مراحل", icon: GitBranch },
  { tail: "crm/sequences", label: "توالی‌های خودکار", icon: Workflow },
];

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function CrmDashboardPage() {
  const businessId = useRequiredBusinessId();
  const [summary, setSummary] = useState<CrmSummary | null>(null);
  const [followUps, setFollowUps] = useState<CrmFollowUps | null>(null);
  const [queue, setQueue] = useState<CrmWorkQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const [s, f, q] = await Promise.all([
        crmApi.getSummary(businessId),
        crmApi.getFollowUpsToday(businessId, 7),
        crmApi.getWorkQueue(businessId),
      ]);
      setSummary(s);
      setFollowUps(f);
      setQueue(q);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت داشبورد CRM");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (businessId == null) return null;

  const stats = [
    {
      label: "کل سرنخ‌ها",
      value: formatNumber(summary?.total_leads ?? 0),
      hint: `تبدیل‌شده: ${formatNumber(summary?.converted_leads ?? 0)}`,
      icon: PhoneCall,
      color: "text-sky-600",
    },
    {
      label: "نرخ تبدیل سرنخ",
      value: `${formatNumber(summary?.conversion_rate ?? 0)}٪`,
      hint: "سرنخ تبدیل‌شده به مشتری",
      icon: Users,
      color: "text-emerald-600",
    },
    {
      label: "کل فرصت‌های فروش",
      value: formatNumber(summary?.total_deals ?? 0),
      hint: `بسته‌شده: ${formatNumber(summary?.closed_deals ?? 0)}`,
      icon: TrendingUp,
      color: "text-indigo-600",
    },
    {
      label: "ارزش کل فرصت‌ها",
      value: formatCurrency(summary?.total_deals_amount ?? 0),
      hint: "مجموع مبلغ همه فرصت‌ها",
      icon: Handshake,
      color: "text-amber-600",
    },
  ];

  return (
    <DashboardShell
      pageTitle="داشبورد CRM"
      onRefresh={() => void loadAll()}
      isLoading={loading}
    >
      <div className="space-y-6">
        {/* Quick links */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <LayoutDashboard className="h-4 w-4 text-primary" />
              دسترسی سریع
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {QUICK_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.tail}
                    href={buildBusinessPath(businessId, item.tail)}
                    className="group flex items-center justify-between rounded-xl border bg-background px-3 py-3 text-xs font-medium transition hover:border-primary/40 hover:bg-secondary/50"
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-primary" />
                      {item.label}
                    </span>
                    <ArrowLeft className="h-3.5 w-3.5 text-muted-foreground transition group-hover:-translate-x-0.5 group-hover:text-primary" />
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-white px-2.5 py-1 text-rose-700 hover:bg-rose-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              تلاش مجدد
            </button>
          </div>
        )}

        {loading && !summary ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((s) => {
                const Icon = s.icon;
                return (
                  <Card key={s.label}>
                    <CardContent className="flex items-start justify-between p-5">
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">{s.label}</p>
                        <p className="text-xl font-bold">{s.value}</p>
                        <p className="text-[11px] text-muted-foreground">{s.hint}</p>
                      </div>
                      <div className={`rounded-xl bg-secondary p-2 ${s.color}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Work queue summary */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CheckSquare className="h-4 w-4 text-primary" />
                    صف کاری من
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between rounded-lg bg-secondary/60 px-3 py-2 text-xs">
                    <span>وظایف باز</span>
                    <span className="font-semibold">
                      {formatNumber(queue?.tasks.length ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
                    <span>وظایف سررسید گذشته</span>
                    <span className="font-semibold">
                      {formatNumber(queue?.overdue_tasks_count ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-secondary/60 px-3 py-2 text-xs">
                    <span>پیگیری سرنخ‌ها</span>
                    <span className="font-semibold">
                      {formatNumber(queue?.lead_follow_ups.length ?? 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-secondary/60 px-3 py-2 text-xs">
                    <span>پیگیری فرصت‌ها</span>
                    <span className="font-semibold">
                      {formatNumber(queue?.deal_follow_ups.length ?? 0)}
                    </span>
                  </div>
                  <Link
                    href={buildBusinessPath(businessId, "crm/tasks")}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                  >
                    مشاهده صف کار
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              </Card>

              {/* Follow-up leads */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <PhoneCall className="h-4 w-4 text-primary" />
                    پیگیری سرنخ‌ها (۷ روز آینده)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!followUps || followUps.leads.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      پیگیری سرنخی در بازه امروز تا ۷ روز آینده وجود ندارد.
                    </div>
                  ) : (
                    <div className="max-h-72 divide-y overflow-y-auto">
                      {followUps.leads.map((lead) => (
                        <Link
                          key={lead.id}
                          href={buildBusinessPath(businessId, "crm/leads")}
                          className="flex items-center justify-between gap-2 py-2.5 text-xs hover:bg-secondary/40"
                        >
                          <div>
                            <p className="font-medium">{lead.name}</p>
                            <p className="text-muted-foreground">
                              {lead.stage_name || "بدون مرحله"}
                              {lead.mobile ? ` • ${lead.mobile}` : ""}
                            </p>
                          </div>
                          <span className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                            {formatDate(lead.next_follow_up_at)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Follow-up deals */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    پیگیری فرصت‌های فروش
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!followUps || followUps.deals.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      پیگیری فرصت فروشی در بازه امروز تا ۷ روز آینده وجود ندارد.
                    </div>
                  ) : (
                    <div className="max-h-72 divide-y overflow-y-auto">
                      {followUps.deals.map((deal) => (
                        <Link
                          key={deal.id}
                          href={buildBusinessPath(businessId, "crm/deals")}
                          className="flex items-center justify-between gap-2 py-2.5 text-xs hover:bg-secondary/40"
                        >
                          <div>
                            <p className="font-medium">{deal.title}</p>
                            <p className="text-muted-foreground">
                              {deal.person_name || "—"} • {formatCurrency(deal.amount)}
                            </p>
                          </div>
                          <span className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                            {formatDate(deal.next_follow_up_at)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Work queue tasks preview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-4 w-4 text-primary" />
                  وظایف نزدیک
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!queue || queue.tasks.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    وظیفه بازی به شما تخصیص داده نشده است.
                  </div>
                ) : (
                  <div className="divide-y">
                    {queue.tasks.slice(0, 8).map((task) => {
                      const overdue =
                        task.due_at != null && new Date(task.due_at).getTime() < Date.now();
                      return (
                        <div
                          key={task.id}
                          className="flex items-center justify-between gap-3 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-medium">
                              {task.subject || "وظیفه بدون عنوان"}
                            </p>
                            <p className="text-muted-foreground">
                              {task.lead_name || task.person_name || "—"}
                            </p>
                          </div>
                          <span
                            className={`whitespace-nowrap font-mono text-[11px] ${
                              overdue ? "text-rose-600" : "text-muted-foreground"
                            }`}
                          >
                            {formatDateTime(task.due_at)}
                          </span>
                        </div>
                      );
                    })}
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
