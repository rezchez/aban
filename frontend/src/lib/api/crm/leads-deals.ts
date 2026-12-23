import { apiRequest } from "@/lib/api/client";
import { base, buildQuery, unwrapItems } from "./helpers";
import type {
  CrmDeal,
  CrmDealLine,
  CrmDealLinesReplacePayload,
  CrmDealListParams,
  CrmLead,
  CrmLeadListParams,
} from "./types";

export const leadsDealsApi = {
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
};
