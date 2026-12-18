export interface ProductRecord {
  id: number;
  name: string;
  code?: string;
  barcode?: string;
  unit?: string;
  unit_name?: string;
  price_sell?: number;
  base_sales_price?: number;
  price_buy?: number;
  base_purchase_price?: number;
  stock?: number;
  quantity?: number;
  inventory_quantity?: number;
  is_service?: boolean;
  is_active?: boolean;
  inventory_mode?: string;
  category_id?: number | null;
  category_name?: string | null;
  tax_code?: string | null;
  sales_tax_rate?: number | null;
  purchase_tax_rate?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreateProductPayload {
  name: string;
  code?: string;
  unit?: string;
  price_sell?: number;
  price_buy?: number;
  is_service?: boolean;
}

export interface ProductsSearchParams {
  search?: string;
  page?: number;
  limit?: number;
  is_service?: boolean;
  category_id?: number;
  sort_by?: string;
  sort_order?: "asc" | "desc";
}

export interface ProductsSearchResult {
  items: ProductRecord[];
  total: number;
  page: number;
  limit: number;
}
