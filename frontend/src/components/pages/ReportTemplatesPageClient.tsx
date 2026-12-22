"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Code,
  Eye,
  FileText,
  History,
  LayoutTemplate,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Star,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent } from "@/components/ui/card";
import { useBusiness } from "@/components/business/BusinessContext";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  reportTemplatesApi,
  type ReportTemplateDetail,
  type ReportTemplatePayload,
  type ReportTemplateSchema,
  type ReportTemplateScope,
  type ReportTemplateStatusEvent,
  type ReportTemplateSummary,
  type TemplateGalleryItem,
} from "@/lib/api/report-templates";
import { formatNumber } from "@/lib/utils";

const STATUS_LABELS: Record<string, string> = {
  draft: "پیش‌نویس",
  in_review: "در انتظار بررسی",
  approved: "تأیید شده",
  published: "منتشر شده",
  deprecated: "منسوخ",
};

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-slate-500/15 text-slate-700",
  in_review: "bg-amber-500/15 text-amber-700",
  approved: "bg-sky-500/15 text-sky-700",
  published: "bg-emerald-500/15 text-emerald-700",
  deprecated: "bg-rose-500/15 text-rose-700",
};

const ENGINE_LABELS: Record<string, string> = {
  jinja2: "قالب HTML/Jinja",
  builder: "طراحی بلوکی (Builder)",
  template_v2: "استودیو v2",
};

const PAPER_SIZES = ["A4", "A5", "A3", "Letter", "Legal", "80mm", "58mm"];

function statusLabel(status?: string | null): string {
  if (!status) return "—";
  return STATUS_LABELS[status] ?? status;
}

function statusStyle(status?: string | null): string {
  return STATUS_STYLES[status ?? ""] ?? "bg-secondary text-foreground";
}

function parseScopeId(scopeId: string): { module_key: string; subtype?: string } {
  const idx = scopeId.indexOf(":");
  if (idx === -1) return { module_key: scopeId };
  const module_key = scopeId.slice(0, idx);
  const rawSub = scopeId.slice(idx + 1);
  return { module_key, subtype: rawSub && rawSub !== "none" ? rawSub : undefined };
}

function scopeIdOf(moduleKey: string, subtype?: string | null): string {
  return `${moduleKey}:${subtype || "none"}`;
}

function scopeLabel(scope: ReportTemplateScope): string {
  return scope.label_fa;
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fa-IR");
}

function numericMargins(
  margins?: Record<string, number | string> | null
): Record<string, number> | undefined {
  if (!margins) return undefined;
  const out: Record<string, number> = {};
  for (const key of ["top", "right", "bottom", "left"]) {
    const val = margins[key];
    if (val != null && val !== "") {
      const n = Number(val);
      if (!Number.isNaN(n)) out[key] = n;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

interface EditorState {
  id: number | null;
  module_key: string;
  subtype: string;
  name: string;
  description: string;
  engine: string;
  content_html: string;
  content_css: string;
  header_html: string;
  footer_html: string;
  paper_size: string;
  orientation: string;
  margin_top: string;
  margin_right: string;
  margin_bottom: string;
  margin_left: string;
  assets_text: string;
}

const EMPTY_EDITOR: EditorState = {
  id: null,
  module_key: "invoices",
  subtype: "list",
  name: "",
  description: "",
  engine: "jinja2",
  content_html:
    '<div dir="rtl" style="font-family: Tahoma, sans-serif; padding: 16px;">\n  <h1>{{ title_text }}</h1>\n  <p>{{ date_now }}</p>\n</div>',
  content_css: "",
  header_html: "",
  footer_html: "",
  paper_size: "A4",
  orientation: "portrait",
  margin_top: "10",
  margin_right: "10",
  margin_bottom: "10",
  margin_left: "10",
  assets_text: "{}",
};

interface PreviewState {
  name: string;
  loading: boolean;
  html: string;
  error: string | null;
  pdfUrl: string | null;
  pdfLoading: boolean;
  pdfError: string | null;
  tab: "html" | "pdf";
}

export default function ReportTemplatesPage() {
  const businessId = useRequiredBusinessId();
  const { isOwner, permissions, canAddSection } = useBusiness();

  const [templates, setTemplates] = useState<ReportTemplateSummary[]>([]);
  const [scopes, setScopes] = useState<ReportTemplateScope[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [scopeFilter, setScopeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const [menuId, setMenuId] = useState<number | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editor, setEditor] = useState<EditorState>(EMPTY_EDITOR);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [preview, setPreview] = useState<PreviewState | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [historyState, setHistoryState] = useState<{
    name: string;
    loading: boolean;
    events: ReportTemplateStatusEvent[];
  } | null>(null);

  const [schemaOpen, setSchemaOpen] = useState(false);
  const [schemaScope, setSchemaScope] = useState("");
  const [schemaData, setSchemaData] = useState<ReportTemplateSchema | null>(null);
  const [schemaLoading, setSchemaLoading] = useState(false);
  const [schemaError, setSchemaError] = useState<string | null>(null);

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryItems, setGalleryItems] = useState<TemplateGalleryItem[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [galleryUsingId, setGalleryUsingId] = useState<string | null>(null);

  const [transitionTarget, setTransitionTarget] = useState<{
    template: ReportTemplateSummary;
    toStatus: string;
  } | null>(null);
  const [transitionReason, setTransitionReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ReportTemplateSummary | null>(null);

  const rtPerms = permissions?.report_templates;
  const hasRtPerm = useCallback(
    (key: string) => {
      if (isOwner) return true;
      if (typeof rtPerms === "boolean") return rtPerms;
      return Boolean(rtPerms?.[key] || rtPerms?.["all"]);
    },
    [isOwner, rtPerms]
  );
  const canWrite = isOwner || hasRtPerm("write") || canAddSection("report_templates");
  const canApprove = isOwner || hasRtPerm("approve");

  const loadScopes = useCallback(async () => {
    if (businessId == null) return;
    try {
      const items = await reportTemplatesApi.scopeCatalog(businessId);
      setScopes(items);
    } catch {
      setScopes([]);
    }
  }, [businessId]);

  const loadTemplates = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const scope = scopeFilter ? parseScopeId(scopeFilter) : null;
      const items = await reportTemplatesApi.list(businessId, {
        module_key: scope?.module_key,
        subtype: scope?.subtype,
        status: statusFilter || undefined,
      });
      setTemplates(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت قالب‌های گزارش");
    } finally {
      setLoading(false);
    }
  }, [businessId, scopeFilter, statusFilter]);

  useEffect(() => {
    void loadScopes();
  }, [loadScopes]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter((t) =>
      `${t.name} ${t.description ?? ""} ${t.module_key} ${t.subtype ?? ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [templates, search]);

  function findScopeId(moduleKey: string, subtype?: string | null): string {
    const id = scopeIdOf(moduleKey, subtype);
    if (scopes.some((s) => s.scope_id === id)) return id;
    const fallback = scopes.find(
      (s) => s.module_key === moduleKey && (s.subtype ?? null) === (subtype ?? null)
    );
    return fallback?.scope_id ?? id;
  }

  function openCreate() {
    const base = { ...EMPTY_EDITOR };
    if (scopeFilter) {
      const parsed = parseScopeId(scopeFilter);
      base.module_key = parsed.module_key;
      base.subtype = parsed.subtype ?? "";
    } else if (scopes.length > 0) {
      base.module_key = scopes[0].module_key;
      base.subtype = scopes[0].subtype ?? "";
    }
    setEditor(base);
    setFormError(null);
    setEditorOpen(true);
  }

  async function openEdit(item: ReportTemplateSummary) {
    if (businessId == null) return;
    setMenuId(null);
    setError(null);
    try {
      const full: ReportTemplateDetail = await reportTemplatesApi.get(businessId, item.id);
      const margins = full.margins ?? {};
      setEditor({
        id: full.id,
        module_key: full.module_key,
        subtype: full.subtype ?? "",
        name: full.name ?? "",
        description: full.description ?? "",
        engine: (full.engine || "jinja2").toLowerCase(),
        content_html: full.content_html ?? "",
        content_css: full.content_css ?? "",
        header_html: full.header_html ?? "",
        footer_html: full.footer_html ?? "",
        paper_size: full.paper_size ?? "A4",
        orientation: full.orientation ?? "portrait",
        margin_top: margins.top != null ? String(margins.top) : "10",
        margin_right: margins.right != null ? String(margins.right) : "10",
        margin_bottom: margins.bottom != null ? String(margins.bottom) : "10",
        margin_left: margins.left != null ? String(margins.left) : "10",
        assets_text: JSON.stringify(full.assets ?? {}, null, 2),
      });
      setFormError(null);
      setEditorOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت جزئیات قالب");
    }
  }

  function updateEditor<K extends keyof EditorState>(key: K, value: EditorState[K]) {
    setEditor((prev) => ({ ...prev, [key]: value }));
  }

  function handleScopeChange(scopeId: string) {
    const parsed = parseScopeId(scopeId);
    setEditor((prev) => ({
      ...prev,
      module_key: parsed.module_key,
      subtype: parsed.subtype ?? "",
    }));
  }

  async function handleSaveEditor(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    setFormError(null);
    if (!editor.module_key.trim()) {
      setFormError("انتخاب حوزه قالب الزامی است");
      return;
    }
    if (!editor.name.trim()) {
      setFormError("نام قالب الزامی است");
      return;
    }
    const engine = editor.engine || "jinja2";
    const contentHtml = editor.content_html.trim()
      ? editor.content_html
      : engine === "jinja2"
        ? ""
        : "<html><body></body></html>";
    if (engine === "jinja2" && !contentHtml.trim()) {
      setFormError("محتوای HTML قالب الزامی است");
      return;
    }
    let assets: Record<string, unknown> = {};
    try {
      const parsed: unknown = editor.assets_text.trim()
        ? JSON.parse(editor.assets_text)
        : {};
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        throw new Error("assets must be a JSON object");
      }
      assets = parsed as Record<string, unknown>;
    } catch {
      setFormError("ساختار JSON دارایی‌ها (assets) نامعتبر است");
      return;
    }

    const margins: Record<string, number> = {};
    for (const [key, raw] of [
      ["top", editor.margin_top],
      ["right", editor.margin_right],
      ["bottom", editor.margin_bottom],
      ["left", editor.margin_left],
    ] as [string, string][]) {
      if (raw.trim() !== "") {
        const n = Number(raw);
        if (Number.isNaN(n)) {
          setFormError("مقادیر حاشیه باید عدد باشند");
          return;
        }
        margins[key] = n;
      }
    }

    const payload: ReportTemplatePayload = {
      module_key: editor.module_key,
      subtype: editor.subtype || null,
      name: editor.name.trim(),
      description: editor.description.trim() || null,
      engine,
      content_html: contentHtml,
      content_css: editor.content_css || null,
      header_html: editor.header_html || null,
      footer_html: editor.footer_html || null,
      paper_size: editor.paper_size || null,
      orientation: editor.orientation || null,
      margins: Object.keys(margins).length ? margins : null,
      assets,
    };

    setSaving(true);
    try {
      if (editor.id != null) {
        await reportTemplatesApi.update(businessId, editor.id, payload);
        setMessage("قالب گزارش با موفقیت به‌روزرسانی شد.");
      } else {
        await reportTemplatesApi.create(businessId, payload);
        setMessage("قالب گزارش جدید ایجاد شد.");
      }
      setEditorOpen(false);
      await loadTemplates();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره قالب گزارش");
    } finally {
      setSaving(false);
    }
  }

  async function runAction(key: string, fn: () => Promise<void>, success?: string) {
    setBusyAction(key);
    setError(null);
    setMessage(null);
    try {
      await fn();
      if (success) setMessage(success);
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "عملیات ناموفق بود");
    } finally {
      setBusyAction(null);
    }
  }

  function requestTransition(item: ReportTemplateSummary, toStatus: string) {
    setMenuId(null);
    if (toStatus === "draft" || toStatus === "deprecated") {
      setTransitionReason("");
      setTransitionTarget({ template: item, toStatus });
      return;
    }
    void runAction(
      `transition-${item.id}-${toStatus}`,
      async () => {
        if (businessId == null) return;
        await reportTemplatesApi.transition(businessId, item.id, toStatus);
      },
      `وضعیت قالب به «${statusLabel(toStatus)}» تغییر یافت.`
    );
  }

  async function confirmTransition() {
    if (businessId == null || !transitionTarget) return;
    const { template, toStatus } = transitionTarget;
    if (toStatus === "draft" || toStatus === "deprecated") {
      if (!transitionReason.trim()) {
        setError("ثبت دلیل برای این تغییر وضعیت الزامی است.");
        return;
      }
    }
    setBusyAction(`transition-${template.id}-${toStatus}`);
    setError(null);
    setMessage(null);
    try {
      await reportTemplatesApi.transition(
        businessId,
        template.id,
        toStatus,
        transitionReason.trim() || undefined
      );
      setTransitionTarget(null);
      setMessage(`وضعیت قالب به «${statusLabel(toStatus)}» تغییر یافت.`);
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تغییر وضعیت قالب");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTogglePublish(item: ReportTemplateSummary) {
    if (businessId == null) return;
    setMenuId(null);
    const publishing = item.status !== "published";
    if (publishing && item.status !== "approved") {
      setError("برای انتشار، قالب باید ابتدا تأیید شده باشد.");
      return;
    }
    await runAction(
      `publish-${item.id}`,
      async () => {
        await reportTemplatesApi.publish(businessId, item.id, publishing);
      },
      publishing ? "قالب منتشر شد." : "انتشار قالب لغو شد."
    );
  }

  async function handleSetDefault(item: ReportTemplateSummary) {
    if (businessId == null) return;
    setMenuId(null);
    await runAction(
      `default-${item.id}`,
      async () => {
        await reportTemplatesApi.setDefault(businessId, {
          module_key: item.module_key,
          subtype: item.subtype ?? null,
          template_id: item.id,
        });
      },
      "قالب پیش‌فرض این حوزه تنظیم شد."
    );
  }

  async function handleDelete() {
    if (businessId == null || !deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    await runAction(
      `delete-${id}`,
      async () => {
        await reportTemplatesApi.remove(businessId, id);
      },
      "قالب حذف شد."
    );
  }

  async function openHistory(item: ReportTemplateSummary) {
    if (businessId == null) return;
    setMenuId(null);
    setHistoryState({ name: item.name, loading: true, events: [] });
    try {
      const events = await reportTemplatesApi.statusEvents(businessId, item.id);
      setHistoryState({ name: item.name, loading: false, events });
    } catch (err) {
      setHistoryState(null);
      setError(err instanceof Error ? err.message : "خطا در دریافت تاریخچه وضعیت");
    }
  }

  async function loadSchema(scopeId: string) {
    if (businessId == null) return;
    setSchemaScope(scopeId);
    setSchemaLoading(true);
    setSchemaError(null);
    setSchemaData(null);
    try {
      const parsed = parseScopeId(scopeId);
      const data = await reportTemplatesApi.schema(
        businessId,
        parsed.module_key,
        parsed.subtype
      );
      setSchemaData(data);
    } catch (err) {
      setSchemaError(err instanceof Error ? err.message : "خطا در دریافت متغیرهای قالب");
    } finally {
      setSchemaLoading(false);
    }
  }

  function openSchema() {
    const scopeId =
      scopeFilter ||
      (scopes.length ? scopes[0].scope_id : "invoices:list");
    setSchemaOpen(true);
    void loadSchema(scopeId);
  }

  async function openGallery() {
    if (businessId == null) return;
    setGalleryOpen(true);
    setGalleryLoading(true);
    setGalleryError(null);
    try {
      const scope = scopeFilter ? parseScopeId(scopeFilter) : null;
      const items = await reportTemplatesApi.templateGallery(businessId, {
        module_key: scope?.module_key,
        subtype: scope?.subtype,
      });
      setGalleryItems(items);
    } catch (err) {
      setGalleryError(err instanceof Error ? err.message : "خطا در دریافت گالری قالب‌ها");
    } finally {
      setGalleryLoading(false);
    }
  }

  async function useGalleryItem(item: TemplateGalleryItem) {
    if (businessId == null) return;
    setGalleryUsingId(item.id);
    setGalleryError(null);
    try {
      await reportTemplatesApi.create(businessId, {
        module_key: item.module_key,
        subtype: item.subtype ?? null,
        name: item.label_fa,
        description: item.description_fa,
        engine: "template_v2",
        content_html: "<html><body></body></html>",
        paper_size: item.module_key === "invoices" && item.subtype === "receipt" ? "80mm" : "A4",
        orientation: "portrait",
        assets: { template_design: item.default_design, images: {} },
      });
      setGalleryOpen(false);
      setMessage(`قالب «${item.label_fa}» از گالری ایجاد شد.`);
      await loadTemplates();
    } catch (err) {
      setGalleryError(err instanceof Error ? err.message : "خطا در ایجاد قالب از گالری");
    } finally {
      setGalleryUsingId(null);
    }
  }

  async function openPreview(item: ReportTemplateSummary) {
    if (businessId == null) return;
    setMenuId(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreview({
      name: item.name,
      loading: true,
      html: "",
      error: null,
      pdfUrl: null,
      pdfLoading: true,
      pdfError: null,
      tab: "html",
    });
    try {
      const full = await reportTemplatesApi.get(businessId, item.id);
      let sampleContext: Record<string, unknown> = {};
      try {
        const schema = await reportTemplatesApi.schema(
          businessId,
          full.module_key,
          full.subtype
        );
        sampleContext = schema.sample_context ?? {};
      } catch {
        sampleContext = {};
      }
      const engine = (full.engine || "jinja2").toLowerCase();
      const assets = (full.assets ?? {}) as Record<string, unknown>;
      const margins = numericMargins(full.margins);
      let payload: {
        content_html?: string;
        content_css?: string;
        header_html?: string;
        footer_html?: string;
        engine?: string;
        design?: Record<string, unknown>;
        assets?: Record<string, unknown>;
        context?: Record<string, unknown>;
        paper_size?: string;
        orientation?: string;
        margins?: Record<string, number>;
      };
      if (engine === "builder" || engine === "template_v2") {
        const designKey = engine === "builder" ? "builder_design" : "template_design";
        const rawDesign = assets[designKey] ?? assets.design;
        if (!rawDesign || typeof rawDesign !== "object") {
          throw new Error("طراحی این قالب خالی است.");
        }
        payload = {
          engine,
          design: rawDesign as Record<string, unknown>,
          assets,
          context: sampleContext,
          paper_size: full.paper_size ?? undefined,
          orientation: full.orientation ?? undefined,
          margins,
        };
      } else {
        payload = {
          engine: "jinja2",
          content_html: full.content_html ?? "",
          content_css: full.content_css ?? undefined,
          header_html: full.header_html ?? undefined,
          footer_html: full.footer_html ?? undefined,
          context: sampleContext,
          paper_size: full.paper_size ?? undefined,
          orientation: full.orientation ?? undefined,
          margins,
        };
      }

      const res = await reportTemplatesApi.preview(businessId, payload);
      setPreview((prev) =>
        prev ? { ...prev, loading: false, html: res.html || "" } : prev
      );

      try {
        const blob = await reportTemplatesApi.previewPdf(businessId, payload);
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;
        setPreview((prev) =>
          prev ? { ...prev, pdfLoading: false, pdfUrl: url } : prev
        );
      } catch (pdfErr) {
        setPreview((prev) =>
          prev
            ? {
                ...prev,
                pdfLoading: false,
                pdfError:
                  pdfErr instanceof Error ? pdfErr.message : "خطا در تولید PDF",
              }
            : prev
        );
      }
    } catch (err) {
      setPreview((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              pdfLoading: false,
              error: err instanceof Error ? err.message : "خطا در پیش‌نمایش قالب",
            }
          : prev
      );
    }
  }

  function closePreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreview(null);
  }

  if (businessId == null) return null;

  return (
    <DashboardShell
      pageTitle="قالب‌های چاپ و خروجی"
      onRefresh={() => void loadTemplates()}
      isLoading={loading}
    >
      <div className="space-y-6">
        {error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {message && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {message}
            </span>
            <button type="button" onClick={() => setMessage(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-base font-bold">قالب‌های چاپ و خروجی</h1>
              <p className="mt-0.5 text-xs text-muted-foreground">
                مدیریت قالب‌های چاپ اسناد، فاکتورها و گزارش‌ها
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openSchema}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
            >
              <Code className="h-4 w-4" />
              متغیرهای قالب
            </button>
            {canWrite && (
              <>
                <button
                  type="button"
                  onClick={() => void openGallery()}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                >
                  <LayoutTemplate className="h-4 w-4" />
                  گالری قالب‌ها
                </button>
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  <Plus className="h-4 w-4" />
                  قالب جدید
                </button>
              </>
            )}
          </div>
        </div>

        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <div className="relative md:col-span-2">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجوی نام یا توضیح قالب..."
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-sm outline-none focus:border-primary"
                />
              </div>
              <select
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value)}
                className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              >
                <option value="">همه حوزه‌ها</option>
                {scopes.map((s) => (
                  <option key={s.scope_id} value={s.scope_id}>
                    {scopeLabel(s)}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              >
                <option value="">همه وضعیت‌ها</option>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{formatNumber(filteredTemplates.length)} قالب</span>
              <button
                type="button"
                onClick={() => void loadTemplates()}
                className="inline-flex items-center gap-1 hover:text-foreground"
              >
                <RefreshCw className="h-3 w-3" />
                به‌روزرسانی
              </button>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : filteredTemplates.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center text-sm text-muted-foreground">
              قالبی برای نمایش وجود ندارد.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredTemplates.map((item) => (
              <Card key={item.id} className="relative">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          item.is_default
                            ? "bg-amber-500/15 text-amber-600"
                            : "bg-primary/10 text-primary"
                        }`}
                      >
                        {item.is_default ? (
                          <Star className="h-4 w-4 fill-current" />
                        ) : (
                          <FileText className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{item.name}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statusStyle(item.status)}`}
                          >
                            {statusLabel(item.status)}
                          </span>
                          {item.is_default && (
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                              پیش‌فرض
                            </span>
                          )}
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">
                            {scopes.find((s) => s.scope_id === scopeIdOf(item.module_key, item.subtype))?.label_fa ??
                              `${item.module_key} / ${item.subtype || "—"}`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setMenuId(menuId === item.id ? null : item.id)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs hover:bg-secondary"
                      >
                        عملیات
                      </button>
                      {menuId === item.id && (
                        <div className="absolute left-0 z-30 mt-1 w-56 rounded-xl border bg-background py-1.5 text-xs shadow-lg">
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => void openPreview(item)}
                              className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                            >
                              <Eye className="h-3.5 w-3.5" /> پیش‌نمایش
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void openHistory(item)}
                            className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                          >
                            <History className="h-3.5 w-3.5" /> تاریخچه وضعیت
                          </button>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => void openEdit(item)}
                              className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                            >
                              <Pencil className="h-3.5 w-3.5" /> ویرایش
                            </button>
                          )}
                          {item.status === "draft" && canWrite && (
                            <button
                              type="button"
                              onClick={() => requestTransition(item, "in_review")}
                              className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                            >
                              <Send className="h-3.5 w-3.5" /> ارسال برای بررسی
                            </button>
                          )}
                          {item.status === "in_review" && canApprove && (
                            <button
                              type="button"
                              onClick={() => requestTransition(item, "approved")}
                              className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                            >
                              <ThumbsUp className="h-3.5 w-3.5" /> تأیید قالب
                            </button>
                          )}
                          {item.status === "approved" && canApprove && (
                            <button
                              type="button"
                              onClick={() => void handleTogglePublish(item)}
                              className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> انتشار
                            </button>
                          )}
                          {item.status === "published" && canWrite && (
                            <button
                              type="button"
                              onClick={() => void handleTogglePublish(item)}
                              className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                            >
                              <Clock className="h-3.5 w-3.5" /> لغو انتشار
                            </button>
                          )}
                          {(item.status === "in_review" ||
                            item.status === "approved" ||
                            item.status === "published" ||
                            item.status === "deprecated") && (
                            <button
                              type="button"
                              onClick={() => requestTransition(item, "draft")}
                              className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                            >
                              <Pencil className="h-3.5 w-3.5" /> بازگشت به پیش‌نویس
                            </button>
                          )}
                          {item.status !== "deprecated" && canApprove && (
                            <button
                              type="button"
                              onClick={() => requestTransition(item, "deprecated")}
                              className="flex w-full items-center gap-2 px-3 py-2 text-right text-rose-600 hover:bg-rose-500/10"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" /> منسوخ کردن
                            </button>
                          )}
                          {item.status === "published" &&
                            !item.is_default &&
                            canWrite && (
                              <button
                                type="button"
                                onClick={() => void handleSetDefault(item)}
                                className="flex w-full items-center gap-2 px-3 py-2 text-right hover:bg-secondary"
                              >
                                <Star className="h-3.5 w-3.5" /> تنظیم پیش‌فرض
                              </button>
                            )}
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => {
                                setMenuId(null);
                                setDeleteTarget(item);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-right text-rose-600 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> حذف
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {item.description && (
                    <p className="mt-3 line-clamp-2 text-xs leading-6 text-muted-foreground">
                      {item.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-3 border-t pt-3 text-[11px] text-muted-foreground">
                    <span>نسخه {formatNumber(item.version)}</span>
                    <span>کاغذ: {item.paper_size || "—"}</span>
                    <span>
                      جهت: {item.orientation === "landscape" ? "افقی" : "عمودی"}
                    </span>
                    <span>بروزرسانی: {formatDate(item.updated_at)}</span>
                  </div>
                  {item.last_status_event && (
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      آخرین تغییر وضعیت:{" "}
                      {statusLabel(item.last_status_event.from_status)} ←{" "}
                      {statusLabel(item.last_status_event.to_status)}
                      {item.last_status_event.reason
                        ? ` (${item.last_status_event.reason})`
                        : ""}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setEditorOpen(false)}
        >
          <form
            onSubmit={handleSaveEditor}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-background p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold">
                {editor.id != null ? "ویرایش قالب گزارش" : "ایجاد قالب گزارش جدید"}
              </h3>
              <button type="button" onClick={() => setEditorOpen(false)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">حوزه قالب *</label>
                <select
                  value={findScopeId(editor.module_key, editor.subtype)}
                  onChange={(e) => handleScopeChange(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  {scopes.length === 0 && (
                    <option value={scopeIdOf(editor.module_key, editor.subtype)}>
                      {editor.module_key} / {editor.subtype || "—"}
                    </option>
                  )}
                  {scopes.map((s) => (
                    <option key={s.scope_id} value={s.scope_id}>
                      {s.label_fa}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">نام قالب *</label>
                <input
                  type="text"
                  value={editor.name}
                  onChange={(e) => updateEditor("name", e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">توضیحات</label>
                <input
                  type="text"
                  value={editor.description}
                  onChange={(e) => updateEditor("description", e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">موتور قالب</label>
                <select
                  value={editor.engine}
                  onChange={(e) => updateEditor("engine", e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="jinja2">{ENGINE_LABELS.jinja2}</option>
                  <option value="builder">{ENGINE_LABELS.builder}</option>
                  <option value="template_v2">{ENGINE_LABELS.template_v2}</option>
                </select>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">اندازه کاغذ</label>
                  <select
                    value={editor.paper_size}
                    onChange={(e) => updateEditor("paper_size", e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    {Array.from(new Set([...PAPER_SIZES, editor.paper_size])).map(
                      (size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">جهت صفحه</label>
                  <select
                    value={editor.orientation}
                    onChange={(e) => updateEditor("orientation", e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="portrait">عمودی</option>
                    <option value="landscape">افقی</option>
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">
                  حاشیه صفحه (میلی‌متر)
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      ["margin_top", "بالا"],
                      ["margin_right", "راست"],
                      ["margin_bottom", "پایین"],
                      ["margin_left", "چپ"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <span className="mb-0.5 block text-[10px] text-muted-foreground">
                        {label}
                      </span>
                      <input
                        type="number"
                        value={editor[key]}
                        onChange={(e) => updateEditor(key, e.target.value)}
                        className="w-full rounded-xl border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {editor.engine === "jinja2" && (
                <>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium">
                      محتوای HTML *
                    </label>
                    <textarea
                      rows={10}
                      value={editor.content_html}
                      onChange={(e) => updateEditor("content_html", e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      placeholder="<div>{{ title_text }}</div>"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">CSS</label>
                    <textarea
                      rows={4}
                      value={editor.content_css}
                      onChange={(e) => updateEditor("content_css", e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      HTML سربرگ
                    </label>
                    <textarea
                      rows={4}
                      value={editor.header_html}
                      onChange={(e) => updateEditor("header_html", e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium">
                      HTML پاورقی
                    </label>
                    <textarea
                      rows={3}
                      value={editor.footer_html}
                      onChange={(e) => updateEditor("footer_html", e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                    />
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">
                  دارایی‌ها و طراحی (JSON)
                </label>
                <textarea
                  rows={editor.engine === "jinja2" ? 3 : 9}
                  value={editor.assets_text}
                  onChange={(e) => updateEditor("assets_text", e.target.value)}
                  dir="ltr"
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  placeholder='{"template_design": {...}}'
                />
                <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
                  برای موتورهای Builder و Studio v2، طراحی در کلیدهای
                  builder_design / template_design این شیء ذخیره می‌شود. می‌توانید
                  طراحی را از گالری قالب‌ها ایجاد کنید.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t pt-4">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-xl border px-4 py-2 text-xs hover:bg-secondary"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {editor.id != null ? "ذخیره تغییرات" : "ایجاد قالب"}
              </button>
            </div>
          </form>
        </div>
      )}

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={closePreview}
        >
          <div
            className="flex h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-background p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold">پیش‌نمایش قالب: {preview.name}</h3>
              <button type="button" onClick={closePreview}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            <div className="mb-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreview({ ...preview, tab: "html" })}
                className={`rounded-lg px-3 py-1.5 text-xs ${
                  preview.tab === "html"
                    ? "bg-primary text-primary-foreground"
                    : "border hover:bg-secondary"
                }`}
              >
                HTML
              </button>
              <button
                type="button"
                onClick={() => setPreview({ ...preview, tab: "pdf" })}
                className={`rounded-lg px-3 py-1.5 text-xs ${
                  preview.tab === "pdf"
                    ? "bg-primary text-primary-foreground"
                    : "border hover:bg-secondary"
                }`}
              >
                PDF
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden rounded-xl border bg-white">
              {preview.loading ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                </div>
              ) : preview.error ? (
                <div className="p-6 text-center text-xs text-rose-600">
                  {preview.error}
                </div>
              ) : preview.tab === "html" ? (
                <iframe
                  title="template-preview-html"
                  srcDoc={preview.html}
                  sandbox=""
                  className="h-full w-full"
                />
              ) : preview.pdfLoading ? (
                <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  در حال تولید PDF...
                </div>
              ) : preview.pdfUrl ? (
                <iframe
                  title="template-preview-pdf"
                  src={preview.pdfUrl}
                  referrerPolicy="no-referrer"
                  className="h-full w-full"
                />
              ) : (
                <div className="p-6 text-center text-xs text-amber-700">
                  {preview.pdfError || "پیش‌نمایش PDF در دسترس نیست."}
                </div>
              )}
            </div>
            {preview.pdfUrl && !preview.pdfLoading && (
              <div className="mt-3 flex justify-end">
                <a
                  href={preview.pdfUrl}
                  download="template-preview.pdf"
                  className="rounded-xl border px-3 py-1.5 text-xs hover:bg-secondary"
                >
                  دانلود PDF
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {historyState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setHistoryState(null)}
        >
          <div
            className="max-h-[80vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold">
                تاریخچه وضعیت: {historyState.name}
              </h3>
              <button type="button" onClick={() => setHistoryState(null)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            {historyState.loading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : historyState.events.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                تاریخچه‌ای ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-3">
                {historyState.events.map((ev) => (
                  <div key={ev.id} className="rounded-xl border px-3 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">
                        {statusLabel(ev.from_status)} ← {statusLabel(ev.to_status)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {formatDate(ev.created_at)}
                      </span>
                    </div>
                    {ev.actor_display && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        کاربر: {ev.actor_display}
                      </p>
                    )}
                    {ev.reason && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        دلیل: {ev.reason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {schemaOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSchemaOpen(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold">متغیرهای قابل استفاده در قالب</h3>
              <button type="button" onClick={() => setSchemaOpen(false)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            <div className="mb-4">
              <label className="mb-1 block text-xs font-medium">حوزه قالب</label>
              <select
                value={schemaScope}
                onChange={(e) => void loadSchema(e.target.value)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              >
                {scopes.map((s) => (
                  <option key={s.scope_id} value={s.scope_id}>
                    {s.label_fa}
                  </option>
                ))}
              </select>
            </div>
            {schemaLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : schemaError ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
                {schemaError}
              </div>
            ) : schemaData ? (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-semibold">کلیدهای متغیر</p>
                  <div className="divide-y rounded-xl border">
                    {schemaData.keys.map((k) => (
                      <div
                        key={k.name}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div>
                          <code className="font-mono text-primary" dir="ltr">
                            {`{{ ${k.name} }}`}
                          </code>
                          {k.desc && (
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {k.desc}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void navigator.clipboard?.writeText(`{{ ${k.name} }}`)
                          }
                          className="rounded-lg border px-2 py-1 text-[10px] hover:bg-secondary"
                        >
                          کپی
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold">نمونه داده (sample context)</p>
                  <pre
                    dir="ltr"
                    className="max-h-64 overflow-auto rounded-xl border bg-secondary/40 p-3 font-mono text-[11px] leading-5"
                  >
                    {JSON.stringify(schemaData.sample_context, null, 2)}
                  </pre>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {galleryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setGalleryOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold">گالری قالب‌های آماده</h3>
              <button type="button" onClick={() => setGalleryOpen(false)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            {galleryError && (
              <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
                {galleryError}
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto">
              {galleryLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : galleryItems.length === 0 ? (
                <p className="py-12 text-center text-xs text-muted-foreground">
                  قالبی در گالری یافت نشد.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {galleryItems.map((g) => (
                    <div key={g.id} className="rounded-xl border p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">{g.label_fa}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {g.module_key} / {g.subtype || "—"}
                          </p>
                        </div>
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border"
                          style={{ background: g.preview_accent || "#64748b" }}
                        />
                      </div>
                      <p className="mt-2 text-xs leading-6 text-muted-foreground">
                        {g.description_fa}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {g.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-secondary px-2 py-0.5 text-[10px]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={!canWrite || galleryUsingId != null}
                        onClick={() => void useGalleryItem(g)}
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                      >
                        {galleryUsingId === g.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                        ایجاد قالب از این طرح
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {transitionTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setTransitionTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold">
                تغییر وضعیت به «{statusLabel(transitionTarget.toStatus)}»
              </h3>
              <button type="button" onClick={() => setTransitionTarget(null)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            <p className="mb-3 text-xs text-muted-foreground">
              قالب: {transitionTarget.template.name}
            </p>
            <label className="mb-1 block text-xs font-medium">دلیل تغییر وضعیت *</label>
            <textarea
              rows={3}
              value={transitionReason}
              onChange={(e) => setTransitionReason(e.target.value)}
              className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              placeholder="دلیل را وارد کنید"
            />
            <div className="mt-4 flex justify-end gap-2 border-t pt-4">
              <button
                type="button"
                onClick={() => setTransitionTarget(null)}
                className="rounded-xl border px-4 py-2 text-xs hover:bg-secondary"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={busyAction != null}
                onClick={() => void confirmTransition()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {busyAction != null && <Loader2 className="h-4 w-4 animate-spin" />}
                تأیید
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center gap-2 border-b pb-3">
              <Trash2 className="h-5 w-5 text-rose-600" />
              <h3 className="text-sm font-bold">حذف قالب گزارش</h3>
            </div>
            <p className="text-xs leading-6">
              آیا از حذف قالب «{deleteTarget.name}» اطمینان دارید؟ این عملیات قابل
              بازگشت نیست.
            </p>
            <div className="mt-5 flex justify-end gap-2 border-t pt-4">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border px-4 py-2 text-xs hover:bg-secondary"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700"
              >
                حذف قالب
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
