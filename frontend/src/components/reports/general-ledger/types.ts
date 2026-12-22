export interface CurrencyItem {
  id: number;
  code?: string;
  name?: string;
  title?: string;
  symbol?: string;
  is_default?: boolean;
  decimal_places?: number;
}

export interface FlatAccountOption {
  id: number;
  code: string;
  name: string;
  depth: number;
  levelLabel: string;
  accountType?: string;
}

export interface GeneralLedgerRow {
  document_id?: number;
  document_date?: string | null;
  document_code?: string | null;
  document_type?: string | null;
  document_type_name?: string | null;
  description?: string | null;
  account_id?: number;
  account_code?: string | null;
  account_name?: string | null;
  general_account_id?: number | null;
  general_account_code?: string | null;
  general_account_name?: string | null;
  subsidiary_account_id?: number | null;
  subsidiary_account_code?: string | null;
  subsidiary_account_name?: string | null;
  detail_account_id?: number | null;
  detail_account_code?: string | null;
  detail_account_name?: string | null;
  person_name?: string | null;
  counterpart_name?: string | null;
  counterpart_code?: string | null;
  debit?: number | string | null;
  credit?: number | string | null;
  debit_amount?: number | string | null;
  credit_amount?: number | string | null;
  balance?: number | string | null;
  balance_type?: "debit" | "credit" | "balanced" | string;
  account_balance?: number | string | null;
  account_balance_type?: "debit" | "credit" | "balanced" | string;
  [key: string]: unknown;
}

export interface GeneralLedgerGroup {
  general_account_id: number;
  general_account_code: string;
  general_account_name: string;
  opening_balance: number;
  opening_balance_type: "debit" | "credit" | "balanced" | string;
  total_debit: number;
  total_credit: number;
  closing_balance: number;
  closing_balance_type: "debit" | "credit" | "balanced" | string;
  row_count: number;
  items?: GeneralLedgerRow[];
}

export interface GeneralLedgerSummary {
  opening_balance?: number | string;
  opening_balance_type?: string;
  total_debit?: number | string;
  total_credit?: number | string;
  closing_balance?: number | string;
  closing_balance_type?: string;
  balance_valid?: boolean;
  balance_diff?: number | string;
  amounts_in_base?: boolean;
}

export interface GeneralLedgerPageSummary {
  brought_forward_balance?: number;
  brought_forward_balance_type?: string;
  page_debit?: number;
  page_credit?: number;
  carried_forward_balance?: number;
  carried_forward_balance_type?: string;
}

export type ViewMode = "standard" | "electronic";

export const DOCUMENT_TYPES: { key: string; label: string }[] = [
  { key: "invoice_sales", label: "فاکتور فروش" },
  { key: "invoice_sales_return", label: "برگشت از فروش" },
  { key: "invoice_purchase", label: "فاکتور خرید" },
  { key: "invoice_purchase_return", label: "برگشت از خرید" },
  { key: "invoice_production", label: "فاکتور تولید" },
  { key: "invoice_direct_consumption", label: "مصرف مستقیم" },
  { key: "invoice_waste", label: "ضایعات" },
  { key: "receipt", label: "دریافت" },
  { key: "payment", label: "پرداخت" },
  { key: "transfer", label: "انتقال" },
  { key: "expense", label: "هزینه" },
  { key: "income", label: "درآمد" },
  { key: "expense_income", label: "درآمد/هزینه" },
  { key: "opening_balance", label: "تراز افتتاحیه" },
  { key: "manual", label: "سند دستی" },
  { key: "check_endorse", label: "پاسخگویی چک" },
  { key: "check_clear", label: "وصول چک" },
  { key: "check_pay", label: "پرداخت چک" },
  { key: "check_return", label: "برگشت چک" },
  { key: "check_bounce", label: "برگشت خوردن چک" },
  { key: "check_deposit", label: "واریز به حساب" },
  { key: "check_delete", label: "حذف چک" },
];

export function formatLedgerNumber(val: unknown, decimalPlaces = 0): string {
  if (val === null || val === undefined || val === "") return "0";
  const n = typeof val === "number" ? val : Number(String(val).replace(/,/g, ""));
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  });
}

export function balanceNatureLabel(balanceType?: string | null, amount?: number): string {
  if (balanceType === "debit") return "بد";
  if (balanceType === "credit") return "بس";
  if (balanceType === "balanced") return "-";
  if (typeof amount === "number") {
    if (amount > 0) return "بد";
    if (amount < 0) return "بس";
  }
  return "-";
}
