"use client";
import { ShieldCheck } from "lucide-react";
import { ModulePlaceholderPage } from "@/components/common/ModulePlaceholderPage";
export default function ZohalInquiriesPage() {
  return <ModulePlaceholderPage title="استعلامات رسمی" description="استعلام کد ملی، شناسه ملی، شبا و وضعیت مالیاتی" icon={<ShieldCheck className="h-6 w-6" />} />;
}
