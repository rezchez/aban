export type PaymentMethodType =
  | "cash_register"
  | "bank"
  | "card"
  | "petty_cash"
  | "transfer"
  | "other";

export type DiscountMode = "percent" | "amount";

export interface QuickSalesSettings {
  enabled?: boolean;
  auto_print_receipt?: boolean;
  allow_negative_stock?: boolean;
  default_customer_id?: number | null;
  default_cash_register_id?: number | null;
  default_warehouse_id?: number | null;
  default_price_list_id?: number | null;
  auto_create_payment_document?: boolean;
}

export interface QuickSalesCustomer {
  id: number;
  name: string;
  alias_name?: string;
  phone?: string;
  mobile?: string;
  is_customer?: boolean;
}

export interface QuickSalesWarehouse {
  id: number;
  name: string;
  code?: string;
  is_default?: boolean;
}

export interface QuickSalesCategory {
  id: number;
  name: string;
  parent_id?: number | null;
}

export interface QuickSalesAccountOption {
  id: number;
  name: string;
  type: PaymentMethodType;
  code?: string;
  balance?: number;
}

export interface QuickSalesProduct {
  id: number;
  name: string;
  code?: string;
  product_code?: string;
  tax_code?: string;
  general_barcodes?: string;
  sell_price?: number;
  price?: number;
  buy_price?: number;
  tax_rate?: number;
  vat_rate?: number;
  category_id?: number | null;
  unit_name?: string;
  image_url?: string | null;
  stock?: number;
  is_service?: boolean;
}

export interface QuickSalesCartItem {
  product: QuickSalesProduct;
  qty: number;
  unitPrice: number;
  discountMode: DiscountMode;
  discountValue: number;
  taxRate: number;
  description?: string;
}

export interface QuickSalesPaymentLine {
  id: string;
  type: PaymentMethodType;
  accountId: number | null;
  accountName: string;
  amount: number;
  reference?: string;
}

export interface QuickSalesParkedSale {
  id: string;
  createdAt: string;
  updatedAt: string;
  customer: QuickSalesCustomer | null;
  cartItems: QuickSalesCartItem[];
  payments: QuickSalesPaymentLine[];
  cashFollowsTotal: boolean;
  cashRegisterId: number | null;
  warehouseId: number | null;
  documentDate: string;
  documentDescription: string;
  globalDiscountType: DiscountMode;
  globalDiscountValue: string;
  autoCreatePaymentDocument: boolean;
  itemCount: number;
  totalAmount: number;
}

export const MAX_PARKED_SALES = 8;
export const MAX_RECENT_PRODUCTS = 10;
export const MAX_PAYMENT_LINES = 6;

export function toEnglishDigits(input: string): string {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  return input
    .replace(/[۰-۹]/g, (d) => String(persian.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d)));
}

export function formatMoney(value: number, suffix = "ریال"): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `${safe.toLocaleString("fa-IR")} ${suffix}`.trim();
}

export function parseNumberInput(raw: string): number {
  const cleaned = toEnglishDigits(raw).replace(/[,،\s]/g, "");
  if (!cleaned) return 0;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function getDisplayProductCode(p: QuickSalesProduct): string | null {
  const idStr = toEnglishDigits(String(p.id ?? "").trim());
  const looksLikeId = (v?: string | null) => {
    const t = (v ?? "").trim();
    if (!t) return true;
    return idStr !== "" && toEnglishDigits(t) === idStr;
  };

  const barcodeFirst = (p.general_barcodes ?? "")
    .split(/[\s,;|\n]+/)
    .map((s) => s.trim())
    .find(Boolean);

  for (const candidate of [p.code, p.product_code, p.tax_code, barcodeFirst]) {
    if (candidate && !looksLikeId(candidate)) return candidate.trim();
  }
  if (p.code?.trim()) return p.code.trim();
  if (p.product_code?.trim()) return p.product_code.trim();
  if (p.tax_code?.trim()) return p.tax_code.trim();
  return null;
}

export function roundMoney(value: number, decimalPlaces = 0): number {
  if (decimalPlaces <= 0) return Math.round(value);
  const f = Math.pow(10, decimalPlaces);
  return Math.round(value * f) / f;
}

export function getPaymentEpsilon(decimalPlaces = 0): number {
  if (decimalPlaces <= 0) return 0.5;
  return Math.pow(10, -decimalPlaces) / 2;
}

export function canAddPaymentLine(
  payments: QuickSalesPaymentLine[],
  enabled: boolean,
  decimalPlaces = 0,
  maxLines = MAX_PAYMENT_LINES
): boolean {
  if (!enabled) return false;
  if (payments.length >= maxLines) return false;
  const eps = getPaymentEpsilon(decimalPlaces);
  return payments.every((p) => p.amount > eps);
}

/**
 * Matches hesabixUI/hesabix_ui/lib/utils/quick_sales_payment_balance.dart
 */
export function applyPaymentAmount(
  payments: QuickSalesPaymentLine[],
  index: number,
  amount: number,
  invoiceTotal: number,
  decimalPlaces = 0
): QuickSalesPaymentLine[] {
  if (index < 0 || index >= payments.length) return [...payments];

  const eps = getPaymentEpsilon(decimalPlaces);
  const next = payments.map((p) => ({ ...p }));
  const safe = amount < 0 ? 0 : roundMoney(amount, decimalPlaces);
  next[index].amount = safe;

  const paid = next.reduce((sum, p) => sum + p.amount, 0);
  if (paid > invoiceTotal + eps) {
    let excess = roundMoney(paid - invoiceTotal, decimalPlaces);
    for (let i = next.length - 1; i >= 0; i--) {
      if (i === index) continue;
      if (excess <= eps) break;
      const reducible = next[i].amount;
      if (reducible <= eps) continue;
      const take = Math.min(reducible, excess);
      next[i].amount = roundMoney(next[i].amount - take, decimalPlaces);
      excess = roundMoney(excess - take, decimalPlaces);
    }
    if (excess > eps) {
      const capped = roundMoney(next[index].amount - excess, decimalPlaces);
      next[index].amount = capped < 0 ? 0 : capped;
    }
  }

  const editedId = next[index].id;
  return next.filter((p) => p.id === editedId || p.amount > eps);
}

export function calculateLineAmounts(item: QuickSalesCartItem) {
  const gross = item.qty * item.unitPrice;
  const rawDiscount =
    item.discountMode === "percent"
      ? (gross * Math.min(Math.max(item.discountValue, 0), 100)) / 100
      : Math.min(Math.max(item.discountValue, 0), gross);
  const netBeforeTax = Math.max(0, gross - rawDiscount);
  const tax = (netBeforeTax * Math.max(item.taxRate, 0)) / 100;
  const total = netBeforeTax + tax;
  return {
    gross: roundMoney(gross),
    discount: roundMoney(rawDiscount),
    netBeforeTax: roundMoney(netBeforeTax),
    tax: roundMoney(tax),
    total: roundMoney(total),
  };
}

export function calculateCartTotals(
  items: QuickSalesCartItem[],
  globalDiscountMode: DiscountMode,
  globalDiscountRaw: string
) {
  let subtotal = 0;
  let lineDiscounts = 0;
  let lineTax = 0;
  let itemCount = 0;

  for (const item of items) {
    const calc = calculateLineAmounts(item);
    subtotal += calc.gross;
    lineDiscounts += calc.discount;
    lineTax += calc.tax;
    itemCount += item.qty;
  }

  const afterLineDiscount = Math.max(0, subtotal - lineDiscounts);
  const gVal = parseNumberInput(globalDiscountRaw);
  const globalDiscount =
    globalDiscountMode === "percent"
      ? roundMoney((afterLineDiscount * Math.min(gVal, 100)) / 100)
      : roundMoney(Math.min(gVal, afterLineDiscount));

  const grandTotal = roundMoney(Math.max(0, afterLineDiscount - globalDiscount + lineTax));

  return {
    subtotal: roundMoney(subtotal),
    lineDiscounts: roundMoney(lineDiscounts),
    globalDiscount,
    tax: roundMoney(lineTax),
    grandTotal,
    itemCount,
  };
}

export function createId(prefix = "id"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function isParkedSaleBlank(
  sale: QuickSalesParkedSale,
  anonymousCustomerId?: number | null
): boolean {
  const isAnon =
    !sale.customer ||
    (anonymousCustomerId != null && sale.customer.id === anonymousCustomerId);
  const hasCustomPayments =
    sale.payments.length > 0 &&
    !(
      sale.cashFollowsTotal &&
      sale.payments.length === 1 &&
      sale.payments[0].type === "cash_register"
    );
  return (
    sale.cartItems.length === 0 &&
    isAnon &&
    !sale.documentDescription.trim() &&
    !sale.globalDiscountValue.trim() &&
    !hasCustomPayments
  );
}
