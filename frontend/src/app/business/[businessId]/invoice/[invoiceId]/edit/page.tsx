"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { InvoiceForm } from "@/components/invoices/InvoiceForm";
import { buildBusinessPath } from "@/lib/business-route";
import { invoicesApi, type InvoiceDetail } from "@/lib/api/invoices";

export default function EditInvoicePage() {
  const router = useRouter();
  const params = useParams();
  const { businessId, selectedFiscalYearId } = useBusiness();
  const rawId = Array.isArray(params?.invoiceId) ? params.invoiceId[0] : params?.invoiceId;
  const invoiceId = rawId ? Number(rawId) : NaN;

  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadInvoice = useCallback(async () => {
    if (!Number.isFinite(invoiceId) || invoiceId <= 0) {
      setError("شناسه فاکتور نامعتبر است.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await invoicesApi.getInvoice(businessId, invoiceId, selectedFiscalYearId);
      setInvoice(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات فاکتور");
    } finally {
      setLoading(false);
    }
  }, [businessId, invoiceId, selectedFiscalYearId]);

  useEffect(() => {
    void loadInvoice();
  }, [loadInvoice]);

  return (
    <DashboardShell pageTitle="ویرایش فاکتور">
      <div className="space-y-4" dir="rtl">
        <div className="flex items-center justify-between">
          <Link
            href={buildBusinessPath(businessId, "invoice")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            بازگشت به فاکتورها
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
            <Loader2 className="ml-2 h-5 w-5 animate-spin text-indigo-600" />
            در حال بارگذاری فاکتور...
          </div>
        ) : error || !invoice ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error || "فاکتور یافت نشد."}</span>
          </div>
        ) : (
          <InvoiceForm
            key={invoice.id}
            businessId={businessId}
            fiscalYearId={selectedFiscalYearId}
            mode="edit"
            invoiceId={invoice.id}
            initialInvoice={invoice}
            onSaved={() => {
              router.push(buildBusinessPath(businessId, "invoice"));
            }}
          />
        )}
      </div>
    </DashboardShell>
  );
}
