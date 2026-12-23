import { apiRequest } from "@/lib/api/client";
import { base, buildQuery, unwrapItems } from "./helpers";
import type {
  CrmProcessDefinition,
  CrmProcessStage,
} from "./types";

export const processesApi = {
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
};
