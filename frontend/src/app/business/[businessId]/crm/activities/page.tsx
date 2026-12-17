"use client";
import { Activity } from "lucide-react";
import { ModulePlaceholderPage } from "@/components/common/ModulePlaceholderPage";
export default function CrmActivitiesPage() {
  return <ModulePlaceholderPage title="فعالیت‌ها" description="ثبت و پیگیری تماس‌ها، جلسات و فعالیت‌های CRM" icon={<Activity className="h-6 w-6" />} />;
}
