import { apiDownloadFile, apiRequest } from "@/lib/api/client";
import type { CreateInvoicePayload } from "@/types/invoice";

export type InvoiceTypeValue =
  | "invoice_sales"
  | "invoice_sales_return"
  | "invoice_purchase"
  | "invoice_purchase_return"
  | "invoice_waste"
  | "invoice_direct_consumption"
  | "invoice_production";

export interface InvoiceSearchParams {
  page?: number;
  limit?: number;
  search?: string;
  documentType?: string;
  isProforma?: boolean;
  personId?: number | null;
  fromDate?: string;
  toDate?: string;
  fiscalYearId?: number | null;
  sortBy?: string;
  sortDesc?: boolean;
}

export interface InvoiceListItem {
  id: number;
  code?: string | number | null;
  invoice_number?: string;
  customer_name?: string;
  document_type?: string | null;
  document_type_name?: string | null;
  document_date?: string | null;
  document_date_raw?: string | null;
  date?: string;
  registered_at?: string | null;
  counterparty?: string | null;
  person_name?: string | null;
  person_id?: number | null;
  total_amount?: number | null;
  paid_amount?: number | null;
  remaining_amount?: number | null;
  is_proforma?: boolean | null;
  description?: string | null;
  currency_code?: string | null;
  currency_id?: number | null;
  created_by_name?: string | null;
  tax_status?: string | null;
  extra_info?: Record<string, unknown> | null;
}

export interface InvoiceProductLine {
  id?: number;
  product_id?: number | null;
  product_code?: string | null;
  product_name?: string | null;
  product_main_unit?: string | null;
  quantity?: number | null;
  unit_price?: number | null;
  line_discount?: number | null;
  tax_amount?: number | null;
  line_total?: number | null;
  description?: string | null;
  extra_info?: Record<string, unknown> | null;
}

export interface InvoiceDetail extends InvoiceListItem {
  product_lines?: InvoiceProductLine[];
  account_lines?: Array<{
    id?: number;
    account_id?: number | null;
    account_name?: string | null;
    account_code?: string | null;
    debit?: number;
    credit?: number;
    description?: string | null;
  }>;
  tags?: unknown[];
}

export interface InvoiceLineInput {
  product_id?: number | null;
  quantity: number;
  description?: string;
  extra_info: {
    unit_price: number;
    line_discount: number;
    tax_amount: number;
    line_total: number;
    unit?: string;
    unit_price_source?: string;
    discount_type?: "percent" | "amount";
    discount_value?: number;
    tax_rate?: number;
    movement?: "in" | "out";
    warehouse_id?: number;
  };
}

export interface InvoiceCreateInput {
  invoice_type: InvoiceTypeValue | string;
  document_date: string;
  currency_id: number;
  is_proforma?: boolean;
  code?: string;
  description?: string;
  project_id?: number;
  extra_info: {
    person_id?: number;
    warehouse_id?: number;
    due_date?: string;
    post_inventory?: boolean;
    auto_post_warehouse?: boolean;
    ignore_credit_check?: boolean;
    global_discount?: { type: "percent" | "amount"; value: number };
    totals: {
      gross: number;
      discount: number;
      tax: number;
      net: number;
    };
    [key: string]: unknown;
  };
  lines: InvoiceLineInput[];
}

export interface InvoicePartyOption {
  id: number;
  name: string;
  code?: string | number | null;
}

export const INVOICE_TYPE_OPTIONS: Array<{
  value: InvoiceTypeValue;
  label: string;
  partyLabel: string;
  partyRequired: boolean;
  movement: "in" | "out";
}> = [
  {
    value: "invoice_sales",
    label: "فروش",
    partyLabel: "مشتری",
    partyRequired: true,
    movement: "out",
  },
  {
    value: "invoice_purchase",
    label: "خرید",
    partyLabel: "تأمین‌کننده",
    partyRequired: true,
    movement: "in",
  },
  {
    value: "invoice_sales_return",
    label: "برگشت از فروش",
    partyLabel: "مشتری",
    partyRequired: true,
    movement: "in",
  },
  {
    value: "invoice_purchase_return",
    label: "برگشت از خرید",
    partyLabel: "تأمین‌کننده",
    partyRequired: true,
    movement: "out",
  },
  {
    value: "invoice_waste",
    label: "ضایعات",
    partyLabel: "طرف حساب (اختیاری)",
    partyRequired: false,
    movement: "out",
  },
  {
    value: "invoice_direct_consumption",
    label: "مصرف مستقیم",
    partyLabel: "طرف حساب (اختیاری)",
    partyRequired: false,
    movement: "out",
  },
  {
    value: "invoice_production",
    label: "تولید",
    partyLabel: "طرف حساب (اختیاری)",
    partyRequired: false,
    movement: "in",
  },
];

export function invoiceTypeMeta(type?: string | null) {
  return INVOICE_TYPE_OPTIONS.find((t) => t.value === type) ?? INVOICE_TYPE_OPTIONS[0];
}

export function invoiceTypeLabel(type?: string | null): string {
  const found = INVOICE_TYPE_OPTIONS.find((t) => t.value === type);
  return found?.label ?? (type || "—");
}

export const invoicesApi = {
  searchInvoices(
    businessId: number,
    params: InvoiceSearchParams = {}
  ): Promise<{ items: InvoiceListItem[]; total: number }> {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const filters: Array<{ property: string; operator: string; value: unknown }> = [];
    if (params.documentType) {
      filters.push({ property: "document_type", operator: "=", value: params.documentType });
    }
    if (typeof params.isProforma === "boolean") {
      filters.push({ property: "is_proforma", operator: "=", value: params.isProforma });
    }
    if (params.personId) {
      filters.push({ property: "person_id", operator: "=", value: params.personId });
    }
    return apiRequest<{ items?: InvoiceListItem[]; total?: number }>(
      `/api/v1/invoices/business/${businessId}/search`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        fiscalYearId: params.fiscalYearId,
        body: JSON.stringify({
          take: limit,
          skip: (page - 1) * limit,
          ...(params.search?.trim() ? { search: params.search.trim() } : {}),
          ...(params.fromDate ? { from_date: params.fromDate } : {}),
          ...(params.toDate ? { to_date: params.toDate } : {}),
          ...(params.sortBy
            ? { sort_by: params.sortBy, sort_desc: params.sortDesc ?? true }
            : { sort_by: "document_date", sort_desc: true }),
          ...(filters.length > 0 ? { filters } : {}),
        }),
      }
    ).then((d) => ({
      items: d.items ?? [],
      total: d.total ?? d.items?.length ?? 0,
    }));
  },

  getInvoice(businessId: number, invoiceId: number, fiscalYearId?: number | null) {
    return apiRequest<{ item?: InvoiceDetail } | InvoiceDetail>(
      `/api/v1/invoices/business/${businessId}/${invoiceId}`,
      { method: "GET", fiscalYearId, cacheTtlMs: 15_000 }
    ).then((d) => {
      if (d && typeof d === "object" && "item" in d && d.item) {
        return d.item;
      }
      return d as InvoiceDetail;
    });
  },

  createInvoice(
    businessId: number,
    payload: CreateInvoicePayload | InvoiceCreateInput,
    fiscalYearId?: number | null
  ) {
    return apiRequest<InvoiceDetail>(`/api/v1/invoices/business/${businessId}`, {
      method: "POST",
      fiscalYearId,
      invalidatePrefixes: [
        `/api/v1/invoices/business/${businessId}`,
        `/api/v1/business/${businessId}/dashboard`,
        `/api/v1/products/business/${businessId}`,
        `products:${businessId}:`,
        `invoices:${businessId}:`,
      ],
      body: JSON.stringify(payload),
    });
  },

  updateInvoice(
    businessId: number,
    invoiceId: number,
    payload: CreateInvoicePayload | InvoiceCreateInput,
    fiscalYearId?: number | null
  ) {
    return apiRequest<InvoiceDetail>(
      `/api/v1/invoices/business/${businessId}/${invoiceId}`,
      {
        method: "PUT",
        fiscalYearId,
        invalidatePrefixes: [
          `/api/v1/invoices/business/${businessId}`,
          `/api/v1/business/${businessId}/dashboard`,
          `/api/v1/products/business/${businessId}`,
          `products:${businessId}:`,
          `invoices:${businessId}:`,
        ],
        body: JSON.stringify(payload),
      }
    );
  },

  deleteInvoice(businessId: number, invoiceId: number, fiscalYearId?: number | null) {
    return apiRequest<unknown>(
      `/api/v1/invoices/business/${businessId}/${invoiceId}`,
      {
        method: "DELETE",
        fiscalYearId,
        invalidatePrefixes: [
          `/api/v1/invoices/business/${businessId}`,
          `/api/v1/business/${businessId}/dashboard`,
          `/api/v1/products/business/${businessId}`,
          `products:${businessId}:`,
          `invoices:${businessId}:`,
        ],
      }
    );
  },

  getDeleteInfo(businessId: number, invoiceId: number) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/invoices/business/${businessId}/${invoiceId}/delete-info`,
      { method: "GET", cacheTtlMs: 10_000 }
    );
  },

  async downloadPdf(businessId: number, invoiceId: number, fiscalYearId?: number | null) {
    await apiDownloadFile(
      `/api/v1/invoices/business/${businessId}/${invoiceId}/pdf`,
      { method: "GET", fiscalYearId },
      `invoice-${invoiceId}.pdf`
    );
  },

  createShareLink(
    businessId: number,
    invoiceId: number,
    payload: {
      expires_in_hours?: number | null;
      max_view_count?: number | null;
      replace_existing?: boolean;
      online_payment_enabled?: boolean;
      online_payment_gateway_id?: number | null;
    } = {}
  ) {
    return apiRequest<Record<string, unknown>>(
      `/api/v1/invoices/business/${businessId}/${invoiceId}/share-link`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify(payload),
      }
    );
  },
};
