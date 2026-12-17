"use client";

import { FileCheck2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function TaxWorkspacePage() {
  return (
    <DashboardShell title="کارپوشه سامانه مودیان">
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <FileCheck2 className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
        <h2 className="text-base font-bold text-slate-800">کارپوشه سامانه مودیان</h2>
        <p className="mt-1 text-xs text-slate-500">
          مدیریت ارسال صورتحساب‌های الکترونیکی و استعلام وضعیت در سامانه مودیان.
        </p>
      </div>
    </DashboardShell>
  );
}
