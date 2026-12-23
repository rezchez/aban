import { apiRequest } from "@/lib/api/client";

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

export interface CrmSummary {
  total_leads: number;
  converted_leads: number;
  conversion_rate: number;
  total_deals: number;
  closed_deals: number;
  total_deals_amount: number;
}

export interface CrmProcessStage {
  id: number;
  process_definition_id: number;
  stage_code: string;
  name: string;
  order_index: number;
  color?: string | null;
  is_win: boolean;
  is_lost: boolean;
  allow_transition_to?: string[] | null;
  created_at?: string;
  updated_at?: string;
}

export interface CrmProcessDefinition {
  id: number;
  business_id: number;
  process_type: string;
  code: string;
  name: string;
  description?: string | null;
  is_default: boolean;
  is_active: boolean;
  stages?: CrmProcessStage[];
  created_at?: string;
  updated_at?: string;
  created_by_user_id?: number | null;
}

export interface CrmTag {
  id: number;
  business_id?: number;
  name: string;
  color?: string | null;
  is_active?: boolean;
  sort_order?: number;
  created_at?: string | null;
}

export interface CrmLead {
  id: number;
  business_id?: number;
  code?: string | null;
  process_definition_id: number;
  stage_id: number;
  stage_name?: string | null;
  source_code?: string | null;
  name: string;
  company_name?: string | null;
  mobile?: string | null;
  email?: string | null;
  description?: string | null;
  assigned_to_user_id?: number | null;
  assigned_to_name?: string | null;
  next_follow_up_at?: string | null;
  next_follow_up_at_raw?: string | null;
  person_id?: number | null;
  person_name?: string | null;
  converted_at?: string | null;
  score?: number | null;
  sla_due_at?: string | null;
  first_touched_at?: string | null;
  last_activity_at?: string | null;
  tags?: CrmTag[] | null;
  created_at: string;
  updated_at: string;
  created_by_user_id?: number;
  created_by_name?: string | null;
}

export interface CrmDeal {
  id: number;
  business_id?: number;
  code?: string | null;
  person_id: number;
  person_name?: string | null;
  process_definition_id: number;
  stage_id: number;
  stage_name?: string | null;
  title: string;
  amount: number;
  currency_id?: number | null;
  probability_percent?: number | null;
  expected_close_date?: string | null;
  next_follow_up_at?: string | null;
  next_follow_up_at_raw?: string | null;
  closed_at?: string | null;
  document_id?: number | null;
  assigned_to_user_id?: number | null;
  assigned_to_name?: string | null;
  won_reason_code?: string | null;
  lost_reason_code?: string | null;
  competitor_name?: string | null;
  stage_entered_at?: string | null;
  tags?: CrmTag[] | null;
  created_at: string;
  updated_at: string;
  created_by_user_id?: number;
  created_by_name?: string | null;
}

export interface CrmActivity {
  id: number;
  business_id?: number;
  code?: string | null;
  person_id?: number | null;
  person_name?: string | null;
  lead_id?: number | null;
  lead_name?: string | null;
  activity_type: string;
  subject?: string | null;
  description?: string | null;
  activity_date: string;
  deal_id?: number | null;
  is_task?: boolean;
  due_at?: string | null;
  due_at_raw?: string | null;
  status?: string | null;
  completed_at?: string | null;
  assigned_to_user_id?: number | null;
  assigned_to_name?: string | null;
  outcome?: string | null;
  priority?: string | null;
  created_by_user_id?: number;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmNoteType {
  id: number;
  business_id?: number;
  code: string;
  title_i18n?: Record<string, string>;
  title?: string;
  scheduling_mode: "day_only" | "meeting" | string;
  allow_comments: boolean;
  is_system?: boolean;
  is_active?: boolean;
  sort_order: number;
}

export interface CrmNote {
  id: number;
  business_id?: number;
  note_type_id: number;
  note_type_code?: string | null;
  note_type_title?: string;
  scheduling_mode?: string;
  visibility: string;
  title?: string | null;
  body: string;
  occurs_on?: string | null;
  occurs_on_raw?: string | null;
  starts_at?: string | null;
  starts_at_raw?: string | null;
  ends_at?: string | null;
  ends_at_raw?: string | null;
  lead_id?: number | null;
  lead_name?: string | null;
  lead_code?: string | null;
  status?: string;
  created_by_user_id?: number;
  created_by_name?: string | null;
  comments_enabled?: boolean;
  shared_user_ids?: number[];
  created_at?: string;
  updated_at?: string;
}

export interface CrmNoteComment {
  id: number;
  note_id: number;
  body: string;
  created_by_user_id?: number;
  created_by_name?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CrmNoteAudit {
  id: number;
  action: string;
  payload?: unknown;
  payload_text?: string | null;
  actor_user_id?: number | null;
  actor_name?: string | null;
  occurred_at?: string;
}

export interface CrmCloseReason {
  id: number;
  business_id?: number;
  reason_type: "won" | "lost" | string;
  code: string;
  name: string;
  is_active: boolean;
  sort_order: number;
  created_at?: string | null;
}

export interface CrmCustomField {
  id: number;
  business_id?: number;
  entity_type: string;
  field_key: string;
  label: string;
  field_type: string;
  options?: { choices?: string[] } | string[] | null;
  is_required: boolean;
  sort_order: number;
  is_active: boolean;
  created_at?: string | null;
}

export interface CrmDealLine {
  id?: number;
  deal_id?: number;
  product_id?: number | null;
  description?: string | null;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  line_total?: number;
  sort_order?: number;
}

export interface CrmDealLinesReplacePayload {
  lines: Array<{
    product_id?: number | null;
    description?: string | null;
    quantity: number;
    unit_price?: number;
    discount_percent?: number;
    sort_order?: number;
  }>;
}

export interface CrmSequenceStep {
  id?: number;
  step_order: number;
  delay_hours: number;
  action_type: string;
  action_config?: Record<string, unknown> | null;
}

export interface CrmSequence {
  id: number;
  business_id?: number;
  name: string;
  description?: string | null;
  is_active: boolean;
  steps?: CrmSequenceStep[];
  created_at?: string | null;
  updated_at?: string | null;
  created_by_user_id?: number | null;
}

export interface CrmWorkQueue {
  tasks: CrmActivity[];
  overdue_tasks_count: number;
  lead_follow_ups: CrmLead[];
  deal_follow_ups: CrmDeal[];
}

export interface CrmFollowUps {
  leads: CrmLead[];
  deals: CrmDeal[];
}

export interface CrmCustomer360 {
  person: {
    id: number;
    alias_name?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    company_name?: string | null;
    mobile?: string | null;
    phone?: string | null;
    email?: string | null;
    city?: string | null;
    province?: string | null;
    address?: string | null;
    created_at?: string | null;
  };
  social_contacts: Array<{
    id: number;
    platform_key: string;
    custom_label?: string | null;
    value: string;
  }>;
  summary: {
    open_deals_count: number;
    closed_deals_count: number;
    open_deals_amount: number;
    closed_deals_amount: number;
    open_tasks_count: number;
    activities_count: number;
  };
  open_deals: CrmCustomer360Deal[];
  closed_deals: CrmCustomer360Deal[];
  recent_activities: Array<{
    id: number;
    activity_type: string;
    subject?: string | null;
    description?: string | null;
    activity_date?: string | null;
    is_task: boolean;
    status?: string | null;
    due_at?: string | null;
    outcome?: string | null;
    created_by_name?: string | null;
  }>;
  tasks_open: Array<{
    id: number;
    subject?: string | null;
    due_at?: string | null;
    priority?: string | null;
    assigned_to_name?: string | null;
  }>;
  converted_leads: Array<{
    id: number;
    code?: string | null;
    name: string;
    source_code?: string | null;
    converted_at?: string | null;
    created_at?: string | null;
  }>;
  notes: Array<{
    id: number;
    title?: string | null;
    body: string;
    occurs_on?: string | null;
    lead_id?: number | null;
  }>;
  documents: Array<{
    id: number;
    code?: string | null;
    document_type?: string | null;
    document_date?: string | null;
    is_proforma: boolean;
    description?: string | null;
  }>;
  tags: Array<{ id: number; name: string; color?: string | null }>;
  timeline: Array<{
    type: string;
    date?: string | null;
    title: string;
    ref_id: number;
  }>;
}

export interface CrmCustomer360Deal {
  id: number;
  code?: string | null;
  title: string;
  amount: number;
  stage_id: number;
  stage_name?: string | null;
  closed_at?: string | null;
  won_reason_code?: string | null;
  lost_reason_code?: string | null;
  assigned_to_name?: string | null;
  created_at?: string | null;
}

export interface CrmPipelineReportRow {
  stage_id: number;
  stage_name: string;
  order_index: number;
  deal_count: number;
  total_amount: number;
}

export interface CrmLeadFunnelRow {
  stage_id: number;
  stage_name: string;
  order_index: number;
  lead_count: number;
}

export interface CrmLeadSourceRow {
  source_code: string;
  count: number;
}

export interface CrmWeightedForecast {
  weighted_total: number;
  total_amount: number;
  deal_count: number;
}

export interface CrmEmployeePerformanceRow {
  user_id: number;
  user_name: string;
  leads_count: number;
  converted_leads: number;
  conversion_rate: number;
  deals_count: number;
  closed_deals: number;
  total_amount: number;
  activities_count: number;
}

export interface CrmSalesTrendRow {
  period: string;
  count: number;
  amount: number;
}

export interface CrmReasonReportRow {
  reason_code: string;
  reason_name: string;
  count: number;
  total_amount: number;
}

export interface CrmChatSettings {
  business_id: number;
  allow_web_chat_file_upload: boolean;
  allow_web_chat_voice: boolean;
  updated_at?: string | null;
}

export interface CrmChatWidget {
  id: number;
  business_id?: number;
  name: string;
  public_key: string;
  allowed_origins: string[];
  settings: Record<string, unknown>;
  is_active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CrmChatConversation {
  id: number;
  business_id?: number;
  widget_id?: number | null;
  status: string;
  visitor_first_name?: string | null;
  visitor_last_name?: string | null;
  visitor_email?: string | null;
  visitor_phone?: string | null;
  page_url?: string | null;
  extra_metadata?: Record<string, unknown>;
  lead_id?: number | null;
  person_id?: number | null;
  assigned_to_user_id?: number | null;
  last_message_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CrmChatMessageFile {
  id: string;
  original_name?: string;
  file_size?: number;
  mime_type?: string;
}

export interface CrmChatMessage {
  id: number;
  conversation_id: number;
  sender_role: string;
  body: string;
  user_id?: number | null;
  sender_name?: string | null;
  file_storage_id?: string | null;
  file?: CrmChatMessageFile | null;
  created_at?: string | null;
  edited_at?: string | null;
  read_at?: string | null;
  deleted_at?: string | null;
  is_deleted?: boolean;
}

export interface CrmUsersListResult {
  items: Array<{ id: number; name?: string }>;
  total: number;
}

export interface CrmListParams {
  page?: number;
  limit?: number;
}

export interface CrmLeadListParams extends CrmListParams {
  process_definition_id?: number | null;
  stage_id?: number | null;
  assigned_to_user_id?: number | null;
  search?: string;
  from_date?: string;
  to_date?: string;
  open_only?: boolean;
}

export interface CrmDealListParams extends CrmListParams {
  process_definition_id?: number | null;
  stage_id?: number | null;
  person_id?: number | null;
  assigned_to_user_id?: number | null;
  search?: string;
  from_date?: string;
  to_date?: string;
  open_only?: boolean;
}

export interface CrmActivityListParams extends CrmListParams {
  person_id?: number | null;
  lead_id?: number | null;
  deal_id?: number | null;
  activity_type?: string;
}

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "boolean") {
      qs.set(key, value ? "true" : "false");
    } else {
      qs.set(key, String(value));
    }
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

function base(businessId: number): string {
  return `/api/v1/crm/businesses/${businessId}`;
}

function unwrapItems<T>(data: { items?: T[] } | T[]): T[] {
  return Array.isArray(data) ? data : data.items ?? [];
}

/* -------------------------------------------------------------------------- */
/*                                   API                                      */
/* -------------------------------------------------------------------------- */

export const crmApi = {
  /* ------------------------------- Dashboard ------------------------------ */

  getSummary(businessId: number) {
    return apiRequest<CrmSummary>(`${base(businessId)}/summary`, { cacheTtlMs: 15000, method: "GET" });
  },

  getFollowUpsToday(businessId: number, daysAhead = 7) {
    return apiRequest<CrmFollowUps>(
      `${base(businessId)}/follow-ups-today${buildQuery({ days_ahead: daysAhead })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getWorkQueue(businessId: number) {
    return apiRequest<CrmWorkQueue>(`${base(businessId)}/my-work-queue`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },

  /* -------------------------------- Reports ------------------------------- */

  getPipelineReport(
    businessId: number,
    params: { process_definition_id?: number | null; from_date?: string; to_date?: string } = {}
  ) {
    return apiRequest<CrmPipelineReportRow[]>(
      `${base(businessId)}/reports/pipeline${buildQuery(params)}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getLeadFunnelReport(
    businessId: number,
    params: { process_definition_id?: number | null; from_date?: string; to_date?: string } = {}
  ) {
    return apiRequest<CrmLeadFunnelRow[]>(
      `${base(businessId)}/reports/lead-funnel${buildQuery(params)}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getLeadSourcesReport(businessId: number) {
    return apiRequest<CrmLeadSourceRow[]>(`${base(businessId)}/reports/lead-sources`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },

  getWeightedForecast(businessId: number, processDefinitionId?: number | null) {
    return apiRequest<CrmWeightedForecast>(
      `${base(businessId)}/reports/weighted-forecast${buildQuery({
        process_definition_id: processDefinitionId,
      })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getEmployeePerformance(businessId: number) {
    return apiRequest<CrmEmployeePerformanceRow[]>(
      `${base(businessId)}/reports/employee-performance`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getSalesTrend(businessId: number, params: { period?: string; months?: number } = {}) {
    return apiRequest<CrmSalesTrendRow[]>(
      `${base(businessId)}/reports/sales-trend${buildQuery(params)}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getWonReasonsReport(businessId: number) {
    return apiRequest<CrmReasonReportRow[]>(`${base(businessId)}/reports/won-reasons`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },

  getLostReasonsReport(businessId: number) {
    return apiRequest<CrmReasonReportRow[]>(`${base(businessId)}/reports/lost-reasons`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },

  /* --------------------------- Process Definitions ------------------------ */

  listProcessDefinitions(
    businessId: number,
    params: { process_type?: string; is_active?: boolean } = {}
  ) {
    return apiRequest<CrmProcessDefinition[] | { items?: CrmProcessDefinition[] }>(
      `${base(businessId)}/process-definitions${buildQuery(params)}`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmProcessDefinition>(d));
  },

  getProcessDefinition(businessId: number, definitionId: number) {
    return apiRequest<CrmProcessDefinition>(
      `${base(businessId)}/process-definitions/${definitionId}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  createProcessDefinition(
    businessId: number,
    payload: {
      process_type: string;
      code: string;
      name: string;
      description?: string | null;
      is_default?: boolean;
      is_active?: boolean;
      stages?: Array<{
        stage_code: string;
        name: string;
        order_index?: number;
        color?: string | null;
        is_win?: boolean;
        is_lost?: boolean;
        allow_transition_to?: string[] | null;
      }>;
    }
  ) {
    return apiRequest<CrmProcessDefinition>(`${base(businessId)}/process-definitions`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateProcessDefinition(
    businessId: number,
    definitionId: number,
    payload: {
      name?: string;
      description?: string | null;
      is_default?: boolean;
      is_active?: boolean;
    }
  ) {
    return apiRequest<CrmProcessDefinition>(
      `${base(businessId)}/process-definitions/${definitionId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
    );
  },

  deleteProcessDefinition(businessId: number, definitionId: number) {
    return apiRequest<unknown>(`${base(businessId)}/process-definitions/${definitionId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "DELETE",
    });
  },

  /* --------------------------------- Stages ------------------------------- */

  listStages(businessId: number, definitionId: number) {
    return apiRequest<CrmProcessStage[] | { items?: CrmProcessStage[] }>(
      `${base(businessId)}/process-definitions/${definitionId}/stages`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmProcessStage>(d));
  },

  createStage(
    businessId: number,
    definitionId: number,
    payload: {
      stage_code: string;
      name: string;
      order_index?: number;
      color?: string | null;
      is_win?: boolean;
      is_lost?: boolean;
      allow_transition_to?: string[] | null;
    }
  ) {
    return apiRequest<CrmProcessStage>(
      `${base(businessId)}/process-definitions/${definitionId}/stages`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },

  updateStage(
    businessId: number,
    definitionId: number,
    stageId: number,
    payload: {
      stage_code?: string;
      name?: string;
      order_index?: number;
      color?: string | null;
      is_win?: boolean;
      is_lost?: boolean;
      allow_transition_to?: string[] | null;
    }
  ) {
    return apiRequest<CrmProcessStage>(
      `${base(businessId)}/process-definitions/${definitionId}/stages/${stageId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
    );
  },

  deleteStage(businessId: number, definitionId: number, stageId: number) {
    return apiRequest<unknown>(
      `${base(businessId)}/process-definitions/${definitionId}/stages/${stageId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  /* ---------------------------------- Leads ------------------------------- */

  listLeads(businessId: number, params: CrmLeadListParams = {}) {
    return apiRequest<{ items: CrmLead[]; total: number; page: number; limit: number }>(
      `${base(businessId)}/leads${buildQuery({ ...params })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getLead(businessId: number, leadId: number) {
    return apiRequest<CrmLead>(`${base(businessId)}/leads/${leadId}`, { cacheTtlMs: 15000, method: "GET" });
  },

  createLead(
    businessId: number,
    payload: {
      process_definition_id: number;
      stage_id: number;
      code?: string | null;
      source_code?: string | null;
      name: string;
      company_name?: string | null;
      mobile?: string | null;
      email?: string | null;
      description?: string | null;
      assigned_to_user_id?: number | null;
      next_follow_up_at?: string | null;
      custom_fields?: Record<string, unknown> | null;
      tag_ids?: number[] | null;
    }
  ) {
    return apiRequest<CrmLead>(`${base(businessId)}/leads`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateLead(
    businessId: number,
    leadId: number,
    payload: {
      stage_id?: number;
      code?: string | null;
      source_code?: string | null;
      name?: string;
      company_name?: string | null;
      mobile?: string | null;
      email?: string | null;
      description?: string | null;
      assigned_to_user_id?: number | null;
      next_follow_up_at?: string | null;
      tag_ids?: number[] | null;
    }
  ) {
    return apiRequest<CrmLead>(`${base(businessId)}/leads/${leadId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteLead(businessId: number, leadId: number) {
    return apiRequest<unknown>(`${base(businessId)}/leads/${leadId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" });
  },

  getLeadHistory(businessId: number, leadId: number, limit = 50) {
    return apiRequest<
      Array<{
        id: number;
        field_name: string;
        old_value?: string | null;
        new_value?: string | null;
        changed_at?: string;
        changed_by_user_id?: number;
        changed_by_name?: string | null;
      }>
    >(`${base(businessId)}/leads/${leadId}/history${buildQuery({ limit })}`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },

  convertLead(
    businessId: number,
    leadId: number,
    payload: {
      create_deal?: {
        process_definition_id: number;
        stage_id: number;
        title: string;
        amount: number;
        currency_id?: number | null;
        probability_percent?: number | null;
        expected_close_date?: string | null;
        assigned_to_user_id?: number | null;
        description?: string | null;
      };
    } = {}
  ) {
    return apiRequest<{ lead: CrmLead; person: Record<string, unknown>; deal?: CrmDeal }>(
      `${base(businessId)}/leads/${leadId}/convert`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },

  /* ---------------------------------- Deals ------------------------------- */

  listDeals(businessId: number, params: CrmDealListParams = {}) {
    return apiRequest<{ items: CrmDeal[]; total: number; page: number; limit: number }>(
      `${base(businessId)}/deals${buildQuery({ ...params })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getDeal(businessId: number, dealId: number) {
    return apiRequest<CrmDeal>(`${base(businessId)}/deals/${dealId}`, { cacheTtlMs: 15000, method: "GET" });
  },

  createDeal(
    businessId: number,
    payload: {
      person_id: number;
      code?: string | null;
      process_definition_id: number;
      stage_id: number;
      title: string;
      amount: number;
      currency_id?: number | null;
      probability_percent?: number | null;
      expected_close_date?: string | null;
      next_follow_up_at?: string | null;
      assigned_to_user_id?: number | null;
      description?: string | null;
      tag_ids?: number[] | null;
    }
  ) {
    return apiRequest<CrmDeal>(`${base(businessId)}/deals`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateDeal(
    businessId: number,
    dealId: number,
    payload: {
      stage_id?: number;
      code?: string | null;
      title?: string;
      amount?: number;
      currency_id?: number | null;
      probability_percent?: number | null;
      expected_close_date?: string | null;
      next_follow_up_at?: string | null;
      assigned_to_user_id?: number | null;
      description?: string | null;
      closed_at?: string | null;
      won_reason_code?: string | null;
      lost_reason_code?: string | null;
      competitor_name?: string | null;
      tag_ids?: number[] | null;
    }
  ) {
    return apiRequest<CrmDeal>(`${base(businessId)}/deals/${dealId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteDeal(businessId: number, dealId: number) {
    return apiRequest<unknown>(`${base(businessId)}/deals/${dealId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" });
  },

  getDealHistory(businessId: number, dealId: number, limit = 50) {
    return apiRequest<
      Array<{
        id: number;
        field_name: string;
        old_value?: string | null;
        new_value?: string | null;
        changed_at?: string;
        changed_by_user_id?: number;
        changed_by_name?: string | null;
      }>
    >(`${base(businessId)}/deals/${dealId}/history${buildQuery({ limit })}`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },

  listDealLines(businessId: number, dealId: number) {
    return apiRequest<{ items: CrmDealLine[] } | CrmDealLine[]>(
      `${base(businessId)}/deals/${dealId}/lines`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmDealLine>(d));
  },

  replaceDealLines(
    businessId: number,
    dealId: number,
    payload: CrmDealLinesReplacePayload
  ) {
    return apiRequest<{ lines: CrmDealLine[]; amount: number }>(
      `${base(businessId)}/deals/${dealId}/lines`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
    );
  },

  convertDealToInvoice(
    businessId: number,
    dealId: number,
    payload: {
      is_proforma?: boolean;
      close_as_won?: boolean;
      won_reason_code?: string | null;
      warehouse_id?: number | null;
    } = {}
  ) {
    return apiRequest<{ deal: CrmDeal; invoice: Record<string, unknown> }>(
      `${base(businessId)}/deals/${dealId}/convert-to-invoice`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },

  /* ------------------------------- Activities ----------------------------- */

  listActivities(businessId: number, params: CrmActivityListParams = {}) {
    return apiRequest<{ items: CrmActivity[]; total: number; page: number; limit: number }>(
      `${base(businessId)}/activities${buildQuery({ ...params })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getActivity(businessId: number, activityId: number) {
    return apiRequest<CrmActivity>(`${base(businessId)}/activities/${activityId}`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },

  createActivity(
    businessId: number,
    payload: {
      person_id?: number | null;
      lead_id?: number | null;
      code?: string | null;
      activity_type: string;
      subject?: string | null;
      description?: string | null;
      activity_date: string;
      deal_id?: number | null;
      is_task?: boolean;
      due_at?: string | null;
      status?: string | null;
      assigned_to_user_id?: number | null;
      outcome?: string | null;
      priority?: string | null;
    }
  ) {
    return apiRequest<CrmActivity>(`${base(businessId)}/activities`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateActivity(
    businessId: number,
    activityId: number,
    payload: {
      code?: string | null;
      activity_type?: string;
      subject?: string | null;
      description?: string | null;
      activity_date?: string;
      deal_id?: number | null;
      is_task?: boolean;
      due_at?: string | null;
      status?: string | null;
      assigned_to_user_id?: number | null;
      outcome?: string | null;
      priority?: string | null;
    }
  ) {
    return apiRequest<CrmActivity>(`${base(businessId)}/activities/${activityId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteActivity(businessId: number, activityId: number) {
    return apiRequest<unknown>(`${base(businessId)}/activities/${activityId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "DELETE",
    });
  },

  /* ---------------------------------- Tags -------------------------------- */

  listTags(businessId: number) {
    return apiRequest<CrmTag[] | { items?: CrmTag[] }>(`${base(businessId)}/tags`, { cacheTtlMs: 15000,
      method: "GET",
    }).then((d) => unwrapItems<CrmTag>(d));
  },

  createTag(businessId: number, payload: { name: string; color?: string | null; sort_order?: number }) {
    return apiRequest<CrmTag>(`${base(businessId)}/tags`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateTag(
    businessId: number,
    tagId: number,
    payload: { name?: string; color?: string | null; is_active?: boolean; sort_order?: number }
  ) {
    return apiRequest<CrmTag>(`${base(businessId)}/tags/${tagId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteTag(businessId: number, tagId: number) {
    return apiRequest<unknown>(`${base(businessId)}/tags/${tagId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" });
  },

  setLeadTags(businessId: number, leadId: number, tagIds: number[]) {
    return apiRequest<{ tags: CrmTag[] }>(`${base(businessId)}/leads/${leadId}/tags`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PUT",
      body: JSON.stringify({ tag_ids: tagIds }),
    });
  },

  setDealTags(businessId: number, dealId: number, tagIds: number[]) {
    return apiRequest<{ tags: CrmTag[] }>(`${base(businessId)}/deals/${dealId}/tags`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PUT",
      body: JSON.stringify({ tag_ids: tagIds }),
    });
  },

  /* ----------------------------- Close Reasons ---------------------------- */

  listCloseReasons(businessId: number, reasonType?: "won" | "lost") {
    return apiRequest<CrmCloseReason[] | { items?: CrmCloseReason[] }>(
      `${base(businessId)}/close-reasons${buildQuery({ reason_type: reasonType })}`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmCloseReason>(d));
  },

  createCloseReason(
    businessId: number,
    payload: { reason_type: "won" | "lost"; code: string; name: string; sort_order?: number }
  ) {
    return apiRequest<CrmCloseReason>(`${base(businessId)}/close-reasons`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateCloseReason(
    businessId: number,
    reasonId: number,
    payload: { name?: string; is_active?: boolean; sort_order?: number }
  ) {
    return apiRequest<CrmCloseReason>(`${base(businessId)}/close-reasons/${reasonId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteCloseReason(businessId: number, reasonId: number) {
    return apiRequest<unknown>(`${base(businessId)}/close-reasons/${reasonId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "DELETE",
    });
  },

  /* ----------------------------- Custom Fields ---------------------------- */

  listCustomFields(businessId: number, entityType?: string) {
    return apiRequest<CrmCustomField[] | { items?: CrmCustomField[] }>(
      `${base(businessId)}/custom-fields${buildQuery({ entity_type: entityType })}`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmCustomField>(d));
  },

  createCustomField(
    businessId: number,
    payload: {
      entity_type: string;
      field_key: string;
      label: string;
      field_type: string;
      options?: string[] | null;
      is_required?: boolean;
      sort_order?: number;
    }
  ) {
    return apiRequest<CrmCustomField>(`${base(businessId)}/custom-fields`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateCustomField(
    businessId: number,
    fieldId: number,
    payload: {
      label?: string;
      options?: string[] | null;
      is_required?: boolean;
      sort_order?: number;
      is_active?: boolean;
    }
  ) {
    return apiRequest<CrmCustomField>(`${base(businessId)}/custom-fields/${fieldId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteCustomField(businessId: number, fieldId: number) {
    return apiRequest<unknown>(`${base(businessId)}/custom-fields/${fieldId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "DELETE",
    });
  },

  /* ---------------------------------- Notes ------------------------------- */

  listNoteTypes(businessId: number) {
    return apiRequest<{ items?: CrmNoteType[] } | CrmNoteType[]>(
      `${base(businessId)}/note-types`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmNoteType>(d));
  },

  createNoteType(
    businessId: number,
    payload: {
      code: string;
      title_i18n: Record<string, string>;
      scheduling_mode?: string;
      allow_comments?: boolean;
      sort_order?: number;
    }
  ) {
    return apiRequest<CrmNoteType>(`${base(businessId)}/note-types`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateNoteType(
    businessId: number,
    typeId: number,
    payload: {
      title_i18n?: Record<string, string>;
      scheduling_mode?: string;
      allow_comments?: boolean;
      is_active?: boolean;
      sort_order?: number;
    }
  ) {
    return apiRequest<CrmNoteType>(`${base(businessId)}/note-types/${typeId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteNoteType(businessId: number, typeId: number) {
    return apiRequest<unknown>(`${base(businessId)}/note-types/${typeId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "DELETE",
    });
  },

  listNotes(businessId: number, fromDate: string, toDate: string) {
    return apiRequest<{ items?: CrmNote[] } | CrmNote[]>(
      `${base(businessId)}/notes${buildQuery({ from_date: fromDate, to_date: toDate })}`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmNote>(d));
  },

  getNote(businessId: number, noteId: number) {
    return apiRequest<CrmNote>(`${base(businessId)}/notes/${noteId}`, { cacheTtlMs: 15000, method: "GET" });
  },

  createNote(
    businessId: number,
    payload: {
      note_type_id: number;
      visibility: string;
      title?: string | null;
      body: string;
      occurs_on?: string | null;
      starts_at?: string | null;
      ends_at?: string | null;
      lead_id?: number | null;
      shared_user_ids?: number[] | null;
    }
  ) {
    return apiRequest<CrmNote>(`${base(businessId)}/notes`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateNote(
    businessId: number,
    noteId: number,
    payload: {
      note_type_id?: number;
      visibility?: string;
      title?: string | null;
      body?: string;
      occurs_on?: string | null;
      starts_at?: string | null;
      ends_at?: string | null;
      lead_id?: number | null;
      clear_lead?: boolean;
      status?: string;
      shared_user_ids?: number[] | null;
    }
  ) {
    return apiRequest<CrmNote>(`${base(businessId)}/notes/${noteId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteNote(businessId: number, noteId: number) {
    return apiRequest<unknown>(`${base(businessId)}/notes/${noteId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" });
  },

  listNoteComments(businessId: number, noteId: number) {
    return apiRequest<{ items?: CrmNoteComment[] } | CrmNoteComment[]>(
      `${base(businessId)}/notes/${noteId}/comments`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmNoteComment>(d));
  },

  createNoteComment(businessId: number, noteId: number, body: string) {
    return apiRequest<CrmNoteComment>(`${base(businessId)}/notes/${noteId}/comments`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify({ body }),
    });
  },

  deleteNoteComment(businessId: number, noteId: number, commentId: number) {
    return apiRequest<unknown>(
      `${base(businessId)}/notes/${noteId}/comments/${commentId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  listNoteAudit(businessId: number, noteId: number) {
    return apiRequest<{ items?: CrmNoteAudit[] } | CrmNoteAudit[]>(
      `${base(businessId)}/notes/${noteId}/audit`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmNoteAudit>(d));
  },

  /* ------------------------------- Customer 360 --------------------------- */

  getCustomer360(businessId: number, personId: number) {
    return apiRequest<CrmCustomer360>(
      `${base(businessId)}/persons/${personId}/customer-360`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  /* -------------------------------- Sequences ----------------------------- */

  listSequences(businessId: number) {
    return apiRequest<{ items?: CrmSequence[] } | CrmSequence[]>(
      `${base(businessId)}/sequences`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmSequence>(d));
  },

  getSequence(businessId: number, sequenceId: number) {
    return apiRequest<CrmSequence>(`${base(businessId)}/sequences/${sequenceId}`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },

  createSequence(
    businessId: number,
    payload: {
      name: string;
      description?: string | null;
      is_active?: boolean;
      steps?: CrmSequenceStep[];
    }
  ) {
    return apiRequest<CrmSequence>(`${base(businessId)}/sequences`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateSequence(
    businessId: number,
    sequenceId: number,
    payload: {
      name?: string;
      description?: string | null;
      is_active?: boolean;
      steps?: CrmSequenceStep[];
    }
  ) {
    return apiRequest<CrmSequence>(`${base(businessId)}/sequences/${sequenceId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteSequence(businessId: number, sequenceId: number) {
    return apiRequest<unknown>(`${base(businessId)}/sequences/${sequenceId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "DELETE",
    });
  },

  enrollSequence(
    businessId: number,
    sequenceId: number,
    payload: { entity_type: "lead" | "deal"; entity_id: number }
  ) {
    return apiRequest<{
      id: number;
      sequence_id: number;
      entity_type: string;
      entity_id: number;
      status: string;
      current_step_order: number;
      next_run_at?: string | null;
    }>(`${base(businessId)}/sequences/${sequenceId}/enroll`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  /* -------------------------------- Web Chat ------------------------------ */

  getChatSettings(businessId: number) {
    return apiRequest<CrmChatSettings>(`${base(businessId)}/chat/crm-settings`, { cacheTtlMs: 30000,
      method: "GET",
    });
  },

  updateChatSettings(
    businessId: number,
    payload: { allow_web_chat_file_upload?: boolean; allow_web_chat_voice?: boolean }
  ) {
    return apiRequest<CrmChatSettings>(`${base(businessId)}/chat/crm-settings`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  listChatWidgets(businessId: number) {
    return apiRequest<{ items?: CrmChatWidget[] } | CrmChatWidget[]>(
      `${base(businessId)}/chat/widgets`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmChatWidget>(d));
  },

  createChatWidget(
    businessId: number,
    payload: {
      name: string;
      allowed_origins?: string[] | null;
      settings?: Record<string, unknown> | null;
      is_active?: boolean;
    }
  ) {
    return apiRequest<CrmChatWidget>(`${base(businessId)}/chat/widgets`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateChatWidget(
    businessId: number,
    widgetId: number,
    payload: {
      name?: string;
      allowed_origins?: string[] | null;
      settings?: Record<string, unknown> | null;
      is_active?: boolean;
    }
  ) {
    return apiRequest<CrmChatWidget>(`${base(businessId)}/chat/widgets/${widgetId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  listChatConversations(
    businessId: number,
    params: { status?: string; limit?: number; offset?: number; search?: string } = {}
  ) {
    return apiRequest<{ items: CrmChatConversation[]; has_more: boolean }>(
      `${base(businessId)}/chat/conversations${buildQuery({ ...params })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  deleteChatConversation(businessId: number, conversationId: number) {
    return apiRequest<unknown>(
      `${base(businessId)}/chat/conversations/${conversationId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  deleteChatConversationsBulk(businessId: number, status?: string) {
    return apiRequest<{ deleted?: number }>(
      `${base(businessId)}/chat/conversations${buildQuery({ status })}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  patchChatConversation(
    businessId: number,
    conversationId: number,
    payload: {
      status?: string;
      assigned_to_user_id?: number;
      lead_id?: number;
      person_id?: number;
    }
  ) {
    return apiRequest<CrmChatConversation>(
      `${base(businessId)}/chat/conversations/${conversationId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "PATCH", body: JSON.stringify(payload) }
    );
  },

  listChatMessages(
    businessId: number,
    conversationId: number,
    params: { limit?: number; before_message_id?: number | null } = {}
  ) {
    return apiRequest<{ items: CrmChatMessage[]; has_more_older: boolean }>(
      `${base(businessId)}/chat/conversations/${conversationId}/messages${buildQuery({
        ...params,
      })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  postChatMessage(businessId: number, conversationId: number, payload: { body: string }) {
    return apiRequest<CrmChatMessage>(
      `${base(businessId)}/chat/conversations/${conversationId}/messages`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },

  patchChatMessage(
    businessId: number,
    conversationId: number,
    messageId: number,
    payload: { body: string }
  ) {
    return apiRequest<CrmChatMessage>(
      `${base(businessId)}/chat/conversations/${conversationId}/messages/${messageId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "PATCH", body: JSON.stringify(payload) }
    );
  },

  deleteChatMessage(businessId: number, conversationId: number, messageId: number) {
    return apiRequest<unknown>(
      `${base(businessId)}/chat/conversations/${conversationId}/messages/${messageId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  markChatRead(businessId: number, conversationId: number, upToMessageId: number) {
    return apiRequest<unknown>(
      `${base(businessId)}/chat/conversations/${conversationId}/read`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify({ up_to_message_id: upToMessageId }) }
    );
  },
};

export default crmApi;
