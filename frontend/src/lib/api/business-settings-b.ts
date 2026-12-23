import { apiRequest } from "@/lib/api/client";

export interface AiProviderConfig {
  configured?: boolean;
  is_ready?: boolean;
  provider?: string | null;
  display_name?: string | null;
  api_base_url?: string | null;
  api_key?: string | null;
  has_api_key?: boolean;
  models?: Array<{ code: string; name?: string; [key: string]: unknown }>;
  default_model?: string | null;
  function_calling_enabled?: boolean;
  is_active?: boolean;
  last_tested_at?: string | null;
  last_test_ok?: boolean | null;
  last_test_error?: string | null;
  allowed_providers?: string[];
  require_connection_test?: boolean;
  has_byok_subscription?: boolean;
  plan_code?: string | null;
  plan_name?: string | null;
}

export interface AiProviderPayload {
  provider: string;
  display_name?: string;
  api_base_url?: string;
  api_key?: string;
  models: Array<{ code: string; name?: string }>;
  default_model?: string;
  function_calling_enabled?: boolean;
  is_active?: boolean;
}

export interface FtpBackupSettings {
  configured?: boolean;
  host?: string | null;
  port?: number | null;
  username?: string | null;
  password?: string | null;
  has_password?: boolean;
  remote_path?: string | null;
  passive?: boolean;
  use_ftps?: boolean;
  use_sftp?: boolean;
  last_backup_at?: string | null;
  [key: string]: unknown;
}

export interface FtpBackupPayload {
  host: string;
  port?: number;
  username: string;
  password?: string;
  remote_path?: string;
  passive?: boolean;
  use_ftps?: boolean;
  use_sftp?: boolean;
}

export interface CrmAutomationSettings {
  lead_sla_hours?: number | null;
  auto_assign_enabled?: boolean;
  auto_assign_user_ids?: number[];
  follow_up_notify_enabled?: boolean;
  stale_deal_days?: number | null;
  score_rules?: Record<string, unknown> | null;
}

export interface CrmCloseReason {
  id: number;
  reason_type: string;
  code: string;
  name: string;
  is_active?: boolean;
  sort_order?: number;
}

export interface CrmCustomField {
  id: number;
  entity_type: string;
  field_key: string;
  label: string;
  field_type: string;
  options?: string[] | null;
  is_required?: boolean;
  is_active?: boolean;
  sort_order?: number;
}

export interface CrmNoteType {
  id: number;
  code: string;
  title_i18n?: Record<string, string>;
  scheduling_mode?: string;
  allow_comments?: boolean;
  is_active?: boolean;
  sort_order?: number;
}

export interface CrmTag {
  id: number;
  name: string;
  color?: string | null;
  is_active?: boolean;
  sort_order?: number;
}

function listOf<T>(res: T[] | { items?: T[] } | null | undefined): T[] {
  if (Array.isArray(res)) return res;
  return res?.items ?? [];
}

export const businessSettingsBApi = {
  // --- AI provider ---
  getAiProvider(businessId: number) {
    return apiRequest<AiProviderConfig>(`/api/v1/businesses/${businessId}/ai-provider`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },
  saveAiProvider(businessId: number, payload: AiProviderPayload) {
    return apiRequest<AiProviderConfig>(`/api/v1/businesses/${businessId}/ai-provider`, { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deleteAiProvider(businessId: number) {
    return apiRequest<{ deleted?: boolean }>(`/api/v1/businesses/${businessId}/ai-provider`, { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
      method: "DELETE",
    });
  },
  testAiProvider(businessId: number, model?: string) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/businesses/${businessId}/ai-provider/test`,
      { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify(model ? { model } : {}) }
    );
  },

  // --- FTP backup ---
  getFtpSettings(businessId: number) {
    return apiRequest<FtpBackupSettings>(
      `/api/v1/businesses/${businessId}/ftp-backup/settings`,
      { cacheTtlMs: 30000, method: "GET" }
    );
  },
  saveFtpSettings(businessId: number, payload: FtpBackupPayload) {
    return apiRequest<FtpBackupSettings>(
      `/api/v1/businesses/${businessId}/ftp-backup/settings`,
      { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
    );
  },
  deleteFtpSettings(businessId: number) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/businesses/${businessId}/ftp-backup/settings`,
      { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "DELETE" }
    );
  },
  testFtp(businessId: number, payload: Partial<FtpBackupPayload> & { use_saved?: boolean }) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/businesses/${businessId}/ftp-backup/test`,
      { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  scanFtpUsage(businessId: number) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/businesses/${businessId}/ftp-backup/usage-scan`,
      { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST" }
    );
  },

  // --- CRM settings ---
  getCrmAutomation(businessId: number) {
    return apiRequest<CrmAutomationSettings>(
      `/api/v1/crm/businesses/${businessId}/automation-settings`,
      { cacheTtlMs: 30000, method: "GET" }
    );
  },
  updateCrmAutomation(businessId: number, payload: CrmAutomationSettings) {
    return apiRequest<CrmAutomationSettings>(
      `/api/v1/crm/businesses/${businessId}/automation-settings`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "PATCH", body: JSON.stringify(payload) }
    );
  },

  listCloseReasons(businessId: number) {
    return apiRequest<CrmCloseReason[] | { items?: CrmCloseReason[] }>(
      `/api/v1/crm/businesses/${businessId}/close-reasons`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then(listOf);
  },
  createCloseReason(
    businessId: number,
    payload: { reason_type: string; code: string; name: string; sort_order?: number }
  ) {
    return apiRequest<CrmCloseReason>(
      `/api/v1/crm/businesses/${businessId}/close-reasons`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  deleteCloseReason(businessId: number, id: number) {
    return apiRequest<unknown>(
      `/api/v1/crm/businesses/${businessId}/close-reasons/${id}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  listCustomFields(businessId: number) {
    return apiRequest<CrmCustomField[] | { items?: CrmCustomField[] }>(
      `/api/v1/crm/businesses/${businessId}/custom-fields`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then(listOf);
  },
  createCustomField(
    businessId: number,
    payload: {
      entity_type: string;
      field_key: string;
      label: string;
      field_type: string;
      options?: string[];
      is_required?: boolean;
      sort_order?: number;
    }
  ) {
    return apiRequest<CrmCustomField>(
      `/api/v1/crm/businesses/${businessId}/custom-fields`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  deleteCustomField(businessId: number, id: number) {
    return apiRequest<unknown>(
      `/api/v1/crm/businesses/${businessId}/custom-fields/${id}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  listNoteTypes(businessId: number) {
    return apiRequest<CrmNoteType[] | { items?: CrmNoteType[] }>(
      `/api/v1/crm/businesses/${businessId}/note-types`,
      { cacheTtlMs: 30000, method: "GET" }
    ).then(listOf);
  },
  createNoteType(
    businessId: number,
    payload: {
      code: string;
      title_i18n: Record<string, string>;
      scheduling_mode?: string;
      allow_comments?: boolean;
      sort_order?: number;
    }
  ) {
    return apiRequest<CrmNoteType>(
      `/api/v1/crm/businesses/${businessId}/note-types`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  deleteNoteType(businessId: number, id: number) {
    return apiRequest<unknown>(
      `/api/v1/crm/businesses/${businessId}/note-types/${id}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  listTags(businessId: number) {
    return apiRequest<CrmTag[] | { items?: CrmTag[] }>(
      `/api/v1/crm/businesses/${businessId}/tags`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then(listOf);
  },
  createTag(businessId: number, payload: { name: string; color?: string; sort_order?: number }) {
    return apiRequest<CrmTag>(`/api/v1/crm/businesses/${businessId}/tags`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteTag(businessId: number, id: number) {
    return apiRequest<unknown>(`/api/v1/crm/businesses/${businessId}/tags/${id}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "DELETE",
    });
  },
};
