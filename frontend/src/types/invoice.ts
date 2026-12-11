export interface InvoiceItem {
  id?: number;
  product_id?: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  discount?: number;
  tax?: number;
  total_price: number;
}

export interface InvoiceRecord {
  id: number;
  invoice_number?: string;
  document_date: string;
  customer_name?: string;
  person_id?: number;
  total_amount: number;
  paid_amount?: number;
  status?: "paid" | "unpaid" | "partial" | "draft" | string;
  invoice_type?: string;
  description?: string;
  items?: InvoiceItem[];
}

export interface InvoiceLinePayload {
  product_id: number;
  quantity: number;
  description?: string;
  extra_info: {
    unit_price: number;
    line_discount: number;
    tax_amount: number;
    line_total: number;
    unit?: string;
    discount_type: "percent" | "amount";
    discount_value: number;
    tax_rate: number;
    movement?: "in" | "out";
    warehouse_id?: number;
  };
}

export interface CreateInvoicePayload {
  invoice_type: string;
  document_date: string;
  currency_id: number;
  is_proforma?: boolean;
  code?: string;
  code_reservation_id?: string;
  description?: string;
  extra_info: {
    person_id?: number;
    warehouse_id?: number;
    due_date?: string;
    post_inventory?: boolean;
    auto_post_warehouse?: boolean;
    ignore_credit_check?: boolean;
    global_discount?: {
      type: "percent" | "amount";
      value: number;
    };
    totals: {
      gross: number;
      discount: number;
      tax: number;
      net: number;
      adjustments_net?: number;
      adjustments_tax?: number;
    };
  };
  lines: InvoiceLinePayload[];
}
