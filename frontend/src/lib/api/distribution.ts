import { apiRequest } from "@/lib/api/client";

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export interface DistributionSettings {
  shared_routing_catalog: boolean;
  require_visit_in_daily_plan: boolean;
  geofence_radius_meters: number;
  require_geofence: boolean;
  visit_checklist_template: Record<string, unknown>[];
  enable_van_sales: boolean;
  default_source_warehouse_id: number | null;
  enable_presell: boolean;
  enable_promotions: boolean;
  visitor_max_discount_percent: number;
  enable_suggested_order: boolean;
  map_tile_source: "osm" | "memaps";
  memaps_api_key: string | null;
  share_live_location: boolean;
  carry_over_missed_visits: boolean;
  carry_over_days: number;
  require_pod_signature: boolean;
  require_pod_photo: boolean;
  nav_provider: "neshan" | "google" | "waze";
  setup_completed: boolean;
  auto_apply_promotions: boolean;
  enable_perfect_store: boolean;
  near_expiry_days: number;
}

export interface DistributionSummary {
  visits_today: number;
  completed_visits_today: number;
  pending_return_requests: number;
  active_routes: number;
  distribution_settings: DistributionSettings;
}

export interface DistributionDashboardReport {
  from_date: string;
  to_date: string;
  target_user_id: number | null;
  visits: {
    total_records: number;
    completed: number;
    cancelled: number;
    in_progress: number;
    by_outcome: Record<string, number>;
    sales_linked_count: number;
    sales_linked_net_total: number;
    plan_stops_in_range: number;
    unique_persons_visited: number;
    coverage_percent: number | null;
    order_rate_percent: number | null;
  };
  by_user: { user_id: number; user_name: string; visit_count: number }[] | null;
  returns: { pending: number; approved: number; rejected: number };
  settlements: {
    draft_count: number;
    confirmed_count: number;
    confirmed_collected_total: number;
    confirmed_variance_abs_total: number;
  };
}

export interface Territory {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  is_active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface DistributionRoute {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  is_active: boolean;
  territory_id?: number | null;
  territory_name?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RouteStop {
  id: number;
  route_id?: number;
  person_id: number;
  person_name?: string | null;
  sort_order: number;
  weekday?: number | null;
  frequency?: string | null;
  cycle_offset?: number | null;
  customer_class?: string | null;
  notes?: string | null;
}

export interface DistributionVisit {
  id: number;
  person_id: number;
  person_name?: string | null;
  user_id: number;
  route_id?: number | null;
  route_stop_id?: number | null;
  status: string;
  started_at?: string | null;
  ended_at?: string | null;
  outcome?: string | null;
  no_order_reason?: string | null;
  document_id?: number | null;
  notes?: string | null;
  time_in_store_seconds?: number | null;
}

export interface DistributionOrderLine {
  product_id: number;
  product_name?: string;
  quantity: number;
  unit_price?: number;
  line_discount?: number;
  tax_rate?: number | null;
  line_total?: number;
}

export interface DistributionOrder {
  id: number;
  business_id: number;
  visit_id?: number | null;
  person_id: number;
  person_name?: string | null;
  user_id: number;
  user_name?: string | null;
  route_id?: number | null;
  status: string;
  lines: DistributionOrderLine[];
  document_id?: number | null;
  delivery_trip_id?: number | null;
  requested_delivery_date?: string | null;
  promotion_ids: number[];
  discount_total: number;
  net_total: number;
  notes?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CreateOrderPayload {
  person_id: number;
  visit_id?: number;
  route_id?: number;
  lines: {
    product_id: number;
    quantity: number;
    unit_price?: number;
    line_discount?: number;
  }[];
  promotion_ids?: number[];
  requested_delivery_date?: string;
  notes?: string;
  confirm?: boolean;
}

export type OrderStatus =
  | "draft"
  | "confirmed"
  | "picking"
  | "loaded"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export interface Promotion {
  id: number;
  code: string;
  name: string;
  mechanic: "percent_off" | "amount_off" | "bxgy" | "foc";
  config: Record<string, unknown>;
  valid_from: string;
  valid_to?: string | null;
  territory_id?: number | null;
  route_id?: number | null;
  product_ids: number[];
  is_active: boolean;
  notes?: string | null;
}

export interface PromotionPayload {
  code: string;
  name: string;
  mechanic: "percent_off" | "amount_off" | "bxgy" | "foc";
  config?: Record<string, unknown>;
  valid_from: string;
  valid_to?: string;
  territory_id?: number;
  route_id?: number;
  product_ids?: number[];
  is_active?: boolean;
  notes?: string;
}

export interface DeliveryStop {
  id: number;
  trip_id: number;
  order_id?: number | null;
  person_id: number;
  person_name?: string | null;
  sort_order: number;
  status: string;
  pod_confirmed: boolean;
  pod_signer_name?: string | null;
  pod_note?: string | null;
  failure_reason?: string | null;
  completed_at?: string | null;
  net_total?: number;
}

export interface DeliveryTrip {
  id: number;
  driver_user_id?: number | null;
  driver_name?: string | null;
  van_id?: number | null;
  trip_date: string;
  status: string;
  notes?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  stops?: DeliveryStop[];
}

export interface DistributionVan {
  id: number;
  code: string;
  name: string;
  warehouse_id?: number | null;
  user_id?: number | null;
  user_name?: string | null;
  is_active: boolean;
  plate_number?: string | null;
  max_weight_kg?: number | null;
  max_volume_m3?: number | null;
}

export interface VanStock {
  van_id: number;
  warehouse_id?: number | null;
  plate_number?: string | null;
  items: {
    product_id: number;
    product_name: string;
    quantity: number;
    unit_price: number;
    code?: string;
  }[];
  capacity?: Record<string, unknown>;
}

export interface ReturnRequestLine {
  product_id: number;
  quantity: number;
  reason?: string;
  reason_code?: string;
}

export interface ReturnRequest {
  id: number;
  person_id: number;
  person_name?: string | null;
  visit_id?: number | null;
  status: string;
  lines: ReturnRequestLine[];
  notes?: string | null;
  resolved_document_id?: number | null;
  created_by_user_name?: string | null;
  created_at?: string | null;
}

export interface SalesTarget {
  id: number;
  user_id: number;
  user_name?: string | null;
  period_type: "day" | "month";
  period_start: string;
  period_end: string;
  target_amount: number;
  metric: string;
  target_value: number;
  actual_amount?: number;
  achievement_percent?: number | null;
  visit_docs_count?: number;
  notes?: string | null;
}

export interface SalesTargetPayload {
  user_id: number;
  period_type: "day" | "month";
  period_start: string;
  target_amount: number;
  metric?: "amount" | "visits" | "sku_qty" | "coverage_pct";
  notes?: string;
}

export interface Settlement {
  id: number;
  user_id: number;
  user_name?: string | null;
  settlement_date?: string | null;
  status: string;
  expected_sales: number;
  cash_collected: number;
  cheque_collected: number;
  card_collected: number;
  other_collected: number;
  expenses: number;
  total_collected: number;
  variance: number;
  notes?: string | null;
  receipt_document_id?: number | null;
  confirmed_at?: string | null;
  created_at?: string | null;
}

export interface SettlementPreview {
  user_id: number;
  user_name: string;
  settlement_date: string;
  expected_sales: number;
  visit_snapshot: Record<string, unknown>[];
  existing: Settlement | null;
}

export interface SettlementPayload {
  user_id?: number;
  settlement_date?: string;
  cash_collected?: number;
  cheque_collected?: number;
  card_collected?: number;
  other_collected?: number;
  expenses?: number;
  expected_sales?: number;
  notes?: string;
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

const base = (businessId: number) => `/api/v1/distribution/business/${businessId}`;

export const distributionApi = {
  getSummary(businessId: number) {
    return apiRequest<DistributionSummary>(`${base(businessId)}/summary`, { cacheTtlMs: 15_000 });
  },

  getDashboardReport(
    businessId: number,
    fromDate: string,
    toDate: string,
    targetUserId?: number | null
  ) {
    return apiRequest<DistributionDashboardReport>(
      `${base(businessId)}/reports/dashboard${qs({
        from_date: fromDate,
        to_date: toDate,
        target_user_id: targetUserId ?? undefined,
      })}`
    , { cacheTtlMs: 15_000 });
  },

  /* Territories */
  listTerritories(businessId: number) {
    return apiRequest<{ items: Territory[] }>(`${base(businessId)}/territories`, { cacheTtlMs: 15_000 }).then(
      (r) => r.items ?? []
    );
  },
  createTerritory(
    businessId: number,
    payload: { code: string; name: string; description?: string; is_active?: boolean }
  ) {
    return apiRequest<Territory>(`${base(businessId)}/territories`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteTerritory(businessId: number, territoryId: number) {
    return apiRequest<{ ok: boolean }>(`${base(businessId)}/territories/${territoryId}`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "DELETE",
    });
  },

  /* Routes */
  listRoutes(businessId: number) {
    return apiRequest<{ items: DistributionRoute[] }>(`${base(businessId)}/routes`, { cacheTtlMs: 15_000 }).then(
      (r) => r.items ?? []
    );
  },
  createRoute(
    businessId: number,
    payload: {
      code: string;
      name: string;
      description?: string;
      territory_id?: number;
      is_active?: boolean;
    }
  ) {
    return apiRequest<DistributionRoute>(`${base(businessId)}/routes`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteRoute(businessId: number, routeId: number) {
    return apiRequest<{ ok: boolean }>(`${base(businessId)}/routes/${routeId}`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "DELETE",
    });
  },
  listRouteStops(businessId: number, routeId: number) {
    return apiRequest<{ items: RouteStop[] }>(
      `${base(businessId)}/routes/${routeId}/stops`
    , { cacheTtlMs: 15_000 }).then((r) => r.items ?? []);
  },
  upsertRouteStop(
    businessId: number,
    routeId: number,
    payload: { person_id: number; sort_order?: number; notes?: string }
  ) {
    return apiRequest<RouteStop>(`${base(businessId)}/routes/${routeId}/stops`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteRouteStop(businessId: number, routeId: number, stopId: number) {
    return apiRequest<{ ok: boolean }>(
      `${base(businessId)}/routes/${routeId}/stops/${stopId}`,
      { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`], method: "DELETE" }
    );
  },

  /* Visits */
  listVisits(
    businessId: number,
    params: {
      from_date?: string;
      to_date?: string;
      limit?: number;
      skip?: number;
    } = {}
  ) {
    return apiRequest<{ items: DistributionVisit[]; total: number }>(
      `${base(businessId)}/visits${qs(params)}`
    , { cacheTtlMs: 15_000 });
  },

  /* Orders */
  listOrders(
    businessId: number,
    params: {
      status?: string;
      person_id?: number;
      from_date?: string;
      to_date?: string;
    } = {}
  ) {
    return apiRequest<DistributionOrder[]>(`${base(businessId)}/orders${qs(params)}`, { cacheTtlMs: 15_000 });
  },
  createOrder(businessId: number, payload: CreateOrderPayload) {
    return apiRequest<DistributionOrder>(`${base(businessId)}/orders`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  confirmOrder(businessId: number, orderId: number) {
    return apiRequest<DistributionOrder>(
      `${base(businessId)}/orders/${orderId}/confirm`,
      { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`], method: "POST" }
    );
  },
  setOrderStatus(businessId: number, orderId: number, status: OrderStatus) {
    return apiRequest<DistributionOrder>(
      `${base(businessId)}/orders/${orderId}/status`,
      { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`], method: "POST", body: JSON.stringify({ status }) }
    );
  },

  /* Promotions */
  listPromotions(businessId: number, includeInactive = false) {
    return apiRequest<Promotion[]>(
      `${base(businessId)}/promotions${qs({ all: includeInactive ? true : undefined })}`
    , { cacheTtlMs: 15_000 });
  },
  createPromotion(businessId: number, payload: PromotionPayload) {
    return apiRequest<Promotion>(`${base(businessId)}/promotions`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updatePromotion(businessId: number, promoId: number, payload: PromotionPayload) {
    return apiRequest<Promotion>(`${base(businessId)}/promotions/${promoId}`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deletePromotion(businessId: number, promoId: number) {
    return apiRequest<{ ok: boolean }>(`${base(businessId)}/promotions/${promoId}`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "DELETE",
    });
  },

  /* Delivery trips */
  listDeliveryTrips(businessId: number, tripDate?: string) {
    return apiRequest<DeliveryTrip[]>(
      `${base(businessId)}/delivery-trips${qs({ trip_date: tripDate })}`
    , { cacheTtlMs: 15_000 });
  },
  createDeliveryTrip(
    businessId: number,
    payload: {
      driver_user_id?: number;
      van_id?: number;
      trip_date?: string;
      order_ids?: number[];
      notes?: string;
    }
  ) {
    return apiRequest<DeliveryTrip>(`${base(businessId)}/delivery-trips`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  startDeliveryTrip(businessId: number, tripId: number) {
    return apiRequest<DeliveryTrip>(
      `${base(businessId)}/delivery-trips/${tripId}/start`,
      { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`], method: "POST" }
    );
  },
  completeDeliveryStop(
    businessId: number,
    stopId: number,
    payload: {
      status: "delivered" | "partial" | "failed";
      pod_confirmed?: boolean;
      pod_signer_name?: string;
      pod_note?: string;
      failure_reason?: string;
    }
  ) {
    return apiRequest<DeliveryStop>(
      `${base(businessId)}/delivery-stops/${stopId}/complete`,
      { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },

  /* Vans */
  listVans(businessId: number) {
    return apiRequest<{ items: DistributionVan[] }>(`${base(businessId)}/vans`, { cacheTtlMs: 15_000 }).then(
      (r) => r.items ?? []
    );
  },
  createVan(
    businessId: number,
    payload: {
      code: string;
      name: string;
      user_id?: number;
      plate_number?: string;
      is_active?: boolean;
    }
  ) {
    return apiRequest<DistributionVan>(`${base(businessId)}/vans`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateVan(
    businessId: number,
    vanId: number,
    payload: { name?: string; is_active?: boolean; plate_number?: string }
  ) {
    return apiRequest<DistributionVan>(`${base(businessId)}/vans/${vanId}`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  getVanStock(businessId: number, vanId: number) {
    return apiRequest<VanStock>(`${base(businessId)}/vans/${vanId}/stock`, { cacheTtlMs: 15_000 });
  },

  /* Targets */
  listTargets(
    businessId: number,
    params: { user_id?: number; period_type?: string } = {}
  ) {
    return apiRequest<{ items: SalesTarget[] }>(
      `${base(businessId)}/targets${qs(params)}`
    , { cacheTtlMs: 15_000 }).then((r) => r.items ?? []);
  },
  upsertTarget(businessId: number, payload: SalesTargetPayload) {
    return apiRequest<SalesTarget>(`${base(businessId)}/targets`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteTarget(businessId: number, targetId: number) {
    return apiRequest<{ ok: boolean }>(`${base(businessId)}/targets/${targetId}`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "DELETE",
    });
  },

  /* Settlements */
  previewSettlement(
    businessId: number,
    params: { settlement_date?: string; target_user_id?: number } = {}
  ) {
    return apiRequest<SettlementPreview>(
      `${base(businessId)}/settlements/preview${qs(params)}`
    , { cacheTtlMs: 15_000 });
  },
  listSettlements(
    businessId: number,
    params: {
      from_date?: string;
      to_date?: string;
      target_user_id?: number;
    } = {}
  ) {
    return apiRequest<{ items: Settlement[] }>(
      `${base(businessId)}/settlements${qs(params)}`
    , { cacheTtlMs: 15_000 }).then((r) => r.items ?? []);
  },
  upsertSettlement(businessId: number, payload: SettlementPayload) {
    return apiRequest<Settlement>(`${base(businessId)}/settlements`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  confirmSettlement(businessId: number, settlementId: number) {
    return apiRequest<Settlement>(
      `${base(businessId)}/settlements/${settlementId}/confirm`,
      { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`], method: "POST", body: JSON.stringify({}) }
    );
  },

  /* Return requests */
  listReturnRequests(businessId: number, status?: string) {
    return apiRequest<{ items: ReturnRequest[] }>(
      `${base(businessId)}/return-requests${qs({ status })}`
    , { cacheTtlMs: 15_000 }).then((r) => r.items ?? []);
  },
  createReturnRequest(
    businessId: number,
    payload: {
      person_id: number;
      lines: ReturnRequestLine[];
      notes?: string;
      visit_id?: number;
    }
  ) {
    return apiRequest<ReturnRequest>(`${base(businessId)}/return-requests`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  resolveReturnRequest(
    businessId: number,
    requestId: number,
    payload: { status: "approved" | "rejected"; restock_to_van?: boolean }
  ) {
    return apiRequest<ReturnRequest>(
      `${base(businessId)}/return-requests/${requestId}/resolve`,
      { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },

  /* Settings */
  getSettings(businessId: number) {
    return apiRequest<DistributionSettings>(`${base(businessId)}/settings`, { cacheTtlMs: 15_000 });
  },
  updateSettings(businessId: number, payload: Partial<DistributionSettings>) {
    return apiRequest<DistributionSettings>(`${base(businessId)}/settings`, { invalidatePrefixes: [`/api/v1/distribution/business/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
};
