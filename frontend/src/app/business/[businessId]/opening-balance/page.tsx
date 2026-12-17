"use client";

import { BookOpen } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function OpeningBalancePage() {
  return (
    <DashboardShell title="سند افتتاحیه (اول دوره)">
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <BookOpen className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
        <h2 className="text-base font-bold text-slate-800">سند افتتاحیه (اول دوره)</h2>
        <p className="mt-1 text-xs text-slate-500">
          تنظیم مانده حساب‌های اول دوره و صدور سند افتتاحیه سال مالی.
        </p>
      </div>
    </DashboardShell>
  );
}
