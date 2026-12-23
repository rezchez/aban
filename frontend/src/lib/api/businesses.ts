import { apiRequest } from "./client";

export interface CurrencyItem {
  id: number;
  code: string;
  name?: string;
  title?: string;
  symbol?: string;
}

export interface FiscalYearPayload {
  title: string;
  start_date: string;
  end_date: string;
  is_last: boolean;
}

export interface CreateBusinessPayload {
  name: string;
  business_type: string;
  business_field: string;
  fiscal_years: FiscalYearPayload[];
  default_currency_id: number | null;
  currency_ids: number[] | null;
  include_sample_data: boolean;
}

export interface CreateBusinessResponse {
  id: number;
  name: string;
  sample_data_seeded?: boolean;
  sample_data_error?: string | null;
}

export interface LegacyImportPublicConfig {
  enabled: boolean;
  allow_users: boolean;
  default_server_url?: string;
}

export interface JobStatusResponse {
  id?: string;
  job_id?: string;
  status: string;
  progress?: number;
  message?: string;
  error?: string;
  result?: Record<string, unknown>;
}

export async function getCurrencies(): Promise<CurrencyItem[]> {
  return apiRequest<CurrencyItem[]>("/api/v1/currencies", {
    cacheTtlMs: 300_000,
  });
}

export async function createBusiness(
  payload: CreateBusinessPayload
): Promise<CreateBusinessResponse> {
  return apiRequest<CreateBusinessResponse>("/api/v1/businesses", {
    method: "POST",
    invalidatePrefixes: ["/api/v1/businesses", "/api/v1/profile"],
    body: JSON.stringify(payload),
  });
}

export async function importBusinessFromBackup(
  file: File,
  asyncMode = true
): Promise<{ job_id?: string; business_id?: number; [key: string]: unknown }> {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest(`/api/v1/businesses/import-from-backup?async_mode=${asyncMode}`, {
    method: "POST",
    invalidatePrefixes: ["/api/v1/businesses", "/api/v1/profile"],
    body: formData,
  });
}

export async function getLegacyImportPublicConfig(): Promise<LegacyImportPublicConfig> {
  try {
    return await apiRequest<LegacyImportPublicConfig>(
      "/api/v1/public/legacy-api-import",
      { cacheTtlMs: 300_000 }
    );
  } catch {
    return { enabled: false, allow_users: false };
  }
}

export async function previewLegacyImport(
  serverUrl: string,
  apiKey: string
): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(
    "/api/v1/businesses/import-from-legacy-api/preview",
    {
      method: "POST",
      skipCacheInvalidation: true,
      body: JSON.stringify({
        server_url: serverUrl.trim(),
        api_key: apiKey.trim(),
      }),
    }
  );
}

export async function importBusinessFromLegacyApi(payload: {
  server_url: string;
  api_key: string;
  import_persons: boolean;
  import_products: boolean;
  import_banks: boolean;
  import_warehouses: boolean;
  import_documents: boolean;
  import_files: boolean;
}): Promise<{ job_id?: string; [key: string]: unknown }> {
  return apiRequest("/api/v1/businesses/import-from-legacy-api", {
    method: "POST",
    invalidatePrefixes: ["/api/v1/businesses", "/api/v1/profile"],
    body: JSON.stringify(payload),
  });
}

export async function getJobStatus(jobId: string): Promise<JobStatusResponse> {
  return apiRequest<JobStatusResponse>(`/api/v1/jobs/${jobId}`, {
    cacheTtlMs: 2_000,
  });
}
