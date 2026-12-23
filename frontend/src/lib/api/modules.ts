import { apiRequest } from "@/lib/api/client";

export interface CrmDashboardSummary {
  leads_count?: number;
  deals_count?: number;
  tasks_count?: number;
}

export interface PayrollRun {
  id: number;
  title?: string;
  period?: string;
  status?: string;
}

export interface WorkflowItem {
  id: number;
  name: string;
  is_active?: boolean;
}

export const modulesApi = {
  getCrmDashboard(businessId: number) {
    return apiRequest<CrmDashboardSummary>(
      `/api/v1/crm/businesses/${businessId}/summary`,
      { method: "GET", cacheTtlMs: 15_000 }
    );
  },

  listPayrollRuns(businessId: number, fiscalYearId?: number | null) {
    return apiRequest<{ items?: PayrollRun[] } | PayrollRun[]>(
      `/api/v1/payroll/business/${businessId}/runs`,
      { method: "GET", fiscalYearId, cacheTtlMs: 20_000 }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },

  listWorkflows(businessId: number) {
    return apiRequest<{ items?: WorkflowItem[] } | WorkflowItem[]>(
      `/api/v1/businesses/${businessId}/workflows/list`,
      { method: "POST", body: JSON.stringify({ take: 50, skip: 0 }), skipCacheInvalidation: true }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },
};
