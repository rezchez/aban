"use client";

import { Settings } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function TaxSettingsPage() {
  return (
    <DashboardShell title="تنظیمات و شرکت‌های معتمد مودیان">
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <Settings className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
        <h2 className="text-base font-bold text-slate-800">تنظیمات و شرکت‌های معتمد مودیان</h2>
        <p className="mt-1 text-xs text-slate-500">
          پیکربندی شناسه یکتای حافظه مالیاتی، کلید خصوصی و شرکت معتمد.
        </p>
      </div>
    </DashboardShell>
  );
}
