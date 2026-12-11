"use client";

import { useCallback, useEffect, useState } from "react";
import { MonitorSmartphone, Trash2, Loader2 } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profileSettingsApi, type SessionItem } from "@/lib/api/profile-settings";

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const list = await profileSettingsApi.listSessions();
      setSessions(list);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function handleRevoke(id: string | number) {
    await profileSettingsApi.revokeSession(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <ProfileShell
      title="نشست‌های فعال"
      onRefresh={loadSessions}
      isLoading={loading}
    >
      <div className="mx-auto max-w-3xl">
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
            <MonitorSmartphone className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              دستگاه‌های متصل
            </CardTitle>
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
                {sessions.map((s) => (
                  <div
                    key={String(s.id)}
                    className="flex items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">
                          {s.device || s.user_agent || "مرورگر وب"}
                        </p>
                        {s.is_current && (
                          <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
                            نشست فعلی
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        IP: {s.ip || "نامشخص"}
                      </p>
                    </div>
                    {!s.is_current && (
                      <button
                        type="button"
                        onClick={() => handleRevoke(s.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        پایان نشست
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
