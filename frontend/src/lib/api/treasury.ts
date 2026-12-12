import { apiRequest } from "@/lib/api/client";

export interface TreasuryAccount {
  id: number;
  name: string;
  code?: string;
  balance?: number;
  bank_name?: string;
  branch?: string;
  branch_name?: string;
  account_number?: string;
  shaba?: string;
  iban?: string;
  card_number?: string;
  owner?: string;
  pos_number?: string;
}

export interface CheckItem {
  id: number;
  serial?: string;
  amount?: number;
  due_date?: string;
  status?: string;
  check_type?: string;
  person_name?: string;
}

export const treasuryApi = {
  listBankAccounts(businessId: number) {
    return apiRequest<{ items?: TreasuryAccount[] }>(
      `/api/v1/bank-accounts/businesses/${businessId}/bank-accounts`,
      { method: "POST", body: JSON.stringify({ page: 1, page_size: 50 }) }
    ).then((d) => d.items ?? []);
  },

  updateBankAccount(
    accountId: number,
    payload: Partial<Omit<TreasuryAccount, "id" | "balance">>
  ) {
    return apiRequest<TreasuryAccount>(
      `/api/v1/bank-accounts/bank-accounts/${accountId}`,
      { method: "PUT", body: JSON.stringify(payload) }
    );
  },

  deleteBankAccount(accountId: number) {
    return apiRequest<unknown>(
      `/api/v1/bank-accounts/bank-accounts/${accountId}`,
      { method: "DELETE" }
    );
  },

  listCashBoxes(businessId: number) {
    return apiRequest<{ items?: TreasuryAccount[] }>(
      `/api/v1/cash-registers/businesses/${businessId}/cash-registers`,
      { method: "POST", body: JSON.stringify({ page: 1, page_size: 50 }) }
    ).then((d) => d.items ?? []);
  },

  listPettyCash(businessId: number) {
    return apiRequest<{ items?: TreasuryAccount[] }>(
      `/api/v1/petty-cash/businesses/${businessId}/petty-cash`,
      { method: "POST", body: JSON.stringify({ page: 1, page_size: 50 }) }
    ).then((d) => d.items ?? []);
  },

  listChecks(businessId: number, fiscalYearId?: number | null) {
    return apiRequest<{ items?: CheckItem[] }>(
      `/api/v1/checks/businesses/${businessId}/checks`,
      {
        method: "POST",
        body: JSON.stringify({ page: 1, page_size: 50 }),
        fiscalYearId,
      }
    ).then((d) => d.items ?? []);
  },
};
