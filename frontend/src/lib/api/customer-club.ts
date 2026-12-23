import { apiRequest } from "@/lib/api/client";

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export interface CustomerClubSettings {
  id?: number;
  business_id?: number;
  enabled: boolean;
  earn_mode: "percent_basis" | "points_per_currency";
  amount_basis: "net" | "total_with_tax";
  percent_of_basis: number | null;
  step_currency_amount: number | null;
  points_per_step: number | null;
  rounding_mode: "floor" | "ceil" | "round";
  max_points_per_invoice: number | null;
  min_basis_amount: number;
  require_customer_person_type: boolean;
  currency_value_per_point: number | null;
  max_redeem_points_per_invoice: number | null;
  points_expire_after_days: number | null;
  loyalty_rfm_integration_mode: string;
  rfm_analytics_enabled: boolean;
  clv_analytics_enabled: boolean;
  rfm_analysis_window_months: number;
  rfm_monetary_basis: "net" | "total_with_tax";
  rfm_scoring_method: "quintiles" | "weighted";
  rfm_weight_recency?: number | null;
  rfm_weight_frequency?: number | null;
  rfm_weight_monetary?: number | null;
  clv_formula?: string;
  clv_avg_lifespan_years?: number | null;
  rfm_segment_labels_json?: Record<string, string> | null;
}

export interface CustomerClubTier {
  id?: number;
  sort_order: number;
  name: string;
  min_balance_points: number;
  min_rfm_normalized: number | null;
  earn_multiplier: number;
}

export interface CustomerClubBalance {
  person_id: number;
  balance_points: number;
  loyalty_rfm_integration_mode: string;
  rfm_normalized_score?: number;
}

export interface CustomerClubLedgerItem {
  id: number;
  person_id: number;
  delta_points: number;
  balance_after: number;
  transaction_type: string;
  reference_document_id?: number | null;
  description?: string | null;
  created_by_user_id?: number | null;
  created_at?: string | null;
}

export interface RfmSummary {
  total_persons: number;
  computed_at: string | null;
  window: { start: string; end: string; months: number };
  segments: { label: string; count: number }[];
  rfm_enabled: boolean;
  clv_enabled: boolean;
  loyalty_rfm_integration_mode: string;
}

export interface RfmPerson {
  person_id: number;
  person_name?: string | null;
  person_code?: string | number | null;
  company_name?: string | null;
  recency_days: number;
  frequency_count: number;
  monetary_total: number;
  r_score?: number | null;
  f_score?: number | null;
  m_score?: number | null;
  rfm_cell?: string | null;
  segment_label?: string | null;
  composite_score?: number | null;
  rfm_normalized_score?: number | null;
  clv_estimate?: number | null;
  loyalty_balance_points?: number | null;
  computed_at?: string | null;
}

export type RfmSortField =
  | "monetary_total"
  | "recency_days"
  | "frequency_count"
  | "clv_estimate"
  | "segment_label"
  | "composite_score";

export interface RfmRecalculateResult {
  persons_computed: number;
  window_start: string;
  window_end: string;
  computed_at: string;
}

/* ------------------------------------------------------------------ */
/* API                                                                */
/* ------------------------------------------------------------------ */

function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

const base = (businessId: number) => `/api/v1/customer-club/business/${businessId}`;

export const customerClubApi = {
  getSettings(businessId: number) {
    return apiRequest<CustomerClubSettings>(`${base(businessId)}/settings`, { cacheTtlMs: 15_000 });
  },
  updateSettings(businessId: number, payload: Partial<CustomerClubSettings>) {
    return apiRequest<CustomerClubSettings>(`${base(businessId)}/settings`, { invalidatePrefixes: [`/api/v1/customer-club/business/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  getBalance(businessId: number, personId: number) {
    return apiRequest<CustomerClubBalance>(
      `${base(businessId)}/persons/${personId}/balance`
    , { cacheTtlMs: 15_000 });
  },

  listLedger(
    businessId: number,
    params: { person_id?: number; limit?: number; skip?: number } = {}
  ) {
    return apiRequest<{ items: CustomerClubLedgerItem[]; total: number }>(
      `${base(businessId)}/ledger${qs(params)}`
    , { cacheTtlMs: 15_000 });
  },

  adjustPoints(
    businessId: number,
    payload: { person_id: number; delta_points: number; description: string }
  ) {
    return apiRequest<CustomerClubBalance>(`${base(businessId)}/adjustments`, { invalidatePrefixes: [`/api/v1/customer-club/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  listTiers(businessId: number) {
    return apiRequest<{ items: CustomerClubTier[] }>(`${base(businessId)}/tiers`, { cacheTtlMs: 15_000 }).then(
      (r) => r.items ?? []
    );
  },
  replaceTiers(businessId: number, tiers: CustomerClubTier[]) {
    return apiRequest<{ items: CustomerClubTier[] }>(`${base(businessId)}/tiers`, { invalidatePrefixes: [`/api/v1/customer-club/business/${businessId}`],
      method: "PUT",
      body: JSON.stringify({ tiers }),
    }).then((r) => r.items ?? []);
  },

  getRfmSummary(businessId: number) {
    return apiRequest<RfmSummary>(`${base(businessId)}/analytics/rfm/summary`, { cacheTtlMs: 15_000 });
  },
  listRfmPersons(
    businessId: number,
    params: {
      skip?: number;
      limit?: number;
      segment_label?: string;
      q?: string;
      sort?: RfmSortField;
      sort_dir?: "asc" | "desc";
    } = {}
  ) {
    return apiRequest<{ items: RfmPerson[]; total: number }>(
      `${base(businessId)}/analytics/rfm/persons${qs(params)}`
    , { cacheTtlMs: 15_000 });
  },
  recalculateRfm(businessId: number) {
    return apiRequest<RfmRecalculateResult>(
      `${base(businessId)}/analytics/rfm/recalculate`,
      { invalidatePrefixes: [`/api/v1/customer-club/business/${businessId}`], method: "POST" }
    );
  },
  listRfmPersonIds(
    businessId: number,
    params: { segment_label?: string; q?: string; limit?: number } = {}
  ) {
    return apiRequest<{
      person_ids: number[];
      total: number;
      limit: number;
      truncated: boolean;
    }>(`${base(businessId)}/analytics/rfm/person-ids${qs(params)}`, { cacheTtlMs: 15_000 });
  },
};
