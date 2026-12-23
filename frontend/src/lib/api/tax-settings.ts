import { apiRequest } from "@/lib/api/client";

export interface TaxConfigurationWarning {
  code?: string;
  severity?: string;
  message?: string;
}

export interface TaxSettingsData {
  business_id: number;
  tax_memory_id?: string | null;
  economic_code?: string | null;
  private_key?: string | null;
  public_key?: string | null;
  certificate?: string | null;
  certificate_request?: string | null;
  sandbox_mode?: boolean;
  has_private_key?: boolean;
  updated_at?: string | null;
  configuration_warnings?: TaxConfigurationWarning[];
  suggested_person_type?: string | null;
  submission_provider?: string;
  fanava_available?: boolean;
  motamed_asa_available?: boolean;
}

export interface TaxSettingsSavePayload {
  tax_memory_id?: string;
  economic_code?: string;
  private_key?: string;
  public_key?: string;
  certificate?: string;
  sandbox_mode?: boolean;
  submission_provider?: string;
}

export interface GenerateTaxKeysPayload {
  person_type: string;
  national_id: string;
  name_fa?: string;
  name_en?: string;
  email?: string;
}

export interface GenerateTaxKeysResponse {
  private_key?: string;
  public_key?: string;
  certificate?: string;
  certificate_request?: string;
  message?: string;
}

export async function fetchTaxSettings(
  businessId: number
): Promise<TaxSettingsData> {
  return apiRequest<TaxSettingsData>(`/api/v1/tax-settings/business/${businessId}`, { cacheTtlMs: 30000 });
}

export async function saveTaxSettings(
  businessId: number,
  payload: TaxSettingsSavePayload
): Promise<TaxSettingsData> {
  return apiRequest<TaxSettingsData>(`/api/v1/tax-settings/business/${businessId}`, { invalidatePrefixes: [`/api/v1/tax-settings/business/${businessId}`],
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function generateTaxKeys(
  businessId: number,
  payload: GenerateTaxKeysPayload
): Promise<GenerateTaxKeysResponse> {
  return apiRequest<GenerateTaxKeysResponse>(
    `/api/v1/tax-settings/business/${businessId}/generate-keys`,
    { invalidatePrefixes: [`/api/v1/tax-settings/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function testTaxConnection(
  businessId: number,
  formPayload?: TaxSettingsSavePayload
): Promise<{ success?: boolean; message?: string; [key: string]: unknown }> {
  return apiRequest(`/api/v1/tax-settings/business/${businessId}/test-connection`, { invalidatePrefixes: [`/api/v1/tax-settings/business/${businessId}`],
    method: "POST",
    body: JSON.stringify(formPayload ?? {}),
  });
}

export async function fetchTaxDataQuality(
  businessId: number
): Promise<{ healthy?: boolean; issues?: unknown[]; [key: string]: unknown }> {
  return apiRequest(`/api/v1/tax-settings/business/${businessId}/data-quality`, { cacheTtlMs: 30000 });
}
