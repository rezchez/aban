"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Receipt } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function ExpenseIncomePage() {
  const searchParams = useSearchParams();
  const openAdd = searchParams.get("openAdd");
  const [tab, setTab] = useState<"expense" | "income" | "petty_cash">(
    openAdd === "petty_cash" ? "petty_cash" : "expense"
  );

  return (
    <DashboardShell title="هزینه‌ها و درآمدها">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("expense")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === "expense" ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              هزینه‌ها
            </button>
            <button
              type="button"
              onClick={() => setTab("income")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === "income" ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              درآمدها
            </button>
            <button
              type="button"
              onClick={() => setTab("petty_cash")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === "petty_cash" ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              روکش تنخواه
            </button>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {tab === "petty_cash" ? "ثبت روکش تنخواه" : tab === "income" ? "ثبت درآمد" : "ثبت هزینه"}
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Receipt className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
          <h2 className="text-base font-bold text-slate-800">
            {tab === "petty_cash" ? "روکش تنخواه" : tab === "income" ? "درآمدها" : "هزینه‌ها"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">موردی ثبت نشده است.</p>
        </div>
      </div>
    </DashboardShell>
  );
}
