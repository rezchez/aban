"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Megaphone,
  Copy,
  Check,
  Loader2,
  Users,
  Calendar,
  TrendingUp,
  AlertCircle,
  Filter,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profileSettingsApi } from "@/lib/api/profile-settings";

export default function MarketingPage() {
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<{
    today?: number;
    this_month?: number;
    total?: number;
    range?: number;
  }>({});
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inviteLink =
    referralCode && typeof window !== "undefined"
      ? `${window.location.origin}/register?ref=${encodeURIComponent(referralCode)}`
      : referralCode
      ? `https://aban.zarfolio.ir/register?ref=${encodeURIComponent(referralCode)}`
      : null;

  const loadData = useCallback(async (withRange = false) => {
    setLoading(true);
    setError(null);
    try {
      const [user, statsRes] = await Promise.all([
        profileSettingsApi.getMeUser().catch(() => ({ referral_code: null })),
        profileSettingsApi.getReferralStats(
          withRange && fromDate && toDate
            ? {
                start: new Date(fromDate).toISOString(),
                end: new Date(new Date(toDate).getTime() + 86400000).toISOString(),
              }
            : undefined
        ),
      ]);
      if (user?.referral_code) {
        setReferralCode(user.referral_code);
      }
      setStats(statsRes || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت آمار بازاریابی");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  function copyText(text: string, type: "code" | "link") {
    navigator.clipboard.writeText(text);
    if (type === "code") {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  }

  return (
    <ProfileShell
      title="بازاریابی و دعوت از دوستان"
      onRefresh={() => loadData(Boolean(fromDate && toDate))}
      isLoading={loading}
    >
      <div className="mx-auto max-w-3xl space-y-5">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
            <Megaphone className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              کد و لینک دعوت اختصاصی شما
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {referralCode ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">کد معرف</span>
                  <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2 font-mono text-sm">
                    <span className="truncate">{referralCode}</span>
                    <button
                      type="button"
                      onClick={() => copyText(referralCode, "code")}
                      className="shrink-0 rounded p-1 hover:bg-muted"
                      title="کپی کد معرف"
                    >
                      {copiedCode ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {inviteLink && (
                  <div className="space-y-1.5">
                    <span className="text-xs text-muted-foreground">لینک دعوت</span>
                    <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2 font-mono text-xs">
                      <span className="truncate" dir="ltr">
                        {inviteLink}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(inviteLink, "link")}
                        className="shrink-0 rounded p-1 hover:bg-muted"
                        title="کپی لینک دعوت"
                      >
                        {copiedLink ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                کد معرف برای حساب شما یافت نشد.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">دعوت‌های امروز</p>
                <p className="text-lg font-bold">
                  {loading ? "..." : (stats.today ?? 0).toLocaleString("fa-IR")}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                <Calendar className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">دعوت‌های این ماه</p>
                <p className="text-lg font-bold">
                  {loading ? "..." : (stats.this_month ?? 0).toLocaleString("fa-IR")}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">کل دعوت‌ها</p>
                <p className="text-lg font-bold">
                  {loading ? "..." : (stats.total ?? 0).toLocaleString("fa-IR")}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
            <Filter className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              گزارش بازه زمانی
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">از تاریخ</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="block rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">تا تاریخ</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="block rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                />
              </div>
              <button
                type="button"
                disabled={loading || !fromDate || !toDate}
                onClick={() => loadData(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                اعمال فیلتر
              </button>
            </div>

            {stats.range != null && (
              <div className="rounded-xl border bg-muted/30 px-4 py-3 text-xs">
                تعداد دعوت‌ها در بازه انتخاب‌شده:{" "}
                <span className="font-bold text-primary">
                  {(stats.range ?? 0).toLocaleString("fa-IR")}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
