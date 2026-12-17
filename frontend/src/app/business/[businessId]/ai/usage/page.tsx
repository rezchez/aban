"use client";
import { BarChart2 } from "lucide-react";
import { ModulePlaceholderPage } from "@/components/common/ModulePlaceholderPage";
export default function AiUsagePage() {
  return <ModulePlaceholderPage title="آمار استفاده" description="گزارش مصرف توکن و درخواست‌های هوش مصنوعی" icon={<BarChart2 className="h-6 w-6" />} />;
}
