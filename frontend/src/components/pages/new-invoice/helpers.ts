export type InvoiceTypeOption =
  | "invoice_sales"
  | "invoice_sales_return"
  | "invoice_purchase"
  | "invoice_purchase_return";

export type WarehouseMode = "posted" | "draft" | "none";

export interface LineRow {
  key: string;
  product_id: number | null;
  product_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  discount_type: "percent" | "amount";
  discount_value: number;
  tax_rate: number;
  warehouse_id: number | null;
  description: string;
}

export interface ExtraRow {
  key: string;
  type: "add" | "deduct";
  title: string;
  amount: number;
  tax_rate: number;
  account: string;
}

export interface TransactionRow {
  key: string;
  method: string;
  amount: number;
  date: string;
  description: string;
}

export const INVOICE_TYPES: {
  value: InvoiceTypeOption;
  label: string;
  partyLabel: string;
  movement: "in" | "out";
}[] = [
  { value: "invoice_sales", label: "فروش", partyLabel: "طرف حساب", movement: "out" },
  { value: "invoice_sales_return", label: "برگشت از فروش", partyLabel: "طرف حساب", movement: "in" },
  { value: "invoice_purchase", label: "خرید", partyLabel: "تامین‌کننده", movement: "in" },
  { value: "invoice_purchase_return", label: "برگشت از خرید", partyLabel: "تامین‌کننده", movement: "out" },
];

export const DEFAULT_TAGS = [
  "فروش سایت",
  "دیجیکالا",
  "باسلام",
  "اسنپ‌شاپ",
  "اسنپ‌فود",
  "فروش حضوری",
  "آگهی دیوار",
  "سایر",
];

export function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}

export function createEmptyRow(defaultWarehouseId: number | null): LineRow {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    product_id: null,
    product_name: "",
    unit: "عدد",
    quantity: 1,
    unit_price: 0,
    discount_type: "percent",
    discount_value: 0,
    tax_rate: 0,
    warehouse_id: defaultWarehouseId,
    description: "",
  };
}

export function calcLine(row: LineRow) {
  const qty = Math.max(0, Number(row.quantity) || 0);
  const price = Math.max(0, Number(row.unit_price) || 0);
  const gross = qty * price;
  const discVal = Math.max(0, Number(row.discount_value) || 0);
  const discount =
    row.discount_type === "percent"
      ? Math.min(gross, (gross * Math.min(100, discVal)) / 100)
      : Math.min(gross, discVal);
  const afterDiscount = Math.max(0, gross - discount);
  const taxRate = Math.max(0, Math.min(100, Number(row.tax_rate) || 0));
  const tax = (afterDiscount * taxRate) / 100;
  const total = afterDiscount + tax;
  return { gross, discount, tax, total };
}
