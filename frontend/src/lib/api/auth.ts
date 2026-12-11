import { apiRequest } from "@/lib/api/client";

export interface CaptchaData {
  captcha_id: string;
  image_base64: string;
  ttl_seconds: number;
  captcha_mode: string;
  captcha_length: number;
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
  member_count?: number;
}

export const authApi = {
  getCaptcha() {
    return apiRequest<CaptchaData>("/api/v1/auth/captcha", {
      method: "POST",
      skipAuth: true,
    });
  },

  loginWithPassword(payload: {
    identifier: string;
    password: string;
    captcha_id: string;
    captcha_code: string;
  }) {
    return apiRequest<LoginResponse>("/api/v1/auth/login", {
      method: "POST",
      skipAuth: true,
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
      {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ channel: "sms", ...payload }),
      }
    );
  },

  verifyLoginOtp(payload: { identifier: string; code: string; session_id?: string }) {
    return apiRequest<LoginResponse>("/api/v1/auth/login/verify-otp", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify(payload),
    });
  },

  getMe() {
    return apiRequest<LoginResponse["user"]>("/api/v1/auth/me", {
      method: "GET",
    });
  },

  getUserBusinesses() {
    return apiRequest<UserBusinessItem[] | { items?: UserBusinessItem[]; businesses?: UserBusinessItem[] }>(
      "/api/v1/businesses/list",
      {
        method: "POST",
        body: JSON.stringify({
          take: 100,
          skip: 0,
          sort_by: "created_at",
          sort_desc: true,
          search: null,
        }),
      }
    ).then((data) => {
      if (Array.isArray(data)) return data;
      return data.businesses ?? data.items ?? [];
    });
  },
};
