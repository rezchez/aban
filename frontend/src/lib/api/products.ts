import { apiRequest } from "@/lib/api/client";
import type { CreateProductPayload, ProductRecord } from "@/types/product";

export const productsApi = {
  searchProducts(
    businessId: number,
    params: { search?: string; page?: number; limit?: number } = {}
  ) {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    return apiRequest<ProductRecord[] | { items?: ProductRecord[]; products?: ProductRecord[] }>(
      `/api/v1/products/business/${businessId}/search`,
      {
        method: "POST",
        body: JSON.stringify({
          take: limit,
          skip: (page - 1) * limit,
          ...(params.search ? { search: params.search } : {}),
        }),
      }
    ).then((d) => {
      if (Array.isArray(d)) return d;
      return d.items ?? d.products ?? [];
    });
  },

  createProduct(businessId: number, payload: CreateProductPayload) {
    return apiRequest<ProductRecord>(
      `/api/v1/products/business/${businessId}`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  deleteProduct(businessId: number, productId: number) {
    return apiRequest<unknown>(
      `/api/v1/products/business/${businessId}/${productId}`,
      { method: "DELETE" }
    );
  },
};
