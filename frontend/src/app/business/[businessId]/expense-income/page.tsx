import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const ExpenseIncomePageClient = dynamic(
  () => import("@/components/pages/ExpenseIncomePageClient"),
  {
    loading: () => (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    ),
  }
);

export const metadata: Metadata = {
  title: "هزینه و درآمد | آبان",
};

export default function ExpenseIncomePage() {
  return <ExpenseIncomePageClient />;
}
