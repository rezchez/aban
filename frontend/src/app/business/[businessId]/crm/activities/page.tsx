"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Check,
  Clock,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBusiness } from "@/components/business/BusinessContext";
import { useRequiredBusinessId } from "@/lib/business-route";
import { crmApi, type CrmActivity } from "@/lib/api/crm";
import { personsApi } from "@/lib/api/persons";
import type { PersonRecord } from "@/types/person";
import { formatNumber } from "@/lib/utils";

const PAGE_SIZE = 20;

const ACTIVITY_TYPES = [
  { value: "call", label: "تماس تلفنی" },
  { value: "email", label: "ایمیل" },
  { value: "meeting", label: "جلسه" },
  { value: "note", label: "یادداشت" },
];

const STATUSES = [
  { value: "open", label: "باز" },
  { value: "done", label: "انجام‌شده" },
  { value: "cancelled", label: "لغوشده" },
];

const PRIORITIES = [
  { value: "low", label: "کم" },
  { value: "normal", label: "عادی" },
  { value: "high", label: "زیاد" },
  { value: "urgent", label: "فوری" },
];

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

function toDateTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromDateTimeInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19);
}

function typeLabel(value: string): string {
  return ACTIVITY_TYPES.find((t) => t.value === value)?.label || value;
}

function typeClass(value: string): string {
  switch (value) {
    case "call":
      return "bg-sky-500/10 text-sky-700 border-sky-500/30";
    case "email":
      return "bg-violet-500/10 text-violet-700 border-violet-500/30";
    case "meeting":
      return "bg-amber-500/10 text-amber-700 border-amber-500/30";
    default:
      return "bg-slate-500/10 text-slate-600 border-slate-500/30";
  }
}

function statusLabel(value?: string | null): string {
  return STATUSES.find((s) => s.value === value)?.label || value || "—";
}

function statusClass(value?: string | null): string {
  switch (value) {
    case "done":
      return "bg-emerald-500/10 text-emerald-700 border-emerald-500/30";
    case "cancelled":
      return "bg-slate-500/10 text-slate-500 border-slate-500/30";
    default:
      return "bg-amber-500/10 text-amber-700 border-amber-500/30";
  }
}

export default function CrmActivitiesPage() {
  const businessId = useRequiredBusinessId();
  const { canAddSection, canDeleteSection } = useBusiness();

  const [items, setItems] = useState<CrmActivity[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [filterType, setFilterType] = useState("");
  const [filterPersonId, setFilterPersonId] = useState("");
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [leads, setLeads] = useState<Array<{ id: number; name: string }>>([]);
  const [deals, setDeals] = useState<Array<{ id: number; title: string }>>([]);

  const [busyId, setBusyId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmActivity | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [formTarget, setFormTarget] = useState<"person" | "lead">("person");
  const [formPersonId, setFormPersonId] = useState("");
  const [formLeadId, setFormLeadId] = useState("");
  const [formType, setFormType] = useState("call");
  const [formSubject, setFormSubject] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formActivityDate, setFormActivityDate] = useState("");
  const [formDealId, setFormDealId] = useState("");
  const [formIsTask, setFormIsTask] = useState(false);
  const [formDueAt, setFormDueAt] = useState("");
  const [formStatus, setFormStatus] = useState("open");
  const [formPriority, setFormPriority] = useState("normal");
  const [formOutcome, setFormOutcome] = useState("");

  const loadMeta = useCallback(async () => {
    if (businessId == null) return;
    try {
      const [pRes, lRes, dRes] = await Promise.all([
        personsApi.listPersons(businessId, { limit: 100 }).catch(() => ({ items: [] })),
        crmApi.listLeads(businessId, { limit: 100 }).catch(() => ({
          items: [],
          total: 0,
          page: 1,
          limit: 100,
        })),
        crmApi.listDeals(businessId, { limit: 100 }).catch(() => ({
          items: [],
          total: 0,
          page: 1,
          limit: 100,
        })),
      ]);
      setPersons(Array.isArray(pRes.items) ? pRes.items : []);
      setLeads((lRes.items ?? []).map((l) => ({ id: l.id, name: l.name })));
      setDeals((dRes.items ?? []).map((d) => ({ id: d.id, title: d.title })));
    } catch {
      // ignore
    }
  }, [businessId]);

  const loadActivities = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await crmApi.listActivities(businessId, {
        page,
        limit: PAGE_SIZE,
        activity_type: filterType || undefined,
        person_id: filterPersonId ? Number(filterPersonId) : undefined,
      });
      setItems(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت فعالیت‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, filterType, filterPersonId]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    void loadActivities();
  }, [loadActivities]);

  function openCreate() {
    setEditing(null);
    setFormError(null);
    setFormTarget("person");
    setFormPersonId("");
    setFormLeadId("");
    setFormType("call");
    setFormSubject("");
    setFormDescription("");
    setFormActivityDate(toDateTimeInput(new Date().toISOString()));
    setFormDealId("");
    setFormIsTask(false);
    setFormDueAt("");
    setFormStatus("open");
    setFormPriority("normal");
    setFormOutcome("");
    setModalOpen(true);
  }

  function openEdit(activity: CrmActivity) {
    setEditing(activity);
    setFormError(null);
    setFormType(activity.activity_type || "call");
    setFormSubject(activity.subject || "");
    setFormDescription(activity.description || "");
    setFormActivityDate(toDateTimeInput(activity.activity_date));
    setFormDealId(activity.deal_id ? String(activity.deal_id) : "");
    setFormIsTask(Boolean(activity.is_task));
    setFormDueAt(toDateTimeInput(activity.due_at_raw || activity.due_at));
    setFormStatus(activity.status || "open");
    setFormPriority(activity.priority || "normal");
    setFormOutcome(activity.outcome || "");
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!editing) {
      if (formTarget === "person" && !formPersonId) {
        setFormError("انتخاب مشتری الزامی است.");
        return;
      }
      if (formTarget === "lead" && !formLeadId) {
        setFormError("انتخاب سرنخ الزامی است.");
        return;
      }
    }
    if (!formActivityDate) {
      setFormError("تاریخ فعالیت الزامی است.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await crmApi.updateActivity(businessId, editing.id, {
          activity_type: formType,
          subject: formSubject.trim() || null,
          description: formDescription.trim() || null,
          activity_date: fromDateTimeInput(formActivityDate) || undefined,
          deal_id: formDealId ? Number(formDealId) : null,
          is_task: formIsTask,
          due_at: formIsTask ? fromDateTimeInput(formDueAt) : null,
          status: formStatus,
          priority: formPriority,
          outcome: formOutcome.trim() || null,
        });
        setInfo("فعالیت بروزرسانی شد.");
      } else {
        await crmApi.createActivity(businessId, {
          person_id: formTarget === "person" ? Number(formPersonId) : null,
          lead_id: formTarget === "lead" ? Number(formLeadId) : null,
          activity_type: formType,
          subject: formSubject.trim() || null,
          description: formDescription.trim() || null,
          activity_date:
            fromDateTimeInput(formActivityDate) ||
            new Date().toISOString().slice(0, 19),
          deal_id: formDealId ? Number(formDealId) : null,
          is_task: formIsTask,
          due_at: formIsTask ? fromDateTimeInput(formDueAt) : null,
          status: formIsTask ? formStatus : "done",
          priority: formPriority,
          outcome: formOutcome.trim() || null,
        });
        setInfo("فعالیت ثبت شد.");
      }
      setModalOpen(false);
      await loadActivities();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره فعالیت");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(activity: CrmActivity, status: "open" | "done") {
    if (businessId == null) return;
    setBusyId(activity.id);
    setError(null);
    try {
      await crmApi.updateActivity(businessId, activity.id, { status });
      await loadActivities();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تغییر وضعیت فعالیت");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(activity: CrmActivity) {
    if (businessId == null) return;
    if (!window.confirm("حذف این فعالیت؟")) return;
    setBusyId(activity.id);
    setError(null);
    try {
      await crmApi.deleteActivity(businessId, activity.id);
      await loadActivities();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف فعالیت");
    } finally {
      setBusyId(null);
    }
  }

  if (businessId == null) return null;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <DashboardShell
      pageTitle="فعالیت‌ها"
      onRefresh={() => void loadActivities()}
      isLoading={loading}
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700">
            {info}
          </div>
        )}

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="h-4 w-4 text-primary" />
                فعالیت‌ها ({formatNumber(total)})
              </CardTitle>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadActivities()}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  به‌روزرسانی
                </button>
                {canAddSection("crm") && (
                  <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                  >
                    <Plus className="h-4 w-4" />
                    ثبت فعالیت
                  </button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <select
                value={filterType}
                onChange={(e) => {
                  setFilterType(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              >
                <option value="">همه انواع</option>
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              <select
                value={filterPersonId}
                onChange={(e) => {
                  setFilterPersonId(e.target.value);
                  setPage(1);
                }}
                className="max-w-64 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              >
                <option value="">همه مشتریان</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.alias_name || p.name || `شخص #${p.id}`}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-14">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : items.length === 0 ? (
              <div className="py-14 text-center text-xs text-muted-foreground">
                فعالیتی یافت نشد.
              </div>
            ) : (
              <div className="divide-y">
                {items.map((activity) => {
                  const overdue =
                    activity.is_task &&
                    activity.status === "open" &&
                    activity.due_at != null &&
                    new Date(activity.due_at).getTime() < Date.now();
                  return (
                    <div
                      key={activity.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] ${typeClass(
                              activity.activity_type
                            )}`}
                          >
                            {typeLabel(activity.activity_type)}
                          </span>
                          <p className="text-sm font-medium">
                            {activity.subject || "بدون عنوان"}
                          </p>
                          {activity.is_task && (
                            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] text-indigo-700">
                              وظیفه
                            </span>
                          )}
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] ${statusClass(
                              activity.status
                            )}`}
                          >
                            {statusLabel(activity.status)}
                          </span>
                          {overdue && (
                            <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-700">
                              سررسید گذشته
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {activity.person_name
                            ? `مشتری: ${activity.person_name}`
                            : activity.lead_name
                            ? `سرنخ: ${activity.lead_name}`
                            : "بدون مخاطب"}
                          {activity.deal_id ? ` • فرصت #${activity.deal_id}` : ""}
                          {activity.created_by_name
                            ? ` • ثبت: ${activity.created_by_name}`
                            : ""}
                        </p>
                        {activity.description && (
                          <p className="text-xs text-muted-foreground">
                            {activity.description}
                          </p>
                        )}
                        <p className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            تاریخ: {formatDateTime(activity.activity_date)}
                          </span>
                          {activity.is_task && activity.due_at && (
                            <span
                              className={
                                overdue ? "text-rose-600" : undefined
                              }
                            >
                              سررسید: {formatDateTime(activity.due_at)}
                            </span>
                          )}
                          {activity.outcome && <span>نتیجه: {activity.outcome}</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {busyId === activity.id ? (
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        ) : (
                          <>
                            {canAddSection("crm") && activity.is_task && (
                              <>
                                {activity.status !== "done" ? (
                                  <button
                                    type="button"
                                    onClick={() => void setStatus(activity, "done")}
                                    className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-500/10"
                                    title="انجام شد"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => void setStatus(activity, "open")}
                                    className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-500/10"
                                    title="بازگشایی"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                            {canAddSection("crm") && (
                              <button
                                type="button"
                                onClick={() => openEdit(activity)}
                                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                title="ویرایش"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDeleteSection("crm") && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(activity)}
                                className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                                title="حذف"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {!loading && total > 0 && (
              <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                <span>
                  نمایش {formatNumber((page - 1) * PAGE_SIZE + 1)} تا{" "}
                  {formatNumber(Math.min(page * PAGE_SIZE, total))} از{" "}
                  {formatNumber(total)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
                  >
                    قبلی
                  </button>
                  <span>
                    {formatNumber(page)} / {formatNumber(totalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
                  >
                    بعدی
                  </button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                {editing ? "ویرایش فعالیت" : "ثبت فعالیت جدید"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!editing && (
                <>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFormTarget("person")}
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs ${
                        formTarget === "person"
                          ? "border-primary bg-primary/10 font-semibold text-primary"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      مشتری
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormTarget("lead")}
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs ${
                        formTarget === "lead"
                          ? "border-primary bg-primary/10 font-semibold text-primary"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      سرنخ
                    </button>
                  </div>
                  {formTarget === "person" ? (
                    <div>
                      <label className="mb-1 block text-xs font-medium">مشتری *</label>
                      <select
                        value={formPersonId}
                        onChange={(e) => setFormPersonId(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="">انتخاب مشتری...</option>
                        {persons.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.alias_name || p.name || `شخص #${p.id}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-xs font-medium">سرنخ *</label>
                      <select
                        value={formLeadId}
                        onChange={(e) => setFormLeadId(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="">انتخاب سرنخ...</option>
                        {leads.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">نوع فعالیت *</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    {ACTIVITY_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">تاریخ فعالیت *</label>
                  <input
                    type="datetime-local"
                    value={formActivityDate}
                    onChange={(e) => setFormActivityDate(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">موضوع</label>
                  <input
                    type="text"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">توضیحات</label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    فرصت فروش مرتبط (اختیاری)
                  </label>
                  <select
                    value={formDealId}
                    onChange={(e) => setFormDealId(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">بدون فرصت</option>
                    {deals.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">نتیجه</label>
                  <input
                    type="text"
                    value={formOutcome}
                    onChange={(e) => setFormOutcome(e.target.value)}
                    placeholder="مثال: پیگیری شد / بدون پاسخ"
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">وضعیت</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    {STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">اولویت</label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={formIsTask}
                      onChange={(e) => setFormIsTask(e.target.checked)}
                    />
                    این فعالیت یک وظیفه/پیگیری است
                  </label>
                </div>
                {formIsTask && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium">
                      زمان سررسید
                    </label>
                    <input
                      type="datetime-local"
                      value={formDueAt}
                      onChange={(e) => setFormDueAt(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? "بروزرسانی" : "ثبت فعالیت"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
