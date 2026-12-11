"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Plus, Trash2, Save, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { invoicesApi } from "@/lib/api/invoices";
import { getSelectedBusinessId } from "@/lib/auth";
import { formatCurrency } from "@/lib/utils";
import type { InvoiceItem } from "@/types/invoice";

export default function NewInvoicePage() {
  const router = useRouter();
  const [customerName, setCustomerName] = useState("");
  const [documentDate, setDocumentDate] = useState("1403/09/21");
  const [description, setDescription] = useState("");
  const [items, setItems] = useState<InvoiceItem[]>([
    { product_name: "", quantity: 1, unit_price: 0, total_price: 0 },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateItem(index: number, patch: Partial<InvoiceItem>) {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const next = { ...item, ...patch };
        next.total_price = Number(next.quantity || 0) * Number(next.unit_price || 0);
        return next;
      })
    );
  }

  function addItem() {
    setItems((prev) => [
      ...prev,
      { product_name: "", quantity: 1, unit_price: 0, total_price: 0 },
    ]);
  }

  function removeItem(index: number) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  const grandTotal = items.reduce((sum, item) => sum + item.total_price, 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const businessId = getSelectedBusinessId();
      if (!businessId) {
        router.replace("/businesses");
        return;
      }
      await invoicesApi.createInvoice(businessId, {
        invoice_type: "invoice_manual",
        document_date: documentDate,
        customer_name: customerName.trim(),
        description: description.trim() || undefined,
        items,
      });
      router.push("/sales");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "خطا در ثبت فاکتور (احتمالاً بک‌اند متصل نیست)"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 lg:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/sales"
            className="inline-flex items-center gap-1 rounded-xl border bg-card px-3 py-2 text-xs font-medium hover:bg-secondary"
          >
            <ArrowRight className="h-4 w-4" />
            بازگشت
          </Link>
          <h1 className="text-xl font-bold">ثبت فاکتور فروش جدید</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>اطلاعات پایه فاکتور</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">نام مشتری</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثلاً: شرکت پارس"
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-sm outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">تاریخ سند</label>
                <input
                  type="text"
                  required
                  value={documentDate}
                  onChange={(e) => setDocumentDate(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-sm outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-medium">توضیحات</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="توضیحات اختیاری فاکتور..."
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>اقلام فاکتور</CardTitle>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-secondary"
              >
                <Plus className="h-3.5 w-3.5" />
                افزودن ردیف
              </button>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-12 sm:items-end"
                >
                  <div className="space-y-1 sm:col-span-5">
                    <label className="text-xs text-muted-foreground">کالا / خدمات</label>
                    <input
                      type="text"
                      required
                      value={item.product_name}
                      onChange={(e) =>
                        updateItem(idx, { product_name: e.target.value })
                      }
                      placeholder="نام کالا"
                      className="w-full rounded-lg border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs text-muted-foreground">تعداد</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(idx, { quantity: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-3">
                    <label className="text-xs text-muted-foreground">قیمت واحد (ریال)</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={item.unit_price}
                      onChange={(e) =>
                        updateItem(idx, { unit_price: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div className="flex items-center justify-between sm:col-span-2 sm:justify-end gap-2">
                    <span className="text-xs font-semibold sm:hidden">
                      {formatCurrency(item.total_price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      disabled={items.length <= 1}
                      className="rounded-lg p-2 text-rose-600 hover:bg-rose-500/10 disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between border-t pt-4">
                <span className="text-sm font-medium">جمع کل فاکتور:</span>
                <span className="text-lg font-bold text-primary">
                  {formatCurrency(grandTotal)}
                </span>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              ثبت فاکتور
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
