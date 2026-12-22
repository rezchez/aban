"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Edit3,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  StickyNote,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import {
  crmApi,
  type CrmFollowUps,
  type CrmNote,
  type CrmNoteComment,
  type CrmNoteType,
} from "@/lib/api/crm";
import { formatCurrency, formatNumber } from "@/lib/utils";

const VISIBILITIES = [
  { value: "private", label: "خصوصی" },
  { value: "business_public", label: "عمومی کسب‌وکار" },
  { value: "shared", label: "اشتراکی با کاربران" },
];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toDateTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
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

function visibilityLabel(value: string): string {
  return VISIBILITIES.find((v) => v.value === value)?.label || value;
}

export default function CrmNotesCalendarPage() {
  const businessId = useRequiredBusinessId();
  const { canAddSection, canDeleteSection } = useBusiness();

  const now = new Date();
  const defaultFrom = toDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
  const defaultTo = toDateInput(new Date(now.getFullYear(), now.getMonth() + 1, 0));

  const [tab, setTab] = useState<"notes" | "types" | "followups">("notes");

  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [notes, setNotes] = useState<CrmNote[]>([]);
  const [noteTypes, setNoteTypes] = useState<CrmNoteType[]>([]);
  const [followUps, setFollowUps] = useState<CrmFollowUps | null>(null);
  const [leads, setLeads] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // note modal
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<CrmNote | null>(null);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteFormError, setNoteFormError] = useState<string | null>(null);
  const [formNoteTypeId, setFormNoteTypeId] = useState("");
  const [formVisibility, setFormVisibility] = useState("private");
  const [formTitle, setFormTitle] = useState("");
  const [formBody, setFormBody] = useState("");
  const [formOccursOn, setFormOccursOn] = useState(toDateInput(now));
  const [formStartsAt, setFormStartsAt] = useState("");
  const [formEndsAt, setFormEndsAt] = useState("");
  const [formLeadId, setFormLeadId] = useState("");
  const [formSharedIds, setFormSharedIds] = useState("");

  // comments modal
  const [commentsNote, setCommentsNote] = useState<CrmNote | null>(null);
  const [comments, setComments] = useState<CrmNoteComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [commentSaving, setCommentSaving] = useState(false);

  // note type modal
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<CrmNoteType | null>(null);
  const [typeSaving, setTypeSaving] = useState(false);
  const [typeFormError, setTypeFormError] = useState<string | null>(null);
  const [typeCode, setTypeCode] = useState("");
  const [typeTitleFa, setTypeTitleFa] = useState("");
  const [typeTitleEn, setTypeTitleEn] = useState("");
  const [typeMode, setTypeMode] = useState("day_only");
  const [typeAllowComments, setTypeAllowComments] = useState(true);
  const [typeSortOrder, setTypeSortOrder] = useState("0");
  const [typeActive, setTypeActive] = useState(true);

  const loadMeta = useCallback(async () => {
    if (businessId == null) return;
    try {
      const [types, leadRes] = await Promise.all([
        crmApi.listNoteTypes(businessId),
        crmApi.listLeads(businessId, { limit: 100 }).catch(() => ({
          items: [],
          total: 0,
          page: 1,
          limit: 100,
        })),
      ]);
      setNoteTypes(types);
      setLeads((leadRes.items ?? []).map((l) => ({ id: l.id, name: l.name })));
    } catch {
      // ignore
    }
  }, [businessId]);

  const loadNotes = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const items = await crmApi.listNotes(businessId, fromDate, toDate);
      setNotes(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت یادداشت‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId, fromDate, toDate]);

  const loadFollowUps = useCallback(async () => {
    if (businessId == null) return;
    try {
      const res = await crmApi.getFollowUpsToday(businessId, 7);
      setFollowUps(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت پیگیری‌ها");
    }
  }, [businessId]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  useEffect(() => {
    if (tab === "followups") void loadFollowUps();
  }, [tab, loadFollowUps]);

  const selectedType = noteTypes.find((t) => String(t.id) === formNoteTypeId);

  function openCreateNote() {
    setEditingNote(null);
    setNoteFormError(null);
    const firstType = noteTypes[0];
    setFormNoteTypeId(firstType ? String(firstType.id) : "");
    setFormVisibility("private");
    setFormTitle("");
    setFormBody("");
    setFormOccursOn(toDateInput(new Date()));
    setFormStartsAt("");
    setFormEndsAt("");
    setFormLeadId("");
    setFormSharedIds("");
    setNoteModalOpen(true);
  }

  function openEditNote(note: CrmNote) {
    setEditingNote(note);
    setNoteFormError(null);
    setFormNoteTypeId(String(note.note_type_id));
    setFormVisibility(note.visibility || "private");
    setFormTitle(note.title || "");
    setFormBody(note.body || "");
    setFormOccursOn(
      note.occurs_on_raw
        ? String(note.occurs_on_raw).slice(0, 10)
        : note.occurs_on
        ? String(note.occurs_on).slice(0, 10)
        : toDateInput(new Date())
    );
    setFormStartsAt(toDateTimeInput(note.starts_at_raw || note.starts_at));
    setFormEndsAt(toDateTimeInput(note.ends_at_raw || note.ends_at));
    setFormLeadId(note.lead_id ? String(note.lead_id) : "");
    setFormSharedIds((note.shared_user_ids ?? []).join(","));
    setNoteModalOpen(true);
    if (businessId != null && note.visibility === "shared") {
      crmApi
        .getNote(businessId, note.id)
        .then((full) => {
          if (full.shared_user_ids && full.shared_user_ids.length > 0) {
            setFormSharedIds(full.shared_user_ids.join(","));
          }
        })
        .catch(() => undefined);
    }
  }

  async function saveNote(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!formNoteTypeId) {
      setNoteFormError("انتخاب نوع یادداشت الزامی است.");
      return;
    }
    if (!formBody.trim()) {
      setNoteFormError("متن یادداشت الزامی است.");
      return;
    }
    const mode = selectedType?.scheduling_mode || "day_only";
    if (mode === "meeting" && !formStartsAt) {
      setNoteFormError("زمان شروع جلسه الزامی است.");
      return;
    }
    if (mode !== "meeting" && !formOccursOn) {
      setNoteFormError("تاریخ یادداشت الزامی است.");
      return;
    }
    let sharedIds: number[] | null = null;
    if (formVisibility === "shared") {
      sharedIds = formSharedIds
        .split(/[,،\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => Number(s))
        .filter((n) => Number.isInteger(n) && n > 0);
      if (sharedIds.length === 0) {
        setNoteFormError("برای اشتراکی، شناسه کاربران را وارد کنید.");
        return;
      }
    }
    setNoteSaving(true);
    setNoteFormError(null);
    try {
      const payload = {
        note_type_id: Number(formNoteTypeId),
        visibility: formVisibility,
        title: formTitle.trim() || null,
        body: formBody.trim(),
        occurs_on: mode === "meeting" ? null : formOccursOn || null,
        starts_at: mode === "meeting" ? fromDateTimeInput(formStartsAt) : null,
        ends_at: mode === "meeting" ? fromDateTimeInput(formEndsAt) : null,
        lead_id: formLeadId ? Number(formLeadId) : null,
        shared_user_ids: formVisibility === "shared" ? sharedIds : null,
      };
      if (editingNote) {
        await crmApi.updateNote(businessId, editingNote.id, {
          ...payload,
          clear_lead: !formLeadId,
        });
        setInfo("یادداشت بروزرسانی شد.");
      } else {
        await crmApi.createNote(businessId, payload);
        setInfo("یادداشت ثبت شد.");
      }
      setNoteModalOpen(false);
      await loadNotes();
    } catch (err) {
      setNoteFormError(err instanceof Error ? err.message : "خطا در ذخیره یادداشت");
    } finally {
      setNoteSaving(false);
    }
  }

  async function deleteNote(note: CrmNote) {
    if (businessId == null) return;
    if (!window.confirm("حذف این یادداشت؟")) return;
    setError(null);
    try {
      await crmApi.deleteNote(businessId, note.id);
      await loadNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف یادداشت");
    }
  }

  async function openComments(note: CrmNote) {
    if (businessId == null) return;
    setCommentsNote(note);
    setComments([]);
    setCommentsError(null);
    setCommentBody("");
    setCommentsLoading(true);
    try {
      const items = await crmApi.listNoteComments(businessId, note.id);
      setComments(items);
    } catch (err) {
      setCommentsError(err instanceof Error ? err.message : "خطا در دریافت نظرات");
    } finally {
      setCommentsLoading(false);
    }
  }

  async function addComment(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null || commentsNote == null) return;
    if (!commentBody.trim()) return;
    setCommentSaving(true);
    setCommentsError(null);
    try {
      const c = await crmApi.createNoteComment(
        businessId,
        commentsNote.id,
        commentBody.trim()
      );
      setComments((prev) => [...prev, c]);
      setCommentBody("");
    } catch (err) {
      setCommentsError(err instanceof Error ? err.message : "خطا در ثبت نظر");
    } finally {
      setCommentSaving(false);
    }
  }

  async function removeComment(commentId: number) {
    if (businessId == null || commentsNote == null) return;
    if (!window.confirm("حذف این نظر؟")) return;
    try {
      await crmApi.deleteNoteComment(businessId, commentsNote.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setCommentsError(err instanceof Error ? err.message : "خطا در حذف نظر");
    }
  }

  function openTypeModal(type?: CrmNoteType) {
    setEditingType(type || null);
    setTypeFormError(null);
    if (type) {
      setTypeCode(type.code);
      setTypeTitleFa(type.title_i18n?.fa || type.title || "");
      setTypeTitleEn(type.title_i18n?.en || "");
      setTypeMode(type.scheduling_mode || "day_only");
      setTypeAllowComments(type.allow_comments);
      setTypeSortOrder(String(type.sort_order ?? 0));
      setTypeActive(type.is_active ?? true);
    } else {
      setTypeCode("");
      setTypeTitleFa("");
      setTypeTitleEn("");
      setTypeMode("day_only");
      setTypeAllowComments(true);
      setTypeSortOrder("0");
      setTypeActive(true);
    }
    setTypeModalOpen(true);
  }

  async function saveType(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!editingType && !typeCode.trim()) {
      setTypeFormError("کد نوع یادداشت الزامی است.");
      return;
    }
    if (!typeTitleFa.trim()) {
      setTypeFormError("عنوان فارسی الزامی است.");
      return;
    }
    const titleI18n: Record<string, string> = { fa: typeTitleFa.trim() };
    if (typeTitleEn.trim()) titleI18n.en = typeTitleEn.trim();
    setTypeSaving(true);
    setTypeFormError(null);
    try {
      if (editingType) {
        await crmApi.updateNoteType(businessId, editingType.id, {
          title_i18n: titleI18n,
          scheduling_mode: typeMode,
          allow_comments: typeAllowComments,
          is_active: typeActive,
          sort_order: Number(typeSortOrder || 0),
        });
        setInfo("نوع یادداشت بروزرسانی شد.");
      } else {
        await crmApi.createNoteType(businessId, {
          code: typeCode.trim(),
          title_i18n: titleI18n,
          scheduling_mode: typeMode,
          allow_comments: typeAllowComments,
          sort_order: Number(typeSortOrder || 0),
        });
        setInfo("نوع یادداشت جدید ثبت شد.");
      }
      setTypeModalOpen(false);
      await loadMeta();
    } catch (err) {
      setTypeFormError(err instanceof Error ? err.message : "خطا در ذخیره نوع یادداشت");
    } finally {
      setTypeSaving(false);
    }
  }

  async function deleteType(type: CrmNoteType) {
    if (businessId == null) return;
    if (!window.confirm(`حذف نوع یادداشت «${type.title || type.code}»؟`)) return;
    setError(null);
    try {
      await crmApi.deleteNoteType(businessId, type.id);
      await loadMeta();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف نوع یادداشت");
    }
  }

  if (businessId == null) return null;

  return (
    <DashboardShell
      pageTitle="یادداشت‌ها و تقویم CRM"
      onRefresh={() => {
        void loadNotes();
        void loadMeta();
      }}
      isLoading={loading}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl border bg-background p-1">
            {(
              [
                { key: "notes", label: "یادداشت‌ها", icon: StickyNote },
                { key: "types", label: "انواع یادداشت", icon: Tags },
                { key: "followups", label: "پیگیری‌های امروز", icon: Calendar },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    tab === t.key
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-secondary"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
          {tab === "notes" && canAddSection("crm") && (
            <button
              type="button"
              onClick={openCreateNote}
              disabled={noteTypes.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              یادداشت جدید
            </button>
          )}
          {tab === "types" && canAddSection("crm") && (
            <button
              type="button"
              onClick={() => openTypeModal()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              نوع یادداشت جدید
            </button>
          )}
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

        {tab === "notes" && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <StickyNote className="h-4 w-4 text-primary" />
                  یادداشت‌های بازه ({formatNumber(notes.length)})
                </CardTitle>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label>از</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="rounded-lg border bg-background px-2 py-1.5 font-mono text-xs outline-none focus:border-primary"
                  />
                  <label>تا</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="rounded-lg border bg-background px-2 py-1.5 font-mono text-xs outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => void loadNotes()}
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 hover:bg-secondary"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : notes.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  یادداشتی در این بازه ثبت نشده است.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {notes.map((note) => (
                    <div key={note.id} className="rounded-xl border p-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full border bg-secondary px-2 py-0.5 text-[10px]">
                              {note.note_type_title || note.note_type_code || "یادداشت"}
                            </span>
                            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] text-sky-700">
                              {visibilityLabel(note.visibility)}
                            </span>
                            {note.status && note.status !== "active" && (
                              <span className="rounded-full border px-2 py-0.5 text-[10px]">
                                {note.status}
                              </span>
                            )}
                          </div>
                          <p className="mt-2 font-semibold">
                            {note.title || "بدون عنوان"}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                            {note.body}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {note.comments_enabled && (
                            <button
                              type="button"
                              onClick={() => void openComments(note)}
                              className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                              title="نظرات"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canAddSection("crm") && (
                            <button
                              type="button"
                              onClick={() => openEditNote(note)}
                              className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                              title="ویرایش"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDeleteSection("crm") && (
                            <button
                              type="button"
                              onClick={() => void deleteNote(note)}
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                              title="حذف"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-3 border-t pt-2 text-[11px] text-muted-foreground">
                        <span>
                          {note.scheduling_mode === "meeting"
                            ? `جلسه: ${formatDateTime(note.starts_at)}${
                                note.ends_at ? ` تا ${formatDateTime(note.ends_at)}` : ""
                              }`
                            : `تاریخ: ${formatDate(note.occurs_on)}`}
                        </span>
                        {note.lead_name && (
                          <span>
                            سرنخ: {note.lead_name}
                            {note.lead_code ? ` (${note.lead_code})` : ""}
                          </span>
                        )}
                        {note.created_by_name && <span>ثبت: {note.created_by_name}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {tab === "types" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Tags className="h-4 w-4 text-primary" />
                انواع یادداشت ({formatNumber(noteTypes.length)})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {noteTypes.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  نوع یادداشتی تعریف نشده است.
                </div>
              ) : (
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full min-w-[640px] text-right text-xs">
                    <thead className="border-b bg-secondary/50 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">کد</th>
                        <th className="px-3 py-2.5 font-medium">عنوان</th>
                        <th className="px-3 py-2.5 font-medium">حالت زمان‌بندی</th>
                        <th className="px-3 py-2.5 font-medium">نظرات</th>
                        <th className="px-3 py-2.5 font-medium">ترتیب</th>
                        <th className="px-3 py-2.5 font-medium">سیستمی</th>
                        <th className="px-3 py-2.5 font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {noteTypes.map((t) => (
                        <tr key={t.id} className="hover:bg-secondary/30">
                          <td className="px-3 py-2.5 font-mono text-[11px]">
                            {t.code}
                          </td>
                          <td className="px-3 py-2.5 font-medium">
                            {t.title || t.title_i18n?.fa || "—"}
                          </td>
                          <td className="px-3 py-2.5">
                            {t.scheduling_mode === "meeting" ? "جلسه" : "روزانه"}
                          </td>
                          <td className="px-3 py-2.5">
                            {t.allow_comments ? "فعال" : "غیرفعال"}
                          </td>
                          <td className="px-3 py-2.5 font-mono">{t.sort_order}</td>
                          <td className="px-3 py-2.5">
                            {t.is_system ? "بله" : "خیر"}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1">
                              {canAddSection("crm") && (
                                <button
                                  type="button"
                                  onClick={() => openTypeModal(t)}
                                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                  title="ویرایش"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canDeleteSection("crm") && !t.is_system && (
                                <button
                                  type="button"
                                  onClick={() => void deleteType(t)}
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
        )}

        {tab === "followups" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  پیگیری سرنخ‌ها ({formatNumber(followUps?.leads.length ?? 0)})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!followUps || followUps.leads.length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    پیگیری سرنخی در بازه امروز تا ۷ روز آینده وجود ندارد.
                  </div>
                ) : (
                  <div className="divide-y">
                    {followUps.leads.map((lead) => (
                      <div
                        key={lead.id}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-medium">{lead.name}</p>
                          <p className="text-muted-foreground">
                            {lead.stage_name || "—"}
                            {lead.mobile ? ` • ${lead.mobile}` : ""}
                          </p>
                        </div>
                        <span className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                          {formatDateTime(lead.next_follow_up_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <Link
                  href={buildBusinessPath(businessId, "crm/leads")}
                  className="mt-3 inline-block text-xs text-primary hover:underline"
                >
                  مشاهده سرنخ‌ها
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  پیگیری فرصت‌ها ({formatNumber(followUps?.deals.length ?? 0)})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!followUps || followUps.deals.length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    پیگیری فرصتی در بازه امروز تا ۷ روز آینده وجود ندارد.
                  </div>
                ) : (
                  <div className="divide-y">
                    {followUps.deals.map((deal) => (
                      <div
                        key={deal.id}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-medium">{deal.title}</p>
                          <p className="text-muted-foreground">
                            {deal.person_name || "—"} • {formatCurrency(deal.amount)}
                          </p>
                        </div>
                        <span className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                          {formatDateTime(deal.next_follow_up_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <Link
                  href={buildBusinessPath(businessId, "crm/deals")}
                  className="mt-3 inline-block text-xs text-primary hover:underline"
                >
                  مشاهده فرصت‌ها
                </Link>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Note modal */}
      {noteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setNoteModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                {editingNote ? "ویرایش یادداشت" : "یادداشت جدید"}
              </h3>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {noteFormError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {noteFormError}
              </div>
            )}
            <form onSubmit={saveNote} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">نوع یادداشت *</label>
                  <select
                    value={formNoteTypeId}
                    onChange={(e) => setFormNoteTypeId(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">انتخاب نوع...</option>
                    {noteTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title || t.code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">سطح دسترسی</label>
                  <select
                    value={formVisibility}
                    onChange={(e) => setFormVisibility(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    {VISIBILITIES.map((v) => (
                      <option key={v.value} value={v.value}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formVisibility === "shared" && (
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    شناسه کاربران (با کاما جدا کنید) *
                  </label>
                  <input
                    type="text"
                    value={formSharedIds}
                    onChange={(e) => setFormSharedIds(e.target.value)}
                    dir="ltr"
                    placeholder="12, 15"
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium">عنوان</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">متن یادداشت *</label>
                <textarea
                  rows={4}
                  value={formBody}
                  onChange={(e) => setFormBody(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  required
                />
              </div>

              {selectedType?.scheduling_mode === "meeting" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">شروع *</label>
                    <input
                      type="datetime-local"
                      value={formStartsAt}
                      onChange={(e) => setFormStartsAt(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">پایان</label>
                    <input
                      type="datetime-local"
                      value={formEndsAt}
                      onChange={(e) => setFormEndsAt(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium">تاریخ *</label>
                  <input
                    type="date"
                    value={formOccursOn}
                    onChange={(e) => setFormOccursOn(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium">
                  سرنخ مرتبط (اختیاری)
                </label>
                <select
                  value={formLeadId}
                  onChange={(e) => setFormLeadId(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="">بدون سرنخ</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setNoteModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={noteSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {noteSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingNote ? "بروزرسانی" : "ثبت یادداشت"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Comments modal */}
      {commentsNote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setCommentsNote(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                نظرات: {commentsNote.title || "یادداشت"}
              </h3>
              <button
                type="button"
                onClick={() => setCommentsNote(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {commentsError && (
              <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {commentsError}
              </div>
            )}
            {commentsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : comments.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                نظری ثبت نشده است.
              </p>
            ) : (
              <div className="divide-y">
                {comments.map((c) => (
                  <div key={c.id} className="flex items-start justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <p>{c.body}</p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {c.created_by_name || "کاربر"} • {formatDateTime(c.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeComment(c.id)}
                      className="rounded-lg p-1 text-rose-600 hover:bg-rose-500/10"
                      title="حذف نظر"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={addComment} className="mt-4 space-y-2 border-t pt-4">
              <textarea
                rows={2}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="نظر خود را بنویسید..."
                className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={commentSaving || !commentBody.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {commentSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  ثبت نظر
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Note type modal */}
      {typeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setTypeModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                {editingType ? "ویرایش نوع یادداشت" : "نوع یادداشت جدید"}
              </h3>
              <button
                type="button"
                onClick={() => setTypeModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {typeFormError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {typeFormError}
              </div>
            )}
            <form onSubmit={saveType} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium">کد *</label>
                <input
                  type="text"
                  value={typeCode}
                  onChange={(e) => setTypeCode(e.target.value)}
                  disabled={Boolean(editingType)}
                  dir="ltr"
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary disabled:opacity-60"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">عنوان فارسی *</label>
                <input
                  type="text"
                  value={typeTitleFa}
                  onChange={(e) => setTypeTitleFa(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">عنوان انگلیسی</label>
                <input
                  type="text"
                  value={typeTitleEn}
                  onChange={(e) => setTypeTitleEn(e.target.value)}
                  dir="ltr"
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">حالت زمان‌بندی</label>
                  <select
                    value={typeMode}
                    onChange={(e) => setTypeMode(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="day_only">روزانه</option>
                    <option value="meeting">جلسه (بازه زمانی)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">ترتیب</label>
                  <input
                    type="number"
                    min={0}
                    value={typeSortOrder}
                    onChange={(e) => setTypeSortOrder(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={typeAllowComments}
                    onChange={(e) => setTypeAllowComments(e.target.checked)}
                  />
                  امکان ثبت نظر
                </label>
                {editingType && (
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={typeActive}
                      onChange={(e) => setTypeActive(e.target.checked)}
                    />
                    فعال
                  </label>
                )}
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setTypeModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={typeSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {typeSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingType ? "بروزرسانی" : "ایجاد"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
