"use client";

import { Package } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function GoodsExpenseIncomePage() {
  return (
    <DashboardShell title="کالای مصرفی و درآمدی">
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <Package className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
        <h2 className="text-base font-bold text-slate-800">کالای مصرفی و درآمدی</h2>
        <p className="mt-1 text-xs text-slate-500">
          مدیریت کالاهای مصرفی و درآمدی کسب‌وکار در این بخش انجام می‌شود.
        </p>
      </div>
    </DashboardShell>
  );
}
