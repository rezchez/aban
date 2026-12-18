"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Building2,
  CheckSquare,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Phone,
  PhoneCall,
  Search,
  StickyNote,
  TrendingUp,
  UserSearch,
  Users,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRequiredBusinessId } from "@/lib/business-route";
import { crmApi, type CrmCustomer360 } from "@/lib/api/crm";
import { personsApi } from "@/lib/api/persons";
import type { PersonRecord } from "@/types/person";
import { formatCurrency, formatNumber } from "@/lib/utils";

function personLabel(p: PersonRecord): string {
  return (
    p.alias_name ||
    p.name ||
    [p.first_name, p.last_name].filter(Boolean).join(" ") ||
    p.company_name ||
    `شخص #${p.id}`
  );
}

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

const TIMELINE_LABELS: Record<string, string> = {
  task: "وظیفه",
  activity: "فعالیت",
  deal: "فرصت فروش",
  lead: "سرنخ",
  note: "یادداشت",
  document: "سند",
};

export default function CrmCustomer360Page() {
  const businessId = useRequiredBusinessId();

  const [search, setSearch] = useState("");
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [personsLoading, setPersonsLoading] = useState(false);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedLabel, setSelectedLabel] = useState("");
  const [data, setData] = useState<CrmCustomer360 | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchPersons = useCallback(
    async (term: string) => {
      if (businessId == null) return;
      setPersonsLoading(true);
      try {
        const res = await personsApi.listPersons(businessId, {
          search: term.trim() || undefined,
          limit: 20,
        });
        setPersons(res.items ?? []);
      } catch {
        setPersons([]);
      } finally {
        setPersonsLoading(false);
      }
    },
    [businessId]
  );

  useEffect(() => {
    void searchPersons("");
  }, [searchPersons]);

  const loadCustomer = useCallback(
    async (personId: number) => {
      if (businessId == null) return;
      setLoading(true);
      setError(null);
      try {
        const res = await crmApi.getCustomer360(businessId, personId);
        setData(res);
      } catch (err) {
        setData(null);
        setError(err instanceof Error ? err.message : "خطا در دریافت نمای مشتری");
      } finally {
        setLoading(false);
      }
    },
    [businessId]
  );

  function selectPerson(p: PersonRecord) {
    setSelectedId(p.id);
    setSelectedLabel(personLabel(p));
    void loadCustomer(p.id);
  }

  if (businessId == null) return null;

  const person = data?.person;

  return (
    <DashboardShell
      pageTitle="نمای ۳۶۰ مشتری"
      onRefresh={() => {
        if (selectedId != null) void loadCustomer(selectedId);
        else void searchPersons(search);
      }}
      isLoading={loading}
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserSearch className="h-4 w-4 text-primary" />
              انتخاب مشتری
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void searchPersons(search);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <div className="relative min-w-56 flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجوی نام، موبایل یا شرکت مشتری..."
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                جستجو
              </button>
            </form>

            <div className="mt-3">
              {personsLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : persons.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  شخصی یافت نشد.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {persons.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectPerson(p)}
                      className={`rounded-xl border px-3 py-2 text-xs transition ${
                        selectedId === p.id
                          ? "border-primary bg-primary/10 font-semibold text-primary"
                          : "hover:bg-secondary"
                      }`}
                    >
                      {personLabel(p)}
                      {p.mobile ? (
                        <span className="mr-2 font-mono text-[10px] text-muted-foreground">
                          {p.mobile}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {loading && !data ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : !selectedId ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed py-16 text-center">
            <Users className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground">
              یک مشتری را از فهرست بالا انتخاب کنید تا نمای ۳۶۰ درجه او نمایش داده شود.
            </p>
          </div>
        ) : data && person ? (
          <>
            {/* Person header */}
            <Card>
              <CardContent className="flex flex-wrap items-start justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Users className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold">
                        {person.alias_name ||
                          [person.first_name, person.last_name]
                            .filter(Boolean)
                            .join(" ") ||
                          selectedLabel}
                      </h2>
                      {person.company_name && (
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Building2 className="h-3 w-3" />
                          {person.company_name}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-2 text-xs text-muted-foreground">
                    {person.mobile && (
                      <span className="flex items-center gap-1 font-mono">
                        <Phone className="h-3 w-3" />
                        {person.mobile}
                      </span>
                    )}
                    {person.phone && (
                      <span className="flex items-center gap-1 font-mono">
                        <PhoneCall className="h-3 w-3" />
                        {person.phone}
                      </span>
                    )}
                    {person.email && (
                      <span className="flex items-center gap-1" dir="ltr">
                        <Mail className="h-3 w-3" />
                        {person.email}
                      </span>
                    )}
                    {(person.city || person.province) && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {[person.province, person.city].filter(Boolean).join("، ")}
                      </span>
                    )}
                  </div>
                  {person.address && (
                    <p className="text-xs text-muted-foreground">{person.address}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(data.tags ?? []).map((tag) => (
                    <span
                      key={tag.id}
                      className="rounded-full px-2.5 py-1 text-[10px] text-white"
                      style={{ backgroundColor: tag.color || "#64748b" }}
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Summary */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">فرصت‌های باز</p>
                  <p className="mt-1 text-xl font-bold">
                    {formatNumber(data.summary.open_deals_count)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatCurrency(data.summary.open_deals_amount)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">فرصت‌های بسته‌شده</p>
                  <p className="mt-1 text-xl font-bold">
                    {formatNumber(data.summary.closed_deals_count)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatCurrency(data.summary.closed_deals_amount)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">وظایف باز</p>
                  <p className="mt-1 text-xl font-bold">
                    {formatNumber(data.summary.open_tasks_count)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    فعالیت اخیر: {formatNumber(data.summary.activities_count)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">اسناد مالی</p>
                  <p className="mt-1 text-xl font-bold">
                    {formatNumber(data.documents.length)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    سرنخ تبدیل‌شده: {formatNumber(data.converted_leads.length)}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Timeline */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Activity className="h-4 w-4 text-primary" />
                    تایم‌لاین رویدادها ({formatNumber(data.timeline.length)})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {data.timeline.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      رویدادی ثبت نشده است.
                    </div>
                  ) : (
                    <div className="max-h-96 divide-y overflow-y-auto">
                      {data.timeline.map((ev, idx) => (
                        <div
                          key={`${ev.type}-${ev.ref_id}-${idx}`}
                          className="flex items-center justify-between gap-3 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded-full border bg-secondary px-2 py-0.5 text-[10px]">
                              {TIMELINE_LABELS[ev.type] || ev.type}
                            </span>
                            <span className="font-medium">{ev.title}</span>
                          </div>
                          <span className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                            {formatDate(ev.date)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Tasks & contacts */}
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <CheckSquare className="h-4 w-4 text-primary" />
                      وظایف باز
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {data.tasks_open.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        وظیفه بازی ندارد.
                      </div>
                    ) : (
                      <div className="divide-y">
                        {data.tasks_open.map((t) => (
                          <div key={t.id} className="py-2.5 text-xs">
                            <p className="font-medium">{t.subject || "بدون عنوان"}</p>
                            <p className="text-muted-foreground">
                              سررسید: {formatDateTime(t.due_at)}
                              {t.assigned_to_name ? ` • ${t.assigned_to_name}` : ""}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">شبکه‌های ارتباطی</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {data.social_contacts.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        اطلاعات ارتباطی ثبت نشده است.
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {data.social_contacts.map((sc) => (
                          <div
                            key={sc.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-secondary/50 px-3 py-2"
                          >
                            <span className="text-muted-foreground">
                              {sc.custom_label || sc.platform_key}
                            </span>
                            <span dir="ltr" className="font-mono">
                              {sc.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Open deals */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    فرصت‌های فروش باز ({formatNumber(data.open_deals.length)})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {data.open_deals.length === 0 ? (
                    <div className="py-6 text-center text-xs text-muted-foreground">
                      فرصت بازی ندارد.
                    </div>
                  ) : (
                    <div className="divide-y">
                      {data.open_deals.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-medium">{d.title}</p>
                            <p className="text-muted-foreground">
                              {d.stage_name || "—"}
                              {d.assigned_to_name ? ` • ${d.assigned_to_name}` : ""}
                            </p>
                          </div>
                          <span className="whitespace-nowrap font-mono font-semibold">
                            {formatCurrency(d.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Closed deals */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    فرصت‌های بسته‌شده ({formatNumber(data.closed_deals.length)})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {data.closed_deals.length === 0 ? (
                    <div className="py-6 text-center text-xs text-muted-foreground">
                      فرصت بسته‌شده‌ای ندارد.
                    </div>
                  ) : (
                    <div className="divide-y">
                      {data.closed_deals.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-medium">{d.title}</p>
                            <p className="text-muted-foreground">
                              {d.stage_name || "—"} • {formatDate(d.closed_at)}
                            </p>
                          </div>
                          <span className="whitespace-nowrap font-mono font-semibold">
                            {formatCurrency(d.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent activities */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <PhoneCall className="h-4 w-4 text-primary" />
                    فعالیت‌های اخیر ({formatNumber(data.recent_activities.length)})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {data.recent_activities.length === 0 ? (
                    <div className="py-6 text-center text-xs text-muted-foreground">
                      فعالیتی ثبت نشده است.
                    </div>
                  ) : (
                    <div className="max-h-72 divide-y overflow-y-auto">
                      {data.recent_activities.map((a) => (
                        <div key={a.id} className="py-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium">
                              {a.subject || a.activity_type}
                            </p>
                            <span className="whitespace-nowrap font-mono text-[10px] text-muted-foreground">
                              {formatDateTime(a.activity_date)}
                            </span>
                          </div>
                          {a.description && (
                            <p className="text-muted-foreground">{a.description}</p>
                          )}
                          {a.outcome && (
                            <p className="text-[11px] text-muted-foreground">
                              نتیجه: {a.outcome}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Documents & notes */}
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <FileText className="h-4 w-4 text-primary" />
                      اسناد مالی ({formatNumber(data.documents.length)})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {data.documents.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        سندی ثبت نشده است.
                      </div>
                    ) : (
                      <div className="max-h-56 divide-y overflow-y-auto">
                        {data.documents.map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between gap-2 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-medium">{doc.code || `#${doc.id}`}</p>
                              <p className="text-muted-foreground">
                                {doc.description || doc.document_type || "—"}
                              </p>
                            </div>
                            <div className="text-left">
                              <p className="font-mono text-[11px]">
                                {formatDate(doc.document_date)}
                              </p>
                              {doc.is_proforma && (
                                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] text-amber-700">
                                  پیش‌فاکتور
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <StickyNote className="h-4 w-4 text-primary" />
                      یادداشت‌ها ({formatNumber(data.notes.length)})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {data.notes.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        یادداشتی ثبت نشده است.
                      </div>
                    ) : (
                      <div className="max-h-56 divide-y overflow-y-auto">
                        {data.notes.map((n) => (
                          <div key={n.id} className="py-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-medium">{n.title || "یادداشت"}</p>
                              <span className="font-mono text-[10px] text-muted-foreground">
                                {formatDate(n.occurs_on)}
                              </span>
                            </div>
                            <p className="text-muted-foreground">{n.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </DashboardShell>
  );
}
