import type { QuickSalesCartItem } from "@/components/quick-sales/types";

export type SaveAction = "none" | "save" | "saveAndPrint";

export interface SavedInvoiceSummary {
  id?: number;
  number?: string | number;
  code?: string;
  total: number;
  date: string;
  customerName: string;
  items: QuickSalesCartItem[];
  globalDiscount: number;
  tax: number;
  subtotal: number;
}

export function normalizeArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === "object") {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.results)) return obj.results as T[];
  }
  return [];
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
