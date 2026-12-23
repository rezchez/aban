import type {
  BusinessDashboardResponse,
  DashboardDefinitionsResponse,
  DashboardLayoutItem,
  DashboardLayoutProfile,
  FiscalYear,
} from "@/types/dashboard";
import { apiRequest } from "@/lib/api/client";

export interface BusinessInfoWithPermissions {
  business_info: {
    id: number;
    name: string;
    business_type?: string;
    business_field?: string;
    owner_id?: number;
  };
  user_permissions: Record<string, Record<string, boolean> | boolean>;
  is_owner: boolean;
  role?: string;
  has_access: boolean;
  currencies?: unknown[];
}

async function pollJobResult(
  jobId: string,
  maxAttempts = 40
): Promise<Record<string, unknown>> {
  const delays = [200, 350, 500, 750, 1000];
  for (let i = 0; i < maxAttempts; i++) {
    const delay = i < delays.length ? delays[i] : 1000;
    await new Promise((r) => setTimeout(r, delay));
    try {
      const res = await apiRequest<Record<string, unknown>>(
        `/api/v1/jobs/${jobId}`,
        { method: "GET" }
      );
      if (res && typeof res === "object") {
        const state = typeof res.state === "string" ? res.state.toLowerCase() : undefined;
        if (state === "finished" || state === "success" || state === "completed") {
          const result = (res.result as Record<string, unknown>) ?? res;
          if (
            result &&
            typeof result === "object" &&
            "data" in result &&
            result.data &&
            typeof result.data === "object"
          ) {
            return result.data as Record<string, unknown>;
          }
          return result;
        }
        if (state === "failed" || state === "failure") {
          return {};
        }
        if (!("state" in res) && !("id" in res)) {
          return res;
        }
      }
    } catch {
      // continue polling
    }
  }
  return {};
}

function normalizeLayoutItem(raw: Record<string, unknown>, index: number): DashboardLayoutItem {
  const widgetKey = String(raw.widget_key ?? raw.key ?? "");
  const colSpan = Number(raw.col_span ?? raw.colSpan ?? 1);
  const order = Number(raw.order ?? index);
  const visible =
    typeof raw.visible === "boolean"
      ? raw.visible
      : typeof raw.hidden === "boolean"
      ? !raw.hidden
      : true;
  return {
    widget_key: widgetKey,
    col_span: Number.isFinite(colSpan) && colSpan > 0 ? colSpan : 1,
    order: Number.isFinite(order) ? order : index,
    visible,
  };
}

function normalizeLayoutProfile(res: DashboardLayoutProfile): DashboardLayoutProfile {
  const rawItems = Array.isArray(res?.items) ? res.items : [];
  return {
    ...res,
    items: rawItems
      .map((item, idx) => normalizeLayoutItem(item as unknown as Record<string, unknown>, idx))
      .filter((item) => item.widget_key.length > 0 && item.widget_key !== "None"),
  };
}

export const dashboardApi = {
  getBusinessInfoWithPermissions(businessId: number) {
    return apiRequest<BusinessInfoWithPermissions>(
      `/api/v1/business/${businessId}/info-with-permissions`,
      { method: "POST", skipCacheInvalidation: true }
    );
  },

  getDashboard(businessId: number, fiscalYearId?: number | null) {
    return apiRequest<BusinessDashboardResponse>(
      `/api/v1/business/${businessId}/dashboard`,
      { method: "POST", fiscalYearId, skipCacheInvalidation: true }
    );
  },

  listFiscalYears(businessId: number) {
    return apiRequest<{ items: FiscalYear[] }>(
      `/api/v1/business/${businessId}/fiscal-years`,
      { method: "GET", cacheTtlMs: 30_000 }
    ).then((d) => d.items ?? []);
  },

  getCurrentFiscalYear(businessId: number) {
    return apiRequest<FiscalYear | null>(
      `/api/v1/business/${businessId}/fiscal-years/current`,
      { method: "GET" }
    ).catch(() => null);
  },

  getWidgetDefinitions(businessId: number) {
    return apiRequest<DashboardDefinitionsResponse>(
      `/api/v1/business/${businessId}/dashboard/widgets/definitions`,
      { method: "GET", cacheTtlMs: 60_000 }
    );
  },


  getLayoutProfile(businessId: number, breakpoint = "lg") {
    return apiRequest<DashboardLayoutProfile>(
      `/api/v1/business/${businessId}/dashboard/layout?breakpoint=${encodeURIComponent(
        breakpoint
      )}`,
      { method: "GET", cacheTtlMs: 30_000 }
    ).then(normalizeLayoutProfile);
  },

  putLayoutProfile(
    businessId: number,
    breakpoint: string,
    items: DashboardLayoutItem[]
  ) {
    const payloadItems = items.map((item, idx) => ({
      key: item.widget_key,
      order: item.order ?? idx,
      colSpan: item.col_span ?? 1,
      rowSpan: 1,
      hidden: item.visible === false,
    }));
    return apiRequest<DashboardLayoutProfile>(
      `/api/v1/business/${businessId}/dashboard/layout`,
      {
        method: "PUT",
        invalidatePrefixes: [`/api/v1/business/${businessId}/dashboard/layout`],
        body: JSON.stringify({ breakpoint, items: payloadItems }),
      }
    ).then(normalizeLayoutProfile);
  },

  getDefaultLayout(businessId: number, breakpoint = "lg") {
    return apiRequest<DashboardLayoutProfile>(
      `/api/v1/business/${businessId}/dashboard/layout/default?breakpoint=${encodeURIComponent(
        breakpoint
      )}`,
      { method: "GET", cacheTtlMs: 60_000 }
    ).then(normalizeLayoutProfile);
  },

  async getWidgetsData(
    businessId: number,
    widgetKeys: string[],
    filters: Record<string, unknown> = {},
    fiscalYearId?: number | null
  ): Promise<Record<string, unknown>> {
    if (widgetKeys.length === 0) return {};
    const res = await apiRequest<Record<string, unknown>>(
      `/api/v1/business/${businessId}/dashboard/data`,
      {
        method: "POST",
        body: JSON.stringify({ widget_keys: widgetKeys, filters }),
        fiscalYearId,
        skipCacheInvalidation: true,
      }
    );

    if (
      res &&
      typeof res === "object" &&
      typeof res.job_id === "string" &&
      res.status === "queued"
    ) {
      return pollJobResult(res.job_id);
    }

    if (res && typeof res === "object" && "data" in res && typeof res.data === "object") {
      return (res.data as Record<string, unknown>) ?? {};
    }
    return res ?? {};
  },

  getWidgetsBatchData(
    businessId: number,
    widgets: string[],
    fiscalYearId?: number | null
  ) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/business/${businessId}/dashboard/widgets/batch`,
      {
        method: "POST",
        body: JSON.stringify({ widgets }),
        fiscalYearId,
        skipCacheInvalidation: true,
      }
    );
  },

  getQuickLinkPresets(businessId: number) {
    return apiRequest<{ items: QuickLinkPresetOption[] }>(
      `/api/v1/business/${businessId}/dashboard/quick-links/presets`,
      { method: "GET" }
    ).then((d) => d.items ?? []);
  },

  getQuickLinks(businessId: number) {
    return apiRequest<{ items: QuickLinkStoredItem[] }>(
      `/api/v1/business/${businessId}/dashboard/quick-links`,
      { method: "GET" }
    );
  },

  putQuickLinks(businessId: number, items: QuickLinkStoredItem[]) {
    return apiRequest<{ items: QuickLinkStoredItem[] }>(
      `/api/v1/business/${businessId}/dashboard/quick-links`,
      {
        method: "PUT",
        invalidatePrefixes: [
          `/api/v1/business/${businessId}/dashboard/quick-links`,
          `/api/v1/business/${businessId}/dashboard/data`,
        ],
        body: JSON.stringify({ items }),
      }
    );
  },
};

export interface QuickLinkPresetOption {
  id: string;
  title: string;
  icon: string;
}

export interface QuickLinkStoredItem {
  id: string;
  kind: "preset" | "external";
  preset_id?: string;
  title_override?: string;
  url?: string;
  title?: string;
}

export interface QuickLinkResolvedItem {
  id: string;
  kind: "internal" | "external";
  title: string;
  icon: string;
  route_name?: string;
  url?: string;
}
