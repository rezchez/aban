"use client";

import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { InvoiceForm } from "@/components/invoices/InvoiceForm";
import { buildBusinessPath } from "@/lib/business-route";

export default function NewInvoicePage() {
  const router = useRouter();
  const { businessId, selectedFiscalYearId } = useBusiness();

  return (
    <DashboardShell pageTitle="ثبت فاکتور جدید">
      <InvoiceForm
        businessId={businessId}
        fiscalYearId={selectedFiscalYearId}
        mode="create"
        onSaved={() => {
          router.push(buildBusinessPath(businessId, "invoice"));
        }}
      />
    </DashboardShell>
  );
}
