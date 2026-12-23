import { apiRequest } from "@/lib/api/client";

export interface MarketplaceCurrency {
  id: number;
  code: string;
  title?: string | null;
  symbol?: string | null;
}

export interface MarketplacePlan {
  id: number;
  period: string;
  price: number;
  currency_id: number;
  is_active?: boolean;
  currency?: MarketplaceCurrency | null;
}

export interface MarketplacePlugin {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  category?: string | null;
  icon_url?: string | null;
  trial_days?: number | null;
  trial_allowed?: boolean;
  plans: MarketplacePlan[];
}

export interface BusinessPluginLicense {
  license_id: number;
  plugin_id: number;
  plugin_code?: string | null;
  plugin_name?: string | null;
  plan_id: number;
  plan_period?: string | null;
  plan_price?: number | null;
  status: string;
  is_active: boolean;
  is_expired?: boolean;
  is_trial?: boolean;
  trial_started_at?: string | null;
  trial_remaining_days?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  auto_renew?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface MarketplacePurchasePayload {
  plugin_id: number;
  plan_id: number;
  quantity?: number;
}

export interface MarketplacePurchaseResult {
  order_id: number;
  invoice_id: number;
  wallet_transaction_id?: number;
  status: string;
  required_amount?: number;
  available_amount?: number;
  shortfall?: number;
  license?: {
    plugin_id: number;
    plan_id: number;
    starts_at?: string | null;
    ends_at?: string | null;
    status: string;
  };
}

export interface MarketplaceOrder {
  id: number;
  plugin_id: number;
  plan_id: number;
  quantity: number;
  unit_price: number;
  total_price: number;
  currency_id: number;
  currency?: MarketplaceCurrency | null;
  status: string;
  invoice_id?: number | null;
  wallet_transaction_id?: number | null;
  created_at?: string | null;
}

export interface MarketplaceInvoice {
  id: number;
  code: string;
  total: number;
  currency_id: number;
  currency?: MarketplaceCurrency | null;
  status: string;
  issued_at?: string | null;
  paid_at?: string | null;
  order_id?: number | null;
}

export interface MarketplaceListResponse<T> {
  items: T[];
  total: number;
  limit: number;
  page: number;
}

export interface WalletOverview {
  business_id?: number;
  available_balance: number;
  pending_balance?: number;
  status?: string;
  base_currency_code?: string | null;
  base_currency_id?: number | null;
  base_currency_title?: string | null;
  base_currency_symbol?: string | null;
}

export const marketplaceApi = {
  listPlugins() {
    return apiRequest<MarketplacePlugin[]>(
      "/api/v1/marketplace/plugins",
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => (Array.isArray(d) ? d : []));
  },

  listBusinessPlugins(businessId: number) {
    return apiRequest<BusinessPluginLicense[]>(
      `/api/v1/marketplace/business/${businessId}/plugins`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => (Array.isArray(d) ? d : []));
  },

  getBusinessPluginStatus(businessId: number, pluginId: number) {
    return apiRequest<BusinessPluginLicense | null>(
      `/api/v1/marketplace/business/${businessId}/plugins/${pluginId}/status`,
      { method: "GET" }
    );
  },

  startTrial(businessId: number, pluginId: number) {
    return apiRequest<BusinessPluginLicense>(
      `/api/v1/marketplace/business/${businessId}/plugins/${pluginId}/start-trial`,
      { invalidatePrefixes: [`/api/v1/marketplace/business/${businessId}`], method: "POST" }
    );
  },

  purchase(businessId: number, payload: MarketplacePurchasePayload) {
    return apiRequest<MarketplacePurchaseResult>(
      `/api/v1/marketplace/business/${businessId}/purchase`,
      { invalidatePrefixes: [`/api/v1/marketplace/business/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },

  listOrders(businessId: number, params: { limit?: number; skip?: number } = {}) {
    const qs = new URLSearchParams();
    qs.set("limit", String(params.limit ?? 20));
    qs.set("skip", String(params.skip ?? 0));
    return apiRequest<MarketplaceListResponse<MarketplaceOrder>>(
      `/api/v1/marketplace/business/${businessId}/orders?${qs.toString()}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  listInvoices(businessId: number, params: { limit?: number; skip?: number } = {}) {
    const qs = new URLSearchParams();
    qs.set("limit", String(params.limit ?? 20));
    qs.set("skip", String(params.skip ?? 0));
    return apiRequest<MarketplaceListResponse<MarketplaceInvoice>>(
      `/api/v1/marketplace/business/${businessId}/invoices?${qs.toString()}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getWalletOverview(businessId: number) {
    return apiRequest<WalletOverview>(
      `/api/v1/businesses/${businessId}/wallet`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },
};
