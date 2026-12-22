export interface CurrencyItem {
  id: number;
  code?: string;
  name?: string;
  title?: string;
  symbol?: string;
  is_default?: boolean;
  decimal_places?: number;
}

export interface SimpleOption {
  id: number;
  code?: string | number | null;
  name: string;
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
  line_id?: number;
  document_id?: number;
  document_date?: string | null;
  document_code?: string | null;
  reference_code?: string | null;
  document_type?: string | null;
  document_type_name?: string | null;
  description?: string | null;
  line_description?: string | null;
  document_description?: string | null;
  account_id?: number;
  account_code?: string | null;
  account_name?: string | null;
  account_type?: string | null;
  group_account_id?: number | null;
  group_account_code?: string | null;
  group_account_name?: string | null;
  general_account_id?: number | null;
  general_account_code?: string | null;
  general_account_name?: string | null;
  subsidiary_account_id?: number | null;
  subsidiary_account_code?: string | null;
  subsidiary_account_name?: string | null;
  detail_account_id?: number | null;
  detail_account_code?: string | null;
  detail_account_name?: string | null;
  person_id?: number | null;
  person_name?: string | null;
  person_code?: string | null;
  counterpart_name?: string | null;
  counterpart_code?: string | null;
  floating_tafsil_type?: string | null;
  floating_tafsil_code?: string | null;
  floating_tafsil_name?: string | null;
  tafsil2_id?: number | null;
  tafsil2_code?: string | null;
  tafsil2_name?: string | null;
  tafsil3_id?: number | null;
  tafsil3_code?: string | null;
  tafsil3_name?: string | null;
  check_id?: number | null;
  check_number?: string | null;
  debit?: number | string | null;
  credit?: number | string | null;
  debit_amount?: number | string | null;
  credit_amount?: number | string | null;
  native_debit?: number | string | null;
  native_credit?: number | string | null;
  document_currency_id?: number | null;
  document_currency_code?: string | null;
  document_currency_symbol?: string | null;
  document_currency_decimal_places?: number;
  base_currency_decimal_places?: number;
  amounts_in_base?: boolean;
  balance?: number | string | null;
  balance_type?: "debit" | "credit" | "balanced" | "filtered" | string;
  account_balance?: number | string | null;
  account_balance_type?: "debit" | "credit" | "balanced" | "filtered" | string;
  is_abnormal_at_row?: boolean;
  aggregated_line_count?: number;
  [key: string]: unknown;
}

export interface GeneralLedgerGroup {
  account_id?: number;
  account_code?: string;
  account_name?: string;
  account_level?: string;
  account_type?: string;
  normal_balance?: "debit" | "credit" | "any" | string;
  general_account_id: number;
  general_account_code: string;
  general_account_name: string;
  opening_balance: number;
  opening_balance_type: "debit" | "credit" | "balanced" | string;
  opening_debit?: number;
  opening_credit?: number;
  total_debit: number;
  total_credit: number;
  net_movement?: number;
  closing_balance: number;
  closing_balance_type: "debit" | "credit" | "balanced" | string;
  closing_debit?: number;
  closing_credit?: number;
  abnormal_balance?: boolean;
  had_intra_period_abnormal?: boolean;
  row_count: number;
  document_count?: number;
  items?: GeneralLedgerRow[];
}

export interface GeneralLedgerSummary {
  opening_balance?: number | string;
  opening_balance_type?: string;
  opening_debit?: number | string;
  opening_credit?: number | string;
  true_opening_balance?: number | string;
  true_opening_balance_type?: string;
  total_debit?: number | string;
  total_credit?: number | string;
  net_movement?: number | string;
  closing_balance?: number | string;
  closing_balance_type?: string;
  closing_debit?: number | string;
  closing_credit?: number | string;
  balance_valid?: boolean;
  balance_applicable?: boolean;
  balance_diff?: number | string;
  is_filtered_view?: boolean;
  filtered_total_debit?: number | string;
  filtered_total_credit?: number | string;
  filtered_net?: number | string;
  amounts_in_base?: boolean;
  base_currency_code?: string;
  base_currency_symbol?: string;
  base_currency_decimal_places?: number;
  document_count?: number;
  line_count?: number;
  account_count?: number;
  abnormal_group_count?: number;
}

export interface GeneralLedgerPageSummary {
  brought_forward_balance?: number | null;
  brought_forward_balance_type?: string;
  page_debit?: number;
  page_credit?: number;
  carried_forward_balance?: number | null;
  carried_forward_balance_type?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface ElectronicPreviewData {
  ready_to_export: boolean;
  mode: "detailed" | "daily_aggregated";
  balance_valid: boolean;
  balance_diff: number;
  total_debit: number;
  total_credit: number;
  row_count: number;
  both_debit_credit_count: number;
  missing_general_account_count: number;
  non_rial_doc_count: number;
  recommended_format: "xlsx" | "csv";
  used_base_conversion: boolean;
  warnings: string[];
  errors: string[];
  preview_rows: {
    general_account_code: string;
    general_account_name: string;
    subsidiary_account_code: string;
    subsidiary_account_name: string;
    detail_account_code: string;
    detail_account_name: string;
    debit: number | null;
    credit: number | null;
    date: string;
  }[];
}

export type ViewMode = "review" | "ledger" | "electronic";
export type ReviewLevel = "group" | "general" | "subsidiary" | "detail" | "floating_tafsil";
export type BalanceScope = "with_balance" | "with_turnover" | "all";
export type DetailMode = "full" | "summary_with_opening" | "summary_without_opening";
export type DescriptionMode = "line" | "document" | "combined";
export type TableDensity = "compact" | "normal";
export type ElectronicMode = "detailed" | "daily_aggregated";

export interface ColumnVisibility {
  rowNumber: boolean;
  referenceCode: boolean;
  documentType: boolean;
  accountHierarchy: boolean;
  floatingTafsil: boolean;
  tafsil23: boolean;
  description: boolean;
}

export const DEFAULT_COLUMN_VISIBILITY: ColumnVisibility = {
  rowNumber: true,
  referenceCode: false,
  documentType: true,
  accountHierarchy: true,
  floatingTafsil: true,
  tafsil23: false,
  description: true,
};

export interface BreadcrumbEntry {
  label: string;
  code?: string;
  accountId?: number | null;
  level: ReviewLevel;
  viewMode: ViewMode;
}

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
  { key: "year_end_closing", label: "بستن حساب‌ها / اختتامیه" },
  { key: "person_balance", label: "تعدیل مانده اشخاص" },
  { key: "manual", label: "سند دستی" },
  { key: "check_endorse", label: "واگذاری چک" },
  { key: "check_clear", label: "وصول چک" },
  { key: "check_pay", label: "پرداخت چک" },
  { key: "check_return", label: "برگشت چک" },
  { key: "check_bounce", label: "برگشت خوردن چک" },
  { key: "check_deposit", label: "واریز به حساب" },
  { key: "check_delete", label: "حذف چک" },
];

export const REVIEW_LEVEL_OPTIONS: { key: ReviewLevel; label: string }[] = [
  { key: "group", label: "گروه" },
  { key: "general", label: "کل" },
  { key: "subsidiary", label: "معین" },
  { key: "detail", label: "تفصیلی" },
  { key: "floating_tafsil", label: "تفصیلی شناور" },
];

export function formatLedgerNumber(val: unknown, decimalPlaces = 0): string {
  if (val === null || val === undefined || val === "") return "0";
  const n = typeof val === "number" ? val : Number(String(val).replace(/,/g, ""));
  if (!Number.isFinite(n)) return "0";
  const dp = Math.max(0, Math.min(6, Number.isFinite(decimalPlaces) ? decimalPlaces : 0));
  return n.toLocaleString("en-US", {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  });
}

export function balanceNatureLabel(balanceType?: string | null, amount?: number): string {
  if (balanceType === "debit") return "بد";
  if (balanceType === "credit") return "بس";
  if (balanceType === "filtered") return "—";
  if (balanceType === "balanced") return "تسویه";
  if (typeof amount === "number") {
    if (amount > 0) return "بد";
    if (amount < 0) return "بس";
    return "تسویه";
  }
  return "—";
}

export function floatingTafsilTypeLabel(t?: string | null): string {
  if (t === "person") return "شخص";
  if (t === "bank_account") return "بانک";
  if (t === "cash_register") return "صندوق";
  if (t === "petty_cash") return "تنخواه";
  if (t === "product") return "کالا";
  if (t === "check") return "چک";
  return "";
}

export function natureBadgeClasses(btype?: string | null): string {
  if (btype === "debit") {
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25";
  }
  if (btype === "credit") {
    return "bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25";
  }
  if (btype === "balanced") {
    return "bg-muted text-muted-foreground border border-border";
  }
  return "bg-muted text-muted-foreground border border-border";
}
