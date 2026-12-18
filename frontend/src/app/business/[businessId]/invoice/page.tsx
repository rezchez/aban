"use client";

import { useCallback, useEffect, useState } from "react";
import { FileText, Plus, RefreshCw, Search } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId } from "@/lib/business-route";
import { apiRequest } from "@/lib/api/client";

interface InvoiceItem {
  id: number;
  code?: string | number;
  invoice_type?: string;
  person_name?: string;
  date?: string;
  total_amount?: number;
  status?: string;
}

export default function BusinessInvoicePage() {
  const businessId = useRequiredBusinessId();
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const loadInvoices = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ items?: InvoiceItem[] } | InvoiceItem[]>(
        `/api/v1/invoices/business/${businessId}/search`,
        { method: "POST", body: JSON.stringify({ take: 100, skip: 0 }) }
      );
      setInvoices(Array.isArray(res) ? res : res.items ?? []);
    } catch {
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const filtered = invoices.filter((inv) =>
    !search.trim()
      ? true
      : String(inv.code ?? "").includes(search.trim()) ||
        (inv.person_name ?? "").toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <DashboardShell title="فاکتورهای خرید و فروش">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-72">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی شماره فاکتور یا شخص..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-9 pl-3 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadInvoices}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              فاکتور جدید
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">شماره</th>
                <th className="px-4 py-3 font-semibold">نوع</th>
                <th className="px-4 py-3 font-semibold">طرف حساب</th>
                <th className="px-4 py-3 font-semibold">تاریخ</th>
                <th className="px-4 py-3 text-left font-semibold">مبلغ کل</th>
                <th className="px-4 py-3 font-semibold">وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    در حال بارگذاری...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    <FileText className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    فاکتوری یافت نشد.
                  </td>
                </tr>
              ) : (
                filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-indigo-700">{inv.code ?? inv.id}</td>
                    <td className="px-4 py-3">{inv.invoice_type || "فروش"}</td>
                    <td className="px-4 py-3">{inv.person_name || "—"}</td>
                    <td className="px-4 py-3 font-mono">{inv.date || "—"}</td>
                    <td className="px-4 py-3 text-left font-mono font-semibold">
                      {(inv.total_amount ?? 0).toLocaleString("fa-IR")}
                    </td>
                    <td className="px-4 py-3">{inv.status || "تایید شده"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
