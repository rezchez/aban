"use client";

import { useCallback, useEffect, useState } from "react";
import {
  MonitorSmartphone,
  Trash2,
  Loader2,
  Laptop,
  Smartphone,
  Tablet,
  Monitor,
  Globe,
  LogOut,
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profileSettingsApi, type SessionItem } from "@/lib/api/profile-settings";

function getDeviceIcon(deviceType?: string | null) {
  switch (deviceType?.toLowerCase()) {
    case "mobile":
      return Smartphone;
    case "tablet":
      return Tablet;
    case "desktop":
      return Monitor;
    case "web":
      return Globe;
    default:
      return Laptop;
  }
}

function formatDateFa(value?: string | null) {
  if (!value) return "نامشخص";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await profileSettingsApi.listSessions();
      setSessions(list);
    } catch (err) {
      setSessions([]);
      setError(err instanceof Error ? err.message : "خطا در دریافت لیست نشست‌ها");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function handleRevoke(session: SessionItem) {
    if (session.is_current) return;
    const confirmed = window.confirm(
      `آیا از پایان دادن به نشست «${session.device_name || "دستگاه ناشناس"}» مطمئن هستید؟`
    );
    if (!confirmed) return;

    setRevokingId(session.id);
    setError(null);
    setSuccess(null);
    try {
      await profileSettingsApi.revokeSession(session.id);
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      setSuccess("نشست با موفقیت پایان یافت.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در پایان دادن به نشست");
    } finally {
      setRevokingId(null);
    }
  }

  async function handleRevokeOthers() {
    const otherCount = sessions.filter((s) => !s.is_current).length;
    if (otherCount === 0) return;

    const confirmed = window.confirm(
      `آیا از پایان دادن به ${otherCount} نشست دیگر مطمئن هستید؟`
    );
    if (!confirmed) return;

    setRevokingOthers(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await profileSettingsApi.revokeOtherSessions();
      await loadSessions();
      const count = res?.deleted_count ?? otherCount;
      setSuccess(`${count} نشست دیگر با موفقیت پایان یافت.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در پایان دادن به نشست‌های دیگر");
    } finally {
      setRevokingOthers(false);
    }
  }

  const otherSessionsCount = sessions.filter((s) => !s.is_current).length;

  return (
    <ProfileShell
      title="نشست‌های فعال"
      onRefresh={loadSessions}
      isLoading={loading}
    >
      <div className="mx-auto max-w-3xl space-y-4">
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

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b px-5 py-4">
            <div className="flex items-center gap-2">
              <MonitorSmartphone className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                دستگاه‌های متصل ({sessions.length})
              </CardTitle>
            </div>
            {otherSessionsCount > 0 && (
              <button
                type="button"
                onClick={handleRevokeOthers}
                disabled={revokingOthers || loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
              >
                {revokingOthers ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                پایان همه نشست‌های دیگر
              </button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : sessions.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                نشست فعالی یافت نشد.
              </p>
            ) : (
              <div className="divide-y">
                {sessions.map((s) => {
                  const DeviceIcon = getDeviceIcon(s.device_type);
                  const details = [s.browser, s.os].filter(Boolean).join(" • ");
                  return (
                    <div
                      key={s.id}
                      className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <DeviceIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-medium">
                              {s.device_name || "دستگاه ناشناس"}
                            </p>
                            {s.is_current && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
                                <ShieldCheck className="h-3 w-3" />
                                نشست فعلی
                              </span>
                            )}
                          </div>
                          {details && (
                            <p className="text-xs text-muted-foreground">{details}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                            <span>IP: {s.ip || "نامشخص"}</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              آخرین فعالیت: {s.last_used_relative || formatDateFa(s.last_used_at)}
                            </span>
                            <span>ورود: {formatDateFa(s.created_at)}</span>
                          </div>
                        </div>
                      </div>
                      {!s.is_current && (
                        <button
                          type="button"
                          onClick={() => handleRevoke(s)}
                          disabled={revokingId === s.id}
                          className="inline-flex shrink-0 items-center gap-1 self-end rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/10 disabled:opacity-50 sm:self-center"
                        >
                          {revokingId === s.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          پایان نشست
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <PasskeyManagerCard />
      </div>
    </ProfileShell>
  );
}
