"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, Loader2, Check, AlertCircle } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profileSettingsApi } from "@/lib/api/profile-settings";

export default function VerificationPage() {
  const [nationalCode, setNationalCode] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [status, setStatus] = useState<string>("unverified");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    profileSettingsApi
      .getVerificationStatus()
      .then((res) => {
        if (res?.status) setStatus(res.status);
        if (res?.national_code) setNationalCode(res.national_code);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setSubmitting(true);
    try {
      await profileSettingsApi.submitVerification({
        national_code: nationalCode.trim(),
        birth_date: birthDate.trim() || undefined,
      });
      setStatus("pending");
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارسال اطلاعات");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ProfileShell title="احراز هویت">
      <div className="mx-auto max-w-lg space-y-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                وضعیت احراز هویت
              </CardTitle>
            </div>
            <span
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                status === "verified"
                  ? "bg-emerald-500/10 text-emerald-600"
                  : status === "pending"
                  ? "bg-amber-500/10 text-amber-600"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {status === "verified"
                ? "تایید شده"
                : status === "pending"
                ? "در حال بررسی"
                : "تایید نشده"}
            </span>
          </CardHeader>
          <CardContent className="p-5">
            {loading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
                {success && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-600">
                    <Check className="h-4 w-4 shrink-0" />
                    <span>اطلاعات احراز هویت با موفقیت ثبت شد.</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">کد ملی</label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={nationalCode}
                    onChange={(e) => setNationalCode(e.target.value)}
                    placeholder="مثلاً 0012345678"
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">
                    تاریخ تولد (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    placeholder="1370/01/01"
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || status === "verified"}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  ثبت و ارسال برای بررسی
                </button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
