"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Edit3,
  Loader2,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import {
  crmApi,
  type CrmLead,
  type CrmProcessDefinition,
  type CrmProcessStage,
  type CrmTag,
} from "@/lib/api/crm";
import { formatNumber } from "@/lib/utils";

const PAGE_SIZE = 20;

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

export default function CrmLeadsPage() {
  const businessId = useRequiredBusinessId();
  const { canAddSection, canDeleteSection } = useBusiness();

  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [processes, setProcesses] = useState<CrmProcessDefinition[]>([]);
  const [stagesByDef, setStagesByDef] = useState<Record<number, CrmProcessStage[]>>({});
  const [tags, setTags] = useState<CrmTag[]>([]);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filterProcessId, setFilterProcessId] = useState("");
  const [filterStageId, setFilterStageId] = useState("");
  const [openOnly, setOpenOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmLead | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [formProcessId, setFormProcessId] = useState("");
  const [formStageId, setFormStageId] = useState("");
  const [formName, setFormName] = useState("");
  const [formCompany, setFormCompany] = useState("");
  const [formMobile, setFormMobile] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formSource, setFormSource] = useState("");
  const [formFollowUp, setFormFollowUp] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formTagIds, setFormTagIds] = useState<number[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadMeta = useCallback(async () => {
    if (businessId == null) return;
    try {
      const [procs, tagList] = await Promise.all([
        crmApi.listProcessDefinitions(businessId, { process_type: "lead_funnel" }),
        crmApi.listTags(businessId),
      ]);
      setProcesses(procs);
      setTags(tagList);
      const entries = await Promise.all(
        procs.map(async (p) => {
          try {
            const st = await crmApi.listStages(businessId, p.id);
            return [p.id, st] as const;
          } catch {
            return [p.id, p.stages ?? []] as const;
          }
        })
      );
      setStagesByDef(Object.fromEntries(entries));
    } catch {
      // ignore meta failures
    }
  }, [businessId]);

  const loadLeads = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await crmApi.listLeads(businessId, {
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        process_definition_id: filterProcessId ? Number(filterProcessId) : undefined,
        stage_id: filterStageId ? Number(filterStageId) : undefined,
        open_only: openOnly || undefined,
      });
      setLeads(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت سرنخ‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, search, filterProcessId, filterStageId, openOnly]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    setFilterStageId("");
  }, [filterProcessId]);

  const filterStages = useMemo(() => {
    if (!filterProcessId) return [];
    return stagesByDef[Number(filterProcessId)] ?? [];
  }, [filterProcessId, stagesByDef]);

  const formStages = useMemo(() => {
    if (!formProcessId) return [];
    return stagesByDef[Number(formProcessId)] ?? [];
  }, [formProcessId, stagesByDef]);

  function openCreate() {
    setEditing(null);
    setFormError(null);
    const firstProc = processes[0];
    setFormProcessId(firstProc ? String(firstProc.id) : "");
    const firstStage = firstProc ? stagesByDef[firstProc.id]?.[0] : undefined;
    setFormStageId(firstStage ? String(firstStage.id) : "");
    setFormName("");
    setFormCompany("");
    setFormMobile("");
    setFormEmail("");
    setFormSource("");
    setFormFollowUp("");
    setFormDescription("");
    setFormTagIds([]);
    setModalOpen(true);
  }

  function openEdit(lead: CrmLead) {
    setEditing(lead);
    setFormError(null);
    setFormProcessId(String(lead.process_definition_id));
    setFormStageId(String(lead.stage_id));
    setFormName(lead.name || "");
    setFormCompany(lead.company_name || "");
    setFormMobile(lead.mobile || "");
    setFormEmail(lead.email || "");
    setFormSource(lead.source_code || "");
    setFormFollowUp(toDateTimeInput(lead.next_follow_up_at_raw || lead.next_follow_up_at));
    setFormDescription(lead.description || "");
    setFormTagIds((lead.tags ?? []).map((t) => t.id));
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!editing && !formProcessId) {
      setFormError("انتخاب فرایند قیف سرنخ الزامی است.");
      return;
    }
    if (!formStageId) {
      setFormError("انتخاب مرحله الزامی است.");
      return;
    }
    if (!formName.trim()) {
      setFormError("نام سرنخ الزامی است.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        stage_id: Number(formStageId),
        name: formName.trim(),
        company_name: formCompany.trim() || null,
        mobile: formMobile.trim() || null,
        email: formEmail.trim() || null,
        source_code: formSource.trim() || null,
        description: formDescription.trim() || null,
        next_follow_up_at: fromDateTimeInput(formFollowUp),
        tag_ids: formTagIds,
      };
      if (editing) {
        await crmApi.updateLead(businessId, editing.id, payload);
        setInfo("سرنخ با موفقیت بروزرسانی شد.");
      } else {
        await crmApi.createLead(businessId, {
          process_definition_id: Number(formProcessId),
          ...payload,
        });
        setInfo("سرنخ جدید ثبت شد.");
      }
      setModalOpen(false);
      await loadLeads();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره سرنخ");
    } finally {
      setSaving(false);
    }
  }

  async function handleConvert(lead: CrmLead) {
    if (businessId == null) return;
    if (
      !window.confirm(
        `تبدیل سرنخ «${lead.name}» به شخص (مشتری)؟ یک شخص جدید با اطلاعات سرنخ ساخته می‌شود.`
      )
    ) {
      return;
    }
    setBusyId(lead.id);
    setError(null);
    setInfo(null);
    try {
      await crmApi.convertLead(businessId, lead.id, {});
      setInfo(`سرنخ «${lead.name}» به مشتری تبدیل شد.`);
      await loadLeads();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تبدیل سرنخ");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(lead: CrmLead) {
    if (businessId == null) return;
    if (!window.confirm(`حذف سرنخ «${lead.name}»؟`)) return;
    setBusyId(lead.id);
    setError(null);
    try {
      await crmApi.deleteLead(businessId, lead.id);
      await loadLeads();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف سرنخ");
    } finally {
      setBusyId(null);
    }
  }

  if (businessId == null) return null;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <DashboardShell
      pageTitle="سرنخ‌ها"
      onRefresh={() => void loadLeads()}
      isLoading={loading}
    >
      <div className="space-y-5">
        {processes.length === 0 && !loading && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800">
            <span>
              هیچ فرایند قیف سرنخ (lead_funnel) تعریف نشده است. برای ثبت سرنخ ابتدا یک
              فرایند و مرحله ایجاد کنید.
            </span>
            <Link
              href={buildBusinessPath(businessId, "crm/process-definitions")}
              className="rounded-lg border border-amber-500/40 bg-white px-2.5 py-1 font-medium text-amber-800"
            >
              مدیریت فرایندها
            </Link>
          </div>
        )}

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
                <PhoneCall className="h-4 w-4 text-primary" />
                فهرست سرنخ‌ها ({formatNumber(total)})
              </CardTitle>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadLeads()}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  به‌روزرسانی
                </button>
                {canAddSection("crm") && (
                  <button
                    type="button"
                    onClick={openCreate}
                    disabled={processes.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    سرنخ جدید
                  </button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setSearch(searchInput.trim());
              }}
              className="mb-4 flex flex-wrap items-center gap-2"
            >
              <div className="relative min-w-48 flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="جستجو در نام، شرکت، موبایل یا ایمیل..."
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                />
              </div>
              <select
                value={filterProcessId}
                onChange={(e) => {
                  setFilterProcessId(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              >
                <option value="">همه قیف‌ها</option>
                {processes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={filterStageId}
                onChange={(e) => {
                  setFilterStageId(e.target.value);
                  setPage(1);
                }}
                disabled={!filterProcessId}
                className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary disabled:opacity-50"
              >
                <option value="">همه مراحل</option>
                {filterStages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={openOnly}
                  onChange={(e) => {
                    setOpenOnly(e.target.checked);
                    setPage(1);
                  }}
                />
                فقط تبدیل‌نشده‌ها
              </label>
              <button
                type="submit"
                className="rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
              >
                جستجو
              </button>
            </form>

            {loading ? (
              <div className="flex items-center justify-center py-14">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : leads.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-14 text-center">
                <UserPlus className="h-10 w-10 text-muted-foreground/40" />
                <p className="text-xs text-muted-foreground">
                  سرنخی یافت نشد. در صورت نیاز سرنخ جدید ثبت کنید.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[820px] text-right text-xs">
                  <thead className="border-b bg-secondary/50 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">نام / شرکت</th>
                      <th className="px-3 py-2.5 font-medium">تماس</th>
                      <th className="px-3 py-2.5 font-medium">مرحله</th>
                      <th className="px-3 py-2.5 font-medium">منبع</th>
                      <th className="px-3 py-2.5 font-medium">برچسب‌ها</th>
                      <th className="px-3 py-2.5 font-medium">پیگیری بعدی</th>
                      <th className="px-3 py-2.5 font-medium">وضعیت</th>
                      <th className="px-3 py-2.5 font-medium">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {leads.map((lead) => (
                      <tr key={lead.id} className="hover:bg-secondary/30">
                        <td className="px-3 py-2.5">
                          <p className="font-medium">{lead.name}</p>
                          {lead.company_name && (
                            <p className="text-[11px] text-muted-foreground">
                              {lead.company_name}
                            </p>
                          )}
                          {lead.code && (
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {lead.code}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-mono">{lead.mobile || "—"}</p>
                          {lead.email && (
                            <p className="text-[11px] text-muted-foreground" dir="ltr">
                              {lead.email}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-full border bg-secondary px-2 py-0.5 text-[10px]">
                            {lead.stage_name || "—"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">{lead.source_code || "—"}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {(lead.tags ?? []).map((tag) => (
                              <span
                                key={tag.id}
                                className="rounded-full px-2 py-0.5 text-[10px] text-white"
                                style={{ backgroundColor: tag.color || "#64748b" }}
                              >
                                {tag.name}
                              </span>
                            ))}
                            {(lead.tags ?? []).length === 0 && "—"}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px]">
                          {formatDate(lead.next_follow_up_at)}
                        </td>
                        <td className="px-3 py-2.5">
                          {lead.person_id ? (
                            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-700">
                              تبدیل‌شده{lead.person_name ? `: ${lead.person_name}` : ""}
                            </span>
                          ) : (
                            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-700">
                              باز
                            </span>
                          )}
                          {lead.assigned_to_name && (
                            <p className="mt-1 text-[10px] text-muted-foreground">
                              مسئول: {lead.assigned_to_name}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1">
                            {busyId === lead.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            ) : (
                              <>
                                {canAddSection("crm") && (
                                  <button
                                    type="button"
                                    onClick={() => openEdit(lead)}
                                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                    title="ویرایش"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {canAddSection("crm") && !lead.person_id && (
                                  <button
                                    type="button"
                                    onClick={() => void handleConvert(lead)}
                                    className="rounded-lg px-2 py-1 text-[10px] font-medium text-emerald-700 hover:bg-emerald-500/10"
                                    title="تبدیل به مشتری"
                                  >
                                    تبدیل
                                  </button>
                                )}
                                {canDeleteSection("crm") && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(lead)}
                                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                                    title="حذف"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
                {editing ? "ویرایش سرنخ" : "سرنخ جدید"}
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
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    فرایند قیف سرنخ *
                  </label>
                  <select
                    value={formProcessId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormProcessId(val);
                      const first = val ? stagesByDef[Number(val)]?.[0] : undefined;
                      setFormStageId(first ? String(first.id) : "");
                    }}
                    disabled={Boolean(editing)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary disabled:opacity-60"
                  >
                    <option value="">انتخاب فرایند...</option>
                    {processes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">مرحله *</label>
                  <select
                    value={formStageId}
                    onChange={(e) => setFormStageId(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">انتخاب مرحله...</option>
                    {formStages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">نام سرنخ *</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">نام شرکت</label>
                  <input
                    type="text"
                    value={formCompany}
                    onChange={(e) => setFormCompany(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">موبایل</label>
                  <input
                    type="text"
                    value={formMobile}
                    onChange={(e) => setFormMobile(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">ایمیل</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">کد منبع</label>
                  <input
                    type="text"
                    value={formSource}
                    onChange={(e) => setFormSource(e.target.value)}
                    placeholder="مثال: website / instagram"
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    پیگیری بعدی
                  </label>
                  <input
                    type="datetime-local"
                    value={formFollowUp}
                    onChange={(e) => setFormFollowUp(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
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
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">برچسب‌ها</label>
                  {tags.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">
                      برچسبی تعریف نشده است.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag) => {
                        const checked = formTagIds.includes(tag.id);
                        return (
                          <label
                            key={tag.id}
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                              checked
                                ? "border-primary bg-primary/10 text-primary"
                                : "text-muted-foreground"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="hidden"
                              checked={checked}
                              onChange={(e) =>
                                setFormTagIds((prev) =>
                                  e.target.checked
                                    ? [...prev, tag.id]
                                    : prev.filter((id) => id !== tag.id)
                                )
                              }
                            />
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: tag.color || "#64748b" }}
                            />
                            {tag.name}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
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
                  {editing ? "بروزرسانی" : "ثبت سرنخ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
