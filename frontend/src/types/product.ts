export interface ProductRecord {
  id: number;
  name: string;
  code?: string;
  unit?: string;
  price_sell?: number;
  price_buy?: number;
  stock?: number;
  is_service?: boolean;
}

export interface CreateProductPayload {
  name: string;
  code?: string;
  unit?: string;
  price_sell?: number;
  price_buy?: number;
  is_service?: boolean;
}
