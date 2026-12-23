import { apiRequest } from "@/lib/api/client";

export interface RepairOrder {
  id: number;
  code: string;
  customer_person_id: number;
  customer_name: string;
  customer_phone?: string | null;
  product_name: string;
  product_serial?: string | null;
  status: string;
  problem_description?: string | null;
  assigned_technician_id?: number | null;
  technician_name?: string | null;
  final_cost?: number | null;
  estimated_cost?: number | null;
  currency_symbol?: string | null;
  received_at?: string | null;
  estimated_delivery_at?: string | null;
  completed_at?: string | null;
  [key: string]: unknown;
}

export interface RepairTechnician {
  id: number;
  person_id: number;
  name?: string;
  code?: string | null;
  commission_type?: string;
  commission_value?: number;
  is_active?: boolean;
  [key: string]: unknown;
}

export interface RepairOrdersResponse {
  items?: RepairOrder[];
  total?: number;
  offset?: number;
  limit?: number;
}

export const REPAIR_STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "received", label: "دریافت‌شده" },
  { value: "assigned", label: "تخصیص‌یافته" },
  { value: "in_progress", label: "در حال تعمیر" },
  { value: "waiting_parts", label: "در انتظار قطعه" },
  { value: "testing", label: "در حال تست" },
  { value: "completed_fixed", label: "تعمیر شد" },
  { value: "completed_unfixable", label: "غیرقابل تعمیر" },
  { value: "ready_for_pickup", label: "آماده تحویل" },
  { value: "delivered", label: "تحویل‌شده" },
  { value: "cancelled", label: "لغو‌شده" },
];

export function repairStatusLabel(status?: string | null): string {
  return REPAIR_STATUS_OPTIONS.find((s) => s.value === status)?.label ?? (status || "—");
}

export const repairShopApi = {
  pluginStatus(businessId: number) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/repair-shop/businesses/${businessId}/plugin-status`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },
  getSettings(businessId: number) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/repair-shop/businesses/${businessId}/settings`,
      { cacheTtlMs: 30000, method: "GET" }
    );
  },
  updateSettings(businessId: number, payload: Record<string, unknown>) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/repair-shop/businesses/${businessId}/settings`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
    );
  },
  listTechnicians(businessId: number) {
    return apiRequest<RepairTechnician[] | { items?: RepairTechnician[] }>(
      `/api/v1/repair-shop/businesses/${businessId}/technicians`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },
  createTechnician(businessId: number, payload: Record<string, unknown>) {
    return apiRequest<RepairTechnician>(
      `/api/v1/repair-shop/businesses/${businessId}/technicians`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  deleteTechnician(businessId: number, technicianId: number) {
    return apiRequest<unknown>(
      `/api/v1/repair-shop/businesses/${businessId}/technicians/${technicianId}`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "DELETE" }
    );
  },
  listOrders(
    businessId: number,
    params: { status?: string; search?: string; offset?: number; limit?: number } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.search) qs.set("search", params.search);
    qs.set("offset", String(params.offset ?? 0));
    qs.set("limit", String(params.limit ?? 50));
    return apiRequest<RepairOrdersResponse>(
      `/api/v1/repair-shop/businesses/${businessId}/orders?${qs.toString()}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },
  getOrder(businessId: number, orderId: number) {
    return apiRequest<RepairOrder>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },
  createOrder(businessId: number, payload: Record<string, unknown>) {
    return apiRequest<RepairOrder>(
      `/api/v1/repair-shop/businesses/${businessId}/orders`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  updateOrder(businessId: number, orderId: number, payload: Record<string, unknown>) {
    return apiRequest<RepairOrder>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
    );
  },
  deleteOrder(businessId: number, orderId: number) {
    return apiRequest<unknown>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "DELETE" }
    );
  },
  updateStatus(
    businessId: number,
    orderId: number,
    payload: { status: string; notes?: string; send_notification?: boolean }
  ) {
    return apiRequest<RepairOrder>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}/update-status`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  assignTechnician(businessId: number, orderId: number, technicianId: number) {
    return apiRequest<RepairOrder>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}/assign-technician`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "POST", body: JSON.stringify({ technician_id: technicianId }) }
    );
  },
  addParts(businessId: number, orderId: number, payload: Record<string, unknown>) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}/add-parts`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  calculateCosts(businessId: number, orderId: number) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}/calculate-costs`,
      { skipCacheInvalidation: true, method: "POST" }
    );
  },
  complete(businessId: number, orderId: number, payload: Record<string, unknown> = {}) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}/complete`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  deliver(businessId: number, orderId: number, payload: Record<string, unknown> = {}) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}/deliver`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },
  createInvoice(businessId: number, orderId: number) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/repair-shop/businesses/${businessId}/orders/${orderId}/create-invoice`,
      { invalidatePrefixes: [`/api/v1/repair-shop/businesses/${businessId}`], method: "POST", body: JSON.stringify({}) }
    );
  },
};
