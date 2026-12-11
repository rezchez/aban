import type {
  BusinessDashboardResponse,
  FiscalYear,
} from "@/types/dashboard";
import { apiRequest } from "@/lib/api/client";

export interface BusinessInfoWithPermissions {
  business_info: {
    id: number;
    name: string;
    business_type?: string;
    business_field?: string;
    owner_id?: number;
  };
  user_permissions: Record<string, Record<string, boolean> | boolean>;
  is_owner: boolean;
  role?: string;
  has_access: boolean;
  currencies?: unknown[];
}

export const dashboardApi = {
  getBusinessInfoWithPermissions(businessId: number) {
    return apiRequest<BusinessInfoWithPermissions>(
      `/api/v1/business/${businessId}/info-with-permissions`,
      { method: "POST" }
    );
  },

  getDashboard(businessId: number, fiscalYearId?: number | null) {
    return apiRequest<BusinessDashboardResponse>(
      `/api/v1/business/${businessId}/dashboard`,
      { method: "POST", fiscalYearId }
    );
  },

  listFiscalYears(businessId: number) {
    return apiRequest<{ items: FiscalYear[] }>(
      `/api/v1/business/${businessId}/fiscal-years`,
      { method: "GET" }
    ).then((d) => d.items ?? []);
  },

  getCurrentFiscalYear(businessId: number) {
    return apiRequest<FiscalYear | null>(
      `/api/v1/business/${businessId}/fiscal-years/current`,
      { method: "GET" }
    ).catch(() => null);
  },

  getWidgetsBatchData(
    businessId: number,
    widgets: string[],
    fiscalYearId?: number | null
  ) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/business/${businessId}/dashboard/widgets/batch`,
      {
        method: "POST",
        body: JSON.stringify({ widgets }),
        fiscalYearId,
      }
    );
  },
};
