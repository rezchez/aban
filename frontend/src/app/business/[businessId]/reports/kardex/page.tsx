import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const KardexReportPageClient = dynamic(
  () => import("@/components/pages/KardexReportPageClient"),
  {
    loading: () => (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    ),
  }
);

export const metadata: Metadata = {
  title: "گزارش کاردکس | آبان",
};

export default function KardexReportPage() {
  return <KardexReportPageClient />;
}
