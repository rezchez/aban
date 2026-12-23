import { apiRequest } from "@/lib/api/client";

export type ExpenseIncomeDocumentType = "expense" | "income";

export type ExpenseIncomeTransactionType =
  | "bank"
  | "cash_register"
  | "petty_cash"
  | "check"
  | "check_expense"
  | "person"
  | "account";

export interface ExpenseIncomeItemLine {
  id?: number;
  account_id: number;
  account_name?: string | null;
  account_code?: string | null;
  amount: number;
  description?: string | null;
}

export interface ExpenseIncomeCounterpartyLine {
  id?: number;
  transaction_type: ExpenseIncomeTransactionType;
  transaction_type_name?: string | null;
  amount: number;
  transaction_date: string;
  description?: string | null;
  commission?: number | null;
  bank_account_id?: number | null;
  bank_account_name?: string | null;
  bank_id?: number | null;
  bank_name?: string | null;
  cash_register_id?: number | null;
  cash_register_name?: string | null;
  petty_cash_id?: number | null;
  petty_cash_name?: string | null;
  check_id?: number | null;
  check_number?: string | null;
  person_id?: number | null;
  person_name?: string | null;
  account_id?: number | null;
  account_name?: string | null;
}

export interface ExpenseIncomeDocument {
  id: number;
  code: string;
  document_type: ExpenseIncomeDocumentType;
  document_type_name?: string | null;
  document_date: string;
  currency_id: number;
  currency_code?: string | null;
  total_amount: number;
  description?: string | null;
  project_id?: number | null;
  project_name?: string | null;
  item_lines: ExpenseIncomeItemLine[];
  counterparty_lines: ExpenseIncomeCounterpartyLine[];
  item_lines_count?: number;
  counterparty_lines_count?: number;
  created_by_name?: string | null;
  registered_at?: string | null;
  extra_info?: Record<string, unknown> | null;
}

export interface ExpenseIncomeListParams {
  page?: number;
  pageSize?: number;
  documentType?: ExpenseIncomeDocumentType | null;
  fromDate?: string | null;
  toDate?: string | null;
  search?: string | null;
  sortBy?: string;
  sortDesc?: boolean;
}

export interface ExpenseIncomePagination {
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface ExpenseIncomeListResponse {
  items: ExpenseIncomeDocument[];
  pagination: ExpenseIncomePagination;
}

export interface ExpenseIncomePayload {
  document_type: ExpenseIncomeDocumentType;
  document_date: string;
  currency_id: number;
  description?: string;
  project_id?: number;
  extra_info?: Record<string, unknown>;
  item_lines: {
    account_id: number;
    amount: number;
    description?: string;
  }[];
  counterparty_lines: {
    transaction_type: ExpenseIncomeTransactionType;
    amount: number;
    transaction_date: string;
    description?: string;
    commission?: number;
    bank_account_id?: number;
    bank_account_name?: string;
    bank_id?: number;
    bank_name?: string;
    cash_register_id?: number;
    cash_register_name?: string;
    petty_cash_id?: number;
    petty_cash_name?: string;
    check_id?: number;
    check_number?: string;
    person_id?: number;
    person_name?: string;
    account_id?: number;
    account_name?: string;
  }[];
}

export function isPettyCashReportDoc(doc: ExpenseIncomeDocument): boolean {
  if (doc.extra_info && (doc.extra_info as Record<string, unknown>).is_petty_cash_report === true) {
    return true;
  }
  return (doc.counterparty_lines ?? []).some((l) => l.transaction_type === "petty_cash");
}

export function getTransactionTypeLabel(type: string): string {
  switch (type) {
    case "bank":
      return "بانک";
    case "cash_register":
      return "صندوق";
    case "petty_cash":
      return "تنخواه‌گردان";
    case "check":
      return "چک";
    case "check_expense":
      return "خرج چک";
    case "person":
      return "شخص";
    case "account":
      return "حساب";
    default:
      return type;
  }
}

export function getCounterpartyDisplayName(line: ExpenseIncomeCounterpartyLine): string {
  switch (line.transaction_type) {
    case "bank":
      return line.bank_account_name || line.bank_name || "بانک";
    case "cash_register":
      return line.cash_register_name || "صندوق";
    case "petty_cash":
      return line.petty_cash_name || "تنخواه‌گردان";
    case "check":
    case "check_expense":
      return line.check_number ? `چک ${line.check_number}` : "چک";
    case "person":
      return line.person_name || "شخص";
    case "account":
      return line.account_name || "حساب";
    default:
      return getTransactionTypeLabel(line.transaction_type);
  }
}

export const expenseIncomeApi = {
  async list(
    businessId: number,
    params: ExpenseIncomeListParams = {}
  ): Promise<ExpenseIncomeListResponse> {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 20;
    const res = await apiRequest<{
      items?: ExpenseIncomeDocument[];
      pagination?: ExpenseIncomePagination;
    }>(`/api/v1/businesses/${businessId}/expense-income`, {
      method: "POST",
      skipCacheInvalidation: true,
      body: JSON.stringify({
        take: pageSize,
        skip: (page - 1) * pageSize,
        sort_by: params.sortBy ?? "document_date",
        sort_desc: params.sortDesc ?? true,
        ...(params.search ? { search: params.search } : {}),
        ...(params.documentType ? { document_type: params.documentType } : {}),
        ...(params.fromDate ? { from_date: params.fromDate } : {}),
        ...(params.toDate ? { to_date: params.toDate } : {}),
      }),
    });

    const items = Array.isArray(res?.items) ? res.items : [];
    const total = res?.pagination?.total ?? items.length;
    const pagination: ExpenseIncomePagination = res?.pagination ?? {
      total,
      page,
      per_page: pageSize,
      total_pages: Math.max(1, Math.ceil(total / pageSize)),
      has_next: page * pageSize < total,
      has_prev: page > 1,
    };
    return { items, pagination };
  },

  async getById(documentId: number): Promise<ExpenseIncomeDocument> {
    return apiRequest<ExpenseIncomeDocument>(`/api/v1/expense-income/${documentId}`, {
      method: "GET",
      cacheTtlMs: 15_000,
    });
  },

  async create(businessId: number, payload: ExpenseIncomePayload): Promise<ExpenseIncomeDocument> {
    return apiRequest<ExpenseIncomeDocument>(
      `/api/v1/businesses/${businessId}/expense-income/create`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/businesses/${businessId}/expense-income`,
          `/api/v1/business/${businessId}/dashboard`,
          `expense-income:${businessId}:`,
        ],
        body: JSON.stringify(payload),
      }
    );
  },

  async update(
    documentId: number,
    payload: Omit<ExpenseIncomePayload, "document_type">
  ): Promise<ExpenseIncomeDocument> {
    return apiRequest<ExpenseIncomeDocument>(`/api/v1/expense-income/${documentId}`, {
      method: "PUT",
      invalidatePrefixes: [`/api/v1/expense-income`, `expense-income:`],
      body: JSON.stringify(payload),
    });
  },

  async delete(documentId: number): Promise<void> {
    await apiRequest(`/api/v1/expense-income/${documentId}`, {
      method: "DELETE",
      invalidatePrefixes: [`/api/v1/expense-income`, `expense-income:`],
    });
  },

  async bulkDelete(documentIds: number[]): Promise<void> {
    await apiRequest(`/api/v1/expense-income/bulk-delete`, {
      method: "POST",
      invalidatePrefixes: [`/api/v1/expense-income`, `expense-income:`],
      body: JSON.stringify({ document_ids: documentIds }),
    });
  },
};
