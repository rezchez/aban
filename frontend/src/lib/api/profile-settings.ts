import { getAuthToken } from "@/lib/auth";

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export async function settingsRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `ApiKey ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok) {
    const detail = (json as unknown as { detail?: string })?.detail;
    throw new Error(json?.message || detail || `خطا در ارتباط با سرور (${res.status})`);
  }
  if (json && json.success === false) {
    throw new Error(json.message || "عملیات ناموفق بود");
  }
  return (json?.data ?? (json as unknown)) as T;
}

export interface ApiKeyItem {
  id: number;
  name: string;
  key_prefix?: string;
  created_at?: string;
  last_used_at?: string;
  expires_at?: string;
}

export interface SessionItem {
  id: string | number;
  device?: string;
  user_agent?: string;
  ip?: string;
  last_active_at?: string;
  created_at?: string;
  is_current?: boolean;
}

export interface NotificationPrefs {
  email_enabled?: boolean;
  sms_enabled?: boolean;
  push_enabled?: boolean;
  in_app_enabled?: boolean;
}

export const profileSettingsApi = {
  getSignature() {
    return settingsRequest<{ signature_url?: string | null; signature?: string | null }>(
      "/api/v1/users/me/signature"
    );
  },

  updateSignature(signatureDataUrl: string) {
    return settingsRequest("/api/v1/users/me/signature", {
      method: "PUT",
      body: JSON.stringify({ signature: signatureDataUrl }),
    });
  },

  changePassword(payload: {
    current_password: string;
    new_password: string;
  }) {
    return settingsRequest("/api/v1/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getVerificationStatus() {
    return settingsRequest<{
      status?: string;
      national_code?: string;
      mobile_verified?: boolean;
      email_verified?: boolean;
      kyc_verified?: boolean;
    }>("/api/v1/users/me/verification");
  },

  submitVerification(payload: { national_code: string; birth_date?: string }) {
    return settingsRequest("/api/v1/users/me/verification", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listApiKeys() {
    return settingsRequest<{ items?: ApiKeyItem[] }>("/api/v1/users/me/api-keys").then(
      (res) => res?.items ?? []
    );
  },

  createApiKey(name: string) {
    return settingsRequest<{ id: number; name: string; key?: string; api_key?: string }>(
      "/api/v1/users/me/api-keys",
      {
        method: "POST",
        body: JSON.stringify({ name }),
      }
    );
  },

  revokeApiKey(id: number) {
    return settingsRequest(`/api/v1/users/me/api-keys/${id}`, {
      method: "DELETE",
    });
  },

  listSessions() {
    return settingsRequest<{ items?: SessionItem[] }>("/api/v1/auth/sessions").then(
      (res) => res?.items ?? []
    );
  },

  revokeSession(id: string | number) {
    return settingsRequest(`/api/v1/auth/sessions/${id}`, {
      method: "DELETE",
    });
  },

  getNotificationPrefs() {
    return settingsRequest<NotificationPrefs>("/api/v1/notifications/preferences");
  },

  updateNotificationPrefs(prefs: NotificationPrefs) {
    return settingsRequest("/api/v1/notifications/preferences", {
      method: "PUT",
      body: JSON.stringify(prefs),
    });
  },

  getMenuPreferences(businessId: number) {
    return settingsRequest<{
      rootOrder?: string[];
      hiddenKeys?: string[];
      childrenOrder?: Record<string, string[]>;
    }>(`/api/v1/business/${businessId}/menu-preferences`);
  },

  updateMenuPreferences(
    businessId: number,
    payload: {
      rootOrder: string[];
      hiddenKeys: string[];
      childrenOrder?: Record<string, string[]>;
    }
  ) {
    return settingsRequest(`/api/v1/business/${businessId}/menu-preferences`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
};
