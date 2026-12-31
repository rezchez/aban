export interface AccountingDocument {
  id: number;
  code?: string | number | null;
  document_code?: string | number | null;
  document_date?: string | null;
  document_date_raw?: string | null;
  document_type?: string | null;
  document_type_name?: string | null;
  fiscal_year_id?: number | null;
  fiscal_year_title?: string | null;
  fiscal_year_name?: string | null;
  total_debit?: number | null;
  total_credit?: number | null;
  status?: string | null;
  status_name?: string | null;
  is_proforma?: boolean | null;
  description?: string | null;
  project_name?: string | null;
  created_by_name?: string | null;
}

export interface DocumentLine {
  id?: number;
  account_id?: number | null;
  person_id?: number | null;
  product_id?: number | null;
  bank_account_id?: number | null;
  cash_register_id?: number | null;
  petty_cash_id?: number | null;
  check_id?: number | null;
  tafsil2_id?: number | null;
  tafsil3_id?: number | null;
  quantity?: number | null;
  extra_info?: Record<string, unknown> | null;
  account_code?: string;
  account_name?: string;
  tafsil_name?: string;
  tafsir_name?: string;
  person_name?: string;
  bank_account_name?: string;
  tafsil2_name?: string;
  tafsil3_name?: string;
  description?: string;
  debit?: number;
  credit?: number;
}

export interface DocumentsResponse {
  items?: AccountingDocument[];
  total?: number;
  pagination?: {
    total?: number;
    page?: number;
    page_size?: number;
  };
}

export interface AccountOption {
  id: number;
  code: string;
  name: string;
  parentId?: number | null;
  depth?: number;
  path?: string;
  hasChildren?: boolean;
}

export interface JournalRowForm {
  key: string;
  id?: number;
  account_id: string;
  debit: string;
  credit: string;
  description: string;
  // تفضیل‌های سطر باید هنگام ویرایش حفظ شوند (شخص، بانک، صندوق، تنخواه، چک، کالا، تفضیل شناور)
  person_id: string;
  product_id: string;
  bank_account_id: string;
  cash_register_id: string;
  petty_cash_id: string;
  check_id: string;
  tafsil2_id: string;
  tafsil3_id: string;
  quantity: string;
  extra_info?: Record<string, unknown> | null;
  tafsir_label?: string;
}

export function lineTafsirLabel(ln: DocumentLine): string {
  return [
    ln.person_name,
    ln.bank_account_name,
    ln.tafsil2_name,
    ln.tafsil3_name,
    ln.tafsil_name,
  ]
    .filter(Boolean)
    .join(" / ");
}

export function formatMoney(val: number | null | undefined): string {
  if (val == null || Number.isNaN(Number(val))) return "۰";
  return Number(val).toLocaleString("fa-IR");
}

export function makeEmptyRow(idx: number): JournalRowForm {
  return {
    key: `row_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    account_id: "",
    debit: "",
    credit: "",
    description: "",
    person_id: "",
    product_id: "",
    bank_account_id: "",
    cash_register_id: "",
    petty_cash_id: "",
    check_id: "",
    tafsil2_id: "",
    tafsil3_id: "",
    quantity: "",
  };
}
