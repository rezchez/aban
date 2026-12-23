import { apiRequest, type ApiRequestOptions } from "@/lib/api/client";

export async function settingsRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  return apiRequest<T>(path, { ...options, fiscalYearId: null });
}

export interface ApiKeyItem {
  id: number;
  name: string;
  key_prefix?: string;
  scopes?: string | null;
  ip_whitelist?: string | null;
  is_active?: boolean;
  revoked_at?: string | null;
  created_at?: string;
  last_used_at?: string | null;
  expires_at?: string | null;
}

export interface SessionItem {
  id: number;
  device_name: string;
  device_id?: string | null;
  user_agent?: string | null;
  ip?: string | null;
  is_current: boolean;
  created_at: string;
  last_used_at?: string | null;
  last_used_relative?: string;
  browser?: string | null;
  os?: string | null;
  device_type?: string | null;
}

export interface ConcurrentLoginPolicy {
  enabled: boolean;
  action: "alert" | "block_new" | "revoke_old";
  allow_approve: boolean;
  poll_interval_sec: number;
  ignore_same_ip: boolean;
  exclude_superadmin: boolean;
  bypassed_for_current_user: boolean;
}

export interface NotificationHistoryItem {
  id: number;
  channel: string;
  event_key: string;
  event_title?: string;
  status: string;
  created_at?: string | null;
  updated_at?: string | null;
  payload?: Record<string, unknown>;
  error_message?: string | null;
  retry_count?: number;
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
    , { cacheTtlMs: 30_000 });
  },

  updateSignature(signatureDataUrl: string) {
    return settingsRequest("/api/v1/users/me/signature", { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "PUT",
      body: JSON.stringify({ signature: signatureDataUrl }),
    });
  },

  changePassword(payload: {
    current_password: string;
    new_password: string;
  }) {
    return settingsRequest("/api/v1/auth/change-password", { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getMeUser() {
    return settingsRequest<{ user?: {
      mobile?: string | null;
      email?: string | null;
      mobile_verified?: boolean;
      email_verified?: boolean;
      referral_code?: string | null;
    } }>("/api/v1/auth/me").then((res) => res?.user ?? {});
  },

  getCaptcha() {
    return settingsRequest<{
      captcha_id: string;
      image_base64: string;
      ttl_seconds?: number;
      captcha_mode?: string;
      captcha_length?: number;
    }>("/api/v1/auth/captcha", { skipCacheInvalidation: true, method: "POST" });
  },

  updateMobile(payload: {
    mobile: string;
    captcha_id: string;
    captcha_code: string;
    force_unverified?: boolean;
    send_verification_sms?: boolean;
  }) {
    return settingsRequest("/api/v1/auth/update-mobile", { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "POST",
      body: JSON.stringify({
        force_unverified: false,
        send_verification_sms: true,
        ...payload,
      }),
    });
  },

  sendMobileVerification(payload: {
    mobile: string;
    captcha_id: string;
    captcha_code: string;
  }) {
    return settingsRequest("/api/v1/auth/send-mobile-verification", { skipCacheInvalidation: true,
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  verifyMobile(otp_code: string) {
    return settingsRequest("/api/v1/auth/verify-mobile", { skipCacheInvalidation: true,
      method: "POST",
      body: JSON.stringify({ otp_code }),
    });
  },

  resendMobileVerification() {
    return settingsRequest("/api/v1/auth/resend-mobile-verification", { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "POST",
    });
  },

  updateEmail(payload: {
    email: string;
    captcha_id: string;
    captcha_code: string;
    force_unverified?: boolean;
  }) {
    return settingsRequest("/api/v1/auth/update-email", { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "POST",
      body: JSON.stringify({
        force_unverified: false,
        ...payload,
      }),
    });
  },

  sendEmailVerification() {
    return settingsRequest("/api/v1/auth/resend-verification", { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "POST",
    });
  },

  getReferralStats(params?: { start?: string; end?: string }) {
    const qs = new URLSearchParams();
    if (params?.start) qs.set("start", params.start);
    if (params?.end) qs.set("end", params.end);
    const query = qs.toString() ? `?${qs.toString()}` : "";
    return settingsRequest<{
      today?: number;
      this_month?: number;
      total?: number;
      range?: number;
    }>(`/api/v1/auth/referrals/stats${query}`, { cacheTtlMs: 30_000 });
  },

  listApiKeys() {
    return settingsRequest<ApiKeyItem[]>("/api/v1/auth/api-keys", { cacheTtlMs: 30_000 }).then((res) =>
      Array.isArray(res) ? res : []
    );
  },

  createApiKey(payload: {
    name: string;
    scopes?: string;
    expires_at?: string;
    ip_whitelist?: string;
  }) {
    return settingsRequest<{ id: number; name: string; key?: string; api_key?: string }>(
      "/api/v1/auth/api-keys",
      { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  updateApiKey(
    id: number,
    payload: {
      name?: string;
      scopes?: string;
      expires_at?: string;
      ip_whitelist?: string;
    }
  ) {
    return settingsRequest(`/api/v1/auth/api-keys/${id}`, { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  revokeApiKey(id: number) {
    return settingsRequest(`/api/v1/auth/api-keys/${id}`, { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "DELETE",
    });
  },

  getConcurrentLoginPolicy() {
    return settingsRequest<ConcurrentLoginPolicy>(
      "/api/v1/auth/concurrent-login-policy"
    );
  },

  listSessions() {
    return settingsRequest<SessionItem[]>("/api/v1/auth/sessions").then((res) =>
      Array.isArray(res) ? res : []
    );
  },

  revokeSession(id: string | number) {
    return settingsRequest(`/api/v1/auth/sessions/${id}`, {
      invalidatePrefixes: [
        "/api/v1/auth/sessions",
        "/api/v1/users/me",
        "/api/v1/auth/me",
        "/api/v1/profile",
      ],
      method: "DELETE",
    });
  },

  revokeOtherSessions() {
    return settingsRequest<{ deleted_count?: number }>("/api/v1/auth/sessions/others", {
      invalidatePrefixes: [
        "/api/v1/auth/sessions",
        "/api/v1/users/me",
        "/api/v1/auth/me",
        "/api/v1/profile",
      ],
      method: "DELETE",
    });
  },

  getNotificationPrefs() {
    return settingsRequest<NotificationPrefs>("/api/v1/notifications/settings", { cacheTtlMs: 30_000 });
  },

  listNotificationHistory(params?: {
    page?: number;
    per_page?: number;
    channel?: string;
    status?: string;
  }) {
    return settingsRequest<
      NotificationHistoryItem[] | { items?: NotificationHistoryItem[]; total?: number }
    >("/api/v1/notifications/history", {
      method: "POST",
      skipCacheInvalidation: true,
      body: JSON.stringify({
        page: params?.page ?? 1,
        per_page: params?.per_page ?? 50,
        ...(params?.channel ? { channel: params.channel } : {}),
        ...(params?.status ? { status: params.status } : {}),
      }),
    }).then((res) => {
      if (Array.isArray(res)) return { items: res, total: res.length };
      return { items: res?.items ?? [], total: res?.total ?? res?.items?.length ?? 0 };
    });
  },

  updateNotificationPrefs(prefs: NotificationPrefs) {
    return settingsRequest("/api/v1/notifications/settings", { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "PUT",
      body: JSON.stringify(prefs),
    });
  },

  getMenuPreferences(businessId: number) {
    return settingsRequest<{
      rootOrder?: string[];
      hiddenKeys?: string[];
      childrenOrder?: Record<string, string[]>;
    }>(`/api/v1/business/${businessId}/menu-preferences`, { cacheTtlMs: 30_000 });
  },

  updateMenuPreferences(
    businessId: number,
    payload: {
      rootOrder: string[];
      hiddenKeys: string[];
      childrenOrder?: Record<string, string[]>;
    }
  ) {
    return settingsRequest(`/api/v1/business/${businessId}/menu-preferences`, { invalidatePrefixes: ["/api/v1/users/me", "/api/v1/auth/me", "/api/v1/profile"],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
};
