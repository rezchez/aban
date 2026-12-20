import type { Metadata } from "next";
import ReportTemplatesPageClient from "@/components/pages/ReportTemplatesPageClient";

export const metadata: Metadata = {
  title: "قالب‌های گزارش | آبان",
};

export default function ReportTemplatesPage() {
  return <ReportTemplatesPageClient />;
}
