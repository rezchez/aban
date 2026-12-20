import { apiRequest } from "@/lib/api/client";

export interface PnlSummary {
  total_revenue: number;
  total_cost: number;
  gross_profit: number;
  operating_expenses: number;
  net_profit: number;
}

export interface StockReportItem {
  id: number;
  product_name: string;
  warehouse_name?: string;
  quantity: number;
  valuation?: number;
}

export const reportsApi = {
  getStatistics(businessId: number, fiscalYearId?: number | null) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/business/${businessId}/statistics`,
      { method: "POST", fiscalYearId, skipCacheInvalidation: true }
    );
  },

  getStockReport(businessId: number, fiscalYearId?: number | null) {
    return apiRequest<StockReportItem[] | { items?: StockReportItem[] }>(
      `/api/v1/warehouses/business/${businessId}/stock-report`,
      {
        method: "POST",
        fiscalYearId,
        skipCacheInvalidation: true,
        body: JSON.stringify({}),
      }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },
};
