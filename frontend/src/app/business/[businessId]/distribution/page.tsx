import type { Metadata } from "next";
import DistributionPageClient from "@/components/pages/DistributionPageClient";

export const metadata: Metadata = {
  title: "پخش و توزیع | آبان",
};

export default function DistributionPage() {
  return <DistributionPageClient />;
}
