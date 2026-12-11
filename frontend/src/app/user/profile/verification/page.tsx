"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Smartphone,
  Mail,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Pencil,
  Send,
  ShieldCheck,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profileSettingsApi } from "@/lib/api/profile-settings";

function normalizeMobileForDisplay(mobile?: string | null) {
  if (!mobile) return "";
  const cleaned = mobile.trim().replace(/[\s\-()]/g, "");
  if (cleaned.startsWith("+989")) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith("00989")) return `0${cleaned.slice(5)}`;
  if (cleaned.startsWith("989") && cleaned.length >= 12) return `0${cleaned.slice(3)}`;
  if (cleaned.startsWith("9") && cleaned.length === 10) return `0${cleaned}`;
  return cleaned;
}

export default function VerificationPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Mobile state
  const [mobile, setMobile] = useState("");
  const [mobileVerified, setMobileVerified] = useState(false);
  const [editMobile, setEditMobile] = useState(false);
  const [mobileLoading, setMobileLoading] = useState(false);
  const [mobileCaptchaId, setMobileCaptchaId] = useState<string | null>(null);
  const [mobileCaptchaImg, setMobileCaptchaImg] = useState<string | null>(null);
  const [mobileCaptchaCode, setMobileCaptchaCode] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");

  // Email state
  const [email, setEmail] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [editEmail, setEditEmail] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailCaptchaId, setEmailCaptchaId] = useState<string | null>(null);
  const [emailCaptchaImg, setEmailCaptchaImg] = useState<string | null>(null);
  const [emailCaptchaCode, setEmailCaptchaCode] = useState("");

  const loadUser = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const user = await profileSettingsApi.getMeUser();
      setMobile(normalizeMobileForDisplay(user.mobile));
      setMobileVerified(Boolean(user.mobile_verified));
      setEmail(user.email || "");
      setEmailVerified(Boolean(user.email_verified));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات کاربر");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  async function loadMobileCaptcha() {
    try {
      const c = await profileSettingsApi.getCaptcha();
      setMobileCaptchaId(c.captcha_id);
      setMobileCaptchaImg(c.image_base64);
      setMobileCaptchaCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت کپچا");
    }
  }

  async function loadEmailCaptcha() {
    try {
      const c = await profileSettingsApi.getCaptcha();
      setEmailCaptchaId(c.captcha_id);
      setEmailCaptchaImg(c.image_base64);
      setEmailCaptchaCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت کپچا");
    }
  }

  async function handleMobileAction(e: React.FormEvent) {
    e.preventDefault();
    if (!mobileCaptchaId || !mobileCaptchaCode.trim()) return;
    setMobileLoading(true);
    setError(null);
    setSuccess(null);
    try {
      if (editMobile) {
        await profileSettingsApi.updateMobile({
          mobile: mobile.trim(),
          captcha_id: mobileCaptchaId,
          captcha_code: mobileCaptchaCode.trim(),
        });
        setEditMobile(false);
      } else {
        await profileSettingsApi.sendMobileVerification({
          mobile: mobile.trim(),
          captcha_id: mobileCaptchaId,
          captcha_code: mobileCaptchaCode.trim(),
        });
      }
      setOtpStep(true);
      setMobileCaptchaId(null);
      setMobileCaptchaImg(null);
      setSuccess("کد تایید به شماره موبایل شما ارسال شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارسال کد تایید موبایل");
      await loadMobileCaptcha();
    } finally {
      setMobileLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!otpCode.trim()) return;
    setMobileLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await profileSettingsApi.verifyMobile(otpCode.trim());
      setOtpStep(false);
      setOtpCode("");
      setSuccess("شماره موبایل با موفقیت تایید شد.");
      await loadUser();
    } catch (err) {
      setError(err instanceof Error ? err.message : "کد تایید نامعتبر است");
    } finally {
      setMobileLoading(false);
    }
  }

  async function handleResendOtp() {
    setMobileLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await profileSettingsApi.resendMobileVerification();
      setSuccess("کد تایید مجدداً ارسال شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارسال مجدد کد");
    } finally {
      setMobileLoading(false);
    }
  }

  async function handleEmailUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!emailCaptchaId || !emailCaptchaCode.trim()) return;
    setEmailLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await profileSettingsApi.updateEmail({
        email: email.trim(),
        captcha_id: emailCaptchaId,
        captcha_code: emailCaptchaCode.trim(),
      });
      setEditEmail(false);
      setEmailCaptchaId(null);
      setEmailCaptchaImg(null);
      setSuccess("ایمیل به‌روزرسانی شد و لینک تایید ارسال گردید.");
      await loadUser();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در به‌روزرسانی ایمیل");
      await loadEmailCaptcha();
    } finally {
      setEmailLoading(false);
    }
  }

  async function handleSendEmailVerification() {
    setEmailLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await profileSettingsApi.sendEmailVerification();
      setSuccess("ایمیل تایید با موفقیت ارسال شد. لطفاً صندوق ورودی خود را بررسی کنید.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارسال ایمیل تایید");
    } finally {
      setEmailLoading(false);
    }
  }

  return (
    <ProfileShell title="تایید موبایل و ایمیل" onRefresh={loadUser} isLoading={loading}>
      <div className="mx-auto max-w-2xl space-y-5">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-600">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Mobile Verification Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-4">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-semibold">تایید شماره موبایل</CardTitle>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                mobileVerified
                  ? "bg-emerald-500/10 text-emerald-600"
                  : "bg-amber-500/10 text-amber-600"
              }`}
            >
              {mobileVerified && <ShieldCheck className="h-3.5 w-3.5" />}
              {mobileVerified ? "تایید شده" : "تایید نشده"}
            </span>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {loading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <input
                    type="tel"
                    dir="ltr"
                    disabled={!editMobile}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="09123456789"
                    className="flex-1 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary disabled:opacity-60"
                  />
                  {!editMobile ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEditMobile(true);
                        setOtpStep(false);
                        loadMobileCaptcha();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-muted"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تغییر شماره
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditMobile(false);
                        setMobileCaptchaId(null);
                        setMobileCaptchaImg(null);
                      }}
                      className="rounded-xl border px-3 py-2 text-xs font-medium hover:bg-muted"
                    >
                      انصراف
                    </button>
                  )}
                </div>

                {!mobileVerified && !editMobile && !mobileCaptchaImg && !otpStep && (
                  <button
                    type="button"
                    onClick={loadMobileCaptcha}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                  >
                    <Send className="h-3.5 w-3.5" />
                    ارسال کد تایید
                  </button>
                )}

                {mobileCaptchaImg && (
                  <form onSubmit={handleMobileAction} className="space-y-3 rounded-xl border bg-muted/30 p-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={`data:image/png;base64,${mobileCaptchaImg}`}
                        alt="captcha"
                        className="h-10 rounded-lg border bg-white"
                      />
                      <button
                        type="button"
                        onClick={loadMobileCaptcha}
                        className="rounded-lg border p-2 hover:bg-muted"
                        title="کپچای جدید"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={mobileCaptchaCode}
                        onChange={(e) => setMobileCaptchaCode(e.target.value)}
                        placeholder="کد امنیتی"
                        className="flex-1 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                      <button
                        type="submit"
                        disabled={mobileLoading}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                      >
                        {mobileLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        ارسال کد
                      </button>
                    </div>
                  </form>
                )}

                {otpStep && (
                  <form onSubmit={handleVerifyOtp} className="space-y-3 rounded-xl border bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground">
                      کد تایید پیامک‌شده را وارد کنید:
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="کد تایید"
                        className="flex-1 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                      <button
                        type="submit"
                        disabled={mobileLoading}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                      >
                        {mobileLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        تایید کد
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={mobileLoading}
                      className="text-xs text-primary hover:underline"
                    >
                      ارسال مجدد کد تایید
                    </button>
                  </form>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Email Verification Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-4">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-semibold">تایید ایمیل</CardTitle>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                emailVerified
                  ? "bg-emerald-500/10 text-emerald-600"
                  : "bg-amber-500/10 text-amber-600"
              }`}
            >
              {emailVerified && <ShieldCheck className="h-3.5 w-3.5" />}
              {emailVerified ? "تایید شده" : "تایید نشده"}
            </span>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {loading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <input
                    type="email"
                    dir="ltr"
                    disabled={!editEmail}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="flex-1 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary disabled:opacity-60"
                  />
                  {!editEmail ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEditEmail(true);
                        loadEmailCaptcha();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-muted"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تغییر ایمیل
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditEmail(false);
                        setEmailCaptchaId(null);
                        setEmailCaptchaImg(null);
                      }}
                      className="rounded-xl border px-3 py-2 text-xs font-medium hover:bg-muted"
                    >
                      انصراف
                    </button>
                  )}
                </div>

                {!emailVerified && !editEmail && email && (
                  <button
                    type="button"
                    onClick={handleSendEmailVerification}
                    disabled={emailLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {emailLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    ارسال ایمیل تایید
                  </button>
                )}

                {emailCaptchaImg && (
                  <form onSubmit={handleEmailUpdate} className="space-y-3 rounded-xl border bg-muted/30 p-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={`data:image/png;base64,${emailCaptchaImg}`}
                        alt="captcha"
                        className="h-10 rounded-lg border bg-white"
                      />
                      <button
                        type="button"
                        onClick={loadEmailCaptcha}
                        className="rounded-lg border p-2 hover:bg-muted"
                        title="کپچای جدید"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={emailCaptchaCode}
                        onChange={(e) => setEmailCaptchaCode(e.target.value)}
                        placeholder="کد امنیتی"
                        className="flex-1 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                      <button
                        type="submit"
                        disabled={emailLoading}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                      >
                        {emailLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        ذخیره و ارسال تایید
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
