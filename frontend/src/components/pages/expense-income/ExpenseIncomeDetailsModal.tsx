"use client";

import { X } from "lucide-react";
import {
  getCounterpartyDisplayName,
  getTransactionTypeLabel,
  isPettyCashReportDoc,
  type ExpenseIncomeDocument,
} from "@/lib/api/expense-income";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";

interface ExpenseIncomeDetailsModalProps {
  doc: ExpenseIncomeDocument;
  onClose: () => void;
  onEdit: (doc: ExpenseIncomeDocument) => void;
  formatAmount: (val: number | null | undefined) => string;
  formatDateFa: (iso: string | null | undefined) => string;
}

export function ExpenseIncomeDetailsModal({
  doc,
  onClose,
  onEdit,
  formatAmount,
  formatDateFa,
}: ExpenseIncomeDetailsModalProps) {
  useBodyScrollLock(true);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-bold text-slate-800">
            جزئیات سند {doc.code || `#${doc.id}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 text-xs">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
            <div>
              <span className="text-slate-500">نوع: </span>
              <span className="font-semibold text-slate-800">
                {isPettyCashReportDoc(doc)
                  ? "روکش تنخواه"
                  : doc.document_type === "income"
                  ? "درآمد"
                  : "هزینه"}
              </span>
            </div>
            <div>
              <span className="text-slate-500">تاریخ: </span>
              <span className="font-semibold text-slate-800">
                {formatDateFa(doc.document_date)}
              </span>
            </div>
            <div>
              <span className="text-slate-500">مبلغ کل: </span>
              <span className="font-bold text-indigo-700">
                {formatAmount(doc.total_amount)}
              </span>
            </div>
            <div>
              <span className="text-slate-500">شرح: </span>
              <span className="font-medium text-slate-800">
                {doc.description || "—"}
              </span>
            </div>
          </div>

          <div>
            <h4 className="mb-2 font-bold text-slate-700">
              ردیف‌های هزینه / درآمد
            </h4>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {(doc.item_lines ?? []).map((l, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-2"
                >
                  <span>{l.account_name || `حساب #${l.account_id}`}</span>
                  <span className="font-semibold">{formatAmount(l.amount)}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="mb-2 font-bold text-slate-700">
              طرف‌حساب‌ها / تنخواه‌گردان
            </h4>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {(doc.counterparty_lines ?? []).map((l, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-2"
                >
                  <span>
                    {getTransactionTypeLabel(l.transaction_type)} —{" "}
                    {getCounterpartyDisplayName(l)}
                  </span>
                  <span className="font-semibold">{formatAmount(l.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={() => onEdit(doc)}
            className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            ویرایش
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
