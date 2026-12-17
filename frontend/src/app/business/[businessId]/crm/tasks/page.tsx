"use client";
import { CheckSquare } from "lucide-react";
import { ModulePlaceholderPage } from "@/components/common/ModulePlaceholderPage";
export default function CrmTasksPage() {
  return <ModulePlaceholderPage title="صف کار" description="مدیریت وظایف و پیگیری‌های روزانه CRM" icon={<CheckSquare className="h-6 w-6" />} />;
}
