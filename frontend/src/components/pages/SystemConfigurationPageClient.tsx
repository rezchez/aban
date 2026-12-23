"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Sliders,
  Lock,
  ShieldCheck,
  ShieldAlert,
  Wrench,
  Headphones,
  Save,
  Loader2,
  RefreshCw,
  Check,
  AlertCircle,
  Users,
  UserCog,
  FileSearch,
  Plus,
  Minus,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  systemConfigurationApi,
  type AuthSecurityReport,
  type SystemConfigurationPayload,
  type WorkgroupOption,
} from "@/lib/api/system-configuration";

type TabKey =
  | "general"
  | "security"
  | "rbac"
  | "captcha"
  | "maintenance"
  | "support";

const VALID_THEME_IDS = new Set([
  "classic_blue",
  "turquoise_sea",
  "emerald_forest",
  "warm_copper",
]);

const VALID_BIZ_REQ = new Set([
  "none",
  "email_only",
  "mobile_only",
  "both",
  "either",
]);

const VALID_BILLING_MODES = new Set(["free", "paid", "hybrid"]);

function asInt(v: unknown, def: number): number {
  if (v === null || v === undefined) return def;
  if (typeof v === "number" && Number.isFinite(v)) return Math.round(v);
  const parsed = Number.parseInt(String(v), 10);
  return Number.isFinite(parsed) ? parsed : def;
}

function asBool(v: unknown, def: boolean): boolean {
  if (v === null || v === undefined) return def;
  if (typeof v === "boolean") return v;
  const s = String(v).trim().toLowerCase();
  if (s === "true" || s === "1") return true;
  if (s === "false" || s === "0") return false;
  return def;
}

function asStr(v: unknown, def: string): string {
  if (v === null || v === undefined) return def;
  return String(v);
}

const DEFAULT_CONFIG: SystemConfigurationPayload = {
  app_name: "آبان",
  app_version: "1.0.23",
  default_language: "fa",
  default_theme: "system",
  default_theme_id: "classic_blue",
  default_timezone: "Asia/Tehran",
  enable_registration: true,
  enable_email_verification: true,
  enable_maintenance_mode: false,
  support_tickets_enabled: true,
  support_tickets_disabled_message: "",
  legacy_api_import_enabled: true,
  legacy_api_import_disabled_message: "",
  support_billing_mode: "free",
  support_free_quota_per_month: 2,
  support_grace_period_days: 3,
  support_allow_read_without_subscription: true,
  support_require_subscription_to_reply: true,
  support_invoice_prefix: "SUP",
  support_paid_priority_boost: true,
  session_timeout: 30,
  max_file_size: 10,
  max_users: 0,
  business_creation_verification_requirement: "none",
  sms_destination_rate_enabled: true,
  sms_destination_rate_max_sends: 40,
  sms_destination_rate_window_minutes: 60,
  captcha_max_attempts: 5,
  captcha_length: 5,
  captcha_ttl_seconds: 180,
  captcha_mode: "numeric",
  captcha_bind_ip: false,
  captcha_strong_image: true,
  captcha_rate_max: 20,
  captcha_rate_window_sec: 60,
  login_rate_max_short: 10,
  login_rate_window_short_sec: 60,
  login_rate_max_long: 10,
  login_rate_window_long_sec: 300,
  register_rate_max: 5,
  register_rate_window_sec: 3600,
  forgot_password_rate_max: 5,
  forgot_password_rate_window_sec: 3600,
  reset_password_rate_max: 10,
  reset_password_rate_window_sec: 3600,
  password_reset_otp_rate_max: 5,
  password_reset_otp_rate_window_sec: 300,
  login_backoff_max_fails: 5,
  login_backoff_window_minutes: 15,
  login_backoff_seconds: 90,
  firewall_auto_ban_on_login_fail: false,
  firewall_auto_ban_duration_sec: 3600,
  password_min_length: 6,
  password_require_uppercase: false,
  password_require_lowercase: false,
  password_require_number: false,
  password_require_special: false,
  password_expiry_days: 0,
  max_concurrent_sessions: 0,
  enforce_workgroup_expiry: true,
  default_new_user_workgroup_slug: "",
  audit_permission_changes: true,
  require_captcha_on_login: true,
  require_captcha_on_register: true,
  concurrent_login_alert_enabled: true,
  concurrent_login_action: "alert",
  concurrent_login_allow_approve: true,
  concurrent_login_poll_interval_sec: 30,
  concurrent_login_ignore_same_ip: false,
  concurrent_login_exclude_superadmin: true,
};

function mapFromApi(data: Record<string, unknown>): SystemConfigurationPayload {
  const themeIdRaw = asStr(data.default_theme_id, "classic_blue").trim().toLowerCase();
  const tzRaw = asStr(data.default_timezone, "").trim();
  const billingRaw = asStr(data.support_billing_mode, "free").trim();
  const bizReqRaw = asStr(data.business_creation_verification_requirement, "none").trim();
  const captchaModeRaw = asStr(data.captcha_mode, "numeric").trim();
  const prefixRaw = asStr(data.support_invoice_prefix, "").trim();

  return {
    app_name: asStr(data.app_name, "آبان"),
    app_version: asStr(data.app_version, "1.0.23"),
    default_language: asStr(data.default_language, "fa"),
    default_theme: asStr(data.default_theme, "system"),
    default_theme_id: VALID_THEME_IDS.has(themeIdRaw) ? themeIdRaw : "classic_blue",
    default_timezone: tzRaw || "Asia/Tehran",
    enable_registration: asBool(data.enable_registration, true),
    enable_email_verification: asBool(data.enable_email_verification, true),
    enable_maintenance_mode: asBool(data.enable_maintenance_mode, false),
    support_tickets_enabled: asBool(data.support_tickets_enabled, true),
    support_tickets_disabled_message: asStr(data.support_tickets_disabled_message, ""),
    legacy_api_import_enabled: asBool(data.legacy_api_import_enabled, true),
    legacy_api_import_disabled_message: asStr(data.legacy_api_import_disabled_message, ""),
    support_billing_mode: VALID_BILLING_MODES.has(billingRaw) ? billingRaw : "free",
    support_free_quota_per_month: asInt(data.support_free_quota_per_month, 2),
    support_grace_period_days: asInt(data.support_grace_period_days, 3),
    support_allow_read_without_subscription: asBool(
      data.support_allow_read_without_subscription,
      true
    ),
    support_require_subscription_to_reply: asBool(
      data.support_require_subscription_to_reply,
      true
    ),
    support_invoice_prefix: prefixRaw || "SUP",
    support_paid_priority_boost: asBool(data.support_paid_priority_boost, true),
    session_timeout: asInt(data.session_timeout, 30),
    max_file_size: asInt(data.max_file_size, 10),
    max_users: asInt(data.max_users, 0),
    business_creation_verification_requirement: VALID_BIZ_REQ.has(bizReqRaw)
      ? bizReqRaw
      : "none",
    sms_destination_rate_enabled: asBool(data.sms_destination_rate_enabled, true),
    sms_destination_rate_max_sends: asInt(data.sms_destination_rate_max_sends, 40),
    sms_destination_rate_window_minutes: Math.max(
      1,
      asInt(data.sms_destination_rate_window_minutes, 60)
    ),
    captcha_max_attempts: asInt(data.captcha_max_attempts, 5),
    captcha_length: asInt(data.captcha_length, 5),
    captcha_ttl_seconds: asInt(data.captcha_ttl_seconds, 180),
    captcha_mode:
      captchaModeRaw === "alphanumeric" || captchaModeRaw === "numeric"
        ? captchaModeRaw
        : "numeric",
    captcha_bind_ip: asBool(data.captcha_bind_ip, false),
    captcha_strong_image: asBool(data.captcha_strong_image, true),
    captcha_rate_max: asInt(data.captcha_rate_max, 20),
    captcha_rate_window_sec: asInt(data.captcha_rate_window_sec, 60),
    login_rate_max_short: asInt(data.login_rate_max_short, 10),
    login_rate_window_short_sec: asInt(data.login_rate_window_short_sec, 60),
    login_rate_max_long: asInt(data.login_rate_max_long, 10),
    login_rate_window_long_sec: asInt(data.login_rate_window_long_sec, 300),
    register_rate_max: asInt(data.register_rate_max, 5),
    register_rate_window_sec: asInt(data.register_rate_window_sec, 3600),
    forgot_password_rate_max: asInt(data.forgot_password_rate_max, 5),
    forgot_password_rate_window_sec: asInt(data.forgot_password_rate_window_sec, 3600),
    reset_password_rate_max: asInt(data.reset_password_rate_max, 10),
    reset_password_rate_window_sec: asInt(data.reset_password_rate_window_sec, 3600),
    password_reset_otp_rate_max: asInt(data.password_reset_otp_rate_max, 5),
    password_reset_otp_rate_window_sec: asInt(
      data.password_reset_otp_rate_window_sec,
      300
    ),
    login_backoff_max_fails: asInt(data.login_backoff_max_fails, 5),
    login_backoff_window_minutes: asInt(data.login_backoff_window_minutes, 15),
    login_backoff_seconds: asInt(data.login_backoff_seconds, 90),
    firewall_auto_ban_on_login_fail: asBool(data.firewall_auto_ban_on_login_fail, false),
    firewall_auto_ban_duration_sec: asInt(data.firewall_auto_ban_duration_sec, 3600),
    password_min_length: Math.min(32, Math.max(6, asInt(data.password_min_length, 6))),
    password_require_uppercase: asBool(data.password_require_uppercase, false),
    password_require_lowercase: asBool(data.password_require_lowercase, false),
    password_require_number: asBool(data.password_require_number, false),
    password_require_special: asBool(data.password_require_special, false),
    password_expiry_days: asInt(data.password_expiry_days, 0),
    max_concurrent_sessions: asInt(data.max_concurrent_sessions, 0),
    enforce_workgroup_expiry: asBool(data.enforce_workgroup_expiry, true),
    default_new_user_workgroup_slug: asStr(
      data.default_new_user_workgroup_slug,
      ""
    ).trim(),
    audit_permission_changes: asBool(data.audit_permission_changes, true),
    require_captcha_on_login: asBool(data.require_captcha_on_login, true),
    require_captcha_on_register: asBool(data.require_captcha_on_register, true),
    concurrent_login_alert_enabled: asBool(
      data.concurrent_login_alert_enabled,
      true
    ),
    concurrent_login_action: (() => {
      const raw = asStr(data.concurrent_login_action, "alert").trim();
      return raw === "block_new" || raw === "revoke_old" ? raw : "alert";
    })(),
    concurrent_login_allow_approve: asBool(
      data.concurrent_login_allow_approve,
      true
    ),
    concurrent_login_poll_interval_sec: Math.min(
      300,
      Math.max(10, asInt(data.concurrent_login_poll_interval_sec, 30))
    ),
    concurrent_login_ignore_same_ip: asBool(
      data.concurrent_login_ignore_same_ip,
      false
    ),
    concurrent_login_exclude_superadmin: asBool(
      data.concurrent_login_exclude_superadmin,
      true
    ),
  };
}

const TABS: {
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "general", label: "عمومی و ظاهر", icon: Sliders },
  { key: "security", label: "امنیت و رمز عبور", icon: Lock },
  { key: "rbac", label: "دسترسی و RBAC", icon: ShieldCheck },
  { key: "captcha", label: "کپچا و فایروال", icon: ShieldAlert },
  { key: "maintenance", label: "نگهداری و محدودیت‌ها", icon: Wrench },
  { key: "support", label: "پشتیبانی و پیامک", icon: Headphones },
];

export default function SystemConfigurationPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("general");
  const [cfg, setCfg] = useState<SystemConfigurationPayload>(DEFAULT_CONFIG);
  const [workgroups, setWorkgroups] = useState<WorkgroupOption[]>([]);
  const [authReport, setAuthReport] = useState<AuthSecurityReport | null>(null);
  const [authReportLoading, setAuthReportLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const loadAuthReport = useCallback(async () => {
    setAuthReportLoading(true);
    try {
      const report = await systemConfigurationApi.getAuthSecurityReport(24, 80);
      setAuthReport(report);
    } catch {
      setAuthReport(null);
    } finally {
      setAuthReportLoading(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rawCfg, wg] = await Promise.all([
        systemConfigurationApi.getConfiguration(),
        systemConfigurationApi.listWorkgroups().catch(() => [] as WorkgroupOption[]),
      ]);
      setCfg(mapFromApi(rawCfg || {}));
      setWorkgroups(wg);
      loadAuthReport();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در بارگذاری پیکربندی سیستم"
      );
    } finally {
      setLoading(false);
    }
  }, [loadAuthReport]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function updateField<K extends keyof SystemConfigurationPayload>(
    key: K,
    value: SystemConfigurationPayload[K]
  ) {
    setCfg((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    if (
      cfg.session_timeout > 0 &&
      (cfg.session_timeout < 5 || cfg.session_timeout > 1440)
    ) {
      setError("زمان انقضای نشست باید ۰ (نامحدود) یا بین ۵ تا ۱۴۴۰ دقیقه باشد.");
      setSaving(false);
      return;
    }
    if (
      cfg.concurrent_login_poll_interval_sec < 10 ||
      cfg.concurrent_login_poll_interval_sec > 300
    ) {
      setError("فاصله زمانی بررسی نشست‌های جدید باید بین ۱۰ تا ۳۰۰ ثانیه باشد.");
      setSaving(false);
      return;
    }
    try {
      const payload: SystemConfigurationPayload = {
        ...cfg,
        app_name: cfg.app_name.trim(),
        app_version: cfg.app_version.trim(),
        default_timezone: cfg.default_timezone.trim(),
        support_tickets_disabled_message:
          cfg.support_tickets_disabled_message.trim(),
        legacy_api_import_disabled_message:
          cfg.legacy_api_import_disabled_message.trim(),
        support_invoice_prefix: cfg.support_invoice_prefix.trim(),
      };
      await systemConfigurationApi.updateConfiguration(payload);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("aban:concurrent-login-policy-updated"));
      }
      setSavedMsg("تنظیمات سیستم با موفقیت ذخیره شد.");
      setTimeout(() => setSavedMsg(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ProfileShell
      title="پیکربندی سیستم"
      onRefresh={loadAll}
      isLoading={loading}
      headerActions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>{saving ? "در حال ذخیره..." : "ذخیره"}</span>
          </button>
          <button
            type="button"
            onClick={() => router.push("/user/profile/system-settings")}
            className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">بازگشت</span>
          </button>
        </div>
      }
    >
      <div className="mx-auto max-w-5xl space-y-5">
        {error && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="rounded-lg border border-rose-500/30 px-2.5 py-1 text-[11px] font-medium hover:bg-rose-500/10"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {savedMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-600">
            <Check className="h-4 w-4 shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1.5 overflow-x-auto rounded-2xl border bg-card p-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : (
          <>
            {/* تب ۱: عمومی و ظاهر */}
            {activeTab === "general" && (
              <Card>
                <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                  <Sliders className="h-4 w-4 text-primary" />
                  <CardTitle className="text-sm font-semibold">
                    تنظیمات عمومی
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 p-5">
                  <TextField
                    label="نام برنامه"
                    value={cfg.app_name}
                    onChange={(v) => updateField("app_name", v)}
                  />
                  <TextField
                    label="نسخه برنامه"
                    value={cfg.app_version}
                    onChange={(v) => updateField("app_version", v)}
                  />
                  <SelectField
                    label="زبان پیش‌فرض"
                    value={cfg.default_language}
                    onChange={(v) => updateField("default_language", v)}
                    options={[
                      { value: "fa", label: "فارسی" },
                      { value: "en", label: "انگلیسی (English)" },
                    ]}
                  />
                  <SelectField
                    label="تم پیش‌فرض"
                    value={cfg.default_theme}
                    onChange={(v) => updateField("default_theme", v)}
                    options={[
                      { value: "system", label: "هماهنگ با سیستم" },
                      { value: "light", label: "روشن" },
                      { value: "dark", label: "تاریک" },
                    ]}
                  />
                  <SelectField
                    label="پالت رنگی پیش‌فرض"
                    value={cfg.default_theme_id}
                    onChange={(v) => updateField("default_theme_id", v)}
                    helper="برای کاربرانی که هنوز پالت اختصاصی انتخاب نکرده‌اند اعمال می‌شود."
                    options={[
                      { value: "classic_blue", label: "آبی کلاسیک" },
                      { value: "turquoise_sea", label: "فیروزه‌ای دریا" },
                      { value: "emerald_forest", label: "زمردی جنگل" },
                      { value: "warm_copper", label: "مسی گرم" },
                    ]}
                  />
                  <TextField
                    label="منطقهٔ زمانی نمایش (IANA)"
                    value={cfg.default_timezone}
                    onChange={(v) => updateField("default_timezone", v)}
                    dir="ltr"
                    helper="مثال: Asia/Tehran، UTC، Europe/Berlin. همهٔ تاریخ/زمان‌های ارسالی API بر اساس این منطقه نمایش داده می‌شوند."
                  />
                </CardContent>
              </Card>
            )}

            {/* تب ۲: امنیت و رمز عبور */}
            {activeTab === "security" && (
              <div className="space-y-5">
                <Card>
                  <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                    <Lock className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-semibold">
                      تنظیمات امنیتی و نشست‌ها
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-5">
                    <SwitchField
                      label="امکان ثبت‌نام کاربران جدید"
                      checked={cfg.enable_registration}
                      onChange={(v) => updateField("enable_registration", v)}
                    />
                    <SwitchField
                      label="الزام تایید ایمیل هنگام ثبت‌نام"
                      checked={cfg.enable_email_verification}
                      onChange={(v) => updateField("enable_email_verification", v)}
                    />
                    <NumberField
                      label="مدت زمان انقضای نشست (دقیقه)"
                      value={cfg.session_timeout}
                      min={0}
                      max={1440}
                      allowUnlimited
                      unlimitedLabel="نامحدود"
                      onChange={(v) => updateField("session_timeout", v)}
                    />
                    <NumberField
                      label="حداکثر نشست همزمان فعال برای هر کاربر (۰ = نامحدود)"
                      value={cfg.max_concurrent_sessions}
                      min={0}
                      max={100}
                      allowUnlimited
                      unlimitedLabel="نامحدود"
                      onChange={(v) => updateField("max_concurrent_sessions", v)}
                    />
                    <SelectField
                      label="محدودیت ایجاد کسب‌وکار"
                      value={cfg.business_creation_verification_requirement}
                      onChange={(v) =>
                        updateField("business_creation_verification_requirement", v)
                      }
                      options={[
                        { value: "none", label: "بدون محدودیت (همه کاربران)" },
                        { value: "email_only", label: "فقط ایمیل تایید شده" },
                        { value: "mobile_only", label: "فقط شماره موبایل تایید شده" },
                        { value: "both", label: "هر دو (ایمیل و موبایل)" },
                        { value: "either", label: "هر کدام (ایمیل یا موبایل)" },
                      ]}
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                    <Lock className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-semibold">
                      سیاست پیچیدگی و انقضای رمز عبور
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-5">
                    <NumberField
                      label="حداقل طول رمز عبور (۶ تا ۳۲ کاراکتر)"
                      value={cfg.password_min_length}
                      min={6}
                      max={32}
                      onChange={(v) => updateField("password_min_length", v)}
                    />
                    <SwitchField
                      label="الزام وجود حروف بزرگ انگلیسی (A-Z)"
                      checked={cfg.password_require_uppercase}
                      onChange={(v) => updateField("password_require_uppercase", v)}
                    />
                    <SwitchField
                      label="الزام وجود حروف کوچک انگلیسی (a-z)"
                      checked={cfg.password_require_lowercase}
                      onChange={(v) => updateField("password_require_lowercase", v)}
                    />
                    <SwitchField
                      label="الزام وجود عدد (0-9)"
                      checked={cfg.password_require_number}
                      onChange={(v) => updateField("password_require_number", v)}
                    />
                    <SwitchField
                      label="الزام وجود کاراکتر ویژه (!@#$...)"
                      checked={cfg.password_require_special}
                      onChange={(v) => updateField("password_require_special", v)}
                    />
                    <NumberField
                      label="دوره تغییر اجباری رمز عبور به روز (۰ = بدون انقضا)"
                      value={cfg.password_expiry_days}
                      min={0}
                      max={3650}
                      allowUnlimited
                      unlimitedLabel="بدون انقضا"
                      onChange={(v) => updateField("password_expiry_days", v)}
                    />
                  </CardContent>
                </Card>
              </div>
            )}

            {/* تب ۳: دسترسی و RBAC */}
            {activeTab === "rbac" && (
              <div className="space-y-5">
                <Card>
                  <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-semibold">
                      سیاست‌های کنترل دسترسی و گروه‌های کاری (RBAC)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-5">
                    <SelectField
                      label="گروه کاری پیش‌فرض برای کاربران جدید"
                      value={
                        workgroups.some(
                          (w) => w.slug === cfg.default_new_user_workgroup_slug
                        )
                          ? cfg.default_new_user_workgroup_slug
                          : ""
                      }
                      onChange={(v) =>
                        updateField("default_new_user_workgroup_slug", v)
                      }
                      options={[
                        { value: "", label: "بدون گروه پیش‌فرض" },
                        ...workgroups.map((w) => ({
                          value: w.slug,
                          label: `${w.icon ? `${w.icon} ` : ""}${w.name}`,
                        })),
                      ]}
                    />
                    <SwitchField
                      label="اعمال خودکار تاریخ انقضای دسترسی‌های مدت‌دار گروه‌های کاری"
                      checked={cfg.enforce_workgroup_expiry}
                      onChange={(v) => updateField("enforce_workgroup_expiry", v)}
                    />
                    <SwitchField
                      label="ثبت کامل لاگ ممیزی برای هر تغییر دسترسی و نقش"
                      checked={cfg.audit_permission_changes}
                      onChange={(v) => updateField("audit_permission_changes", v)}
                    />

                    <div className="flex flex-wrap gap-2.5 border-t pt-4">
                      <Link
                        href="/user/profile/system-settings/users"
                        className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                      >
                        <UserCog className="h-4 w-4" />
                        ورود به مدیریت جامع کاربران
                      </Link>
                      <Link
                        href="/user/profile/system-settings/workgroups"
                        className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium hover:bg-muted"
                      >
                        <Users className="h-4 w-4" />
                        مدیریت گروه‌های کاری و ماتریس دسترسی
                      </Link>
                      <Link
                        href="/user/profile/system-settings/access-audit"
                        className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium hover:bg-muted"
                      >
                        <FileSearch className="h-4 w-4" />
                        آنالیزور دسترسی و لاگ ممیزی
                      </Link>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                    <ShieldAlert className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-semibold">
                      کنترل، هشدار و مسدودسازی ورود همزمان
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-5">
                    <SwitchField
                      label="فعال‌سازی کنترل و هشدار ورود همزمان"
                      checked={cfg.concurrent_login_alert_enabled}
                      onChange={(v) =>
                        updateField("concurrent_login_alert_enabled", v)
                      }
                    />

                    <div
                      className={
                        cfg.concurrent_login_alert_enabled
                          ? "space-y-4 border-t pt-4"
                          : "pointer-events-none space-y-4 border-t pt-4 opacity-50"
                      }
                    >
                      <SelectField
                        label="نحوه برخورد با ورود همزمان کاربر"
                        value={cfg.concurrent_login_action}
                        onChange={(v) =>
                          updateField(
                            "concurrent_login_action",
                            v === "block_new" || v === "revoke_old"
                              ? v
                              : "alert"
                          )
                        }
                        options={[
                          {
                            value: "alert",
                            label: "نمایش هشدار و تصمیم با کاربر (تأیید یا قطع دسترسی)",
                          },
                          {
                            value: "block_new",
                            label: "مسدودسازی ورود جدید تا زمان خروج نشست قبلی",
                          },
                          {
                            value: "revoke_old",
                            label: "خروج خودکار نشست‌های قبلی و حفظ نشست جدید",
                          },
                        ]}
                      />

                      <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                        {cfg.concurrent_login_action === "alert" &&
                          "هنگام ورود دستگاه جدید، روی نشست فعال قبلی مودال هشدار باز می‌شود و کاربر می‌تواند دسترسی نشست جدید را فوراً قطع کند."}
                        {cfg.concurrent_login_action === "block_new" &&
                          "اگر کاربر یک نشست فعالِ غیرمنقضی داشته باشد، ورود جدید با خطای ۴۰۳ مسدود می‌شود تا زمانی که از نشست قبلی خارج شود."}
                        {cfg.concurrent_login_action === "revoke_old" &&
                          "با هر ورود جدید، نشست‌های فعال قبلی بلافاصله باطل و کش آن‌ها پاک می‌شود تا فقط نشست جدید دسترسی داشته باشد."}
                      </p>

                      {cfg.concurrent_login_action === "alert" && (
                        <>
                          <SwitchField
                            label="اجازه به کاربر برای «تأیید و ادامه» نشست جدید (در غیر این صورت فقط گزینهٔ قطع دسترسی نمایش داده می‌شود)"
                            checked={cfg.concurrent_login_allow_approve}
                            onChange={(v) =>
                              updateField("concurrent_login_allow_approve", v)
                            }
                          />
                          <NumberField
                            label="فاصله زمانی بررسی نشست‌های جدید (ثانیه)"
                            value={cfg.concurrent_login_poll_interval_sec}
                            min={10}
                            max={300}
                            onChange={(v) =>
                              updateField(
                                "concurrent_login_poll_interval_sec",
                                v
                              )
                            }
                          />
                        </>
                      )}

                      <SwitchField
                        label="نادیده گرفتن ورود همزمان از همان آدرس IP (در همهٔ حالت‌ها)"
                        checked={cfg.concurrent_login_ignore_same_ip}
                        onChange={(v) =>
                          updateField("concurrent_login_ignore_same_ip", v)
                        }
                      />
                      <SwitchField
                        label="مستثنی کردن مدیر کل از محدودیت و هشدار ورود همزمان"
                        checked={cfg.concurrent_login_exclude_superadmin}
                        onChange={(v) =>
                          updateField("concurrent_login_exclude_superadmin", v)
                        }
                      />
                    </div>

                    <p className="border-t pt-3 text-xs text-muted-foreground">
                      توجه: سقف تعداد نشست‌های همزمان (
                      <button
                        type="button"
                        onClick={() => setActiveTab("security")}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                      >
                        تب امنیت و رمز عبور
                      </button>
                      ، مقدار فعلی: {cfg.max_concurrent_sessions || "نامحدود"})
                      به‌صورت مستقل از این سیاست اعمال می‌شود.
                    </p>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* تب ۴: کپچا و فایروال */}
            {activeTab === "captcha" && (
              <div className="space-y-5">
                <Card>
                  <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                    <ShieldAlert className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-semibold">
                      امنیت کپچا و محدودیت نرخ احراز هویت
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-5">
                    <SwitchField
                      label="الزام کد امنیتی (کپچا) در فرم ورود"
                      checked={cfg.require_captcha_on_login}
                      onChange={(v) => updateField("require_captcha_on_login", v)}
                    />
                    <SwitchField
                      label="الزام کد امنیتی (کپچا) در فرم عضویت"
                      checked={cfg.require_captcha_on_register}
                      onChange={(v) => updateField("require_captcha_on_register", v)}
                    />
                    <NumberField
                      label="حداکثر تلاش اشتباه برای هر کپچا"
                      value={cfg.captcha_max_attempts}
                      min={1}
                      max={30}
                      onChange={(v) => updateField("captcha_max_attempts", v)}
                    />
                    <NumberField
                      label="طول کد کپچا (۴ تا ۸)"
                      value={cfg.captcha_length}
                      min={4}
                      max={8}
                      onChange={(v) => updateField("captcha_length", v)}
                    />
                    <NumberField
                      label="زمان انقضای کپچا (ثانیه، ۶۰–۶۰۰)"
                      value={cfg.captcha_ttl_seconds}
                      min={60}
                      max={600}
                      onChange={(v) => updateField("captcha_ttl_seconds", v)}
                    />
                    <SelectField
                      label="نوع کاراکتر کپچا"
                      value={cfg.captcha_mode}
                      onChange={(v) => updateField("captcha_mode", v)}
                      options={[
                        { value: "numeric", label: "فقط عدد" },
                        { value: "alphanumeric", label: "حروف انگلیسی + عدد" },
                      ]}
                    />
                    <SwitchField
                      label="اتصال کپچا به IP مشتری"
                      checked={cfg.captcha_bind_ip}
                      onChange={(v) => updateField("captcha_bind_ip", v)}
                    />
                    <SwitchField
                      label="تصویر کپچای قوی‌تر (نویز بیشتر)"
                      checked={cfg.captcha_strong_image}
                      onChange={(v) => updateField("captcha_strong_image", v)}
                    />
                    <NumberField
                      label="سقف درخواست تولید کپچا به‌ازای هر IP (در پنجره)"
                      value={cfg.captcha_rate_max}
                      min={1}
                      max={200}
                      onChange={(v) => updateField("captcha_rate_max", v)}
                    />
                    <NumberField
                      label="پنجره نرخ تولید کپچا (ثانیه)"
                      value={cfg.captcha_rate_window_sec}
                      min={10}
                      max={3600}
                      onChange={(v) => updateField("captcha_rate_window_sec", v)}
                    />

                    <div className="border-t pt-4">
                      <p className="mb-3 text-xs font-semibold text-primary">
                        محدودیت درخواست ورود (رمز عبور) به‌ازای هر IP
                      </p>
                      <div className="space-y-4">
                        <NumberField
                          label="کوتاه‌مدت: حداکثر درخواست"
                          value={cfg.login_rate_max_short}
                          min={1}
                          max={100}
                          onChange={(v) => updateField("login_rate_max_short", v)}
                        />
                        <NumberField
                          label="کوتاه‌مدت: پنجره (ثانیه)"
                          value={cfg.login_rate_window_short_sec}
                          min={10}
                          max={3600}
                          onChange={(v) =>
                            updateField("login_rate_window_short_sec", v)
                          }
                        />
                        <NumberField
                          label="بلندمدت: حداکثر درخواست"
                          value={cfg.login_rate_max_long}
                          min={1}
                          max={500}
                          onChange={(v) => updateField("login_rate_max_long", v)}
                        />
                        <NumberField
                          label="بلندمدت: پنجره (ثانیه)"
                          value={cfg.login_rate_window_long_sec}
                          min={60}
                          max={86400}
                          onChange={(v) =>
                            updateField("login_rate_window_long_sec", v)
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-4 border-t pt-4">
                      <NumberField
                        label="حداکثر خطای رمز در پنجره (۰ = غیرفعال)"
                        value={cfg.login_backoff_max_fails}
                        min={0}
                        max={50}
                        onChange={(v) => updateField("login_backoff_max_fails", v)}
                      />
                      <NumberField
                        label="پنجره شمارش خطا (دقیقه)"
                        value={cfg.login_backoff_window_minutes}
                        min={1}
                        max={1440}
                        onChange={(v) =>
                          updateField("login_backoff_window_minutes", v)
                        }
                      />
                      <NumberField
                        label="مدت مسدودسازی پس از رسیدن به سقف (ثانیه)"
                        value={cfg.login_backoff_seconds}
                        min={0}
                        max={3600}
                        allowUnlimited
                        unlimitedLabel="بدون انتظار اجباری"
                        onChange={(v) => updateField("login_backoff_seconds", v)}
                      />
                      <SwitchField
                        label="فایروال: بن خودکار IP پس از رسیدن به همان سقف خطای بالا"
                        checked={cfg.firewall_auto_ban_on_login_fail}
                        onChange={(v) =>
                          updateField("firewall_auto_ban_on_login_fail", v)
                        }
                      />
                      <NumberField
                        label="مدت بن خودکار در فایروال (ثانیه، ۶۰ تا ۸۶۴۰۰)"
                        value={cfg.firewall_auto_ban_duration_sec}
                        min={60}
                        max={86400}
                        onChange={(v) =>
                          updateField("firewall_auto_ban_duration_sec", v)
                        }
                      />
                    </div>

                    <div className="space-y-4 border-t pt-4">
                      <NumberField
                        label="ثبت‌نام: حداکثر درخواست"
                        value={cfg.register_rate_max}
                        min={1}
                        max={100}
                        onChange={(v) => updateField("register_rate_max", v)}
                      />
                      <NumberField
                        label="ثبت‌نام: پنجره (ثانیه)"
                        value={cfg.register_rate_window_sec}
                        min={60}
                        max={86400}
                        onChange={(v) =>
                          updateField("register_rate_window_sec", v)
                        }
                      />
                      <NumberField
                        label="فراموشی رمز: حداکثر درخواست"
                        value={cfg.forgot_password_rate_max}
                        min={1}
                        max={100}
                        onChange={(v) =>
                          updateField("forgot_password_rate_max", v)
                        }
                      />
                      <NumberField
                        label="فراموشی رمز: پنجره (ثانیه)"
                        value={cfg.forgot_password_rate_window_sec}
                        min={60}
                        max={86400}
                        onChange={(v) =>
                          updateField("forgot_password_rate_window_sec", v)
                        }
                      />
                      <NumberField
                        label="بازنشانی رمز با توکن: حداکثر درخواست"
                        value={cfg.reset_password_rate_max}
                        min={1}
                        max={200}
                        onChange={(v) =>
                          updateField("reset_password_rate_max", v)
                        }
                      />
                      <NumberField
                        label="بازنشانی رمز با توکن: پنجره (ثانیه)"
                        value={cfg.reset_password_rate_window_sec}
                        min={60}
                        max={86400}
                        onChange={(v) =>
                          updateField("reset_password_rate_window_sec", v)
                        }
                      />
                      <NumberField
                        label="ارسال OTP بازیابی رمز: حداکثر درخواست"
                        value={cfg.password_reset_otp_rate_max}
                        min={1}
                        max={100}
                        onChange={(v) =>
                          updateField("password_reset_otp_rate_max", v)
                        }
                      />
                      <NumberField
                        label="ارسال OTP بازیابی رمز: پنجره (ثانیه)"
                        value={cfg.password_reset_otp_rate_window_sec}
                        min={60}
                        max={86400}
                        onChange={(v) =>
                          updateField("password_reset_otp_rate_window_sec", v)
                        }
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-4">
                    <CardTitle className="text-sm font-semibold">
                      گزارش امنیت احراز هویت (۲۴ ساعت اخیر)
                    </CardTitle>
                    <button
                      type="button"
                      onClick={loadAuthReport}
                      disabled={authReportLoading}
                      className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          authReportLoading ? "animate-spin" : ""
                        }`}
                      />
                      بروزرسانی گزارش
                    </button>
                  </CardHeader>
                  <CardContent className="p-5">
                    {authReport ? (
                      <div className="space-y-3">
                        <p className="text-xs font-medium">
                          مجموع رویدادها: {authReport.total ?? 0}
                        </p>
                        {(authReport.recent ?? []).slice(0, 15).length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            رویداد امنیتی ثبت نشده است.
                          </p>
                        ) : (
                          <div className="divide-y rounded-xl border">
                            {(authReport.recent ?? []).slice(0, 15).map((item, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                              >
                                <span className="font-medium">
                                  {item.event_type || "-"}{" "}
                                  {item.client_ip ? `— ${item.client_ip}` : ""}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {item.created_at || ""}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        گزارشی برای نمایش وجود ندارد.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* تب ۵: نگهداری و محدودیت‌ها */}
            {activeTab === "maintenance" && (
              <div className="space-y-5">
                <Card>
                  <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                    <Wrench className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-semibold">
                      تنظیمات نگهداری و محدودیت‌ها
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-5">
                    <SwitchField
                      label="حالت نگهداری (Maintenance Mode)"
                      checked={cfg.enable_maintenance_mode}
                      onChange={(v) => updateField("enable_maintenance_mode", v)}
                    />
                    <NumberField
                      label="حداکثر حجم آپلود فایل (مگابایت)"
                      value={cfg.max_file_size}
                      min={1}
                      max={1000}
                      onChange={(v) => updateField("max_file_size", v)}
                    />
                    <NumberField
                      label="حداکثر تعداد کاربران سیستم (۰ = نامحدود)"
                      value={cfg.max_users}
                      min={0}
                      max={10000}
                      allowUnlimited
                      unlimitedLabel="نامحدود"
                      onChange={(v) => updateField("max_users", v)}
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                    <Wrench className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-semibold">
                      انتقال از نسخه قبلی (Legacy API Import)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-5">
                    <SwitchField
                      label="فعال‌سازی انتقال اطلاعات از نسخه قبلی برای کاربران"
                      checked={cfg.legacy_api_import_enabled}
                      onChange={(v) => updateField("legacy_api_import_enabled", v)}
                    />
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">
                        پیام اطلاع‌رسانی در صورت غیرفعال بودن انتقال
                      </label>
                      <textarea
                        rows={3}
                        maxLength={8192}
                        value={cfg.legacy_api_import_disabled_message}
                        onChange={(e) =>
                          updateField(
                            "legacy_api_import_disabled_message",
                            e.target.value
                          )
                        }
                        placeholder="متن پیام نمایش داده شده به کاربر..."
                        className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* تب ۶: پشتیبانی و پیامک */}
            {activeTab === "support" && (
              <div className="space-y-5">
                <Card>
                  <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                    <Headphones className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-semibold">
                      تنظیمات تیکت پشتیبانی کاربران
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-5">
                    <SwitchField
                      label="امکان ارسال تیکت پشتیبانی توسط کاربران"
                      checked={cfg.support_tickets_enabled}
                      onChange={(v) => updateField("support_tickets_enabled", v)}
                    />
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">
                        پیام در صورت غیرفعال بودن تیکت پشتیبانی
                      </label>
                      <textarea
                        rows={3}
                        maxLength={8192}
                        value={cfg.support_tickets_disabled_message}
                        onChange={(e) =>
                          updateField(
                            "support_tickets_disabled_message",
                            e.target.value
                          )
                        }
                        placeholder="متن پیام راهنما برای کاربران..."
                        className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                    <SelectField
                      label="حالت صورتحساب پشتیبانی"
                      value={cfg.support_billing_mode}
                      onChange={(v) => updateField("support_billing_mode", v)}
                      options={[
                        { value: "free", label: "رایگان برای همه" },
                        { value: "paid", label: "پشتیبانی غیر رایگان" },
                        { value: "hybrid", label: "ترکیبی (سهمیه + اشتراک)" },
                      ]}
                    />
                    {cfg.support_billing_mode === "hybrid" && (
                      <NumberField
                        label="سهمیه رایگان ماهانه (تیکت)"
                        value={cfg.support_free_quota_per_month}
                        min={0}
                        max={1000}
                        onChange={(v) =>
                          updateField("support_free_quota_per_month", v)
                        }
                      />
                    )}
                    <NumberField
                      label="مهلت ارفاق بعد از انقضا (روز)"
                      value={cfg.support_grace_period_days}
                      min={0}
                      max={90}
                      onChange={(v) =>
                        updateField("support_grace_period_days", v)
                      }
                    />
                    <TextField
                      label="پیشوند کد صورت‌حساب"
                      value={cfg.support_invoice_prefix}
                      onChange={(v) => updateField("support_invoice_prefix", v)}
                      dir="ltr"
                    />
                    <SwitchField
                      label="مشاهده تیکت‌های قبلی بدون اشتراک"
                      checked={cfg.support_allow_read_without_subscription}
                      onChange={(v) =>
                        updateField("support_allow_read_without_subscription", v)
                      }
                    />
                    <SwitchField
                      label="برای پاسخ هم اشتراک لازم باشد"
                      checked={cfg.support_require_subscription_to_reply}
                      onChange={(v) =>
                        updateField("support_require_subscription_to_reply", v)
                      }
                    />
                    <SwitchField
                      label="اولویت‌دهی تیکت مشترکان در صف اپراتور"
                      checked={cfg.support_paid_priority_boost}
                      onChange={(v) =>
                        updateField("support_paid_priority_boost", v)
                      }
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
                    <Headphones className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-semibold">
                      محدودیت نرخ ارسال پیامک به مقصد
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-5">
                    <SwitchField
                      label="فعال‌سازی محدودیت نرخ ارسال پیامک به هر شماره مقصد"
                      checked={cfg.sms_destination_rate_enabled}
                      onChange={(v) =>
                        updateField("sms_destination_rate_enabled", v)
                      }
                    />
                    <NumberField
                      label="حداکثر تعداد پیامک در بازه (۰ = نامحدود)"
                      value={cfg.sms_destination_rate_max_sends}
                      min={0}
                      max={1000000}
                      allowUnlimited
                      unlimitedLabel="بدون محدودیت"
                      onChange={(v) =>
                        updateField("sms_destination_rate_max_sends", v)
                      }
                    />
                    <NumberField
                      label="طول بازه زمانی (دقیقه)"
                      value={cfg.sms_destination_rate_window_minutes}
                      min={1}
                      max={10080}
                      onChange={(v) =>
                        updateField("sms_destination_rate_window_minutes", v)
                      }
                    />
                  </CardContent>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </ProfileShell>
  );
}

function TextField({
  label,
  value,
  onChange,
  helper,
  dir,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  helper?: string;
  dir?: "ltr" | "rtl";
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium">{label}</label>
      <input
        type="text"
        dir={dir}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
      />
      {helper && <p className="text-[11px] text-muted-foreground">{helper}</p>}
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
  helper,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  helper?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {helper && <p className="text-[11px] text-muted-foreground">{helper}</p>}
    </div>
  );
}

function SwitchField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5">
      <span className="text-xs font-medium sm:text-sm">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-primary" : "bg-muted"
        }`}
      >
        <span
          className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "-translate-x-5" : "-translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
  allowUnlimited = false,
  unlimitedLabel = "نامحدود",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  allowUnlimited?: boolean;
  unlimitedLabel?: string;
}) {
  const effectiveMin = allowUnlimited && min === 0 ? 0 : min;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium">{label}</label>
        {allowUnlimited && value === 0 && (
          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
            {unlimitedLabel}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={effectiveMin}
          max={max}
          value={value}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10);
            if (Number.isNaN(parsed)) return;
            if (parsed === 0 && allowUnlimited) {
              onChange(0);
            } else if (parsed >= effectiveMin && parsed <= max) {
              onChange(parsed);
            }
          }}
          className="flex-1 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="rounded-xl border p-2 hover:bg-muted disabled:opacity-30"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={value <= effectiveMin}
          onClick={() => onChange(Math.max(effectiveMin, value - 1))}
          className="rounded-xl border p-2 hover:bg-muted disabled:opacity-30"
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>
      {allowUnlimited && (
        <p className="text-[11px] text-muted-foreground">مقدار ۰ به معنای نامحدود است.</p>
      )}
    </div>
  );
}
