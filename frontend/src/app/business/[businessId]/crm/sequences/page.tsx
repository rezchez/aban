"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Workflow,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBusiness } from "@/components/business/BusinessContext";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  crmApi,
  type CrmSequence,
  type CrmSequenceStep,
} from "@/lib/api/crm";
import { formatNumber } from "@/lib/utils";

const ACTION_TYPES = [
  { value: "create_task", label: "ایجاد وظیفه" },
  { value: "send_sms", label: "ارسال پیامک" },
  { value: "notify_assignee", label: "اطلاع به مسئول" },
  { value: "update_lead_stage", label: "تغییر مرحله سرنخ" },
  { value: "update_deal_stage", label: "تغییر مرحله فرصت فروش" },
];

function actionLabel(value: string): string {
  return ACTION_TYPES.find((a) => a.value === value)?.label || value;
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

interface StepDraft {
  step_order: string;
  delay_hours: string;
  action_type: string;
  action_config: string;
}

export default function CrmSequencesPage() {
  const businessId = useRequiredBusinessId();
  const { canAddSection, canDeleteSection } = useBusiness();

  const [sequences, setSequences] = useState<CrmSequence[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [leads, setLeads] = useState<Array<{ id: number; name: string }>>([]);
  const [deals, setDeals] = useState<Array<{ id: number; title: string }>>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmSequence | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [steps, setSteps] = useState<StepDraft[]>([]);

  const [enrollSeq, setEnrollSeq] = useState<CrmSequence | null>(null);
  const [enrollType, setEnrollType] = useState<"lead" | "deal">("lead");
  const [enrollEntityId, setEnrollEntityId] = useState("");
  const [enrollSaving, setEnrollSaving] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<number | null>(null);

  const loadSequences = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await crmApi.listSequences(businessId);
      setSequences(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت توالی‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  const loadEntities = useCallback(async () => {
    if (businessId == null) return;
    try {
      const [lRes, dRes] = await Promise.all([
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
      setLeads((lRes.items ?? []).map((l) => ({ id: l.id, name: l.name })));
      setDeals((dRes.items ?? []).map((d) => ({ id: d.id, title: d.title })));
    } catch {
      // ignore
    }
  }, [businessId]);

  useEffect(() => {
    void loadSequences();
    void loadEntities();
  }, [loadSequences, loadEntities]);

  function openCreate() {
    setEditing(null);
    setFormError(null);
    setFormName("");
    setFormDescription("");
    setFormActive(true);
    setSteps([
      {
        step_order: "0",
        delay_hours: "0",
        action_type: "create_task",
        action_config: "{}",
      },
    ]);
    setModalOpen(true);
  }

  function openEdit(seq: CrmSequence) {
    setEditing(seq);
    setFormError(null);
    setFormName(seq.name);
    setFormDescription(seq.description || "");
    setFormActive(seq.is_active);
    setSteps(
      (seq.steps ?? []).map((s) => ({
        step_order: String(s.step_order ?? 0),
        delay_hours: String(s.delay_hours ?? 0),
        action_type: s.action_type || "create_task",
        action_config: JSON.stringify(s.action_config ?? {}, null, 2),
      }))
    );
    setModalOpen(true);
  }

  function addStep() {
    setSteps((prev) => [
      ...prev,
      {
        step_order: String(prev.length),
        delay_hours: "0",
        action_type: "create_task",
        action_config: "{}",
      },
    ]);
  }

  function updateStep(idx: number, patch: Partial<StepDraft>) {
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  }

  async function saveSequence(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!formName.trim()) {
      setFormError("نام توالی الزامی است.");
      return;
    }
    const parsedSteps: CrmSequenceStep[] = [];
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      let config: Record<string, unknown> | null = null;
      const raw = s.action_config.trim();
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
            throw new Error("invalid");
          }
          config = parsed as Record<string, unknown>;
        } catch {
          setFormError(`تنظیمات اقدام مرحله ${i + 1} باید JSON معتبر باشد.`);
          return;
        }
      }
      parsedSteps.push({
        step_order: Number(s.step_order || i),
        delay_hours: Number(s.delay_hours || 0),
        action_type: s.action_type,
        action_config: config,
      });
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await crmApi.updateSequence(businessId, editing.id, {
          name: formName.trim(),
          description: formDescription.trim() || null,
          is_active: formActive,
          steps: parsedSteps,
        });
        setInfo("توالی بروزرسانی شد.");
      } else {
        await crmApi.createSequence(businessId, {
          name: formName.trim(),
          description: formDescription.trim() || null,
          is_active: formActive,
          steps: parsedSteps,
        });
        setInfo("توالی جدید ایجاد شد.");
      }
      setModalOpen(false);
      await loadSequences();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره توالی");
    } finally {
      setSaving(false);
    }
  }

  async function deleteSequence(seq: CrmSequence) {
    if (businessId == null) return;
    if (!window.confirm(`حذف توالی «${seq.name}»؟`)) return;
    setBusyId(seq.id);
    setError(null);
    try {
      await crmApi.deleteSequence(businessId, seq.id);
      await loadSequences();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف توالی");
    } finally {
      setBusyId(null);
    }
  }

  function openEnroll(seq: CrmSequence) {
    setEnrollSeq(seq);
    setEnrollType("lead");
    setEnrollEntityId("");
    setEnrollError(null);
  }

  async function submitEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null || enrollSeq == null) return;
    if (!enrollEntityId) {
      setEnrollError("انتخاب سرنخ یا فرصت فروش الزامی است.");
      return;
    }
    setEnrollSaving(true);
    setEnrollError(null);
    try {
      const res = await crmApi.enrollSequence(businessId, enrollSeq.id, {
        entity_type: enrollType,
        entity_id: Number(enrollEntityId),
      });
      setInfo(
        `ثبت‌نام در توالی «${enrollSeq.name}» انجام شد (وضعیت: ${res.status}).`
      );
      setEnrollSeq(null);
    } catch (err) {
      setEnrollError(err instanceof Error ? err.message : "خطا در ثبت‌نام توالی");
    } finally {
      setEnrollSaving(false);
    }
  }

  if (businessId == null) return null;

  return (
    <DashboardShell
      pageTitle="توالی‌های خودکار CRM"
      onRefresh={() => void loadSequences()}
      isLoading={loading}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            توالی‌ها مجموعه‌ای از اقدام‌های زمان‌بندی‌شده برای پیگیری خودکار سرنخ‌ها و
            فرصت‌های فروش هستند.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSequences()}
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
                توالی جدید
              </button>
            )}
          </div>
        </div>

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

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : sequences.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed py-16 text-center">
            <Workflow className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground">
              توالی خودکاری تعریف نشده است.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {sequences.map((seq) => (
              <Card key={seq.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Workflow className="h-4 w-4 text-primary" />
                        {seq.name}
                      </CardTitle>
                      {seq.description && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {seq.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {busyId === seq.id ? (
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      ) : (
                        <>
                          {canAddSection("crm") && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEnroll(seq)}
                                className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] hover:bg-secondary"
                                title="ثبت‌نام در توالی"
                              >
                                <UserPlus className="h-3 w-3" />
                                ثبت‌نام
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(seq)}
                                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                title="ویرایش"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {canDeleteSection("crm") && (
                            <button
                              type="button"
                              onClick={() => void deleteSequence(seq)}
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
                </CardHeader>
                <CardContent>
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span
                      className={`rounded-full border px-2 py-0.5 ${
                        seq.is_active
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                          : "border-slate-500/30 bg-slate-500/10 text-slate-600"
                      }`}
                    >
                      {seq.is_active ? "فعال" : "غیرفعال"}
                    </span>
                    <span>مراحل: {formatNumber(seq.steps?.length ?? 0)}</span>
                    <span>ایجاد: {formatDateTime(seq.created_at)}</span>
                  </div>
                  {(seq.steps ?? []).length === 0 ? (
                    <p className="py-3 text-center text-xs text-muted-foreground">
                      اقدامی برای این توالی تعریف نشده است.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {(seq.steps ?? []).map((step) => (
                        <div
                          key={step.id ?? step.step_order}
                          className="flex items-center justify-between gap-2 rounded-xl bg-secondary/50 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                              {(step.step_order ?? 0) + 1}
                            </span>
                            <span className="font-medium">
                              {actionLabel(step.action_type)}
                            </span>
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            تاخیر: {formatNumber(step.delay_hours ?? 0)} ساعت
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Sequence modal */}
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
                {editing ? "ویرایش توالی" : "توالی جدید"}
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
            <form onSubmit={saveSequence} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium">نام توالی *</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">توضیحات</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                />
                توالی فعال باشد
              </label>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold">اقدام‌ها</p>
                  <button
                    type="button"
                    onClick={addStep}
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] hover:bg-secondary"
                  >
                    <Plus className="h-3 w-3" />
                    افزودن اقدام
                  </button>
                </div>
                {steps.length === 0 && (
                  <p className="rounded-lg border border-dashed py-4 text-center text-[11px] text-muted-foreground">
                    اقدامی اضافه نشده است.
                  </p>
                )}
                {steps.map((s, idx) => (
                  <div key={idx} className="rounded-xl border p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-semibold">
                        اقدام {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSteps((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded-lg p-1 text-rose-600 hover:bg-rose-500/10"
                        title="حذف اقدام"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[10px] text-muted-foreground">
                          ترتیب
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={s.step_order}
                          onChange={(e) =>
                            updateStep(idx, { step_order: e.target.value })
                          }
                          className="w-full rounded-lg border bg-background px-2 py-1.5 font-mono text-[11px] outline-none focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-muted-foreground">
                          تاخیر (ساعت)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={s.delay_hours}
                          onChange={(e) =>
                            updateStep(idx, { delay_hours: e.target.value })
                          }
                          className="w-full rounded-lg border bg-background px-2 py-1.5 font-mono text-[11px] outline-none focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-muted-foreground">
                          نوع اقدام
                        </label>
                        <select
                          value={s.action_type}
                          onChange={(e) =>
                            updateStep(idx, { action_type: e.target.value })
                          }
                          className="w-full rounded-lg border bg-background px-2 py-1.5 text-[11px] outline-none focus:border-primary"
                        >
                          {ACTION_TYPES.map((a) => (
                            <option key={a.value} value={a.value}>
                              {a.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="mt-2">
                      <label className="mb-1 block text-[10px] text-muted-foreground">
                        تنظیمات اقدام (JSON)
                      </label>
                      <textarea
                        rows={2}
                        value={s.action_config}
                        onChange={(e) =>
                          updateStep(idx, { action_config: e.target.value })
                        }
                        dir="ltr"
                        className="w-full rounded-lg border bg-background px-2 py-1.5 font-mono text-[10px] outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                ))}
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
                  {editing ? "بروزرسانی" : "ایجاد توالی"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enroll modal */}
      {enrollSeq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setEnrollSeq(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                ثبت‌نام در توالی: {enrollSeq.name}
              </h3>
              <button
                type="button"
                onClick={() => setEnrollSeq(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {enrollError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {enrollError}
              </div>
            )}
            <form onSubmit={submitEnroll} className="space-y-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEnrollType("lead");
                    setEnrollEntityId("");
                  }}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs ${
                    enrollType === "lead"
                      ? "border-primary bg-primary/10 font-semibold text-primary"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  سرنخ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEnrollType("deal");
                    setEnrollEntityId("");
                  }}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs ${
                    enrollType === "deal"
                      ? "border-primary bg-primary/10 font-semibold text-primary"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  فرصت فروش
                </button>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {enrollType === "lead" ? "سرنخ *" : "فرصت فروش *"}
                </label>
                <select
                  value={enrollEntityId}
                  onChange={(e) => setEnrollEntityId(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  required
                >
                  <option value="">انتخاب کنید...</option>
                  {enrollType === "lead"
                    ? leads.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))
                    : deals.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEnrollSeq(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={enrollSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {enrollSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  ثبت‌نام
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
