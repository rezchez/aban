import { apiRequest } from "@/lib/api/client";
import type {
  CheckRecord,
  CreateCheckPayload,
  PettyCashRecord,
} from "@/types/banking";

export const bankingApi = {
  listChecks(businessId: number, params: { take?: number; skip?: number } = {}) {
    return apiRequest<CheckRecord[] | { items?: CheckRecord[]; checks?: CheckRecord[] }>(
      `/api/v1/checks/businesses/${businessId}/checks`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({
          take: params.take ?? 50,
          skip: params.skip ?? 0,
        }),
      }
    ).then((d) => {
      if (Array.isArray(d)) return d;
      return d.items ?? d.checks ?? [];
    });
  },

  createCheck(businessId: number, payload: CreateCheckPayload) {
    return apiRequest<CheckRecord>(
      `/api/v1/checks/businesses/${businessId}/checks/create`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/checks/businesses/${businessId}`,
          `/api/v1/business/${businessId}/dashboard`,
        ],
        body: JSON.stringify({
          type: payload.type,
          issue_date: payload.due_date,
          due_date: payload.due_date,
          check_number: payload.check_number || "000001",
          sayad_code: payload.sayadi_code,
          bank_name: payload.bank_name,
          amount: payload.amount,
          currency_id: 1,
        }),
      }
    );
  },

  listPettyCash(businessId: number, params: { take?: number; skip?: number } = {}) {
    return apiRequest<PettyCashRecord[] | { items?: PettyCashRecord[] }>(
      `/api/v1/petty-cash/businesses/${businessId}/petty-cash`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({
          take: params.take ?? 50,
          skip: params.skip ?? 0,
        }),
      }
    ).then((d) => {
      if (Array.isArray(d)) return d;
      return d.items ?? [];
    });
  },
};
