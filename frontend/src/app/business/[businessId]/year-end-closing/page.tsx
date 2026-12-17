"use client";

import { Lock } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function YearEndClosingPage() {
  return (
    <DashboardShell title="بستن سال مالی">
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <Lock className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
        <h2 className="text-base font-bold text-slate-800">بستن سال مالی</h2>
        <p className="mt-1 text-xs text-slate-500">
          عملیات بستن حساب‌های موقت و انتقال مانده حساب‌های دائم به سال مالی جدید.
        </p>
      </div>
    </DashboardShell>
  );
}
