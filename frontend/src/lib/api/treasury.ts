import { apiRequest } from "@/lib/api/client";

export interface TreasuryAccount {
  id: number;
  business_id?: number;
  code?: string | null;
  name: string;
  branch?: string | null;
  bank_name?: string | null;
  account_number?: string | null;
  sheba_number?: string | null;
  card_number?: string | null;
  owner_name?: string | null;
  pos_number?: string | null;
  currency_id?: number | null;
  payment_id?: string | null;
  description?: string | null;
  is_active?: boolean;
  is_default?: boolean;
  balance?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface BankAccountPayload {
  code?: string | null;
  name: string;
  branch?: string | null;
  account_number?: string | null;
  sheba_number?: string | null;
  card_number?: string | null;
  owner_name?: string | null;
  pos_number?: string | null;
  currency_id?: number | null;
  payment_id?: string | null;
  description?: string | null;
  is_active?: boolean;
  is_default?: boolean;
}

export interface BusinessCurrency {
  id: number;
  title: string;
  code: string;
  symbol?: string;
}

export interface PaginatedBankAccounts {
  items: TreasuryAccount[];
  total: number;
  page: number;
  page_size: number;
}

export interface CheckItem {
  id: number;
  serial?: string;
  check_number?: string;
  sayad_id?: string;
  amount?: number;
  issue_date?: string;
  due_date?: string;
  status?: string;
  check_type?: string;
  person_id?: number;
  person_name?: string;
  bank_name?: string;
  branch_name?: string;
  description?: string;
}

export const treasuryApi = {
  listBankAccounts(
    businessId: number,
    params?: {
      page?: number;
      page_size?: number;
      search?: string;
      is_active?: boolean;
      is_default?: boolean;
      currency_id?: number;
    }
  ) {
    return apiRequest<{ items?: TreasuryAccount[]; total?: number; page?: number; page_size?: number }>(
      `/api/v1/bank-accounts/businesses/${businessId}/bank-accounts`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({
          page: params?.page ?? 1,
          page_size: params?.page_size ?? 20,
          ...(params?.search ? { search: params.search } : {}),
          ...(params?.is_active !== undefined ? { is_active: params.is_active } : {}),
          ...(params?.is_default !== undefined ? { is_default: params.is_default } : {}),
          ...(params?.currency_id !== undefined ? { currency_id: params.currency_id } : {}),
        }),
      }
    ).then((d) => d.items ?? []);
  },

  listBankAccountsPaginated(
    businessId: number,
    params?: {
      page?: number;
      page_size?: number;
      search?: string;
      is_active?: boolean;
      is_default?: boolean;
      currency_id?: number;
    }
  ): Promise<PaginatedBankAccounts> {
    return apiRequest<{ items?: TreasuryAccount[]; total?: number; page?: number; page_size?: number }>(
      `/api/v1/bank-accounts/businesses/${businessId}/bank-accounts`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({
          page: params?.page ?? 1,
          page_size: params?.page_size ?? 20,
          ...(params?.search ? { search: params.search } : {}),
          ...(params?.is_active !== undefined ? { is_active: params.is_active } : {}),
          ...(params?.is_default !== undefined ? { is_default: params.is_default } : {}),
          ...(params?.currency_id !== undefined ? { currency_id: params.currency_id } : {}),
        }),
      }
    ).then((d) => ({
      items: d.items ?? [],
      total: d.total ?? (d.items?.length ?? 0),
      page: d.page ?? (params?.page ?? 1),
      page_size: d.page_size ?? (params?.page_size ?? 20),
    }));
  },

  createBankAccount(businessId: number, payload: BankAccountPayload) {
    return apiRequest<TreasuryAccount>(
      `/api/v1/bank-accounts/businesses/${businessId}/bank-accounts/create`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/bank-accounts/businesses/${businessId}`,
          `/api/v1/business/${businessId}/dashboard`,
        ],
        body: JSON.stringify(payload),
      }
    );
  },

  updateBankAccount(accountId: number, payload: BankAccountPayload) {
    return apiRequest<TreasuryAccount>(
      `/api/v1/bank-accounts/bank-accounts/${accountId}`,
      {
        method: "PUT",
        invalidatePrefixes: [`/api/v1/bank-accounts/`],
        body: JSON.stringify(payload),
      }
    );
  },

  deleteBankAccount(accountId: number) {
    return apiRequest<{ success?: boolean }>(
      `/api/v1/bank-accounts/bank-accounts/${accountId}`,
      {
        method: "DELETE",
        invalidatePrefixes: [`/api/v1/bank-accounts/`],
      }
    );
  },

  bulkDeleteBankAccounts(businessId: number, ids: number[]) {
    return apiRequest<{ success?: boolean }>(
      `/api/v1/bank-accounts/businesses/${businessId}/bank-accounts/bulk-delete`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/bank-accounts/businesses/${businessId}`,
          `/api/v1/business/${businessId}/dashboard`,
        ],
        body: JSON.stringify({ ids }),
      }
    );
  },

  listBusinessCurrencies(businessId: number) {
    return apiRequest<{ items?: BusinessCurrency[] } | BusinessCurrency[]>(
      `/api/v1/currencies/business/${businessId}`,
      { method: "GET", cacheTtlMs: 60_000 }
    ).then((d) => (Array.isArray(d) ? d : d.items ?? []));
  },

  listCashBoxes(businessId: number) {
    return apiRequest<{ items?: TreasuryAccount[] }>(
      `/api/v1/cash-registers/businesses/${businessId}/cash-registers`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({ page: 1, page_size: 50 }),
      }
    ).then((d) => d.items ?? []);
  },

  listCashBoxesPaginated(
    businessId: number,
    params?: {
      page?: number;
      page_size?: number;
      search?: string;
      is_active?: boolean;
      is_default?: boolean;
      currency_id?: number;
    }
  ): Promise<PaginatedBankAccounts> {
    return apiRequest<{ items?: TreasuryAccount[]; total?: number; page?: number; page_size?: number }>(
      `/api/v1/cash-registers/businesses/${businessId}/cash-registers`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({
          page: params?.page ?? 1,
          page_size: params?.page_size ?? 20,
          ...(params?.search ? { search: params.search } : {}),
          ...(params?.is_active !== undefined ? { is_active: params.is_active } : {}),
          ...(params?.is_default !== undefined ? { is_default: params.is_default } : {}),
          ...(params?.currency_id !== undefined ? { currency_id: params.currency_id } : {}),
        }),
      }
    ).then((d) => ({
      items: d.items ?? [],
      total: d.total ?? (d.items?.length ?? 0),
      page: d.page ?? (params?.page ?? 1),
      page_size: d.page_size ?? (params?.page_size ?? 20),
    }));
  },

  createCashBox(businessId: number, payload: BankAccountPayload) {
    return apiRequest<TreasuryAccount>(
      `/api/v1/cash-registers/businesses/${businessId}/cash-registers/create`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/cash-registers/businesses/${businessId}`,
          `/api/v1/business/${businessId}/dashboard`,
        ],
        body: JSON.stringify(payload),
      }
    );
  },

  updateCashBox(id: number, payload: BankAccountPayload) {
    return apiRequest<TreasuryAccount>(
      `/api/v1/cash-registers/cash-registers/${id}`,
      {
        method: "PUT",
        invalidatePrefixes: [`/api/v1/cash-registers/`],
        body: JSON.stringify(payload),
      }
    );
  },

  deleteCashBox(id: number) {
    return apiRequest<{ success?: boolean }>(
      `/api/v1/cash-registers/cash-registers/${id}`,
      {
        method: "DELETE",
        invalidatePrefixes: [`/api/v1/cash-registers/`],
      }
    );
  },

  bulkDeleteCashBoxes(businessId: number, ids: number[]) {
    return apiRequest<{ success?: boolean }>(
      `/api/v1/cash-registers/businesses/${businessId}/cash-registers/bulk-delete`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/cash-registers/businesses/${businessId}`,
          `/api/v1/business/${businessId}/dashboard`,
        ],
        body: JSON.stringify({ ids }),
      }
    );
  },

  listPettyCash(businessId: number) {
    return apiRequest<{ items?: TreasuryAccount[] }>(
      `/api/v1/petty-cash/businesses/${businessId}/petty-cash`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({ page: 1, page_size: 50 }),
      }
    ).then((d) => d.items ?? []);
  },

  listPettyCashPaginated(
    businessId: number,
    params?: {
      page?: number;
      page_size?: number;
      search?: string;
      is_active?: boolean;
      is_default?: boolean;
      currency_id?: number;
    }
  ): Promise<PaginatedBankAccounts> {
    return apiRequest<{ items?: TreasuryAccount[]; total?: number; page?: number; page_size?: number }>(
      `/api/v1/petty-cash/businesses/${businessId}/petty-cash`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({
          page: params?.page ?? 1,
          page_size: params?.page_size ?? 20,
          ...(params?.search ? { search: params.search } : {}),
          ...(params?.is_active !== undefined ? { is_active: params.is_active } : {}),
          ...(params?.is_default !== undefined ? { is_default: params.is_default } : {}),
          ...(params?.currency_id !== undefined ? { currency_id: params.currency_id } : {}),
        }),
      }
    ).then((d) => ({
      items: d.items ?? [],
      total: d.total ?? (d.items?.length ?? 0),
      page: d.page ?? (params?.page ?? 1),
      page_size: d.page_size ?? (params?.page_size ?? 20),
    }));
  },

  createPettyCash(businessId: number, payload: BankAccountPayload) {
    return apiRequest<TreasuryAccount>(
      `/api/v1/petty-cash/businesses/${businessId}/petty-cash/create`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/petty-cash/businesses/${businessId}`,
          `/api/v1/business/${businessId}/dashboard`,
        ],
        body: JSON.stringify(payload),
      }
    );
  },

  updatePettyCash(id: number, payload: BankAccountPayload) {
    return apiRequest<TreasuryAccount>(
      `/api/v1/petty-cash/petty-cash/${id}`,
      {
        method: "PUT",
        invalidatePrefixes: [`/api/v1/petty-cash/`],
        body: JSON.stringify(payload),
      }
    );
  },

  deletePettyCash(id: number) {
    return apiRequest<{ success?: boolean }>(
      `/api/v1/petty-cash/petty-cash/${id}`,
      {
        method: "DELETE",
        invalidatePrefixes: [`/api/v1/petty-cash/`],
      }
    );
  },

  bulkDeletePettyCash(businessId: number, ids: number[]) {
    return apiRequest<{ success?: boolean }>(
      `/api/v1/petty-cash/businesses/${businessId}/petty-cash/bulk-delete`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/petty-cash/businesses/${businessId}`,
          `/api/v1/business/${businessId}/dashboard`,
        ],
        body: JSON.stringify({ ids }),
      }
    );
  },

  listChecks(businessId: number, fiscalYearId?: number | null) {
    return apiRequest<{ items?: CheckItem[] }>(
      `/api/v1/checks/businesses/${businessId}/checks`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify({ page: 1, page_size: 50 }),
        fiscalYearId,
      }
    ).then((d) => d.items ?? []);
  },
};
