"use client";
import { GitBranch } from "lucide-react";
import { ModulePlaceholderPage } from "@/components/common/ModulePlaceholderPage";
export default function CrmProcessDefinitionsPage() {
  return <ModulePlaceholderPage title="فرایندها و مراحل قیف" description="تعریف مراحل قیف فروش و فرایندهای CRM" icon={<GitBranch className="h-6 w-6" />} />;
}
