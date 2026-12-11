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
      `/api/v1/crm/businesses/${businessId}/dashboard`,
      { method: "GET" }
    );
  },

  listPayrollRuns(businessId: number, fiscalYearId?: number | null) {
    return apiRequest<{ items?: PayrollRun[] } | PayrollRun[]>(
      `/api/v1/payroll/businesses/${businessId}/runs`,
      { method: "GET", fiscalYearId }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },

  listWorkflows(businessId: number) {
    return apiRequest<{ items?: WorkflowItem[] } | WorkflowItem[]>(
      `/api/v1/workflows/businesses/${businessId}`,
      { method: "GET" }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },
};
