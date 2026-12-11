"use client";

import { useCallback, useEffect, useState } from "react";
import {
  History,
  Loader2,
  AlertCircle,
  Mail,
  MessageSquare,
  Bell,
  Clock,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  profileSettingsApi,
  type NotificationHistoryItem,
} from "@/lib/api/profile-settings";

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

function getChannelLabel(channel: string) {
  switch (channel.toLowerCase()) {
    case "sms":
      return { label: "پیامک", Icon: MessageSquare };
    case "email":
      return { label: "ایمیل", Icon: Mail };
    case "push":
    case "in_app":
      return { label: "اعلان", Icon: Bell };
    default:
      return { label: channel, Icon: Bell };
  }
}

function getStatusBadge(status: string) {
  switch (status.toLowerCase()) {
    case "sent":
    case "delivered":
    case "success":
      return {
        label: "ارسال شده",
        cls: "bg-emerald-500/10 text-emerald-600",
      };
    case "failed":
    case "error":
      return {
        label: "ناموفق",
        cls: "bg-rose-500/10 text-rose-600",
      };
    case "pending":
    case "queued":
      return {
        label: "در صف ارسال",
        cls: "bg-amber-500/10 text-amber-600",
      };
    default:
      return {
        label: status,
        cls: "bg-muted text-muted-foreground",
      };
  }
}

export default function NotificationHistoryPage() {
  const [items, setItems] = useState<NotificationHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [channelFilter, setChannelFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await profileSettingsApi.listNotificationHistory({
        per_page: 50,
        channel: channelFilter || undefined,
        status: statusFilter || undefined,
      });
      setItems(res.items);
    } catch (err) {
      setItems([]);
      setError(err instanceof Error ? err.message : "خطا در دریافت تاریخچه اعلان‌ها");
    } finally {
      setLoading(false);
    }
  }, [channelFilter, statusFilter]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <ProfileShell
      title="تاریخچه اعلان‌ها"
      onRefresh={loadHistory}
      isLoading={loading}
    >
      <div className="mx-auto max-w-3xl space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 border-b px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                گزارش اعلان‌ها ({items.length})
              </CardTitle>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="rounded-lg border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
              >
                <option value="">همه کانال‌ها</option>
                <option value="sms">پیامک</option>
                <option value="email">ایمیل</option>
                <option value="push">پوش</option>
                <option value="in_app">درون‌برنامه‌ای</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
              >
                <option value="">همه وضعیت‌ها</option>
                <option value="sent">ارسال شده</option>
                <option value="pending">در صف ارسال</option>
                <option value="failed">ناموفق</option>
              </select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : items.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                اعلانی یافت نشد.
              </p>
            ) : (
              <div className="divide-y">
                {items.map((item) => {
                  const { label: chLabel, Icon: ChIcon } = getChannelLabel(item.channel);
                  const badge = getStatusBadge(item.status);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <ChIcon className="h-4 w-4" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium">
                              {item.event_title || item.event_key}
                            </p>
                            <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {chLabel}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          {item.error_message && (
                            <p className="text-xs text-rose-600">{item.error_message}</p>
                          )}
                          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatDateFa(item.created_at)}
                            </span>
                            {typeof item.retry_count === "number" && item.retry_count > 0 && (
                              <span>تلاش مجدد: {item.retry_count}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
