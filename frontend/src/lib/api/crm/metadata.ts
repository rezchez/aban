import { apiRequest } from "@/lib/api/client";
import { base, buildQuery, unwrapItems } from "./helpers";
import type {
  CrmCloseReason,
  CrmCustomField,
  CrmSequence,
  CrmSequenceStep,
  CrmTag,
} from "./types";

export const metadataApi = {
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
};
