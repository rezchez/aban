import { apiRequest } from "@/lib/api/client";

export interface CategoryNode {
  id: number;
  parent_id?: number | null;
  label: string;
  description?: string | null;
  sort_order?: number;
  children?: CategoryNode[];
  path?: string[];
}

export type AttributeDataType = "text" | "number" | "date" | "select" | "boolean";

export interface ProductAttributeItem {
  id: number;
  business_id?: number;
  title: string;
  description?: string | null;
  data_type: AttributeDataType;
  options?: string[] | null;
  created_at?: string;
  updated_at?: string;
}

export interface CatalogSpecFieldItem {
  id: number;
  business_id?: number;
  title: string;
  description?: string | null;
  data_type: AttributeDataType;
  options?: string[] | null;
  sort_order: number;
  is_required: boolean;
  is_active: boolean;
}

export interface BarcodeLabelTemplateItem {
  id: number;
  name: string;
  description?: string | null;
  status?: string;
  is_default?: boolean;
  updated_at?: string;
  created_at?: string;
}

export const baseDataApi = {
  // Categories
  getCategoryTree(businessId: number) {
    return apiRequest<{ items?: CategoryNode[] }>(
      `/api/v1/categories/business/${businessId}/tree`,
      { method: "POST", skipCacheInvalidation: true, body: JSON.stringify({}) }
    ).then((d) => d.items ?? []);
  },

  searchCategories(businessId: number, query: string, limit = 50) {
    return apiRequest<{ items?: CategoryNode[] }>(
      `/api/v1/categories/business/${businessId}/search`,
      { method: "POST", body: JSON.stringify({ query, limit }), skipCacheInvalidation: true }
    ).then((d) => d.items ?? []);
  },

  createCategory(
    businessId: number,
    payload: { label: string; parent_id?: number | null; description?: string | null }
  ) {
    return apiRequest<{ item: CategoryNode }>(
      `/api/v1/categories/business/${businessId}`,
      {
        method: "POST",
        invalidatePrefixes: [`/api/v1/categories/business/${businessId}`, `categories:${businessId}`],
        body: JSON.stringify(payload),
      }
    ).then((d) => d.item);
  },

  updateCategory(
    businessId: number,
    payload: {
      category_id: number;
      label?: string;
      description?: string | null;
      parent_id?: number | null;
    }
  ) {
    return apiRequest<{ item: CategoryNode }>(
      `/api/v1/categories/business/${businessId}/update`,
      {
        method: "POST",
        invalidatePrefixes: [`/api/v1/categories/business/${businessId}`, `categories:${businessId}`],
        body: JSON.stringify(payload),
      }
    ).then((d) => d.item);
  },

  deleteCategory(businessId: number, categoryId: number) {
    return apiRequest<{ deleted: boolean }>(
      `/api/v1/categories/business/${businessId}/delete`,
      {
        method: "POST",
        invalidatePrefixes: [`/api/v1/categories/business/${businessId}`, `categories:${businessId}`],
        body: JSON.stringify({ category_id: categoryId }),
      }
    );
  },

  // Product Attributes
  searchProductAttributes(
    businessId: number,
    params: { search?: string; take?: number; skip?: number } = {}
  ) {
    return apiRequest<{ items?: ProductAttributeItem[]; pagination?: { total?: number } }>(
      `/api/v1/product-attributes/business/${businessId}/search`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({
          take: params.take ?? 100,
          skip: params.skip ?? 0,
          search: params.search || null,
        }),
      }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },

  createProductAttribute(
    businessId: number,
    payload: {
      title: string;
      description?: string | null;
      data_type?: AttributeDataType;
      options?: string[] | null;
    }
  ) {
    return apiRequest<ProductAttributeItem>(
      `/api/v1/product-attributes/business/${businessId}`,
      {
        method: "POST",
        invalidatePrefixes: [`/api/v1/product-attributes/business/${businessId}`],
        body: JSON.stringify(payload),
      }
    );
  },

  updateProductAttribute(
    businessId: number,
    attributeId: number,
    payload: {
      title?: string;
      description?: string | null;
      data_type?: AttributeDataType;
      options?: string[] | null;
    }
  ) {
    return apiRequest<ProductAttributeItem>(
      `/api/v1/product-attributes/business/${businessId}/${attributeId}`,
      {
        method: "PUT",
        invalidatePrefixes: [`/api/v1/product-attributes/business/${businessId}`],
        body: JSON.stringify(payload),
      }
    );
  },

  deleteProductAttribute(businessId: number, attributeId: number) {
    return apiRequest<unknown>(
      `/api/v1/product-attributes/business/${businessId}/${attributeId}`,
      {
        method: "DELETE",
        invalidatePrefixes: [`/api/v1/product-attributes/business/${businessId}`],
      }
    );
  },

  // Catalog Spec Fields
  listCatalogSpecFields(
    businessId: number,
    params: { search?: string; active_only?: boolean } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.active_only) qs.set("active_only", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<{ items?: CatalogSpecFieldItem[] } | CatalogSpecFieldItem[]>(
      `/api/v1/catalog-spec-fields/business/${businessId}${suffix}`,
      { method: "GET", cacheTtlMs: 30_000 }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },

  createCatalogSpecField(
    businessId: number,
    payload: {
      title: string;
      description?: string | null;
      data_type?: AttributeDataType;
      options?: string[] | null;
      sort_order?: number;
      is_required?: boolean;
      is_active?: boolean;
    }
  ) {
    return apiRequest<CatalogSpecFieldItem>(
      `/api/v1/catalog-spec-fields/business/${businessId}`,
      {
        method: "POST",
        invalidatePrefixes: [`/api/v1/catalog-spec-fields/business/${businessId}`],
        body: JSON.stringify(payload),
      }
    );
  },

  updateCatalogSpecField(
    businessId: number,
    fieldId: number,
    payload: {
      title?: string;
      description?: string | null;
      data_type?: AttributeDataType;
      options?: string[] | null;
      sort_order?: number;
      is_required?: boolean;
      is_active?: boolean;
    }
  ) {
    return apiRequest<CatalogSpecFieldItem>(
      `/api/v1/catalog-spec-fields/business/${businessId}/${fieldId}`,
      {
        method: "PUT",
        invalidatePrefixes: [`/api/v1/catalog-spec-fields/business/${businessId}`],
        body: JSON.stringify(payload),
      }
    );
  },

  deleteCatalogSpecField(businessId: number, fieldId: number) {
    return apiRequest<unknown>(
      `/api/v1/catalog-spec-fields/business/${businessId}/${fieldId}`,
      {
        method: "DELETE",
        invalidatePrefixes: [`/api/v1/catalog-spec-fields/business/${businessId}`],
      }
    );
  },

  // Barcode Labels
  listBarcodeTemplates(
    businessId: number,
    params: { status?: string; q?: string } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<{ items?: BarcodeLabelTemplateItem[] } | BarcodeLabelTemplateItem[]>(
      `/api/v1/barcode-labels/business/${businessId}/templates${suffix}`,
      { method: "GET", cacheTtlMs: 30_000 }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },

  setDefaultBarcodeTemplate(businessId: number, templateId: number) {
    return apiRequest<unknown>(
      `/api/v1/barcode-labels/business/${businessId}/templates/set-default`,
      {
        method: "POST",
        invalidatePrefixes: [`/api/v1/barcode-labels/business/${businessId}`],
        body: JSON.stringify({ template_id: templateId }),
      }
    );
  },

  duplicateBarcodeTemplate(businessId: number, templateId: number) {
    return apiRequest<BarcodeLabelTemplateItem>(
      `/api/v1/barcode-labels/business/${businessId}/templates/${templateId}/duplicate`,
      {
        method: "POST",
        invalidatePrefixes: [`/api/v1/barcode-labels/business/${businessId}`],
      }
    );
  },

  archiveBarcodeTemplate(businessId: number, templateId: number) {
    return apiRequest<unknown>(
      `/api/v1/barcode-labels/business/${businessId}/templates/${templateId}/archive`,
      {
        method: "POST",
        invalidatePrefixes: [`/api/v1/barcode-labels/business/${businessId}`],
      }
    );
  },
};
