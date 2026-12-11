"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Bell,
  Headphones,
  ArrowLeft,
  Plus,
  CheckCheck,
  Loader2,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { profileDashboardApi } from "@/lib/api/profile-dashboard";
import { getAuthToken, setSelectedBusiness } from "@/lib/auth";
import type {
  DashboardLayoutItem,
  ProfileAnnouncementItem,
  ProfileBusinessItem,
  ProfileDashboardData,
  ProfileSupportTicketItem,
} from "@/types/profile-dashboard";

const WIDGET_TITLES: Record<string, string> = {
  profile_recent_businesses: "کسب‌وکارهای شما",
  profile_announcements: "اعلان‌ها",
  profile_support_tickets: "تیکت‌های پشتیبانی",
};

function getTicketStatusLabel(status?: string) {
  switch ((status || "").toLowerCase()) {
    case "open":
      return { text: "باز", cls: "bg-emerald-500/10 text-emerald-600" };
    case "pending":
    case "waiting_for_support":
      return { text: "در انتظار پاسخ", cls: "bg-amber-500/10 text-amber-600" };
    case "answered":
    case "waiting_for_user":
      return { text: "پاسخ داده شده", cls: "bg-sky-500/10 text-sky-600" };
    case "closed":
      return { text: "بسته شده", cls: "bg-muted text-muted-foreground" };
    default:
      return { text: status || "نامشخص", cls: "bg-muted text-muted-foreground" };
  }
}

export default function ProfileDashboardPage() {
  const router = useRouter();
  const [layoutItems, setLayoutItems] = useState<DashboardLayoutItem[]>([]);
  const [data, setData] = useState<ProfileDashboardData>({});
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [annOnlyUnread, setAnnOnlyUnread] = useState(false);
  const [annBusyIds, setAnnBusyIds] = useState<Set<number>>(new Set());

  const loadAll = useCallback(
    async (onlyUnread = annOnlyUnread) => {
      setLoading(true);
      try {
        const layout = await profileDashboardApi.getLayoutProfile("lg");
        const sorted = [...layout.items].sort((a, b) => a.order - b.order);
        setLayoutItems(sorted);

        const visibleKeys = sorted.filter((i) => !i.hidden).map((i) => i.key);
        const batch = await profileDashboardApi.getWidgetsBatchData(visibleKeys);
        const hydrated = await profileDashboardApi.hydrateSpecialWidgets(
          batch,
          visibleKeys,
          onlyUnread
        );
        setData(hydrated);
      } finally {
        setLoading(false);
      }
    },
    [annOnlyUnread]
  );

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    loadAll();
  }, [router, loadAll]);

  async function handleToggleUnread() {
    const next = !annOnlyUnread;
    setAnnOnlyUnread(next);
    const hydrated = await profileDashboardApi.hydrateSpecialWidgets(
      { ...data, profile_announcements: undefined },
      ["profile_announcements"],
      next
    );
    setData((prev) => ({
      ...prev,
      profile_announcements: hydrated.profile_announcements,
    }));
  }

  async function handleMarkRead(id: number) {
    setAnnBusyIds((prev) => new Set(prev).add(id));
    try {
      await profileDashboardApi.markAnnouncementRead(id);
      setData((prev) => {
        const items = prev.profile_announcements?.items ?? [];
        return {
          ...prev,
          profile_announcements: {
            items: items.map((a) => (a.id === id ? { ...a, is_read: true } : a)),
          },
        };
      });
    } catch {
      // ignore
    } finally {
      setAnnBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function handleMoveWidget(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= layoutItems.length) return;
    const next = [...layoutItems];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    const reordered = next.map((item, idx) => ({ ...item, order: idx + 1 }));
    setLayoutItems(reordered);
    await profileDashboardApi.putLayoutProfile("lg", reordered);
  }

  async function handleToggleHidden(key: string) {
    const next = layoutItems.map((item) =>
      item.key === key ? { ...item, hidden: !item.hidden } : item
    );
    setLayoutItems(next);
    await profileDashboardApi.putLayoutProfile("lg", next);
  }

  function handleSelectBusiness(b: ProfileBusinessItem) {
    setSelectedBusiness(b.id, b.name);
    router.push("/");
  }

  const businesses = data.profile_recent_businesses?.items ?? [];
  const announcements = data.profile_announcements?.items ?? [];
  const tickets = data.profile_support_tickets?.items ?? [];

  const visibleItems = editMode
    ? layoutItems
    : layoutItems.filter((item) => !item.hidden);

  return (
    <ProfileShell
      title="داشبورد پروفایل"
      onRefresh={() => loadAll()}
      isLoading={loading}
      headerActions={
        <button
          type="button"
          onClick={() => setEditMode((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
            editMode
              ? "border-primary bg-primary text-primary-foreground"
              : "bg-background hover:bg-muted"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {editMode ? "پایان ویرایش" : "چیدمان"}
          </span>
        </button>
      }
    >
      {loading && layoutItems.length === 0 ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {visibleItems.map((item, idx) => {
            const title = WIDGET_TITLES[item.key] || item.key;

            return (
              <Card
                key={item.key}
                className={item.hidden ? "opacity-55 border-dashed" : ""}
              >
                <CardHeader className="flex flex-row items-center justify-between border-b bg-muted/30 px-4 py-3">
                  <div className="flex items-center gap-2">
                    {item.key === "profile_recent_businesses" && (
                      <Building2 className="h-4 w-4 text-primary" />
                    )}
                    {item.key === "profile_announcements" && (
                      <Bell className="h-4 w-4 text-primary" />
                    )}
                    {item.key === "profile_support_tickets" && (
                      <Headphones className="h-4 w-4 text-primary" />
                    )}
                    <CardTitle className="text-sm font-semibold">{title}</CardTitle>
                  </div>

                  {editMode ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveWidget(idx, -1)}
                        disabled={idx === 0}
                        className="rounded-lg p-1 hover:bg-muted disabled:opacity-30"
                        title="جابه‌جایی به بالا"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveWidget(idx, 1)}
                        disabled={idx === layoutItems.length - 1}
                        className="rounded-lg p-1 hover:bg-muted disabled:opacity-30"
                        title="جابه‌جایی به پایین"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleHidden(item.key)}
                        className="rounded-lg p-1 hover:bg-muted"
                        title={item.hidden ? "نمایش" : "مخفی کردن"}
                      >
                        {item.hidden ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  ) : item.key === "profile_announcements" ? (
                    <button
                      type="button"
                      onClick={handleToggleUnread}
                      className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                        annOnlyUnread
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {annOnlyUnread ? "فقط خوانده‌نشده" : "همه اعلان‌ها"}
                    </button>
                  ) : null}
                </CardHeader>

                <CardContent className="p-4">
                  {item.key === "profile_recent_businesses" && (
                    <BusinessesWidget
                      items={businesses}
                      onSelect={handleSelectBusiness}
                      onCreateNew={() => router.push("/businesses")}
                    />
                  )}
                  {item.key === "profile_announcements" && (
                    <AnnouncementsWidget
                      items={announcements}
                      busyIds={annBusyIds}
                      onMarkRead={handleMarkRead}
                    />
                  )}
                  {item.key === "profile_support_tickets" && (
                    <SupportTicketsWidget items={tickets} />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </ProfileShell>
  );
}

function BusinessesWidget({
  items,
  onSelect,
  onCreateNew,
}: {
  items: ProfileBusinessItem[];
  onSelect: (b: ProfileBusinessItem) => void;
  onCreateNew: () => void;
}) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center py-6 text-center">
        <Building2 className="mb-2 h-9 w-9 text-primary/70" />
        <p className="text-sm font-medium">هنوز کسب‌وکاری ندارید</p>
        <p className="mt-1 text-xs text-muted-foreground">
          برای شروع حسابداری، اولین کسب‌وکار خود را ایجاد کنید.
        </p>
        <button
          type="button"
          onClick={onCreateNew}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" />
          ایجاد کسب‌وکار جدید
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {items.slice(0, 5).map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => onSelect(b)}
          className="flex w-full items-center justify-between rounded-xl border p-3 text-right transition-colors hover:border-primary/50 hover:bg-muted/40"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{b.name}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {b.role || (b.is_owner ? "مالک" : "عضو")}
            </p>
          </div>
          <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      ))}
    </div>
  );
}

function AnnouncementsWidget({
  items,
  busyIds,
  onMarkRead,
}: {
  items: ProfileAnnouncementItem[];
  busyIds: Set<number>;
  onMarkRead: (id: number) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-muted-foreground">
        اعلانی برای نمایش وجود ندارد.
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {items.map((ann) => (
        <div
          key={ann.id}
          className={`rounded-xl border p-3 ${
            ann.is_read ? "bg-background" : "border-primary/30 bg-primary/5"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold">{ann.title}</p>
            {!ann.is_read && (
              <button
                type="button"
                disabled={busyIds.has(ann.id)}
                onClick={() => onMarkRead(ann.id)}
                className="shrink-0 rounded-lg p-1 text-primary hover:bg-primary/10 disabled:opacity-40"
                title="علامت‌گذاری به عنوان خوانده‌شده"
              >
                <CheckCheck className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {(ann.summary || ann.body) && (
            <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
              {ann.summary || ann.body}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function SupportTicketsWidget({
  items,
}: {
  items: ProfileSupportTicketItem[];
}) {
  if (items.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-muted-foreground">
        تیکت پشتیبانی ثبت نشده است.
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {items.map((ticket) => {
        const badge = getTicketStatusLabel(ticket.status);
        return (
          <div
            key={ticket.id}
            className="flex items-center justify-between gap-2 rounded-xl border p-3"
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{ticket.subject}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                تیکت #{ticket.id}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}
            >
              {badge.text}
            </span>
          </div>
        );
      })}
    </div>
  );
}
