import type { Metadata } from "next";
import NewInvoicePageClient from "@/components/pages/NewInvoicePageClient";

export const metadata: Metadata = {
  title: "فاکتور جدید | آبان",
};

export default function NewInvoicePage() {
  return <NewInvoicePageClient />;
}
