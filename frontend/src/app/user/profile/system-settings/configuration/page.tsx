import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const SystemConfigurationPageClient = dynamic(
  () => import("@/components/pages/SystemConfigurationPageClient"),
  {
    loading: () => (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    ),
  }
);

export const metadata: Metadata = {
  title: "پیکربندی سیستم | آبان",
};

export default function SystemConfigurationPage() {
  return <SystemConfigurationPageClient />;
}
