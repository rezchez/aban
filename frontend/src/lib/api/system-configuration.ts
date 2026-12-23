import { settingsRequest } from "@/lib/api/profile-settings";

export interface SystemConfigurationPayload {
  app_name: string;
  app_version: string;
  default_language: string;
  default_theme: string;
  default_theme_id: string;
  default_timezone: string;
  enable_registration: boolean;
  enable_email_verification: boolean;
  enable_maintenance_mode: boolean;
  support_tickets_enabled: boolean;
  support_tickets_disabled_message: string;
  legacy_api_import_enabled: boolean;
  legacy_api_import_disabled_message: string;
  support_billing_mode: string;
  support_free_quota_per_month: number;
  support_grace_period_days: number;
  support_allow_read_without_subscription: boolean;
  support_require_subscription_to_reply: boolean;
  support_invoice_prefix: string;
  support_paid_priority_boost: boolean;
  session_timeout: number;
  max_file_size: number;
  max_users: number;
  business_creation_verification_requirement: string;
  sms_destination_rate_enabled: boolean;
  sms_destination_rate_max_sends: number;
  sms_destination_rate_window_minutes: number;
  captcha_max_attempts: number;
  captcha_length: number;
  captcha_ttl_seconds: number;
  captcha_mode: string;
  captcha_bind_ip: boolean;
  captcha_strong_image: boolean;
  captcha_rate_max: number;
  captcha_rate_window_sec: number;
  login_rate_max_short: number;
  login_rate_window_short_sec: number;
  login_rate_max_long: number;
  login_rate_window_long_sec: number;
  register_rate_max: number;
  register_rate_window_sec: number;
  forgot_password_rate_max: number;
  forgot_password_rate_window_sec: number;
  reset_password_rate_max: number;
  reset_password_rate_window_sec: number;
  password_reset_otp_rate_max: number;
  password_reset_otp_rate_window_sec: number;
  login_backoff_max_fails: number;
  login_backoff_window_minutes: number;
  login_backoff_seconds: number;
  firewall_auto_ban_on_login_fail: boolean;
  firewall_auto_ban_duration_sec: number;
  password_min_length: number;
  password_require_uppercase: boolean;
  password_require_lowercase: boolean;
  password_require_number: boolean;
  password_require_special: boolean;
  password_expiry_days: number;
  max_concurrent_sessions: number;
  enforce_workgroup_expiry: boolean;
  default_new_user_workgroup_slug: string;
  audit_permission_changes: boolean;
  require_captcha_on_login: boolean;
  require_captcha_on_register: boolean;
  concurrent_login_alert_enabled: boolean;
  concurrent_login_action: "alert" | "block_new" | "revoke_old";
  concurrent_login_allow_approve: boolean;
  concurrent_login_poll_interval_sec: number;
  concurrent_login_ignore_same_ip: boolean;
  concurrent_login_exclude_superadmin: boolean;
}

export interface WorkgroupOption {
  id?: number;
  slug: string;
  name: string;
  icon?: string;
}

export interface AuthSecurityReportEvent {
  event_type?: string;
  client_ip?: string;
  created_at?: string;
}

export interface AuthSecurityReport {
  total?: number;
  recent?: AuthSecurityReportEvent[];
}

export const systemConfigurationApi = {
  getConfiguration() {
    return settingsRequest<Record<string, unknown>>(
      "/api/v1/admin/system-settings/configuration"
    , { cacheTtlMs: 30_000 });
  },

  updateConfiguration(payload: SystemConfigurationPayload) {
    return settingsRequest<Record<string, unknown>>(
      "/api/v1/admin/system-settings/configuration",
      {
        invalidatePrefixes: [
          "/api/v1/system",
          "/api/v1/admin/system-settings/configuration",
          "/api/v1/auth/concurrent-login-policy",
        ],
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
  },

  getAuthSecurityReport(hours = 24, limit = 80) {
    return settingsRequest<AuthSecurityReport>(
      `/api/v1/admin/system-settings/auth-security-report?hours=${hours}&limit=${limit}`
    , { cacheTtlMs: 30_000 });
  },

  async listWorkgroups(): Promise<WorkgroupOption[]> {
    const res = await settingsRequest<
      WorkgroupOption[] | { items?: WorkgroupOption[] }
    >("/api/v1/admin/general-manager/workgroups?include_members=false", { cacheTtlMs: 30_000 });
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.items)) return res.items;
    return [];
  },
};
