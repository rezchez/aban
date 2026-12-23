import { apiRequest } from "@/lib/api/client";

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export interface WarrantySettings {
  id?: number;
  business_id?: number;
  code_format: "random" | "sequential" | "custom" | string;
  code_prefix?: string | null;
  serial_format: "random" | "custom" | string;
  serial_length?: number | null;
  require_serial_verification: boolean;
  require_product_instance_match: boolean;
  max_activation_attempts?: number | null;
  activation_lockout_duration_minutes?: number | null;
  require_customer_registration: boolean;
  auto_link_to_person: boolean;
  enable_tracking_link: boolean;
  tracking_link_expires_days?: number | null;
  enable_sms_notification: boolean;
  enable_email_notification: boolean;
  security_features?: Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface WarrantyCode {
  id: number;
  business_id: number;
  code: string;
  warranty_serial: string;
  product_id: number;
  product_instance_id?: number | null;
  status: string;
  generated_by_user_id?: number | null;
  generated_at?: string | null;
  activated_at?: string | null;
  activated_by_person_id?: number | null;
  activated_by_customer_info?: Record<string, unknown> | null;
  expires_at?: string | null;
  warranty_duration_days?: number | null;
  tracking_link_code?: string | null;
  extra_metadata?: Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface WarrantyCodesResponse {
  items: WarrantyCode[];
  total: number;
  limit: number;
  skip: number;
  page: number;
  total_pages: number;
}

export interface GenerateWarrantyPayload {
  product_id: number;
  quantity: number;
  warranty_duration_days: number;
  code_format?: "random" | "sequential" | "custom";
  serial_format?: "random" | "custom";
  custom_codes?: string[];
  custom_serials?: string[];
}

export interface WarrantyDeleteResult {
  success: boolean;
  message?: string;
  deleted_code?: {
    id: number;
    code: string;
    warranty_serial: string;
    status: string;
  };
}

export interface WarrantyBulkDeleteResult {
  success: boolean;
  message?: string;
  summary: {
    total_requested: number;
    deleted: number;
    skipped: number;
    failed: number;
  };
  deleted_codes?: { id: number; code: string; warranty_serial: string; status: string }[];
  skipped_codes?: { id: number; code?: string; status?: string; reason?: string }[];
  failed_codes?: { id: number; code?: string; reason?: string }[];
}

export interface WarrantyTrackResult {
  id: number;
  code: string;
  warranty_serial: string;
  status: string;
  generated_at?: string | null;
  activated_at?: string | null;
  expires_at?: string | null;
  warranty_duration_days?: number | null;
  product?: { id?: number; name?: string; code?: string } | null;
  business?: { id?: number; name?: string; code?: string } | null;
  tracking_events?: {
    id: number;
    event_type?: string;
    description?: string;
    created_at?: string | null;
  }[];
  person_id?: number | null;
}

export interface WarrantyPublicCheck {
  code: string;
  status: string;
  expires_at?: string | null;
  product?: { id?: number | null; name?: string | null } | null;
  business?: { id?: number | null; name?: string | null } | null;
}

export interface WarrantyBusinessInfo {
  id: number;
  name: string;
  logo_url?: string | null;
  phone?: string | null;
  mobile?: string | null;
  address?: string | null;
  business_type?: string | null;
}

export interface WarrantyActivatePayload {
  warranty_code?: string;
  warranty_serial?: string;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  product_serial?: string;
}

/* ------------------------------------------------------------------ */
/* API                                                                */
/* ------------------------------------------------------------------ */

function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

const base = (businessId: number) => `/api/v1/warranty/business/${businessId}`;

export const warrantyApi = {
  /* Business (authenticated) */
  getSettings(businessId: number) {
    return apiRequest<WarrantySettings>(`${base(businessId)}/settings`, { cacheTtlMs: 15_000 });
  },
  updateSettings(businessId: number, payload: Partial<WarrantySettings>) {
    return apiRequest<WarrantySettings>(`${base(businessId)}/settings`, { invalidatePrefixes: [`/api/v1/warranty`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  generateCodes(businessId: number, payload: GenerateWarrantyPayload) {
    return apiRequest<WarrantyCode[]>(`${base(businessId)}/generate`, { invalidatePrefixes: [`/api/v1/warranty`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listCodes(
    businessId: number,
    params: {
      status?: string;
      product_id?: number;
      limit?: number;
      skip?: number;
    } = {}
  ) {
    return apiRequest<WarrantyCodesResponse>(
      `${base(businessId)}/codes${qs(params)}`
    , { cacheTtlMs: 15_000 });
  },

  listPersonCodes(
    businessId: number,
    personId: number,
    params: { status?: string; limit?: number; skip?: number } = {}
  ) {
    return apiRequest<WarrantyCodesResponse>(
      `${base(businessId)}/codes/person/${personId}${qs(params)}`
    , { cacheTtlMs: 15_000 });
  },

  deleteCode(businessId: number, codeId: number, force = false) {
    return apiRequest<WarrantyDeleteResult>(
      `${base(businessId)}/codes/${codeId}${qs({ force: force ? true : undefined })}`,
      { invalidatePrefixes: [`/api/v1/warranty`], method: "DELETE" }
    );
  },

  bulkDelete(businessId: number, codeIds: number[], force = false) {
    return apiRequest<WarrantyBulkDeleteResult>(
      `${base(businessId)}/codes/bulk-delete`,
      { invalidatePrefixes: [`/api/v1/warranty`],
        method: "POST",
        body: JSON.stringify({ code_ids: codeIds, force }),
      }
    );
  },

  /* Public (no auth) */
  publicBusinessInfo(businessId: number) {
    return apiRequest<WarrantyBusinessInfo>(
      `/api/v1/warranty/public/business/${businessId}/info`,
      { cacheTtlMs: 15000, skipAuth: true }
    );
  },
  publicCheck(businessId: number, code: string) {
    return apiRequest<WarrantyPublicCheck>(
      `/api/v1/warranty/public/check/${businessId}/${encodeURIComponent(code)}`,
      { cacheTtlMs: 15000, skipAuth: true }
    );
  },
  publicTrack(codeOrSerial: string, businessId?: number) {
    return apiRequest<WarrantyTrackResult>(
      `/api/v1/warranty/public/track/${encodeURIComponent(codeOrSerial)}${qs({
        business_id: businessId,
      })}`,
      { cacheTtlMs: 15000, skipAuth: true }
    );
  },
  publicTrackByLink(linkCode: string) {
    return apiRequest<WarrantyTrackResult>(
      `/api/v1/warranty/public/track/link/${encodeURIComponent(linkCode)}`,
      { cacheTtlMs: 15000, skipAuth: true }
    );
  },
  publicActivate(businessId: number, payload: WarrantyActivatePayload) {
    return apiRequest<WarrantyTrackResult>(
      `/api/v1/warranty/public/activate/${businessId}`,
      { invalidatePrefixes: ["/api/v1/warranty"], method: "POST", body: JSON.stringify(payload), skipAuth: true }
    );
  },
};
