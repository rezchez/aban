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
