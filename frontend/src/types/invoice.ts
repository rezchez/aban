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

export interface CreateInvoicePayload {
  invoice_type: string;
  document_date: string;
  customer_name: string;
  description?: string;
  items: InvoiceItem[];
}
