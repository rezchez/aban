"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, FileText, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { invoicesApi } from "@/lib/api/invoices";
import { getSelectedBusinessId } from "@/lib/auth";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { InvoiceRecord } from "@/types/invoice";

const DEMO_INVOICES: InvoiceRecord[] = [
  {
    id: 1042,
    invoice_number: "INV-1042",
    document_date: "1403/09/20",
    customer_name: "شرکت پارس الکترونیک",
    total_amount: 45000000,
    paid_amount: 45000000,
    status: "paid",
  },
  {
    id: 1041,
    invoice_number: "INV-1041",
    document_date: "1403/09/19",
    customer_name: "فروشگاه آنلاین آبان",
    total_amount: 28500000,
    paid_amount: 15000000,
    status: "partial",
  },
  {
    id: 1040,
    invoice_number: "INV-1040",
    document_date: "1403/09/18",
    customer_name: "آقای محمدی",
    total_amount: 12400000,
    paid_amount: 0,
    status: "unpaid",
  },
];

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  paid: { label: "تسویه‌شده", className: "bg-emerald-500/10 text-emerald-600" },
  partial: { label: "پرداخت ناقص", className: "bg-amber-500/10 text-amber-600" },
  unpaid: { label: "پرداخت‌نشده", className: "bg-rose-500/10 text-rose-600" },
  draft: { label: "پیش‌نویس", className: "bg-slate-500/10 text-slate-600" },
};

export default function SalesPage() {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(DEMO_INVOICES);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [isDemo, setIsDemo] = useState(true);

  const loadInvoices = useCallback(async (q?: string) => {
    const businessId = getSelectedBusinessId();
    if (!businessId) return;
    setLoading(true);
    try {
      const res = await invoicesApi.searchInvoices(businessId, { search: q });
      setInvoices(res.items);
      setIsDemo(false);
    } catch {
      setIsDemo(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const filtered = isDemo
    ? DEMO_INVOICES.filter(
        (inv) =>
          !search.trim() ||
          inv.customer_name?.includes(search.trim()) ||
          inv.invoice_number?.toLowerCase().includes(search.trim().toLowerCase())
      )
    : invoices;

  return (
    <div className="min-h-screen bg-background p-4 lg:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-xl border bg-card px-3 py-2 text-xs font-medium hover:bg-secondary"
            >
              <ArrowRight className="h-4 w-4" />
              داشبورد
            </Link>
            <div>
              <h1 className="text-xl font-bold">فروش و فاکتورها</h1>
              <p className="text-xs text-muted-foreground">
                مدیریت فاکتورهای فروش، وضعیت پرداخت و ثبت فاکتور جدید
              </p>
            </div>
          </div>

          <Link
            href="/sales/new"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            فاکتور فروش جدید
          </Link>
        </div>

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-primary" />
              لیست فاکتورها ({formatNumber(filtered.length)})
            </CardTitle>

            <div className="relative w-full sm:w-72">
              <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (!isDemo) loadInvoices(e.target.value);
                }}
                placeholder="جستجو شماره فاکتور یا مشتری..."
                className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
              />
            </div>
          </CardHeader>

          <CardContent>
            {loading ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                در حال بارگذاری...
              </p>
            ) : filtered.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                فاکتوری یافت نشد.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="py-3 px-2 font-medium">شماره</th>
                      <th className="py-3 px-2 font-medium">تاریخ</th>
                      <th className="py-3 px-2 font-medium">مشتری</th>
                      <th className="py-3 px-2 font-medium">مبلغ کل</th>
                      <th className="py-3 px-2 font-medium">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filtered.map((inv) => {
                      const badge =
                        STATUS_BADGE[inv.status || "draft"] || STATUS_BADGE.draft;
                      return (
                        <tr key={inv.id} className="hover:bg-secondary/40">
                          <td className="py-3 px-2 font-medium">
                            {inv.invoice_number || `#${inv.id}`}
                          </td>
                          <td className="py-3 px-2 text-muted-foreground">
                            {inv.document_date}
                          </td>
                          <td className="py-3 px-2">
                            {inv.customer_name || "مشتری عمومی"}
                          </td>
                          <td className="py-3 px-2 font-semibold">
                            {formatCurrency(inv.total_amount)}
                          </td>
                          <td className="py-3 px-2">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
