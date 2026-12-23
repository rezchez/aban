import { apiRequest } from "@/lib/api/client";

export interface ZohalRequestProperty {
  type?: string;
  format?: string;
  description?: string;
  example?: unknown;
  enum?: unknown[];
  items?: ZohalRequestProperty;
  properties?: Record<string, ZohalRequestProperty>;
  required?: string[];
  [key: string]: unknown;
}

export interface ZohalRequestSchema {
  type?: string;
  properties?: Record<string, ZohalRequestProperty>;
  required?: string[];
  [key: string]: unknown;
}

export interface ZohalService {
  id: number;
  service_code: string;
  service_path: string;
  service_name: string;
  service_category: string;
  description?: string | null;
  is_active: boolean;
  base_price: number;
  currency_id: number;
  currency_code?: string | null;
  request_schema?: ZohalRequestSchema | null;
  response_schema?: Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ZohalServicesResponse {
  services: ZohalService[];
  wallet_balance: number;
  wallet_currency?: string | null;
  low_balance_warning: boolean;
  low_balance_threshold: number;
}

export interface ZohalInquiryResultEnvelope {
  success: boolean;
  service_name?: string;
  result?: {
    result?: number;
    response_body?: Record<string, unknown>;
    [key: string]: unknown;
  } | null;
  amount_charged: number;
  remaining_balance?: number;
  low_balance_warning?: boolean;
  log_id?: number;
}

export interface ZohalLog {
  id: number;
  service_id: number;
  service_name?: string | null;
  service_code?: string | null;
  status: string;
  error_message?: string | null;
  amount_charged: number;
  currency_code?: string | null;
  request_data?: Record<string, unknown> | null;
  response_data?: Record<string, unknown> | null;
  wallet_transaction_id?: number | null;
  document_id?: number | null;
  created_at?: string | null;
}

export interface ZohalLogsResponse {
  items: ZohalLog[];
  total: number;
  limit: number;
  skip: number;
}

export const zohalApi = {
  listServices(businessId: number, category?: string) {
    const qs = new URLSearchParams();
    if (category) qs.set("category", category);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<ZohalServicesResponse>(
      `/api/v1/businesses/${businessId}/zohal/services${suffix}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  executeInquiry(
    businessId: number,
    serviceCode: string,
    requestData: Record<string, unknown>
  ) {
    return apiRequest<ZohalInquiryResultEnvelope>(
      `/api/v1/businesses/${businessId}/zohal/inquiry/${encodeURIComponent(serviceCode)}`,
      { skipCacheInvalidation: true, method: "POST", body: JSON.stringify(requestData) }
    );
  },

  listLogs(
    businessId: number,
    params: {
      service_id?: number;
      start_date?: string;
      end_date?: string;
      limit?: number;
      skip?: number;
    } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.service_id != null) qs.set("service_id", String(params.service_id));
    if (params.start_date) qs.set("start_date", params.start_date);
    if (params.end_date) qs.set("end_date", params.end_date);
    qs.set("limit", String(params.limit ?? 50));
    qs.set("skip", String(params.skip ?? 0));
    return apiRequest<ZohalLogsResponse>(
      `/api/v1/businesses/${businessId}/zohal/logs?${qs.toString()}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getLog(businessId: number, logId: number) {
    return apiRequest<ZohalLog>(
      `/api/v1/businesses/${businessId}/zohal/logs/${logId}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },
};
