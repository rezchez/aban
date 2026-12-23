import type { ReportTemplateScope } from "@/lib/api/report-templates";

export const STATUS_LABELS: Record<string, string> = {
  draft: "پیش‌نویس",
  in_review: "در انتظار بررسی",
  approved: "تأیید شده",
  published: "منتشر شده",
  deprecated: "منسوخ",
};

export const STATUS_STYLES: Record<string, string> = {
  draft: "bg-slate-500/15 text-slate-700",
  in_review: "bg-amber-500/15 text-amber-700",
  approved: "bg-sky-500/15 text-sky-700",
  published: "bg-emerald-500/15 text-emerald-700",
  deprecated: "bg-rose-500/15 text-rose-700",
};

export const ENGINE_LABELS: Record<string, string> = {
  jinja2: "قالب HTML/Jinja",
  builder: "طراحی بلوکی (Builder)",
  template_v2: "استودیو v2",
};

export const PAPER_SIZES = ["A4", "A5", "A3", "Letter", "Legal", "80mm", "58mm"];

export function statusLabel(status?: string | null): string {
  if (!status) return "—";
  return STATUS_LABELS[status] ?? status;
}

export function statusStyle(status?: string | null): string {
  return STATUS_STYLES[status ?? ""] ?? "bg-secondary text-foreground";
}

export function parseScopeId(scopeId: string): { module_key: string; subtype?: string } {
  const idx = scopeId.indexOf(":");
  if (idx === -1) return { module_key: scopeId };
  const module_key = scopeId.slice(0, idx);
  const rawSub = scopeId.slice(idx + 1);
  return { module_key, subtype: rawSub && rawSub !== "none" ? rawSub : undefined };
}

export function scopeIdOf(moduleKey: string, subtype?: string | null): string {
  return `${moduleKey}:${subtype || "none"}`;
}

export function scopeLabel(scope: ReportTemplateScope): string {
  return scope.label_fa;
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fa-IR");
}

export function numericMargins(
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

export interface EditorState {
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

export const EMPTY_EDITOR: EditorState = {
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

export interface PreviewState {
  name: string;
  loading: boolean;
  html: string;
  error: string | null;
  pdfUrl: string | null;
  pdfLoading: boolean;
  pdfError: string | null;
  tab: "html" | "pdf";
}
