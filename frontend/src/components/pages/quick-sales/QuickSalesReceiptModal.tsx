"use client";

import { Printer, X } from "lucide-react";
import { calculateLineAmounts, formatMoney } from "@/components/quick-sales/types";
import type { SavedInvoiceSummary } from "./helpers";

interface QuickSalesReceiptModalProps {
  receipt: SavedInvoiceSummary;
  onClose: () => void;
}

export function QuickSalesReceiptModal({
  receipt,
  onClose,
}: QuickSalesReceiptModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl print:max-w-none print:shadow-none">
        <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 print:hidden">
          <h3 className="text-sm font-bold text-slate-800">فیش فروش سریع</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-slate-800">
          <div className="text-center">
            <div className="text-base font-bold">رسید فروش</div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500">
              {receipt.number ? `شماره: ${receipt.number} • ` : ""}
              تاریخ: {receipt.date}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-600">
              مشتری: {receipt.customerName}
            </div>
          </div>

          <div className="divide-y divide-dashed divide-slate-200 border-y border-dashed border-slate-300 py-2">
            {receipt.items.map((item) => {
              const line = calculateLineAmounts(item);
              return (
                <div
                  key={item.product.id}
                  className="flex items-center justify-between py-1"
                >
                  <div>
                    <div className="font-medium">{item.product.name}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {item.qty} × {formatMoney(item.unitPrice, "")}
                    </div>
                  </div>
                  <div className="font-mono font-semibold">
                    {formatMoney(line.total, "")}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span>جمع کل</span>
              <span className="font-mono">{formatMoney(receipt.subtotal)}</span>
            </div>
            {receipt.globalDiscount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>تخفیف</span>
                <span className="font-mono">
                  {formatMoney(receipt.globalDiscount)}
                </span>
              </div>
            )}
            {receipt.tax > 0 && (
              <div className="flex justify-between">
                <span>مالیات</span>
                <span className="font-mono">{formatMoney(receipt.tax)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold">
              <span>مبلغ قابل پرداخت</span>
              <span className="font-mono">{formatMoney(receipt.total)}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Printer className="h-4 w-4" />
            چاپ فیش
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
