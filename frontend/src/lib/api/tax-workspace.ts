import { apiRequest } from "@/lib/api/client";

export interface TaxHealthCheckItem {
  ok?: boolean;
  message?: string;
}

export interface TaxHealthResponse {
  healthy?: boolean;
  checks?: Record<string, TaxHealthCheckItem>;
}

export interface TaxWorkspaceRow {
  id: number;
  code?: string | number | null;
  document_type?: string | null;
  document_type_name?: string | null;
  document_date?: string | null;
  total_amount?: number | null;
  tax_amount?: number | null;
  person_name?: string | null;
  counterparty?: string | null;
  tax_status?: string | null;
  tax_id?: string | null;
  reference_number?: string | null;
  reference_invoice_id?: number | null;
  tax_cancelled_in_modian?: boolean | null;
  tax_error_message?: string | null;
  tax_last_error?: string | null;
  tax_validation_errors?: unknown;
  [key: string]: unknown;
}

export interface TaxWorkspaceSearchParams {
  page?: number;
  limit?: number;
  search?: string;
  document_type?: string;
  tax_status?: string;
  from_date?: string;
  to_date?: string;
  fiscalYearId?: number | null;
}

export interface TaxWorkspaceSearchResponse {
  items: TaxWorkspaceRow[];
  total: number;
  page: number;
  limit: number;
  status_counts: Record<string, number>;
}

export interface TaxActionResponse {
  job_id?: string;
  message?: string;
  [key: string]: unknown;
}

export async function getTaxWorkspaceHealth(
  businessId: number,
  fiscalYearId?: number | null
): Promise<TaxHealthResponse> {
  return apiRequest<TaxHealthResponse>(
    `/invoices/business/${businessId}/tax-workspace/health`,
    { cacheTtlMs: 15000, fiscalYearId }
  );
}

export async function searchTaxWorkspace(
  businessId: number,
  params: TaxWorkspaceSearchParams = {}
): Promise<TaxWorkspaceSearchResponse> {
  const { fiscalYearId, ...body } = params;
  const raw = await apiRequest<Record<string, unknown>>(
    `/invoices/business/${businessId}/tax-workspace/search`,
    { skipCacheInvalidation: true,
      method: "POST",
      fiscalYearId,
      body: JSON.stringify({
        page: body.page ?? 1,
        limit: body.limit ?? 20,
        ...(body.search ? { search: body.search } : {}),
        ...(body.document_type ? { document_type: body.document_type } : {}),
        ...(body.tax_status ? { tax_status: body.tax_status } : {}),
        ...(body.from_date ? { from_date: body.from_date } : {}),
        ...(body.to_date ? { to_date: body.to_date } : {}),
      }),
    }
  );

  const items = Array.isArray(raw.items)
    ? (raw.items as TaxWorkspaceRow[])
    : Array.isArray(raw.rows)
      ? (raw.rows as TaxWorkspaceRow[])
      : Array.isArray(raw.data)
        ? (raw.data as TaxWorkspaceRow[])
        : [];

  const summary = raw.summary as Record<string, unknown> | undefined;
  const rawCounts =
    (summary?.status_counts as Record<string, unknown> | undefined) ??
    (raw.status_counts as Record<string, unknown> | undefined) ??
    {};

  const status_counts: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawCounts)) {
    status_counts[k] = typeof v === "number" ? v : Number(v) || 0;
  }

  return {
    items,
    total: Number(raw.total ?? items.length) || 0,
    page: Number(raw.page ?? body.page ?? 1) || 1,
    limit: Number(raw.limit ?? body.limit ?? 20) || 20,
    status_counts,
  };
}

export async function runTaxQuickAction(
  businessId: number,
  action: string,
  fiscalYearId?: number | null
): Promise<TaxActionResponse> {
  return apiRequest<TaxActionResponse>(
    `/invoices/business/${businessId}/tax-workspace/quick-actions`,
    { invalidatePrefixes: [`/api/v1/tax`],
      method: "POST",
      fiscalYearId,
      body: JSON.stringify({ action }),
    }
  );
}

export async function sendSingleToTaxSystem(
  businessId: number,
  invoiceId: number,
  fiscalYearId?: number | null
): Promise<TaxActionResponse> {
  return apiRequest<TaxActionResponse>(
    `/invoices/business/${businessId}/${invoiceId}/tax-workspace/send-to-system`,
    { invalidatePrefixes: [`/api/v1/tax`], method: "POST", fiscalYearId }
  );
}

export async function sendBatchToTaxSystem(
  businessId: number,
  invoiceIds: number[],
  fiscalYearId?: number | null
): Promise<TaxActionResponse> {
  return apiRequest<TaxActionResponse>(
    `/invoices/business/${businessId}/tax-workspace/send-to-system-batch`,
    { invalidatePrefixes: [`/api/v1/tax`],
      method: "POST",
      fiscalYearId,
      body: JSON.stringify({ invoice_ids: invoiceIds }),
    }
  );
}

export async function removeSingleFromTaxWorkspace(
  businessId: number,
  invoiceId: number,
  fiscalYearId?: number | null
): Promise<TaxActionResponse> {
  return apiRequest<TaxActionResponse>(
    `/invoices/business/${businessId}/${invoiceId}/tax-workspace/remove`,
    { invalidatePrefixes: [`/api/v1/tax`], method: "POST", fiscalYearId }
  );
}

export async function removeBatchFromTaxWorkspace(
  businessId: number,
  invoiceIds: number[],
  fiscalYearId?: number | null
): Promise<TaxActionResponse> {
  return apiRequest<TaxActionResponse>(
    `/invoices/business/${businessId}/tax-workspace/remove-batch`,
    { invalidatePrefixes: [`/api/v1/tax`],
      method: "POST",
      fiscalYearId,
      body: JSON.stringify({ invoice_ids: invoiceIds }),
    }
  );
}

export async function inquireTaxStatusBatch(
  businessId: number,
  invoiceIds: number[],
  fiscalYearId?: number | null
): Promise<TaxActionResponse> {
  return apiRequest<TaxActionResponse>(
    `/invoices/business/${businessId}/tax-workspace/inquire-status`,
    { invalidatePrefixes: [`/api/v1/tax`],
      method: "POST",
      fiscalYearId,
      body: JSON.stringify({ invoice_ids: invoiceIds }),
    }
  );
}

export async function validateTaxBatch(
  businessId: number,
  invoiceIds: number[],
  fiscalYearId?: number | null
): Promise<TaxActionResponse> {
  return apiRequest<TaxActionResponse>(
    `/invoices/business/${businessId}/tax-workspace/validate-batch`,
    { skipCacheInvalidation: true,
      method: "POST",
      fiscalYearId,
      body: JSON.stringify({ invoice_ids: invoiceIds }),
    }
  );
}

export async function sendTaxRowAction(
  businessId: number,
  invoiceId: number,
  endpointSuffix: string,
  fiscalYearId?: number | null
): Promise<TaxActionResponse> {
  return apiRequest<TaxActionResponse>(
    `/invoices/business/${businessId}/${invoiceId}/tax-workspace/${endpointSuffix}`,
    { invalidatePrefixes: [`/api/v1/tax`], method: "POST", fiscalYearId }
  );
}
