"use client";

import { Landmark, Plus } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function LoanFacilitiesPage() {
  return (
    <DashboardShell title="تسهیلات دریافتی و اقساط">
      <div className="space-y-4">
        <div className="flex justify-end">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            تسهیلات جدید
          </button>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Landmark className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
          <h2 className="text-base font-bold text-slate-800">تسهیلات دریافتی و اقساط</h2>
          <p className="mt-1 text-xs text-slate-500">تسهیلاتی ثبت نشده است.</p>
        </div>
      </div>
    </DashboardShell>
  );
}
