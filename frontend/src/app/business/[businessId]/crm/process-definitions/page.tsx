"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Edit3,
  GitBranch,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBusiness } from "@/components/business/BusinessContext";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  crmApi,
  type CrmProcessDefinition,
  type CrmProcessStage,
} from "@/lib/api/crm";
import { formatNumber } from "@/lib/utils";

const PROCESS_TYPES = [
  { value: "lead_funnel", label: "قیف سرنخ" },
  { value: "sales_pipeline", label: "پایپلاین فروش" },
  { value: "activity_type", label: "نوع فعالیت" },
  { value: "lead_source", label: "منبع سرنخ" },
];

function processTypeLabel(value: string): string {
  return PROCESS_TYPES.find((p) => p.value === value)?.label || value;
}

export default function CrmProcessDefinitionsPage() {
  const businessId = useRequiredBusinessId();
  const { canAddSection, canDeleteSection } = useBusiness();

  const [definitions, setDefinitions] = useState<CrmProcessDefinition[]>([]);
  const [filterType, setFilterType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [stages, setStages] = useState<CrmProcessStage[]>([]);
  const [stagesLoading, setStagesLoading] = useState(false);

  // definition modal
  const [defModalOpen, setDefModalOpen] = useState(false);
  const [editingDef, setEditingDef] = useState<CrmProcessDefinition | null>(null);
  const [defSaving, setDefSaving] = useState(false);
  const [defError, setDefError] = useState<string | null>(null);
  const [defType, setDefType] = useState("lead_funnel");
  const [defCode, setDefCode] = useState("");
  const [defName, setDefName] = useState("");
  const [defDescription, setDefDescription] = useState("");
  const [defIsDefault, setDefIsDefault] = useState(false);
  const [defIsActive, setDefIsActive] = useState(true);

  // stage modal
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [editingStage, setEditingStage] = useState<CrmProcessStage | null>(null);
  const [stageSaving, setStageSaving] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);
  const [stageCode, setStageCode] = useState("");
  const [stageName, setStageName] = useState("");
  const [stageOrder, setStageOrder] = useState("0");
  const [stageColor, setStageColor] = useState("#3b82f6");
  const [stageWin, setStageWin] = useState(false);
  const [stageLost, setStageLost] = useState(false);
  const [stageTransitions, setStageTransitions] = useState("");

  const loadDefinitions = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await crmApi.listProcessDefinitions(businessId, {
        process_type: filterType || undefined,
      });
      setDefinitions(res);
      setSelectedId((prev) => {
        if (prev != null && res.some((d) => d.id === prev)) return prev;
        return res[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت فرایندها");
    } finally {
      setLoading(false);
    }
  }, [businessId, filterType]);

  const loadStages = useCallback(
    async (definitionId: number) => {
      if (businessId == null) return;
      setStagesLoading(true);
      try {
        const res = await crmApi.listStages(businessId, definitionId);
        setStages(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : "خطا در دریافت مراحل");
        setStages([]);
      } finally {
        setStagesLoading(false);
      }
    },
    [businessId]
  );

  useEffect(() => {
    void loadDefinitions();
  }, [loadDefinitions]);

  useEffect(() => {
    if (selectedId == null) {
      setStages([]);
      return;
    }
    void loadStages(selectedId);
  }, [selectedId, loadStages]);

  const selectedDef = useMemo(
    () => definitions.find((d) => d.id === selectedId) || null,
    [definitions, selectedId]
  );

  function openDefModal(def?: CrmProcessDefinition) {
    setEditingDef(def || null);
    setDefError(null);
    if (def) {
      setDefType(def.process_type);
      setDefCode(def.code);
      setDefName(def.name);
      setDefDescription(def.description || "");
      setDefIsDefault(def.is_default);
      setDefIsActive(def.is_active);
    } else {
      setDefType(filterType || "lead_funnel");
      setDefCode("");
      setDefName("");
      setDefDescription("");
      setDefIsDefault(false);
      setDefIsActive(true);
    }
    setDefModalOpen(true);
  }

  async function saveDefinition(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!editingDef && !defCode.trim()) {
      setDefError("کد فرایند الزامی است.");
      return;
    }
    if (!defName.trim()) {
      setDefError("نام فرایند الزامی است.");
      return;
    }
    setDefSaving(true);
    setDefError(null);
    try {
      if (editingDef) {
        await crmApi.updateProcessDefinition(businessId, editingDef.id, {
          name: defName.trim(),
          description: defDescription.trim() || null,
          is_default: defIsDefault,
          is_active: defIsActive,
        });
        setInfo("فرایند بروزرسانی شد.");
      } else {
        const created = await crmApi.createProcessDefinition(businessId, {
          process_type: defType,
          code: defCode.trim(),
          name: defName.trim(),
          description: defDescription.trim() || null,
          is_default: defIsDefault,
          is_active: defIsActive,
        });
        setSelectedId(created.id);
        setInfo("فرایند جدید ایجاد شد. اکنون مراحل آن را تعریف کنید.");
      }
      setDefModalOpen(false);
      await loadDefinitions();
    } catch (err) {
      setDefError(err instanceof Error ? err.message : "خطا در ذخیره فرایند");
    } finally {
      setDefSaving(false);
    }
  }

  async function deleteDefinition(def: CrmProcessDefinition) {
    if (businessId == null) return;
    if (!window.confirm(`حذف فرایند «${def.name}» و همه مراحل آن؟`)) return;
    setError(null);
    try {
      await crmApi.deleteProcessDefinition(businessId, def.id);
      if (selectedId === def.id) setSelectedId(null);
      await loadDefinitions();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف فرایند");
    }
  }

  function openStageModal(stage?: CrmProcessStage) {
    setEditingStage(stage || null);
    setStageError(null);
    if (stage) {
      setStageCode(stage.stage_code);
      setStageName(stage.name);
      setStageOrder(String(stage.order_index ?? 0));
      setStageColor(stage.color || "#3b82f6");
      setStageWin(stage.is_win);
      setStageLost(stage.is_lost);
      setStageTransitions((stage.allow_transition_to ?? []).join(", "));
    } else {
      setStageCode("");
      setStageName("");
      setStageOrder(String(stages.length));
      setStageColor("#3b82f6");
      setStageWin(false);
      setStageLost(false);
      setStageTransitions("");
    }
    setStageModalOpen(true);
  }

  async function saveStage(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null || selectedId == null) return;
    if (!stageCode.trim()) {
      setStageError("کد مرحله الزامی است.");
      return;
    }
    if (!stageName.trim()) {
      setStageError("نام مرحله الزامی است.");
      return;
    }
    if (stageWin && stageLost) {
      setStageError("مرحله نمی‌تواند هم‌زمان برد و باخت باشد.");
      return;
    }
    const transitions = stageTransitions
      .split(/[,،\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setStageSaving(true);
    setStageError(null);
    try {
      const payload = {
        stage_code: stageCode.trim(),
        name: stageName.trim(),
        order_index: Number(stageOrder || 0),
        color: stageColor || null,
        is_win: stageWin,
        is_lost: stageLost,
        allow_transition_to: transitions.length > 0 ? transitions : null,
      };
      if (editingStage) {
        await crmApi.updateStage(businessId, selectedId, editingStage.id, payload);
        setInfo("مرحله بروزرسانی شد.");
      } else {
        await crmApi.createStage(businessId, selectedId, payload);
        setInfo("مرحله جدید اضافه شد.");
      }
      setStageModalOpen(false);
      await loadStages(selectedId);
    } catch (err) {
      setStageError(err instanceof Error ? err.message : "خطا در ذخیره مرحله");
    } finally {
      setStageSaving(false);
    }
  }

  async function deleteStage(stage: CrmProcessStage) {
    if (businessId == null || selectedId == null) return;
    if (!window.confirm(`حذف مرحله «${stage.name}»؟`)) return;
    setError(null);
    try {
      await crmApi.deleteStage(businessId, selectedId, stage.id);
      await loadStages(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف مرحله");
    }
  }

  if (businessId == null) return null;

  return (
    <DashboardShell
      pageTitle="فرایندها و مراحل قیف CRM"
      onRefresh={() => void loadDefinitions()}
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

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Definitions list */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <GitBranch className="h-4 w-4 text-primary" />
                  فرایندها ({formatNumber(definitions.length)})
                </CardTitle>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void loadDefinitions()}
                    className="rounded-lg border p-1.5 text-muted-foreground hover:bg-secondary"
                    title="به‌روزرسانی"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  {canAddSection("crm") && (
                    <button
                      type="button"
                      onClick={() => openDefModal()}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-medium text-primary-foreground hover:opacity-90"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      فرایند جدید
                    </button>
                  )}
                </div>
              </div>
              <div className="pt-2">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="">همه انواع فرایند</option>
                  {PROCESS_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : definitions.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  فرایندی تعریف نشده است.
                </div>
              ) : (
                <div className="max-h-[28rem] divide-y overflow-y-auto">
                  {definitions.map((def) => (
                    <div
                      key={def.id}
                      onClick={() => setSelectedId(def.id)}
                      className={`flex cursor-pointer items-start justify-between gap-2 px-2 py-3 text-xs ${
                        selectedId === def.id
                          ? "rounded-xl bg-primary/5"
                          : "hover:bg-secondary/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{def.name}</p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {def.code} • {processTypeLabel(def.process_type)}
                        </p>
                        {def.description && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {def.description}
                          </p>
                        )}
                        <div className="mt-1 flex flex-wrap gap-1">
                          {def.is_default && (
                            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-1.5 py-0.5 text-[9px] text-indigo-700">
                              پیش‌فرض
                            </span>
                          )}
                          <span
                            className={`rounded-full border px-1.5 py-0.5 text-[9px] ${
                              def.is_active
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                                : "border-slate-500/30 bg-slate-500/10 text-slate-600"
                            }`}
                          >
                            {def.is_active ? "فعال" : "غیرفعال"}
                          </span>
                        </div>
                      </div>
                      <div
                        className="flex shrink-0 items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canAddSection("crm") && (
                          <button
                            type="button"
                            onClick={() => openDefModal(def)}
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                            title="ویرایش"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDeleteSection("crm") && (
                          <button
                            type="button"
                            onClick={() => void deleteDefinition(def)}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                            title="حذف"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Stages */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  {selectedDef
                    ? `مراحل: ${selectedDef.name} (${formatNumber(stages.length)})`
                    : "مراحل فرایند"}
                </CardTitle>
                {selectedDef && canAddSection("crm") && (
                  <button
                    type="button"
                    onClick={() => openStageModal()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                  >
                    <Plus className="h-4 w-4" />
                    مرحله جدید
                  </button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {selectedDef == null ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  یک فرایند را از فهرست انتخاب کنید تا مراحل آن نمایش داده شود.
                </div>
              ) : stagesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : stages.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  مرحله‌ای برای این فرایند تعریف نشده است.
                </div>
              ) : (
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full min-w-[640px] text-right text-xs">
                    <thead className="border-b bg-secondary/50 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">ترتیب</th>
                        <th className="px-3 py-2.5 font-medium">نام مرحله</th>
                        <th className="px-3 py-2.5 font-medium">کد</th>
                        <th className="px-3 py-2.5 font-medium">نوع</th>
                        <th className="px-3 py-2.5 font-medium">انتقال مجاز به</th>
                        <th className="px-3 py-2.5 font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {stages.map((stage) => (
                        <tr key={stage.id} className="hover:bg-secondary/30">
                          <td className="px-3 py-2.5 font-mono">
                            {stage.order_index}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="inline-flex items-center gap-2 font-medium">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: stage.color || "#94a3b8" }}
                              />
                              {stage.name}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px]">
                            {stage.stage_code}
                          </td>
                          <td className="px-3 py-2.5">
                            {stage.is_win ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-700">
                                <ShieldCheck className="h-3 w-3" />
                                برد
                              </span>
                            ) : stage.is_lost ? (
                              <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-700">
                                باخت
                              </span>
                            ) : (
                              <span className="rounded-full border bg-secondary px-2 py-0.5 text-[10px]">
                                عادی
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-muted-foreground">
                            {(stage.allow_transition_to ?? []).join("، ") || "—"}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1">
                              {canAddSection("crm") && (
                                <button
                                  type="button"
                                  onClick={() => openStageModal(stage)}
                                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                  title="ویرایش"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canDeleteSection("crm") && (
                                <button
                                  type="button"
                                  onClick={() => void deleteStage(stage)}
                                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                                  title="حذف"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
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
      </div>

      {/* Definition modal */}
      {defModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setDefModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                {editingDef ? "ویرایش فرایند" : "فرایند جدید"}
              </h3>
              <button
                type="button"
                onClick={() => setDefModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {defError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {defError}
              </div>
            )}
            <form onSubmit={saveDefinition} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">نوع فرایند *</label>
                  <select
                    value={defType}
                    onChange={(e) => setDefType(e.target.value)}
                    disabled={Boolean(editingDef)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary disabled:opacity-60"
                  >
                    {PROCESS_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">کد *</label>
                  <input
                    type="text"
                    value={defCode}
                    onChange={(e) => setDefCode(e.target.value)}
                    disabled={Boolean(editingDef)}
                    dir="ltr"
                    placeholder="مثال: sales_pipeline_main"
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary disabled:opacity-60"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">نام *</label>
                <input
                  type="text"
                  value={defName}
                  onChange={(e) => setDefName(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">توضیحات</label>
                <textarea
                  rows={2}
                  value={defDescription}
                  onChange={(e) => setDefDescription(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={defIsDefault}
                    onChange={(e) => setDefIsDefault(e.target.checked)}
                  />
                  فرایند پیش‌فرض
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={defIsActive}
                    onChange={(e) => setDefIsActive(e.target.checked)}
                  />
                  فعال
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setDefModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={defSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {defSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingDef ? "بروزرسانی" : "ایجاد فرایند"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stage modal */}
      {stageModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setStageModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                {editingStage ? "ویرایش مرحله" : "مرحله جدید"}
              </h3>
              <button
                type="button"
                onClick={() => setStageModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {stageError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {stageError}
              </div>
            )}
            <form onSubmit={saveStage} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">کد مرحله *</label>
                  <input
                    type="text"
                    value={stageCode}
                    onChange={(e) => setStageCode(e.target.value)}
                    dir="ltr"
                    placeholder="مثال: new / negotiation"
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">نام مرحله *</label>
                  <input
                    type="text"
                    value={stageName}
                    onChange={(e) => setStageName(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">ترتیب</label>
                  <input
                    type="number"
                    min={0}
                    value={stageOrder}
                    onChange={(e) => setStageOrder(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">رنگ</label>
                  <input
                    type="color"
                    value={stageColor}
                    onChange={(e) => setStageColor(e.target.value)}
                    className="h-9 w-full rounded-xl border bg-background px-1 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  کدهای مرحله مجاز برای انتقال (با کاما)
                </label>
                <input
                  type="text"
                  value={stageTransitions}
                  onChange={(e) => setStageTransitions(e.target.value)}
                  dir="ltr"
                  placeholder="contacted, proposal"
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={stageWin}
                    onChange={(e) => {
                      setStageWin(e.target.checked);
                      if (e.target.checked) setStageLost(false);
                    }}
                  />
                  مرحله برد (Won)
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={stageLost}
                    onChange={(e) => {
                      setStageLost(e.target.checked);
                      if (e.target.checked) setStageWin(false);
                    }}
                  />
                  مرحله باخت (Lost)
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setStageModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={stageSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {stageSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingStage ? "بروزرسانی" : "افزودن مرحله"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
