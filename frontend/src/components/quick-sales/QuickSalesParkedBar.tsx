"use client";

import { Clock, PauseCircle, Plus, X } from "lucide-react";
import {
  MAX_PARKED_SALES,
  type QuickSalesParkedSale,
  formatMoney,
} from "./types";

interface QuickSalesParkedBarProps {
  parkedSales: QuickSalesParkedSale[];
  activeCartCount: number;
  activeCartTotal: number;
  onParkCurrent: () => void;
  onRestoreSale: (id: string) => void;
  onDeleteSale: (id: string) => void;
}

export function QuickSalesParkedBar({
  parkedSales,
  activeCartCount,
  activeCartTotal,
  onParkCurrent,
  onRestoreSale,
  onDeleteSale,
}: QuickSalesParkedBarProps) {
  const canPark = parkedSales.length < MAX_PARKED_SALES;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
      <div className="flex items-center gap-1.5 pl-2 text-xs font-semibold text-slate-600 border-l border-slate-200">
        <Clock className="h-3.5 w-3.5 text-amber-600" />
        <span>فروش‌های باز</span>
        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
          {parkedSales.length.toLocaleString("fa-IR")}/{MAX_PARKED_SALES.toLocaleString("fa-IR")}
        </span>
      </div>

      {/* Current active cart chip */}
      <div className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800">
        <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
        <span>سبد فعلی</span>
        <span className="font-mono text-[11px] text-indigo-600">
          ({activeCartCount.toLocaleString("fa-IR")} قلم • {formatMoney(activeCartTotal, "")})
        </span>
      </div>

      {/* Parked sales chips */}
      {parkedSales.map((sale, idx) => (
        <div
          key={sale.id}
          className="group inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/70 px-2 py-1 text-xs text-amber-900 transition hover:border-amber-300 hover:bg-amber-50"
        >
          <button
            type="button"
            onClick={() => onRestoreSale(sale.id)}
            className="flex items-center gap-1.5 text-right"
            title="بازیابی این فروش"
          >
            <PauseCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span className="font-medium truncate max-w-[120px]">
              {sale.customer?.name || `فروش معلق ${(idx + 1).toLocaleString("fa-IR")}`}
            </span>
            <span className="font-mono text-[10px] text-amber-700">
              {sale.itemCount.toLocaleString("fa-IR")}ق • {formatMoney(sale.totalAmount, "")}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onDeleteSale(sale.id)}
            className="mr-0.5 rounded p-0.5 text-amber-600 opacity-70 hover:bg-amber-200/60 hover:text-rose-600 hover:opacity-100"
            title="حذف فروش معلق"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}

      {/* Park / Hold button */}
      <button
        type="button"
        onClick={onParkCurrent}
        disabled={!canPark || activeCartCount === 0}
        className="mr-auto inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
        title="نگه داشتن سبد فعلی و شروع فروش جدید (F8)"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>پارک سبد (F8)</span>
      </button>
    </div>
  );
}
