import { apiRequest } from "@/lib/api/client";

export interface BusinessSettings {
  id: number;
  name: string;
  legal_name?: string;
  economic_code?: string;
  national_id?: string;
  currency_code?: string;
}

export interface StorageFileItem {
  id: number;
  filename: string;
  size?: number;
  mime_type?: string;
  created_at?: string;
}

export const integrationsApi = {
  getBusinessSettings(businessId: number) {
    return apiRequest<BusinessSettings>(
      `/api/v1/businesses/${businessId}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  listStorageFiles(businessId: number) {
    return apiRequest<{ items?: StorageFileItem[] } | StorageFileItem[]>(
      `/api/v1/business/${businessId}/storage/files`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },
};
