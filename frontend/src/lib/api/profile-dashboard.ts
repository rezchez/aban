import { clearAuthSession, getAuthToken } from "@/lib/auth";
import { authApi } from "@/lib/api/auth";
import type {
  DashboardLayoutItem,
  DashboardLayoutProfile,
  ProfileAnnouncementItem,
  ProfileBusinessItem,
  ProfileDashboardData,
  ProfileSupportTicketItem,
} from "@/types/profile-dashboard";

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

async function profileRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `ApiKey ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") {
      clearAuthSession();
      if (!window.location.pathname.startsWith("/login")) {
        window.location.replace("/login");
      }
      throw new Error("نشست کاربری منقضی شده است. لطفاً دوباره وارد شوید.");
    }
    if (res.status === 403) {
      throw new Error("شما مجوز دسترسی به این بخش را ندارید.");
    }
    throw new Error(`خطا در دریافت اطلاعات (${res.status})`);
  }

  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (json && json.success === false) {
    throw new Error(json.message || "خطا در دریافت اطلاعات");
  }
  return (json?.data ?? (json as unknown)) as T;
}

const DEFAULT_ITEMS: DashboardLayoutItem[] = [
  { key: "profile_recent_businesses", order: 1, colSpan: 4, rowSpan: 2, hidden: false },
  { key: "profile_announcements", order: 2, colSpan: 4, rowSpan: 2, hidden: false },
  { key: "profile_support_tickets", order: 3, colSpan: 4, rowSpan: 2, hidden: false },
];

function hasUsableItems(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const record = raw as Record<string, unknown>;
  if ("error" in record) return false;
  return Array.isArray(record.items);
}

export const profileDashboardApi = {
  async getLayoutProfile(breakpoint = "lg"): Promise<DashboardLayoutProfile> {
    try {
      const data = await profileRequest<DashboardLayoutProfile>(
        `/api/v1/profile/dashboard/layout?breakpoint=${encodeURIComponent(breakpoint)}`
      );
      if (data && Array.isArray(data.items) && data.items.length > 0) {
        return data;
      }
    } catch {
      // fallback below
    }
    return {
      breakpoint,
      columns: 12,
      items: DEFAULT_ITEMS,
      version: 1,
      updatedAt: "",
    };
  },

  async putLayoutProfile(
    breakpoint: string,
    items: DashboardLayoutItem[]
  ): Promise<DashboardLayoutProfile> {
    try {
      return await profileRequest<DashboardLayoutProfile>(
        "/api/v1/profile/dashboard/layout",
        {
          method: "PUT",
          body: JSON.stringify({ breakpoint, items }),
        }
      );
    } catch {
      return {
        breakpoint,
        columns: 12,
        items,
        version: 1,
        updatedAt: "",
      };
    }
  },

  async getWidgetsBatchData(
    widgetKeys: string[],
    filters: Record<string, unknown> = {}
  ): Promise<ProfileDashboardData> {
    try {
      const data = await profileRequest<ProfileDashboardData>(
        "/api/v1/profile/dashboard/data",
        {
          method: "POST",
          body: JSON.stringify({ widget_keys: widgetKeys, filters }),
        }
      );
      return data ?? {};
    } catch {
      return {};
    }
  },

  async hydrateSpecialWidgets(
    currentData: ProfileDashboardData,
    keys: string[],
    onlyUnread = false
  ): Promise<ProfileDashboardData> {
    const out: ProfileDashboardData = { ...currentData };

    const needBusinesses =
      keys.includes("profile_recent_businesses") &&
      !hasUsableItems(out.profile_recent_businesses);
    const needAnnouncements =
      keys.includes("profile_announcements") &&
      !hasUsableItems(out.profile_announcements);
    const needTickets =
      keys.includes("profile_support_tickets") &&
      !hasUsableItems(out.profile_support_tickets);

    const tasks: Promise<void>[] = [];

    if (needBusinesses) {
      tasks.push(
        authApi
          .getUserBusinesses()
          .then((list) => {
            const items: ProfileBusinessItem[] = list.map((b) => ({
              id: b.id,
              name: b.name,
              role: b.role,
              business_type: b.business_type,
              business_field: b.business_field,
            }));
            out.profile_recent_businesses = { items };
          })
          .catch(() => {
            out.profile_recent_businesses = { items: [] };
          })
      );
    }

    if (needAnnouncements) {
      tasks.push(
        profileRequest<{ items?: ProfileAnnouncementItem[] }>(
          `/api/v1/announcements?page=1&limit=5&only_unread=${onlyUnread ? "true" : "false"}`
        )
          .then((res) => {
            out.profile_announcements = { items: res?.items ?? [] };
          })
          .catch(() => {
            out.profile_announcements = { items: [] };
          })
      );
    }

    if (needTickets) {
      tasks.push(
        profileRequest<{ items?: ProfileSupportTicketItem[] }>(
          "/api/v1/support/search",
          {
            method: "POST",
            body: JSON.stringify({
              skip: 0,
              take: 5,
              sort_by: "last_message_at",
              sort_desc: true,
            }),
          }
        )
          .then((res) => {
            out.profile_support_tickets = { items: res?.items ?? [] };
          })
          .catch(() => {
            out.profile_support_tickets = { items: [] };
          })
      );
    }

    await Promise.all(tasks);
    return out;
  },

  async markAnnouncementRead(id: number): Promise<void> {
    await profileRequest(`/api/v1/announcements/${id}/mark-read`, {
      method: "POST",
    });
  },
};
