"use client";
import { Printer } from "lucide-react";
import { ModulePlaceholderPage } from "@/components/common/ModulePlaceholderPage";
export default function ReportTemplatesPage() {
  return <ModulePlaceholderPage title="قالب‌های چاپ و خروجی" description="مدیریت و سفارشی‌سازی قالب‌های چاپ فاکتور و گزارش‌ها" icon={<Printer className="h-6 w-6" />} />;
}
