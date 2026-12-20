import { clearAuthSession, getAuthToken } from "@/lib/auth";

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
    if (res.status === 401 && typeof window !== "undefined") {
      clearAuthSession();
      if (!window.location.pathname.startsWith("/login")) {
        window.location.replace("/login");
      }
      throw new Error("نشست کاربری منقضی شده است. لطفاً دوباره وارد شوید.");
    }
    const detail = (json as unknown as { detail?: string })?.detail;
    if (res.status === 403) {
      throw new Error(detail ? `عدم دسترسی: ${detail}` : "شما مجوز دسترسی به این بخش را ندارید.");
    }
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
    }>("/api/v1/auth/captcha", { method: "POST" });
  },

  updateMobile(payload: {
    mobile: string;
    captcha_id: string;
    captcha_code: string;
    force_unverified?: boolean;
    send_verification_sms?: boolean;
  }) {
    return settingsRequest("/api/v1/auth/update-mobile", {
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
    return settingsRequest("/api/v1/auth/send-mobile-verification", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  verifyMobile(otp_code: string) {
    return settingsRequest("/api/v1/auth/verify-mobile", {
      method: "POST",
      body: JSON.stringify({ otp_code }),
    });
  },

  resendMobileVerification() {
    return settingsRequest("/api/v1/auth/resend-mobile-verification", {
      method: "POST",
    });
  },

  updateEmail(payload: {
    email: string;
    captcha_id: string;
    captcha_code: string;
    force_unverified?: boolean;
  }) {
    return settingsRequest("/api/v1/auth/update-email", {
      method: "POST",
      body: JSON.stringify({
        force_unverified: false,
        ...payload,
      }),
    });
  },

  sendEmailVerification() {
    return settingsRequest("/api/v1/auth/resend-verification", {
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
    }>(`/api/v1/auth/referrals/stats${query}`);
  },

  listApiKeys() {
    return settingsRequest<ApiKeyItem[]>("/api/v1/auth/api-keys").then((res) =>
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
      {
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
    return settingsRequest(`/api/v1/auth/api-keys/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  revokeApiKey(id: number) {
    return settingsRequest(`/api/v1/auth/api-keys/${id}`, {
      method: "DELETE",
    });
  },

  listSessions() {
    return settingsRequest<SessionItem[]>("/api/v1/auth/sessions").then((res) =>
      Array.isArray(res) ? res : []
    );
  },

  revokeSession(id: string | number) {
    return settingsRequest(`/api/v1/auth/sessions/${id}`, {
      method: "DELETE",
    });
  },

  revokeOtherSessions() {
    return settingsRequest<{ deleted_count?: number }>("/api/v1/auth/sessions/others", {
      method: "DELETE",
    });
  },

  getNotificationPrefs() {
    return settingsRequest<NotificationPrefs>("/api/v1/notifications/settings");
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
    return settingsRequest("/api/v1/notifications/settings", {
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
