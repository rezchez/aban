"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Clock,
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
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import {
  crmApi,
  type CrmActivity,
  type CrmWorkQueue,
} from "@/lib/api/crm";
import { personsApi } from "@/lib/api/persons";
import type { PersonRecord } from "@/types/person";
import { formatCurrency, formatNumber } from "@/lib/utils";

const ACTIVITY_TYPES = [
  { value: "call", label: "تماس تلفنی" },
  { value: "email", label: "ایمیل" },
  { value: "meeting", label: "جلسه" },
  { value: "note", label: "یادداشت" },
];

const PRIORITIES = [
  { value: "low", label: "کم" },
  { value: "normal", label: "عادی" },
  { value: "high", label: "زیاد" },
  { value: "urgent", label: "فوری" },
];

function formatDate(value?: string | null): string {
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

function statusLabel(status?: string | null): string {
  switch (status) {
    case "open":
      return "باز";
    case "done":
      return "انجام‌شده";
    case "cancelled":
      return "لغوشده";
    default:
      return status || "—";
  }
}

function statusClass(status?: string | null): string {
  switch (status) {
    case "done":
      return "bg-emerald-500/10 text-emerald-700 border-emerald-500/30";
    case "cancelled":
      return "bg-slate-500/10 text-slate-600 border-slate-500/30";
    default:
      return "bg-amber-500/10 text-amber-700 border-amber-500/30";
  }
}

function priorityLabel(priority?: string | null): string {
  return PRIORITIES.find((p) => p.value === priority)?.label || priority || "عادی";
}

function priorityClass(priority?: string | null): string {
  switch (priority) {
    case "urgent":
      return "bg-rose-500/10 text-rose-700 border-rose-500/30";
    case "high":
      return "bg-orange-500/10 text-orange-700 border-orange-500/30";
    case "low":
      return "bg-sky-500/10 text-sky-700 border-sky-500/30";
    default:
      return "bg-slate-500/10 text-slate-600 border-slate-500/30";
  }
}

export default function CrmTasksPage() {
  const businessId = useRequiredBusinessId();
  const { canAddSection } = useBusiness();

  const [queue, setQueue] = useState<CrmWorkQueue | null>(null);
  const [allTasks, setAllTasks] = useState<CrmActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"queue" | "all">("queue");

  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [leads, setLeads] = useState<Array<{ id: number; name: string }>>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [formTarget, setFormTarget] = useState<"person" | "lead">("person");
  const [formPersonId, setFormPersonId] = useState("");
  const [formLeadId, setFormLeadId] = useState("");
  const [formType, setFormType] = useState("call");
  const [formSubject, setFormSubject] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formDueAt, setFormDueAt] = useState("");
  const [formPriority, setFormPriority] = useState("normal");

  const loadAll = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const [q, acts] = await Promise.all([
        crmApi.getWorkQueue(businessId),
        crmApi.listActivities(businessId, { page: 1, limit: 200 }),
      ]);
      setQueue(q);
      setAllTasks((acts.items || []).filter((a) => a.is_task));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت وظایف");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (businessId == null) return;
    personsApi
      .listPersons(businessId, { limit: 50 })
      .then((res) => setPersons(res.items ?? []))
      .catch(() => setPersons([]));
    crmApi
      .listLeads(businessId, { limit: 100, open_only: true })
      .then((res) => setLeads((res.items ?? []).map((l) => ({ id: l.id, name: l.name }))))
      .catch(() => setLeads([]));
  }, [businessId]);

  const filteredTasks = useMemo(() => {
    let list = allTasks;
    if (statusFilter !== "all") {
      list = list.filter((t) => (t.status || "open") === statusFilter);
    }
    if (priorityFilter !== "all") {
      list = list.filter((t) => (t.priority || "normal") === priorityFilter);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          (t.subject || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q) ||
          (t.person_name || "").toLowerCase().includes(q) ||
          (t.lead_name || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [allTasks, statusFilter, priorityFilter, search]);

  function openCreateModal() {
    setFormError(null);
    setFormTarget("person");
    setFormPersonId("");
    setFormLeadId("");
    setFormType("call");
    setFormSubject("");
    setFormDescription("");
    setFormDueAt(toDateTimeInput(new Date().toISOString()));
    setFormPriority("normal");
    setModalOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (formTarget === "person" && !formPersonId) {
      setFormError("انتخاب مشتری الزامی است.");
      return;
    }
    if (formTarget === "lead" && !formLeadId) {
      setFormError("انتخاب سرنخ الزامی است.");
      return;
    }
    if (!formSubject.trim()) {
      setFormError("عنوان وظیفه الزامی است.");
      return;
    }
    if (!formDueAt) {
      setFormError("زمان سررسید الزامی است.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await crmApi.createActivity(businessId, {
        person_id: formTarget === "person" ? Number(formPersonId) : null,
        lead_id: formTarget === "lead" ? Number(formLeadId) : null,
        activity_type: formType,
        subject: formSubject.trim(),
        description: formDescription.trim() || null,
        activity_date: new Date().toISOString().slice(0, 19),
        is_task: true,
        due_at: fromDateTimeInput(formDueAt),
        status: "open",
        priority: formPriority,
      });
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ثبت وظیفه");
    } finally {
      setSaving(false);
    }
  }

  async function setTaskStatus(task: CrmActivity, status: "open" | "done") {
    if (businessId == null) return;
    setBusyId(task.id);
    setError(null);
    try {
      await crmApi.updateActivity(businessId, task.id, { status });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تغییر وضعیت وظیفه");
    } finally {
      setBusyId(null);
    }
  }

  async function removeTask(task: CrmActivity) {
    if (businessId == null) return;
    if (!window.confirm(`حذف وظیفه «${task.subject || task.id}»؟`)) return;
    setBusyId(task.id);
    setError(null);
    try {
      await crmApi.deleteActivity(businessId, task.id);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف وظیفه");
    } finally {
      setBusyId(null);
    }
  }

  if (businessId == null) return null;

  const taskRow = (task: CrmActivity, showActions = true) => {
    const overdue =
      (task.status || "open") === "open" &&
      (task.due_at_raw || task.due_at) != null &&
      new Date(task.due_at_raw || (task.due_at as string)).getTime() < Date.now();
    const isDone = task.status === "done";
    return (
      <div
        key={task.id}
        className="flex flex-wrap items-center justify-between gap-3 py-3"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium">
              {task.subject || "وظیفه بدون عنوان"}
            </p>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] ${statusClass(
                task.status
              )}`}
            >
              {statusLabel(task.status)}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] ${priorityClass(
                task.priority
              )}`}
            >
              {priorityLabel(task.priority)}
            </span>
            {overdue && (
              <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-700">
                سررسید گذشته
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {task.lead_name
              ? `سرنخ: ${task.lead_name}`
              : task.person_name
              ? `مشتری: ${task.person_name}`
              : "بدون مخاطب"}
            {task.assigned_to_name ? ` • مسئول: ${task.assigned_to_name}` : ""}
            {task.description ? ` • ${task.description}` : ""}
          </p>
          <p
            className={`flex items-center gap-1 text-[11px] ${
              overdue ? "text-rose-600" : "text-muted-foreground"
            }`}
          >
            <Clock className="h-3 w-3" />
            سررسید: {formatDate(task.due_at)}
          </p>
        </div>
        {showActions && (
          <div className="flex items-center gap-1">
            {busyId === task.id ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            ) : (
              <>
                {!isDone ? (
                  <button
                    type="button"
                    onClick={() => void setTaskStatus(task, "done")}
                    className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-500/10"
                    title="انجام شد"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void setTaskStatus(task, "open")}
                    className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-500/10"
                    title="بازگشایی"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void removeTask(task)}
                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                  title="حذف"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <DashboardShell
      pageTitle="صف کار CRM"
      onRefresh={() => void loadAll()}
      isLoading={loading}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl border bg-background p-1">
            <button
              type="button"
              onClick={() => setTab("queue")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === "queue"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-secondary"
              }`}
            >
              صف کاری من
            </button>
            <button
              type="button"
              onClick={() => setTab("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === "all"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-secondary"
              }`}
            >
              همه وظایف ({formatNumber(allTasks.length)})
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              به‌روزرسانی
            </button>
            {canAddSection("crm") && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                وظیفه جدید
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {loading && !queue ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : tab === "queue" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  وظایف باز من ({formatNumber(queue?.tasks.length ?? 0)})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!queue || queue.tasks.length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    وظیفه بازی به شما تخصیص داده نشده است.
                  </div>
                ) : (
                  <div className="divide-y">{queue.tasks.map((t) => taskRow(t))}</div>
                )}
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    پیگیری سرنخ‌ها ({formatNumber(queue?.lead_follow_ups.length ?? 0)})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!queue || queue.lead_follow_ups.length === 0 ? (
                    <div className="py-6 text-center text-xs text-muted-foreground">
                      سرنخ نزدیک به پیگیری ندارید.
                    </div>
                  ) : (
                    <div className="divide-y">
                      {queue.lead_follow_ups.map((lead) => (
                        <Link
                          key={lead.id}
                          href={buildBusinessPath(businessId, "crm/leads")}
                          className="flex items-center justify-between gap-2 py-2.5 text-xs hover:bg-secondary/40"
                        >
                          <div>
                            <p className="font-medium">{lead.name}</p>
                            <p className="text-muted-foreground">
                              {lead.stage_name || "—"}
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

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    پیگیری فرصت‌ها ({formatNumber(queue?.deal_follow_ups.length ?? 0)})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!queue || queue.deal_follow_ups.length === 0 ? (
                    <div className="py-6 text-center text-xs text-muted-foreground">
                      فرصت نزدیک به پیگیری ندارید.
                    </div>
                  ) : (
                    <div className="divide-y">
                      {queue.deal_follow_ups.map((deal) => (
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
          </div>
        ) : (
          <Card>
            <CardContent className="pt-5">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجو در عنوان، توضیحات یا مخاطب..."
                  className="min-w-48 flex-1 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="all">همه وضعیت‌ها</option>
                  <option value="open">باز</option>
                  <option value="done">انجام‌شده</option>
                  <option value="cancelled">لغوشده</option>
                </select>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="all">همه اولویت‌ها</option>
                  {PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              {filteredTasks.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  وظیفه‌ای با این فیلترها یافت نشد.
                </div>
              ) : (
                <div className="divide-y">
                  {filteredTasks.map((t) => taskRow(t))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">وظیفه جدید</h3>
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

            <form onSubmit={handleCreate} className="space-y-4">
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
                    required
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
                    required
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">نوع</label>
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
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">عنوان *</label>
                <input
                  type="text"
                  value={formSubject}
                  onChange={(e) => setFormSubject(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">زمان سررسید *</label>
                <input
                  type="datetime-local"
                  value={formDueAt}
                  onChange={(e) => setFormDueAt(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">توضیحات</label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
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
                  ذخیره
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
