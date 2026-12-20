import { apiRequest } from "@/lib/api/client";

export interface AccountNode {
  id: number;
  code: string;
  name: string;
  account_type?: string;
  level?: number;
  children?: AccountNode[];
}

export interface AccountingDocument {
  id: number;
  number?: string;
  date?: string;
  description?: string;
  status?: string;
  total_debit?: number;
  total_credit?: number;
}

export const accountingApi = {
  getAccountsTree(businessId: number) {
    return apiRequest<{ items?: AccountNode[] } | AccountNode[]>(
      `/api/v1/accounts/business/${businessId}/tree`,
      { method: "GET", cacheTtlMs: 30_000 }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },

  listAccounts(businessId: number) {
    return apiRequest<{ items?: AccountNode[] } | AccountNode[]>(
      `/api/v1/accounts/business/${businessId}`,
      { method: "GET", cacheTtlMs: 30_000 }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },

  listDocuments(businessId: number, fiscalYearId?: number | null) {
    return apiRequest<{ items?: AccountingDocument[] } | AccountingDocument[]>(
      `/api/v1/businesses/${businessId}/documents`,
      { method: "POST", body: JSON.stringify({ take: 50, skip: 0 }), fiscalYearId, skipCacheInvalidation: true }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },
};
