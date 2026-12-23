import { apiRequest } from "@/lib/api/client";
import { base, buildQuery } from "./helpers";
import type {
  CrmCustomer360,
  CrmEmployeePerformanceRow,
  CrmFollowUps,
  CrmLeadFunnelRow,
  CrmLeadSourceRow,
  CrmPipelineReportRow,
  CrmReasonReportRow,
  CrmSalesTrendRow,
  CrmSummary,
  CrmWeightedForecast,
  CrmWorkQueue,
} from "./types";

export const dashboardReportsApi = {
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


  /* ------------------------------- Customer 360 --------------------------- */

  getCustomer360(businessId: number, personId: number) {
    return apiRequest<CrmCustomer360>(
      `${base(businessId)}/persons/${personId}/customer-360`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },
};
