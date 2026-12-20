import type { Metadata } from "next";
import PayrollPageClient from "@/components/pages/PayrollPageClient";

export const metadata: Metadata = {
  title: "حقوق و دستمزد | آبان",
};

export default function PayrollPage() {
  return <PayrollPageClient />;
}
