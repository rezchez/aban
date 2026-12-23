import { apiRequest } from "@/lib/api/client";

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    sp.set(key, String(value));
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}

/* -------------------------------------------------------------------------- */
/*                                    Chat                                    */
/* -------------------------------------------------------------------------- */

export interface AiChatSession {
  id: number;
  user_id: number;
  title: string;
  business_id: number;
  execution_mode?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AiChatMessage {
  id: number;
  session_id: number;
  role: "user" | "assistant" | "system" | "tool" | string;
  content: string;
  function_calls?: unknown;
  function_results?: unknown;
  tokens_used?: number | null;
  created_at?: string | null;
}

export interface AiChatSuggestion {
  label: string;
  prompt: string;
  icon?: string | null;
}

export interface AiChatUsage {
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost?: number;
  payment_method?: string | null;
}

export interface AiSendMessagePayload {
  content: string;
  model?: string | null;
  mode?: string | null;
  execution_mode?: string | null;
  approve_writes?: boolean;
}

export interface AiSendMessageResult {
  message: AiChatMessage;
  usage?: AiChatUsage;
}

export interface AiAvailability {
  can_use: boolean;
  reason?: string | null;
  details?: Record<string, unknown>;
}

export interface AiModelInfo {
  id: number;
  code: string;
  display_name: string;
  description?: string | null;
  provider?: string | null;
  tier?: string | null;
  is_default?: boolean;
  pricing_hint?: string | null;
}

export interface AiModelsResponse {
  models: AiModelInfo[];
  preferred_model_code?: string | null;
  plan_default_model?: string | null;
}

/* -------------------------------------------------------------------------- */
/*                               Subscription                                 */
/* -------------------------------------------------------------------------- */

export interface AiPlan {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  plan_type: string;
  pricing_config?: Record<string, unknown>;
  usage_limits?: Record<string, unknown>;
  features?: Record<string, unknown>;
  tokens_limit?: number | null;
  monthly_tokens_limit?: number | null;
  default_model?: string | null;
  allowed_models?: string[] | null;
  is_active?: boolean;
  auto_renew?: boolean;
}

export interface AiSubscription {
  id: number;
  user_id: number;
  business_id?: number | null;
  plan_id: number;
  preferred_model_code?: string | null;
  plan?: AiPlan | null;
  subscription_type?: string | null;
  tokens_used: number;
  tokens_limit?: number | null;
  period_start?: string | null;
  period_end?: string | null;
  expires_at?: string | null;
  is_active: boolean;
  auto_renew?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AiPlansResponse {
  plans: AiPlan[];
  current_plan_id?: number | null;
}

export interface AiSubscriptionUsageStats {
  total_input_tokens: number;
  total_output_tokens: number;
  total_tokens: number;
  total_cost: number;
  total_requests: number;
}

export interface AiSubscribeResult {
  subscription: AiSubscription;
  invoice?: {
    id: number;
    code?: string | null;
    total: number;
    status: string;
    document_id?: number | null;
    wallet_transaction_id?: number | null;
  };
  payment?: Record<string, unknown>;
}

export interface AiSubscribePayload {
  plan_id: number;
  period?: "monthly" | "yearly" | string;
}

/* -------------------------------------------------------------------------- */
/*                                   Usage                                    */
/* -------------------------------------------------------------------------- */

export interface AiUsageTotal {
  total_tokens: number;
  input_tokens: number;
  output_tokens: number;
  total_cost: number;
  total_requests: number;
}

export interface AiUsageDailyPoint {
  date: string | null;
  tokens: number;
  cost: number;
  requests: number;
}

export interface AiUsageByModel {
  model: string;
  tokens: number;
  cost: number;
  requests: number;
}

export interface AiUsageStats {
  period: { start_date?: string | null; end_date?: string | null };
  total: AiUsageTotal;
  daily: AiUsageDailyPoint[];
  by_model: AiUsageByModel[];
}

export interface AiUsageLog {
  id: number;
  business_id?: number;
  provider?: string | null;
  model?: string | null;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost: number;
  payment_method?: string | null;
  wallet_transaction_id?: number | null;
  document_id?: number | null;
  created_at?: string | null;
}

export interface AiPagination {
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface AiTableResponse<T> {
  items: T[];
  pagination: AiPagination;
  summary: Record<string, number>;
  period?: { start_date?: string | null; end_date?: string | null };
  query_info?: Record<string, unknown>;
}

export interface AiDailyRow {
  date: string;
  tokens: number;
  cost: number;
  requests: number;
}

export interface AiTableQuery {
  business_id: number;
  start_date?: string;
  end_date?: string;
  skip?: number;
  take?: number;
  search?: string;
}

export interface AiInvoice {
  id: number;
  invoice_type?: string | null;
  amount: number;
  currency?: string | null;
  status: string;
  wallet_transaction_id?: number | null;
  document_id?: number | null;
  plan_id?: number | null;
  subscription_id?: number | null;
  created_at?: string | null;
  paid_at?: string | null;
}

/* -------------------------------------------------------------------------- */
/*                                   Skills                                   */
/* -------------------------------------------------------------------------- */

export interface AiSkillPackage {
  id: number;
  skill_slug: string;
  title: string;
  description?: string | null;
  source_type?: string | null;
  anthropic_skill_id?: string | null;
  allowed_tool_names?: string[];
  compatibility_report?: unknown;
  has_scripts?: boolean;
  visibility?: string | null;
  version_label?: string | null;
  tags?: string[];
  short_description?: string | null;
  install_count?: number;
  published_at?: string | null;
  price_amount?: number | null;
  currency_id?: number | null;
  is_official?: boolean;
  source_repo_url?: string | null;
  is_purchased?: boolean | null;
  skill_body?: string | null;
  bundle_files?: unknown;
}

export interface AiSkillReviewItem {
  user_id: number;
  rating: number;
  comment?: string | null;
  created_at?: string | null;
}

export interface AiSkillPackageDetail extends AiSkillPackage {
  reviews?: {
    average_rating: number;
    count: number;
    items: AiSkillReviewItem[];
  };
}

export interface AiSkillInstall {
  id: number;
  package_id: number;
  business_id: number;
  is_enabled: boolean;
  custom_title?: string | null;
  package?: AiSkillPackage | null;
}

export interface AiPublisherRevenue {
  publisher_share_percent: number;
  sales_count: number;
  gross_sales: number;
  publisher_earnings: number;
  platform_fees: number;
  published_packages_count: number;
  recent_sales: AiPublisherSale[];
  recent_sales_total: number;
  top_packages: {
    id: number;
    title: string;
    skill_slug: string;
    install_count: number;
    price_amount?: number | null;
  }[];
  skip?: number;
  take?: number;
}

export interface AiPublisherSale {
  purchase_id: number;
  package_id: number;
  skill_title: string;
  skill_slug: string;
  buyer_business_id: number;
  amount: number;
  publisher_amount?: number | null;
  platform_fee?: number | null;
  created_at?: string | null;
}

export interface AiCreatedPackage {
  id?: number;
  skill_slug: string;
  title: string;
  description?: string | null;
  visibility?: string | null;
  price_amount?: number | null;
  version_label?: string | null;
  tags?: string[];
}

export interface AiCreateSkillPayload {
  skill_slug: string;
  title: string;
  description: string;
  skill_body: string;
  allowed_tool_names?: string[] | null;
  tags?: string[] | null;
}

export interface AiPublishSkillPayload {
  short_description?: string | null;
  long_description?: string | null;
  tags?: string[] | null;
  version_label?: string | null;
  changelog?: string | null;
  price_amount?: number | null;
  currency_id?: number | null;
}

export interface AiMarketplaceQuery {
  skip?: number;
  take?: number;
  search?: string;
  source_type?: string;
  is_official?: boolean;
  business_id?: number;
}

export interface AiSkillListResponse {
  items: AiSkillPackage[];
  total: number;
  skip: number;
  take: number;
}

export interface AiInstallListResponse {
  items: AiSkillInstall[];
}

/* -------------------------------------------------------------------------- */
/*                                API namespace                               */
/* -------------------------------------------------------------------------- */

export const aiApi = {
  /* ------------------------------- Chat ------------------------------- */
  chat: {
    listSessions(businessId: number, params: { search?: string; limit?: number; skip?: number } = {}) {
      return apiRequest<AiChatSession[]>(
        `/api/v1/ai/chat/sessions${qs({ business_id: businessId, ...params })}`,
        { cacheTtlMs: 15000, method: "GET" }
      ).then((d) => (Array.isArray(d) ? d : []));
    },

    createSession(businessId: number, title?: string) {
      return apiRequest<AiChatSession>("/api/v1/ai/chat/sessions", { skipCacheInvalidation: true,
        method: "POST",
        body: JSON.stringify({ business_id: businessId, title: title || undefined }),
      });
    },

    deleteSession(sessionId: number) {
      return apiRequest<{ id: number }>(`/api/v1/ai/chat/sessions/${sessionId}`, { invalidatePrefixes: ["/api/v1/ai"],
        method: "DELETE",
      });
    },

    listMessages(sessionId: number, params: { limit?: number; skip?: number } = {}) {
      return apiRequest<AiChatMessage[]>(
        `/api/v1/ai/chat/sessions/${sessionId}/messages${qs(params)}`,
        { method: "GET" }
      ).then((d) => (Array.isArray(d) ? d : []));
    },

    sendMessage(sessionId: number, payload: AiSendMessagePayload) {
      return apiRequest<AiSendMessageResult>(
        `/api/v1/ai/chat/sessions/${sessionId}/messages`,
        { skipCacheInvalidation: true,
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
    },

    suggestions(businessId: number) {
      return apiRequest<AiChatSuggestion[]>(
        `/api/v1/ai/chat/suggestions${qs({ business_id: businessId })}`,
        { cacheTtlMs: 15000, method: "GET" }
      ).then((d) => (Array.isArray(d) ? d : []));
    },

    checkAvailability(businessId: number, estimatedTokens = 1000) {
      return apiRequest<AiAvailability>("/api/v1/ai/chat/check-availability", { skipCacheInvalidation: true,
        method: "POST",
        body: JSON.stringify({ business_id: businessId, estimated_tokens: estimatedTokens }),
      });
    },

    listModels(businessId: number) {
      return apiRequest<AiModelsResponse>(
        `/api/v1/ai/models${qs({ business_id: businessId })}`,
        { cacheTtlMs: 15000, method: "GET" }
      );
    },
  },

  /* ---------------------------- Subscription -------------------------- */
  subscription: {
    getCurrent(businessId: number) {
      return apiRequest<AiSubscription | null>(
        `/api/v1/ai/subscription/current${qs({ business_id: businessId })}`,
        { cacheTtlMs: 15000, method: "GET" }
      );
    },

    getPlans(businessId: number) {
      return apiRequest<AiPlansResponse>(
        `/api/v1/ai/subscription/plans${qs({ business_id: businessId })}`,
        { cacheTtlMs: 15000, method: "GET" }
      ).then((d) => ({
        plans: Array.isArray(d?.plans) ? d.plans : [],
        current_plan_id: d?.current_plan_id ?? null,
      }));
    },

    getUsageStats(businessId: number, params: { from_date?: string; to_date?: string } = {}) {
      return apiRequest<AiSubscriptionUsageStats>(
        `/api/v1/ai/subscription/usage${qs({ business_id: businessId, ...params })}`,
        { cacheTtlMs: 15000, method: "GET" }
      );
    },

    subscribe(businessId: number, payload: AiSubscribePayload) {
      return apiRequest<AiSubscribeResult>("/api/v1/ai/subscription/subscribe", { invalidatePrefixes: ["/api/v1/ai"],
        method: "POST",
        body: JSON.stringify({
          business_id: businessId,
          plan_id: payload.plan_id,
          period: payload.period || "monthly",
        }),
      });
    },

    upgrade(businessId: number, payload: AiSubscribePayload) {
      return apiRequest<AiSubscribeResult>("/api/v1/ai/subscription/upgrade", { invalidatePrefixes: ["/api/v1/ai"],
        method: "POST",
        body: JSON.stringify({
          business_id: businessId,
          plan_id: payload.plan_id,
          period: payload.period || "monthly",
        }),
      });
    },

    cancel(businessId: number) {
      return apiRequest<{ id: number } | null>(
        `/api/v1/ai/subscription/cancel${qs({ business_id: businessId })}`,
        { invalidatePrefixes: ["/api/v1/ai"], method: "POST" }
      );
    },

    setPreferredModel(businessId: number, modelCode: string) {
      return apiRequest<{ preferred_model_code: string; available_models: AiModelInfo[] }>(
        "/api/v1/ai/subscription/preferred-model",
        { invalidatePrefixes: ["/api/v1/ai"],
          method: "PUT",
          body: JSON.stringify({ business_id: businessId, model_code: modelCode }),
        }
      );
    },

    listModels(businessId: number) {
      return apiRequest<AiModelsResponse>(
        `/api/v1/ai/models${qs({ business_id: businessId })}`,
        { cacheTtlMs: 15000, method: "GET" }
      );
    },
  },

  /* -------------------------------- Usage ----------------------------- */
  usage: {
    getStats(businessId: number, params: { start_date?: string; end_date?: string } = {}) {
      return apiRequest<AiUsageStats>(
        `/api/v1/ai/usage/stats${qs({ business_id: businessId, ...params })}`,
        { cacheTtlMs: 10000, method: "GET" }
      );
    },

    getLogs(
      businessId: number,
      params: { limit?: number; skip?: number; start_date?: string; end_date?: string } = {}
    ) {
      return apiRequest<AiUsageLog[]>(
        `/api/v1/ai/usage/logs${qs({ business_id: businessId, ...params })}`,
        { cacheTtlMs: 15000, method: "GET" }
      ).then((d) => (Array.isArray(d) ? d : []));
    },

    getLogsTable(query: AiTableQuery) {
      return apiRequest<AiTableResponse<AiUsageLog>>("/api/v1/ai/usage/logs/table", { skipCacheInvalidation: true,
        method: "POST",
        body: JSON.stringify(query),
      });
    },

    getDailyTable(query: AiTableQuery) {
      return apiRequest<AiTableResponse<AiDailyRow>>("/api/v1/ai/usage/daily/table", { invalidatePrefixes: ["/api/v1/ai"],
        method: "POST",
        body: JSON.stringify(query),
      });
    },

    listInvoices(
      businessId: number,
      params: { invoice_type?: string; limit?: number; skip?: number } = {}
    ) {
      return apiRequest<AiInvoice[]>(
        `/api/v1/ai/usage/invoices${qs({ business_id: businessId, ...params })}`,
        { cacheTtlMs: 15000, method: "GET" }
      ).then((d) => (Array.isArray(d) ? d : []));
    },

    payInvoice(invoiceId: number, businessId: number) {
      return apiRequest<Record<string, unknown>>(
        `/api/v1/ai/usage/invoices/${invoiceId}/pay${qs({ business_id: businessId })}`,
        { invalidatePrefixes: ["/api/v1/ai"], method: "POST" }
      );
    },
  },

  /* ------------------------------- Skills ----------------------------- */
  skills: {
    listMarketplace(query: AiMarketplaceQuery = {}) {
      return apiRequest<AiSkillListResponse>(
        `/api/v1/ai/skills/marketplace/packages${qs({ ...query })}`,
        { cacheTtlMs: 15000, method: "GET" }
      ).then((d) => ({
        items: Array.isArray(d?.items) ? d.items : [],
        total: d?.total ?? 0,
        skip: d?.skip ?? query.skip ?? 0,
        take: d?.take ?? query.take ?? 20,
      }));
    },

    getMarketplacePackage(packageId: number) {
      return apiRequest<AiSkillPackageDetail>(
        `/api/v1/ai/skills/marketplace/packages/${packageId}`,
        { cacheTtlMs: 15000, method: "GET" }
      );
    },

    review(packageId: number, payload: { rating: number; comment?: string }) {
      return apiRequest<{ id: number; rating: number; comment?: string | null }>(
        `/api/v1/ai/skills/marketplace/packages/${packageId}/reviews`,
        { invalidatePrefixes: ["/api/v1/ai"], method: "POST", body: JSON.stringify(payload) }
      );
    },

    listInstalled(businessId: number, enabledOnly = false) {
      return apiRequest<AiInstallListResponse>(
        `/api/v1/businesses/${businessId}/ai/skills/installed${qs({ enabled_only: enabledOnly })}`,
        { cacheTtlMs: 15000, method: "GET" }
      ).then((d) => ({ items: Array.isArray(d?.items) ? d.items : [] }));
    },

    listOwned(businessId: number, params: { skip?: number; take?: number } = {}) {
      return apiRequest<AiSkillListResponse>(
        `/api/v1/businesses/${businessId}/ai/skills/owned${qs({ ...params })}`,
        { cacheTtlMs: 15000, method: "GET" }
      ).then((d) => ({
        items: Array.isArray(d?.items) ? d.items : [],
        total: d?.total ?? 0,
        skip: d?.skip ?? params.skip ?? 0,
        take: d?.take ?? params.take ?? 50,
      }));
    },

    getPublisherRevenue(businessId: number, params: { skip?: number; take?: number } = {}) {
      return apiRequest<AiPublisherRevenue>(
        `/api/v1/businesses/${businessId}/ai/skills/publisher/revenue${qs({ ...params })}`,
        { cacheTtlMs: 15000, method: "GET" }
      );
    },

    create(businessId: number, payload: AiCreateSkillPayload) {
      return apiRequest<AiSkillPackage>(`/api/v1/businesses/${businessId}/ai/skills`, { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
        method: "POST",
        body: JSON.stringify(payload),
      });
    },

    install(businessId: number, packageId: number) {
      return apiRequest<AiSkillInstall>(`/api/v1/businesses/${businessId}/ai/skills/install`, { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
        method: "POST",
        body: JSON.stringify({ package_id: packageId }),
      });
    },

    purchase(businessId: number, packageId: number) {
      return apiRequest<Record<string, unknown>>(
        `/api/v1/businesses/${businessId}/ai/skills/purchase`,
        { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify({ package_id: packageId }) }
      );
    },

    setEnabled(businessId: number, payload: { enable_ids?: number[]; disable_ids?: number[] }) {
      return apiRequest<{ updated: AiSkillInstall[] }>(
        `/api/v1/businesses/${businessId}/ai/skills/enabled`,
        { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
      );
    },

    publish(businessId: number, packageId: number, payload: AiPublishSkillPayload = {}) {
      return apiRequest<AiSkillPackage>(
        `/api/v1/businesses/${businessId}/ai/skills/${packageId}/publish`,
        { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
      );
    },

    importGit(businessId: number, payload: { git_url: string; title?: string }) {
      return apiRequest<AiSkillPackage>(
        `/api/v1/businesses/${businessId}/ai/skills/import-git`,
        { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
      );
    },

    importZip(businessId: number, file: File, title?: string) {
      const form = new FormData();
      form.append("file", file);
      return apiRequest<AiSkillPackage>(
        `/api/v1/businesses/${businessId}/ai/skills/import${qs({ title })}`,
        { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: form }
      );
    },

    getBusinessPackage(businessId: number, packageId: number) {
      return apiRequest<AiSkillPackage>(
        `/api/v1/businesses/${businessId}/ai/skills/packages/${packageId}`,
        { cacheTtlMs: 15000, method: "GET" }
      );
    },
  },
};
