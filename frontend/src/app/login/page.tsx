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
} from "lucide-react";
import { AbanLogo } from "@/components/ui/AbanLogo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authApi, type CaptchaData, type PublicAuthConfig } from "@/lib/api/auth";
import { clearLegacyTokenStorage } from "@/lib/auth";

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
  const [error, setError] = useState<string | null>(null);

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
      const res = await authApi.loginWithPassword({
        identifier: identifier.trim(),
        password,
        ...(requireCaptchaOnLogin && captcha?.captcha_id
          ? {
              captcha_id: captcha.captcha_id,
              captcha_code: captchaCode.trim(),
            }
          : {}),
      });
      const token = res.api_key || res.token || res.access_token;
      if (!token) throw new Error("توکن ورود از سرور دریافت نشد");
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
      const res = await authApi.verifyLoginOtp({
        identifier: identifier.trim(),
        code: otpCode.trim(),
        session_id: otpSessionId,
      });
      const token = res.api_key || res.token || res.access_token;
      if (!token) throw new Error("توکن ورود از سرور دریافت نشد");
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

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      {/* Brand Panel (inspired by Flutter auth_brand_panel.dart) */}
      <div className="hidden flex-col justify-between bg-gradient-to-br from-blue-700 via-blue-800 to-slate-900 p-10 text-white lg:flex">
        <div className="flex items-center gap-3">
          <AbanLogo className="h-11 w-11 shrink-0 shadow-sm" />
          <div>
            <p className="text-lg font-bold">آبان</p>
            <p className="text-xs text-blue-200">سامانه یکپارچه حسابداری و مدیریت</p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            نسخه جدید وب آبان
          </div>
          <h2 className="text-3xl font-bold leading-relaxed">
            مدیریت هوشمند مالی، فروش، انبار و چک‌ها در یک پنل یکپارچه
          </h2>
          <p className="text-sm text-blue-100/80 leading-7">
            با اتصال مستقیم به هسته ابری آبان، گزارش‌های لحظه‌ای سود و زیان، صدور
            فاکتور و کنترل موجودی کالا را با سرعت بالا تجربه کنید.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-blue-200/70">
          <ShieldCheck className="h-4 w-4" />
          اتصال امن و رمزنگاری‌شده به سرور آبان
        </div>
      </div>

      {/* Form Panel */}
      <div className="flex items-center justify-center p-4 sm:p-8">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground text-xl font-bold lg:hidden">
              آ
            </div>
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
