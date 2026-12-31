"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  Smartphone,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Cloud,
  Lock,
  Headphones,
  Fingerprint,
} from "lucide-react";
import { AbanLogo } from "@/components/ui/AbanLogo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authApi, type CaptchaData, type PublicAuthConfig } from "@/lib/api/auth";
import { clearLegacyTokenStorage } from "@/lib/auth";
import {
  getPasskeyErrorMessage,
  isPasskeySupported,
  startPasskeyAuthentication,
} from "@/lib/webauthn";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [publicConfig, setPublicConfig] = useState<PublicAuthConfig | null>(null);
  const requireCaptchaOnLogin = publicConfig?.require_captcha_on_login ?? true;
  const [captchaCode, setCaptchaCode] = useState("");
  const [captcha, setCaptcha] = useState<CaptchaData | null>(null);
  const [captchaLoading, setCaptchaLoading] = useState(true);

  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpSessionId, setOtpSessionId] = useState<string | undefined>(undefined);

  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [passkeySupported, setPasskeySupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPasskeySupported(isPasskeySupported());
  }, []);

  async function handlePasskeyLogin() {
    setError(null);
    setPasskeyLoading(true);
    try {
      const optionsRes = await authApi.getPasskeyLoginOptions(identifier.trim() || undefined);
      const credential = await startPasskeyAuthentication(optionsRes.publicKey);
      await authApi.verifyPasskeyLogin({
        challenge_id: optionsRes.challenge_id,
        credential,
      });
      clearLegacyTokenStorage();
      router.push("/user/profile/dashboard");
    } catch (err) {
      setError(getPasskeyErrorMessage(err));
    } finally {
      setPasskeyLoading(false);
    }
  }

  const loadCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    try {
      const data = await authApi.getCaptcha();
      setCaptcha(data);
      setCaptchaCode("");
    } catch {
      setCaptcha(null);
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    authApi
      .getPublicConfig()
      .then((cfg) => {
        if (!active) return;
        setPublicConfig(cfg);
        if (cfg.require_captcha_on_login !== false) {
          loadCaptcha();
        } else {
          setCaptchaLoading(false);
        }
      })
      .catch(() => {
        if (!active) return;
        loadCaptcha();
      });
    return () => {
      active = false;
    };
  }, [loadCaptcha]);

  useEffect(() => {
    if (mode === "otp" && !otpSent && !captcha && !captchaLoading) {
      loadCaptcha();
    }
  }, [mode, otpSent, captcha, captchaLoading, loadCaptcha]);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    if (requireCaptchaOnLogin && !captcha?.captcha_id) {
      setError("کپچا بارگذاری نشده است. لطفاً دوباره تلاش کنید.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await authApi.loginWithPassword({
        identifier: identifier.trim(),
        password,
        ...(requireCaptchaOnLogin && captcha?.captcha_id
          ? {
              captcha_id: captcha.captcha_id,
              captcha_code: captchaCode.trim(),
            }
          : {}),
      });
      // Server sets HttpOnly auth_token and csrf_token cookies automatically.
      clearLegacyTokenStorage();
      router.push("/user/profile/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ورود به حساب");
      if (requireCaptchaOnLogin) loadCaptcha();
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp() {
    if (!captcha?.captcha_id) {
      setError("لطفاً ابتدا کد امنیتی را وارد کنید.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.sendLoginOtp({
        identifier: identifier.trim(),
        captcha_id: captcha.captcha_id,
        captcha_code: captchaCode.trim(),
        channel: "sms",
      });
      setOtpSessionId(res.session_id);
      setOtpSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارسال کد تایید");
      loadCaptcha();
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await authApi.verifyLoginOtp({
        identifier: identifier.trim(),
        code: otpCode.trim(),
        session_id: otpSessionId,
      });
      // Server sets HttpOnly auth_token and csrf_token cookies automatically.
      clearLegacyTokenStorage();
      router.push("/user/profile/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "کد تایید نامعتبر است");
    } finally {
      setLoading(false);
    }
  }

  const captchaSrc = captcha?.image_base64
    ? captcha.image_base64.startsWith("data:")
      ? captcha.image_base64
      : `data:image/png;base64,${captcha.image_base64}`
    : null;

  const trustItems = [
    { icon: Cloud, label: "ذخیره و دسترسی ابری از همه‌جا" },
    { icon: Lock, label: "اتصال امن و رمزنگاری‌شده" },
    { icon: Headphones, label: "پشتیبانی تخصصی حسابداری" },
  ];

  return (
    <div className="fixed inset-0 grid h-dvh overflow-hidden bg-background lg:grid-cols-2">
      {/* Brand Panel (inspired by Flutter auth_brand_panel.dart) */}
      <div className="hidden h-full flex-col justify-between overflow-hidden bg-gradient-to-bl from-primary/15 via-primary/5 to-background p-10 lg:flex dark:from-primary/25 dark:via-card dark:to-background">
        <div className="flex items-center gap-3">
          <AbanLogo className="h-12 w-12 shrink-0 rounded-2xl p-1.5 shadow-sm ring-1 ring-border/40" />
          <div>
            <p className="text-lg font-bold text-foreground">آبان</p>
            <p className="text-xs text-muted-foreground">سامانه یکپارچه حسابداری و مدیریت</p>
          </div>
        </div>

        <div className="max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1.5 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            نسخه جدید وب آبان
          </div>
          <h2 className="text-3xl font-bold leading-relaxed text-foreground">
            مدیریت هوشمند مالی، فروش، انبار و چک‌ها در یک پنل یکپارچه
          </h2>
          <p className="text-sm leading-7 text-muted-foreground">
            با اتصال مستقیم به هسته ابری آبان، گزارش‌های لحظه‌ای سود و زیان، صدور
            فاکتور و کنترل موجودی کالا را با سرعت بالا تجربه کنید.
          </p>
          <p className="text-sm font-semibold text-primary">
            حسابداری ساده، سریع و مطمئن برای کسب‌وکارهای امروز
          </p>

          <div className="space-y-3 pt-2">
            {trustItems.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-sm text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" />
          اتصال امن و رمزنگاری‌شده به سرور آبان
        </div>
      </div>

      {/* Form Panel */}
      <div className="flex h-full flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-primary/10 via-background to-background p-4 sm:p-8 lg:bg-none">
        {/* Mobile Brand Header (compact adaptation of right-side brand panel) */}
        <div className="mb-4 flex w-full max-w-md flex-col items-center text-center lg:hidden">
          <div className="mb-2 flex items-center gap-3">
            <AbanLogo className="h-12 w-12 shrink-0 rounded-2xl p-1.5 shadow-sm ring-1 ring-border/40" />
            <div className="text-right">
              <p className="text-base font-bold text-foreground">آبان</p>
              <p className="text-[11px] text-muted-foreground">
                سامانه یکپارچه حسابداری و مدیریت
              </p>
            </div>
          </div>
          <p className="mb-2.5 text-xs text-muted-foreground">
            مدیریت هوشمند مالی، فروش، انبار و چک‌ها در یک پنل یکپارچه
          </p>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {trustItems.map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1 rounded-full border border-primary/15 bg-card/80 px-2.5 py-1 text-[10px] font-medium text-muted-foreground"
              >
                <Icon className="h-3 w-3 text-primary" />
                {label.split(" ").slice(0, 2).join(" ")}
              </span>
            ))}
          </div>
        </div>

        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="space-y-1.5 pb-4 text-center">
            <CardTitle className="text-xl">ورود به آبان</CardTitle>
            <p className="text-xs text-muted-foreground">
              مشخصات حساب کاربری خود را وارد کنید
            </p>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-secondary p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                  mode === "password"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                رمز عبور
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("otp");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                  mode === "otp"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                کد یکبار مصرف
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            {mode === "password" ? (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">
                    شماره موبایل، نام کاربری یا ایمیل
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="09123456789"
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">رمز عبور</label>
                  <input
                    type="password"
                    required
                    minLength={1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </div>

                {/* Live Captcha */}
                {requireCaptchaOnLogin && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">کد امنیتی</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      value={captchaCode}
                      onChange={(e) => setCaptchaCode(e.target.value)}
                      placeholder="کد تصویر"
                      className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                    />
                    <div className="flex h-10 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-secondary">
                      {captchaLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      ) : captchaSrc ? (
                        <img
                          src={captchaSrc}
                          alt="کد امنیتی"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-muted-foreground">
                          خطا
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={loadCaptcha}
                      disabled={captchaLoading}
                      className="rounded-xl border p-2.5 hover:bg-secondary"
                      title="کد جدید"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${captchaLoading ? "animate-spin" : ""}`}
                      />
                    </button>
                  </div>
                </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  ورود به حساب
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">شماره موبایل</label>
                  <input
                    type="tel"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="09123456789"
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </div>

                {!otpSent && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">کد امنیتی</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        value={captchaCode}
                        onChange={(e) => setCaptchaCode(e.target.value)}
                        placeholder="کد تصویر"
                        className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                      />
                      <div className="flex h-10 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-secondary">
                        {captchaLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        ) : captchaSrc ? (
                          <img
                            src={captchaSrc}
                            alt="کد امنیتی"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <span className="text-[10px] text-muted-foreground">
                            خطا
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={loadCaptcha}
                        className="rounded-xl border p-2.5 hover:bg-secondary"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                {otpSent && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">کد تایید پیامکی</label>
                    <input
                      type="text"
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="کد ارسال‌شده را وارد کنید"
                      className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                    />
                  </div>
                )}

                {!otpSent ? (
                  <button
                    type="button"
                    disabled={loading || !identifier.trim() || !captchaCode.trim()}
                    onClick={handleSendOtp}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    ارسال کد تایید
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    تایید و ورود
                  </button>
                )}
              </form>
            )}

            {passkeySupported && (
              <div className="space-y-3 pt-1">
                <div className="relative flex items-center justify-center">
                  <div className="w-full border-t" />
                  <span className="absolute bg-card px-2.5 text-[11px] text-muted-foreground">
                    یا ورود سریع بدون رمز
                  </span>
                </div>
                <button
                  type="button"
                  disabled={passkeyLoading || loading}
                  onClick={handlePasskeyLogin}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                >
                  {passkeyLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Fingerprint className="h-4 w-4" />
                  )}
                  ورود با Passkey (اثر انگشت / چهره)
                </button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
