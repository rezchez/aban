import { ApiError, apiRequest } from "@/lib/api/client";
import { getAuthToken } from "@/lib/auth";

export type ReportTemplateStatus =
  | "draft"
  | "in_review"
  | "approved"
  | "published"
  | "deprecated";

export type ReportTemplateEngine = "jinja2" | "builder" | "template_v2";

export interface ReportTemplateLastStatusEvent {
  from_status?: string | null;
  to_status?: string | null;
  reason?: string | null;
  actor_user_id?: number | null;
  actor_display?: string | null;
  created_at?: string | null;
}

export interface ReportTemplateSummary {
  id: number;
  business_id: number;
  module_key: string;
  subtype?: string | null;
  name: string;
  description?: string | null;
  status: string;
  is_default: boolean;
  version: number;
  paper_size?: string | null;
  orientation?: string | null;
  margins?: Record<string, number | string> | null;
  updated_at?: string | null;
  last_status_event?: ReportTemplateLastStatusEvent | null;
}

export interface ReportTemplateDetail extends ReportTemplateSummary {
  engine?: string | null;
  content_html?: string | null;
  content_css?: string | null;
  header_html?: string | null;
  footer_html?: string | null;
  assets?: Record<string, unknown> | null;
  created_by?: number | null;
  created_at?: string | null;
}

export interface ReportTemplateStatusEvent {
  id: number;
  report_template_id: number;
  from_status?: string | null;
  to_status?: string | null;
  reason?: string | null;
  actor_user_id?: number | null;
  actor_display?: string | null;
  created_at?: string | null;
}

export interface ReportTemplateScope {
  module_key: string;
  subtype?: string | null;
  scope_id: string;
  family: string;
  label_fa: string;
  label_en: string;
  supports_builder: boolean;
  allowed_blocks: string[];
}

export interface TemplateSchemaKey {
  name: string;
  desc?: string;
}

export interface ReportTemplateSchema {
  keys: TemplateSchemaKey[];
  sample_context: Record<string, unknown>;
  scope?: {
    module_key: string;
    subtype?: string | null;
    label_fa?: string;
    label_en?: string;
  };
}

export interface TemplateGalleryItem {
  id: string;
  module_key: string;
  subtype?: string | null;
  layout: string;
  label_fa: string;
  label_en: string;
  description_fa: string;
  preview_accent?: string | null;
  tags: string[];
  default_design: Record<string, unknown>;
}

export interface ReportTemplatePayload {
  module_key?: string;
  subtype?: string | null;
  name?: string;
  description?: string | null;
  engine?: string;
  status?: string;
  content_html?: string;
  content_css?: string | null;
  header_html?: string | null;
  footer_html?: string | null;
  paper_size?: string | null;
  orientation?: string | null;
  margins?: Record<string, number | null> | null;
  assets?: Record<string, unknown> | null;
  version?: number;
}

export interface TemplatePreviewPayload {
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
}

export interface TemplatePreviewResponse {
  content_length: number;
  ok: boolean;
  html: string;
}

export interface TemplateValidationResult {
  errors: string[];
  warnings: string[];
}

export interface TemplateStatusEventsReport {
  items: ReportTemplateStatusEvent[];
  total_count: number;
  limit: number;
  offset: number;
  sort_by: string;
  sort_order: string;
  summary: {
    publish_count: number;
    reject_count: number;
    top_actors: { actor_user_id?: number | null; actor_display?: string | null; count: number }[];
    top_reasons: { reason: string; count: number }[];
  };
}

export const reportTemplatesApi = {
  list(
    businessId: number,
    params: { module_key?: string; subtype?: string; status?: string } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.module_key) qs.set("module_key", params.module_key);
    if (params.subtype) qs.set("subtype", params.subtype);
    if (params.status) qs.set("status", params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<{ items?: ReportTemplateSummary[] }>(
      `/api/v1/report-templates/business/${businessId}${suffix}`,
      { method: "GET" }
    ).then((d) => d.items ?? []);
  },

  get(businessId: number, templateId: number) {
    return apiRequest<ReportTemplateDetail>(
      `/api/v1/report-templates/${templateId}/business/${businessId}`,
      { method: "GET" }
    );
  },

  create(businessId: number, payload: ReportTemplatePayload) {
    return apiRequest<{ id: number }>(
      `/api/v1/report-templates/business/${businessId}`,
      { method: "POST", body: JSON.stringify(payload) }
    );
  },

  update(businessId: number, templateId: number, payload: ReportTemplatePayload) {
    return apiRequest<{ id: number; version: number }>(
      `/api/v1/report-templates/${templateId}/business/${businessId}`,
      { method: "PUT", body: JSON.stringify(payload) }
    );
  },

  remove(businessId: number, templateId: number) {
    return apiRequest<{ deleted: boolean }>(
      `/api/v1/report-templates/${templateId}/business/${businessId}`,
      { method: "DELETE" }
    );
  },

  publish(businessId: number, templateId: number, published: boolean) {
    return apiRequest<{ id: number; status: string }>(
      `/api/v1/report-templates/${templateId}/business/${businessId}/publish`,
      { method: "POST", body: JSON.stringify({ published }) }
    );
  },

  transition(
    businessId: number,
    templateId: number,
    toStatus: string,
    reason?: string
  ) {
    const body: Record<string, string> = { to_status: toStatus };
    if (reason && reason.trim()) body.reason = reason.trim();
    return apiRequest<{ id: number; status: string }>(
      `/api/v1/report-templates/${templateId}/business/${businessId}/transition`,
      { method: "POST", body: JSON.stringify(body) }
    );
  },

  statusEvents(businessId: number, templateId: number, limit = 50) {
    return apiRequest<{ items?: ReportTemplateStatusEvent[] }>(
      `/api/v1/report-templates/${templateId}/business/${businessId}/status-events?limit=${limit}`,
      { method: "GET" }
    ).then((d) => d.items ?? []);
  },

  statusEventsReport(
    businessId: number,
    params: {
      status?: string;
      actor_user_id?: number;
      from_date?: string;
      to_date?: string;
      limit?: number;
      offset?: number;
      sort_by?: string;
      sort_order?: string;
    } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.actor_user_id != null) qs.set("actor_user_id", String(params.actor_user_id));
    if (params.from_date) qs.set("from_date", params.from_date);
    if (params.to_date) qs.set("to_date", params.to_date);
    qs.set("limit", String(params.limit ?? 100));
    qs.set("offset", String(params.offset ?? 0));
    qs.set("sort_by", params.sort_by ?? "created_at");
    qs.set("sort_order", params.sort_order ?? "desc");
    return apiRequest<TemplateStatusEventsReport>(
      `/api/v1/report-templates/business/${businessId}/status-events?${qs.toString()}`,
      { method: "GET" }
    );
  },

  setDefault(
    businessId: number,
    payload: { module_key: string; subtype?: string | null; template_id: number }
  ) {
    const body: Record<string, unknown> = {
      module_key: payload.module_key,
      template_id: payload.template_id,
    };
    if (payload.subtype) body.subtype = payload.subtype;
    return apiRequest<{ id: number; is_default: boolean }>(
      `/api/v1/report-templates/business/${businessId}/set-default`,
      { method: "POST", body: JSON.stringify(body) }
    );
  },

  preview(businessId: number, payload: TemplatePreviewPayload) {
    return apiRequest<TemplatePreviewResponse>(
      `/api/v1/report-templates/business/${businessId}/preview`,
      { method: "POST", body: JSON.stringify(payload) }
    );
  },

  async previewPdf(
    businessId: number,
    payload: TemplatePreviewPayload
  ): Promise<Blob> {
    const token = getAuthToken();
    const res = await fetch(
      `/api/v1/report-templates/business/${businessId}/preview-pdf`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `ApiKey ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as
        | { message?: string; detail?: unknown }
        | null;
      let message = `خطا در تولید پیش‌نمایش PDF (${res.status})`;
      if (typeof json?.message === "string") message = json.message;
      else if (typeof json?.detail === "string") message = json.detail;
      throw new ApiError(message, res.status, json?.detail);
    }
    return res.blob();
  },

  schema(
    businessId: number,
    moduleKey: string,
    subtype?: string | null
  ) {
    const qs = new URLSearchParams();
    qs.set("module_key", moduleKey);
    if (subtype) qs.set("subtype", subtype);
    return apiRequest<ReportTemplateSchema>(
      `/api/v1/report-templates/business/${businessId}/schema?${qs.toString()}`,
      { method: "GET" }
    );
  },

  scopeCatalog(businessId: number) {
    return apiRequest<{ items?: ReportTemplateScope[] }>(
      `/api/v1/report-templates/business/${businessId}/scope-catalog`,
      { method: "GET" }
    ).then((d) => d.items ?? []);
  },

  templateGallery(
    businessId: number,
    params: { module_key?: string; subtype?: string } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.module_key) qs.set("module_key", params.module_key);
    if (params.subtype) qs.set("subtype", params.subtype);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<{ items?: TemplateGalleryItem[] }>(
      `/api/v1/report-templates/business/${businessId}/template-gallery${suffix}`,
      { method: "GET" }
    ).then((d) => d.items ?? []);
  },

  validateBuilderDesign(
    businessId: number,
    payload: { module_key: string; subtype?: string | null; design: Record<string, unknown> }
  ) {
    return apiRequest<TemplateValidationResult>(
      `/api/v1/report-templates/business/${businessId}/validate-builder-design`,
      { method: "POST", body: JSON.stringify(payload) }
    );
  },

  validateV2Design(
    businessId: number,
    payload: { module_key: string; subtype?: string | null; design: Record<string, unknown> }
  ) {
    return apiRequest<TemplateValidationResult>(
      `/api/v1/report-templates/business/${businessId}/validate-v2-design`,
      { method: "POST", body: JSON.stringify(payload) }
    );
  },

  compileV2Design(businessId: number, design: Record<string, unknown>) {
    return apiRequest<{
      content_html: string;
      content_css: string;
      header_html: string;
      footer_html: string;
    }>(
      `/api/v1/report-templates/business/${businessId}/compile-v2-design`,
      { method: "POST", body: JSON.stringify({ design }) }
    );
  },
};
