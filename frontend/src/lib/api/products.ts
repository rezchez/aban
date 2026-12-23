import { apiRequest } from "@/lib/api/client";
import type {
  CreateProductPayload,
  ProductRecord,
  ProductsSearchParams,
  ProductsSearchResult,
} from "@/types/product";

interface RawProductsSearchResponse {
  items?: ProductRecord[];
  products?: ProductRecord[];
  total?: number;
  total_count?: number;
}

export const productsApi = {
  searchProducts(
    businessId: number,
    params: ProductsSearchParams = {}
  ): Promise<ProductRecord[]> {
    return this.searchProductsPaginated(businessId, params).then((r) => r.items);
  },

  searchProductsPaginated(
    businessId: number,
    params: ProductsSearchParams = {}
  ): Promise<ProductsSearchResult> {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const body: Record<string, unknown> = {
      take: limit,
      skip: (page - 1) * limit,
    };
    if (params.search?.trim()) body.search = params.search.trim();
    if (typeof params.is_service === "boolean") body.is_service = params.is_service;
    if (typeof params.category_id === "number") body.category_id = params.category_id;
    if (params.sort_by) body.sort_by = params.sort_by;
    if (params.sort_order) body.sort_order = params.sort_order;

    return apiRequest<ProductRecord[] | RawProductsSearchResponse>(
      `/api/v1/products/business/${businessId}/search`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify(body),
      }
    ).then((d) => {
      if (Array.isArray(d)) {
        return { items: d, total: d.length, page, limit };
      }
      const items = d.items ?? d.products ?? [];
      const total = d.total ?? d.total_count ?? items.length;
      return { items, total, page, limit };
    });
  },

  createProduct(businessId: number, payload: CreateProductPayload) {
    return apiRequest<ProductRecord>(
      `/api/v1/products/business/${businessId}`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/products/business/${businessId}`,
          `products:${businessId}:`,
        ],
        body: JSON.stringify(payload),
      }
    );
  },

  deleteProduct(businessId: number, productId: number) {
    return apiRequest<unknown>(
      `/api/v1/products/business/${businessId}/${productId}`,
      {
        method: "DELETE",
        invalidatePrefixes: [
          `/api/v1/products/business/${businessId}`,
          `products:${businessId}:`,
        ],
      }
    );
  },

  bulkApplyPrices(
    businessId: number,
    items: Array<{
      product_id: number;
      sales_price?: number;
      purchase_price?: number;
      price_list_items?: Array<{ price_item_id: number; price: number }>;
    }>
  ) {
    return apiRequest<{ data?: Record<string, unknown> }>(
      `/api/v1/products/business/${businessId}/bulk-prices-sheet/apply`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/products/business/${businessId}`,
          `products:${businessId}:`,
        ],
        body: JSON.stringify({ items }),
      }
    );
  },
};
