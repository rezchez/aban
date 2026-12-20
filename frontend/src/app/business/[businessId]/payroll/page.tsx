import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const PayrollPageClient = dynamic(
  () => import("@/components/pages/PayrollPageClient"),
  {
    loading: () => (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    ),
  }
);

export const metadata: Metadata = {
  title: "حقوق و دستمزد | آبان",
};

export default function PayrollPage() {
  return <PayrollPageClient />;
}
