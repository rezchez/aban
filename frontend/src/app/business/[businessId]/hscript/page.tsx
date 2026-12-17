"use client";

import { Code2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function HScriptPage() {
  return (
    <DashboardShell title="گزارش‌ساز پیشرفته">
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <Code2 className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
        <h2 className="text-base font-bold text-slate-800">گزارش‌ساز پیشرفته (HScript)</h2>
        <p className="mt-1 text-xs text-slate-500">
          طراحی و اجرای گزارش‌های سفارشی مالی و مدیریتی.
        </p>
      </div>
    </DashboardShell>
  );
}
