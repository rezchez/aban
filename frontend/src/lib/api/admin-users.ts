import { settingsRequest } from "@/lib/api/profile-settings";

export interface AdminUserItem {
  id: number;
  email?: string;
  mobile?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  is_active?: boolean;
  is_suspended?: boolean;
  is_superadmin?: boolean;
  is_general_manager?: boolean;
  app_permissions?: Record<string, boolean>;
  active?: boolean;
  suspended?: boolean;
  created_at?: string;
  last_login_at?: string;
  workgroups?: { id?: number; name?: string; slug?: string; icon?: string; color?: string }[];
}

export interface AdminUsersListResponse {
  items: AdminUserItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AuditLogItem {
  id?: number;
  category?: string;
  action?: string;
  actor_user_id?: number;
  target_user_id?: number;
  business_id?: number;
  details?: unknown;
  created_at?: string;
}

export interface RoleItem {
  id: number;
  name: string;
  slug?: string;
  description?: string;
  permissions?: string[];
  is_system?: boolean;
}

export const adminUsersApi = {
  async listUsers(params: {
    page?: number;
    limit?: number;
    q?: string;
    is_active?: boolean;
    role?: string;
    sort_by?: string;
    sort_desc?: boolean;
    created_from?: string;
    created_to?: string;
  }): Promise<AdminUsersListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.q?.trim()) query.set("q", params.q.trim());
    if (typeof params.is_active === "boolean") query.set("is_active", String(params.is_active));
    if (params.role?.trim()) query.set("role", params.role.trim());
    if (params.sort_by?.trim()) query.set("sort_by", params.sort_by.trim());
    if (typeof params.sort_desc === "boolean") query.set("sort_desc", String(params.sort_desc));
    if (params.created_from?.trim()) query.set("created_from", params.created_from.trim());
    if (params.created_to?.trim()) query.set("created_to", params.created_to.trim());

    const res = await settingsRequest<
      AdminUserItem[] | { items?: AdminUserItem[]; total?: number; page?: number; limit?: number }
    >(`/api/v1/admin/general-manager/users?${query.toString()}`, { cacheTtlMs: 30_000 });

    if (Array.isArray(res)) {
      return {
        items: res,
        total: res.length,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      };
    }
    return {
      items: res?.items ?? [],
      total: res?.total ?? res?.items?.length ?? 0,
      page: res?.page ?? params.page ?? 1,
      limit: res?.limit ?? params.limit ?? 20,
    };
  },

  getUserDetail(userId: number) {
    return settingsRequest<Record<string, unknown>>(
      `/api/v1/admin/general-manager/users/${userId}`
    , { cacheTtlMs: 30_000 });
  },

  createUser(payload: {
    full_name?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    mobile?: string;
    password: string;
    is_superadmin?: boolean;
  }) {
    return settingsRequest<AdminUserItem>("/api/v1/admin/general-manager/users", { invalidatePrefixes: ["/api/v1/admin"],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateUser(
    userId: number,
    payload: {
      full_name?: string;
      first_name?: string;
      last_name?: string;
      email?: string;
      mobile?: string;
      is_superadmin?: boolean;
      is_active?: boolean;
    }
  ) {
    return settingsRequest<AdminUserItem>(
      `/api/v1/admin/general-manager/users/${userId}`,
      { invalidatePrefixes: ["/api/v1/admin"],
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
  },

  changeUserId(
    userId: number,
    payload: { new_id: number; reason?: string; dry_run?: boolean }
  ) {
    return settingsRequest<{
      dry_run?: boolean;
      old_id: number;
      new_id: number;
      user_name?: string;
      total_dependent_records: number;
      affected_tables: { table: string; column: string; count: number }[];
      revoked_sessions?: number;
      warning?: string | null;
      message?: string;
    }>(`/api/v1/admin/general-manager/users/${userId}/change-id`, {
      invalidatePrefixes: ["/api/v1/admin"],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getOnlineCount(windowMinutes = 5): Promise<number | null> {
    try {
      const res = await settingsRequest<{ recently_active_count?: number }>(
        `/api/v1/users/stats/online?window_minutes=${windowMinutes}`
      , { cacheTtlMs: 30_000 });
      return typeof res?.recently_active_count === "number"
        ? res.recently_active_count
        : null;
    } catch {
      return null;
    }
  },

  suspendUser(userId: number, reason = "تعلیق توسط مدیر سیستم") {
    return settingsRequest(`/api/v1/admin/general-manager/users/${userId}/suspend`, { invalidatePrefixes: ["/api/v1/admin"],
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  activateUser(userId: number) {
    return settingsRequest(`/api/v1/admin/general-manager/users/${userId}/activate`, { invalidatePrefixes: ["/api/v1/admin"],
      method: "POST",
    });
  },

  setUserPassword(
    userId: number,
    newPassword: string,
    revokeExistingSessions = true
  ) {
    return settingsRequest(
      `/api/v1/admin/general-manager/users/${userId}/set-password`,
      { invalidatePrefixes: ["/api/v1/admin"],
        method: "POST",
        body: JSON.stringify({
          new_password: newPassword,
          revoke_existing_sessions: revokeExistingSessions,
        }),
      }
    );
  },

  impersonateUser(userId: number, durationHours = 24) {
    return settingsRequest<{ api_key?: string; token?: string; access_token?: string }>(
      `/api/v1/admin/general-manager/users/${userId}/impersonate`,
      { invalidatePrefixes: ["/api/v1/admin"],
        method: "POST",
        body: JSON.stringify({ duration_hours: durationHours }),
      }
    );
  },

  terminateSessions(userId: number) {
    return settingsRequest(
      `/api/v1/admin/general-manager/users/${userId}/terminate-sessions`,
      { invalidatePrefixes: ["/api/v1/admin"],
        method: "POST",
      }
    );
  },

  revokeUserSession(userId: number, keyId: number) {
    return settingsRequest(
      `/api/v1/admin/general-manager/users/${userId}/sessions/${keyId}/revoke`,
      {
        invalidatePrefixes: ["/api/v1/admin"],
        method: "POST",
      }
    );
  },

  deleteUser(userId: number, force = false) {
    return settingsRequest(
      `/api/v1/admin/general-manager/users/${userId}?force=${force ? "true" : "false"}`,
      { invalidatePrefixes: ["/api/v1/admin"],
        method: "DELETE",
      }
    );
  },

  getEffectiveAppPermissions(userId: number) {
    return settingsRequest<Record<string, unknown>>(
      `/api/v1/admin/general-manager/users/${userId}/effective-app-permissions`
    , { cacheTtlMs: 30_000 });
  },

  updatePermissions(
    userId: number,
    payload: {
      is_general_manager?: boolean;
      permissions?: Record<string, boolean>;
    }
  ) {
    return settingsRequest<Record<string, unknown>>(
      `/api/v1/admin/general-manager/users/${userId}/permissions`,
      { invalidatePrefixes: ["/api/v1/admin"],
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
  },

  async listWorkgroups(): Promise<Record<string, unknown>[]> {
    const res = await settingsRequest<
      Record<string, unknown>[] | { items?: Record<string, unknown>[] }
    >("/api/v1/admin/general-manager/workgroups?include_members=true", { cacheTtlMs: 30_000 });
    if (Array.isArray(res)) return res;
    return res?.items ?? [];
  },

  syncUserWorkgroups(userId: number, workgroupIds: number[]) {
    return settingsRequest(
      `/api/v1/admin/general-manager/users/${userId}/workgroups`,
      {
        invalidatePrefixes: ["/api/v1/admin"],
        method: "POST",
        body: JSON.stringify({
          business_id: null,
          assignments: workgroupIds.map((id) => ({ workgroup_id: id })),
        }),
      }
    );
  },

  createWorkgroup(payload: { name: string; slug: string; description?: string }) {
    return settingsRequest("/api/v1/admin/general-manager/workgroups", { invalidatePrefixes: ["/api/v1/admin"],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateWorkgroup(
    workgroupId: number,
    payload: {
      name?: string;
      description?: string;
      icon?: string;
      color?: string;
      is_active?: boolean;
    }
  ) {
    return settingsRequest(`/api/v1/admin/general-manager/workgroups/${workgroupId}`, {
      invalidatePrefixes: ["/api/v1/admin"],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteWorkgroup(workgroupId: number) {
    return settingsRequest(`/api/v1/admin/general-manager/workgroups/${workgroupId}`, { invalidatePrefixes: ["/api/v1/admin"],
      method: "DELETE",
    });
  },

  cloneWorkgroup(workgroupId: number) {
    return settingsRequest(
      `/api/v1/admin/general-manager/workgroups/${workgroupId}/clone`,
      { invalidatePrefixes: ["/api/v1/admin"], method: "POST" }
    );
  },

  async getWorkgroup(workgroupId: number): Promise<Record<string, unknown>> {
    return settingsRequest<Record<string, unknown>>(
      `/api/v1/admin/general-manager/workgroups/${workgroupId}`
    );
  },

  addWorkgroupMember(
    workgroupId: number,
    payload: { user_id: number; business_id?: number | null; notes?: string }
  ) {
    return settingsRequest(
      `/api/v1/admin/general-manager/workgroups/${workgroupId}/members`,
      {
        invalidatePrefixes: ["/api/v1/admin"],
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  removeWorkgroupMember(membershipId: number) {
    return settingsRequest(
      `/api/v1/admin/general-manager/workgroups/members/${membershipId}`,
      {
        invalidatePrefixes: ["/api/v1/admin"],
        method: "DELETE",
      }
    );
  },

  async listRoles(): Promise<RoleItem[]> {
    const res = await settingsRequest<RoleItem[] | { items?: RoleItem[] }>(
      "/api/v1/admin/general-manager/roles"
    , { cacheTtlMs: 30_000 });
    if (Array.isArray(res)) return res;
    return res?.items ?? [];
  },

  resetDefaultRoles() {
    return settingsRequest("/api/v1/admin/general-manager/roles/reset-defaults", { invalidatePrefixes: ["/api/v1/admin"],
      method: "POST",
    });
  },

  async listAuditLogs(params: {
    category?: string;
    action?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: AuditLogItem[]; total: number }> {
    const query = new URLSearchParams();
    if (params.category?.trim()) query.set("category", params.category.trim());
    if (params.action?.trim()) query.set("action", params.action.trim());
    query.set("page", String(params.page ?? 1));
    query.set("limit", String(params.limit ?? 50));

    const res = await settingsRequest<{ items?: AuditLogItem[]; total?: number }>(
      `/api/v1/admin/general-manager/audit-logs?${query.toString()}`
    , { cacheTtlMs: 30_000 });
    return {
      items: res?.items ?? [],
      total: res?.total ?? res?.items?.length ?? 0,
    };
  },
};
