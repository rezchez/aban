"use client";
import { Calendar } from "lucide-react";
import { ModulePlaceholderPage } from "@/components/common/ModulePlaceholderPage";
export default function CrmNotesCalendarPage() {
  return <ModulePlaceholderPage title="یادداشت و تقویم" description="تقویم رویدادها و یادداشت‌های CRM" icon={<Calendar className="h-6 w-6" />} />;
}
