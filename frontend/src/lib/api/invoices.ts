import { apiRequest } from "@/lib/api/client";
import type { CreateInvoicePayload, InvoiceRecord } from "@/types/invoice";

export const invoicesApi = {
  searchInvoices(
    businessId: number,
    params: { page?: number; limit?: number; search?: string; fiscalYearId?: number | null } = {}
  ) {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    return apiRequest<{ items?: InvoiceRecord[]; total?: number }>(
      `/api/v1/invoices/business/${businessId}/search`,
      {
        method: "POST",
        fiscalYearId: params.fiscalYearId,
        body: JSON.stringify({
          take: limit,
          skip: (page - 1) * limit,
          ...(params.search ? { search: params.search } : {}),
        }),
      }
    ).then((d) => ({
      items: d.items ?? [],
      total: d.total ?? (d.items?.length ?? 0),
    }));
  },

  createInvoice(businessId: number, payload: CreateInvoicePayload, fiscalYearId?: number | null) {
    return apiRequest<InvoiceRecord>(`/api/v1/invoices/business/${businessId}`, {
      method: "POST",
      fiscalYearId,
      body: JSON.stringify(payload),
    });
  },
};
