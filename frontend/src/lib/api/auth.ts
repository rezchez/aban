import { apiRequest } from "@/lib/api/client";

export interface CaptchaData {
  captcha_id: string;
  image_base64: string;
  ttl_seconds: number;
  captcha_mode: string;
  captcha_length: number;
}

export interface PublicPasswordPolicy {
  password_min_length: number;
  password_require_uppercase: boolean;
  password_require_lowercase: boolean;
  password_require_number: boolean;
  password_require_special: boolean;
  password_expiry_days: number;
}

export interface PublicAuthConfig {
  enable_registration: boolean;
  require_captcha_on_login: boolean;
  require_captcha_on_register: boolean;
  password_policy?: PublicPasswordPolicy;
  session_timeout?: number;
  support_tickets_enabled?: boolean;
  support_tickets_disabled_message?: string;
  legacy_api_import_enabled?: boolean;
  legacy_api_import_disabled_message?: string;
  default_theme?: string;
  default_theme_id?: string;
}

export interface LoginResponse {
  api_key?: string;
  token?: string;
  access_token?: string;
  user?: {
    id: number;
    first_name?: string;
    last_name?: string;
    email?: string;
    mobile?: string;
  };
}

export interface UserBusinessItem {
  id: number;
  name: string;
  business_type?: string;
  business_field?: string;
  role?: string;
  is_owner?: boolean;
  member_count?: number;
  is_deleted?: boolean;
  is_deletion_pending?: boolean;
  auto_delete_at?: string | null;
  created_at?: string;
}

export interface BusinessesPagination {
  total?: number;
  has_next?: boolean;
  skip?: number;
  take?: number;
}

export interface PaginatedBusinessesResponse {
  items: UserBusinessItem[];
  pagination?: BusinessesPagination;
}

export const authApi = {
  getPublicConfig() {
    return apiRequest<PublicAuthConfig>("/api/v1/auth/public-config", {
      method: "GET",
      skipAuth: true,
      cacheTtlMs: 60_000,
    });
  },

  getCaptcha() {
    return apiRequest<CaptchaData>("/api/v1/auth/captcha", {
      method: "POST",
      skipAuth: true,
      skipCacheInvalidation: true,
    });
  },

  loginWithPassword(payload: {
    identifier: string;
    password: string;
    captcha_id?: string;
    captcha_code?: string;
  }) {
    return apiRequest<LoginResponse>("/api/v1/auth/login", { invalidatePrefixes: ["/api/v1/auth"],
      method: "POST",
      skipAuth: true,
      headers: { "X-Auth-Mode": "cookie" },
      body: JSON.stringify(payload),
    });
  },

  sendLoginOtp(payload: {
    identifier: string;
    captcha_id: string;
    captcha_code: string;
    channel?: string;
  }) {
    return apiRequest<{ sent?: boolean; session_id?: string }>(
      "/api/v1/auth/login/send-otp",
      { invalidatePrefixes: ["/api/v1/auth"],
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ channel: "sms", ...payload }),
      }
    );
  },

  verifyLoginOtp(payload: { identifier: string; code: string; session_id?: string }) {
    return apiRequest<LoginResponse>("/api/v1/auth/login/verify-otp", { invalidatePrefixes: ["/api/v1/auth"],
      method: "POST",
      skipAuth: true,
      headers: { "X-Auth-Mode": "cookie" },
      body: JSON.stringify(payload),
    });
  },

  getMe() {
    return apiRequest<LoginResponse["user"]>("/api/v1/auth/me", {
      method: "GET",
      cacheTtlMs: 60_000,
    });
  },

  logout() {
    return apiRequest<{ logged_out?: boolean }>("/api/v1/auth/logout", { invalidatePrefixes: ["/api/v1/auth"],
      method: "POST",
    });
  },

  getUserBusinessesPaginated(params: {
    take?: number;
    skip?: number;
    sort_by?: string;
    sort_desc?: boolean;
    search?: string | null;
  } = {}): Promise<PaginatedBusinessesResponse> {
    return apiRequest<
      | UserBusinessItem[]
      | {
          items?: UserBusinessItem[];
          businesses?: UserBusinessItem[];
          pagination?: BusinessesPagination;
        }
    >("/api/v1/businesses/list", {
      method: "POST",
      skipCacheInvalidation: true,
      body: JSON.stringify({
        take: params.take ?? 24,
        skip: params.skip ?? 0,
        sort_by: params.sort_by ?? "created_at",
        sort_desc: params.sort_desc ?? true,
        search: params.search ?? null,
      }),
    }).then((data) => {
      if (Array.isArray(data)) {
        return { items: data };
      }
      return {
        items: data.businesses ?? data.items ?? [],
        pagination: data.pagination,
      };
    });
  },

  getUserBusinesses() {
    return this.getUserBusinessesPaginated({ take: 100, skip: 0 }).then(
      (res) => res.items
    );
  },

  // Passkey / WebAuthn
  getPasskeyLoginOptions(identifier?: string) {
    return apiRequest<{
      challenge_id: string;
      publicKey: import("@/lib/webauthn").ServerRequestOptions;
    }>("/api/v1/auth/passkey/login/options", {
      method: "POST",
      skipAuth: true,
      skipCacheInvalidation: true,
      body: JSON.stringify({ identifier: identifier?.trim() || undefined }),
    });
  },

  verifyPasskeyLogin(payload: {
    challenge_id: string;
    credential: Record<string, unknown>;
    device_id?: string;
  }) {
    return apiRequest<LoginResponse>("/api/v1/auth/passkey/login/verify", {
      invalidatePrefixes: ["/api/v1/auth"],
      method: "POST",
      skipAuth: true,
      headers: { "X-Auth-Mode": "cookie" },
      body: JSON.stringify(payload),
    });
  },

  listPasskeys() {
    return apiRequest<{ items: PasskeyItem[] }>("/api/v1/auth/passkey/list", {
      method: "GET",
    });
  },

  getPasskeyRegisterOptions() {
    return apiRequest<{
      challenge_id: string;
      publicKey: import("@/lib/webauthn").ServerCreationOptions;
    }>("/api/v1/auth/passkey/register/options", {
      method: "POST",
      skipCacheInvalidation: true,
    });
  },

  verifyPasskeyRegister(payload: {
    challenge_id: string;
    credential: Record<string, unknown>;
    device_name?: string;
  }) {
    return apiRequest<PasskeyItem>("/api/v1/auth/passkey/register/verify", {
      invalidatePrefixes: ["/api/v1/auth/passkey"],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  renamePasskey(passkeyId: number, device_name: string) {
    return apiRequest<PasskeyItem>(`/api/v1/auth/passkey/${passkeyId}`, {
      invalidatePrefixes: ["/api/v1/auth/passkey"],
      method: "PATCH",
      body: JSON.stringify({ device_name }),
    });
  },

  deletePasskey(passkeyId: number) {
    return apiRequest<{ deleted: boolean; id: number }>(
      `/api/v1/auth/passkey/${passkeyId}`,
      {
        invalidatePrefixes: ["/api/v1/auth/passkey"],
        method: "DELETE",
      }
    );
  },
};

export interface PasskeyItem {
  id: number;
  credential_id: string;
  device_name: string;
  transports: string[];
  backup_eligible: boolean;
  backup_state: boolean;
  cose_alg: number;
  created_at?: string | null;
  last_used_at?: string | null;
}

