import { apiRequest } from "@/lib/api/client";

export interface Warehouse {
  id: number;
  name: string;
  code?: string;
  address?: string;
  is_active?: boolean;
}

export interface WarehouseDoc {
  id: number;
  number?: string;
  doc_type?: string;
  status?: string;
  date?: string;
  description?: string;
  warehouse_name?: string;
}

export const warehousesApi = {
  list(businessId: number) {
    return apiRequest<{ items?: Warehouse[] } | Warehouse[]>(
      `/api/v1/warehouses/business/${businessId}`,
      { method: "GET", cacheTtlMs: 30_000 }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },

  create(
    businessId: number,
    payload: { name: string; code?: string; address?: string },
    fiscalYearId?: number | null
  ) {
    return apiRequest<Warehouse>(`/api/v1/warehouses/business/${businessId}`, {
      method: "POST",
      invalidatePrefixes: [
        `/api/v1/warehouses/business/${businessId}`,
        `warehouses:${businessId}`,
      ],
      body: JSON.stringify(payload),
      fiscalYearId,
    });
  },

  remove(businessId: number, warehouseId: number) {
    return apiRequest<void>(
      `/api/v1/warehouses/business/${businessId}/${warehouseId}`,
      {
        method: "DELETE",
        invalidatePrefixes: [
        `/api/v1/warehouses/business/${businessId}`,
        `warehouses:${businessId}`,
      ],
      }
    );
  },

  searchDocs(
    businessId: number,
    payload: { search?: string; page?: number; page_size?: number } = {},
    fiscalYearId?: number | null
  ) {
    return apiRequest<{ items?: WarehouseDoc[]; total?: number }>(
      `/api/v1/warehouse-docs/business/${businessId}/search`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({ page: 1, page_size: 20, ...payload }),
        fiscalYearId,
      }
    );
  },

  postDoc(businessId: number, whId: number, fiscalYearId?: number | null) {
    return apiRequest<unknown>(
      `/api/v1/warehouse-docs/business/${businessId}/${whId}/post`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/warehouse-docs/business/${businessId}`,
          `/api/v1/warehouses/business/${businessId}`,
          `warehouses:${businessId}`,
          `/api/v1/products/business/${businessId}`,
          `products:${businessId}:`,
        ],
        fiscalYearId,
      }
    );
  },

  cancelDoc(businessId: number, whId: number, fiscalYearId?: number | null) {
    return apiRequest<unknown>(
      `/api/v1/warehouse-docs/business/${businessId}/${whId}/cancel`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/warehouse-docs/business/${businessId}`,
          `/api/v1/warehouses/business/${businessId}`,
          `warehouses:${businessId}`,
          `/api/v1/products/business/${businessId}`,
          `products:${businessId}:`,
        ],
        fiscalYearId,
      }
    );
  },

  startStockCount(
    businessId: number,
    payload: { warehouse_id: number; description?: string },
    fiscalYearId?: number | null
  ) {
    return apiRequest<unknown>(
      `/api/v1/warehouse-docs/business/${businessId}/stock-count/start`,
      {
        method: "POST",
        invalidatePrefixes: [`/api/v1/warehouse-docs/business/${businessId}`],
        body: JSON.stringify(payload),
        fiscalYearId,
      }
    );
  },
};
