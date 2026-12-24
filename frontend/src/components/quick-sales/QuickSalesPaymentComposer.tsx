"use client";

import {
  Banknote,
  CreditCard,
  Landmark,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  MAX_PAYMENT_LINES,
  type PaymentMethodType,
  type QuickSalesAccountOption,
  type QuickSalesPaymentLine,
  canAddPaymentLine,
  formatMoney,
  parseNumberInput,
} from "./types";

interface QuickSalesPaymentComposerProps {
  invoiceTotal: number;
  payments: QuickSalesPaymentLine[];
  accounts: QuickSalesAccountOption[];
  enabled: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onAddLine: (type: PaymentMethodType) => void;
  onUpdateAmount: (index: number, amount: number) => void;
  onUpdateAccount: (index: number, accountId: number | null) => void;
  onUpdateType: (index: number, type: PaymentMethodType) => void;
  onUpdateReference: (index: number, reference: string) => void;
  onRemoveLine: (index: number) => void;
  onFillRemaining: (index: number) => void;
}

const METHOD_META: Record<
  PaymentMethodType,
  { label: string; icon: typeof Banknote; chipClass: string }
> = {
  cash_register: {
    label: "صندوق (نقد)",
    icon: Banknote,
    chipClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  bank: {
    label: "بانک / کارت‌خوان",
    icon: CreditCard,
    chipClass: "border-blue-200 bg-blue-50 text-blue-700",
  },
  card: {
    label: "کارت به کارت",
    icon: CreditCard,
    chipClass: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  petty_cash: {
    label: "تنخواه",
    icon: Wallet,
    chipClass: "border-amber-200 bg-amber-50 text-amber-700",
  },
  transfer: {
    label: "حواله / واریز",
    icon: Landmark,
    chipClass: "border-cyan-200 bg-cyan-50 text-cyan-700",
  },
  other: {
    label: "سایر",
    icon: Wallet,
    chipClass: "border-slate-200 bg-slate-50 text-slate-700",
  },
};

export function QuickSalesPaymentComposer({
  invoiceTotal,
  payments,
  accounts,
  enabled,
  onToggleEnabled,
  onAddLine,
  onUpdateAmount,
  onUpdateAccount,
  onUpdateType,
  onUpdateReference,
  onRemoveLine,
  onFillRemaining,
}: QuickSalesPaymentComposerProps) {
  const paidTotal = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const remaining = Math.max(0, Math.round(invoiceTotal - paidTotal));
  const isSettled = invoiceTotal > 0 && remaining === 0;
  const allowAdd = canAddPaymentLine(payments, enabled, 0, MAX_PAYMENT_LINES);

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => onToggleEnabled(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>ثبت خودکار دریافت / تسویه</span>
        </label>
        {enabled && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              isSettled
                ? "bg-emerald-100 text-emerald-700"
                : remaining > 0
                ? "bg-amber-100 text-amber-700"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            {isSettled
              ? "تسویه کامل"
              : remaining > 0
              ? `مانده: ${formatMoney(remaining)}`
              : "بدون مبلغ"}
          </span>
        )}
      </div>

      {enabled && (
        <>
          <div className="space-y-2">
            {payments.map((line, index) => {
              const matchingAccounts = accounts.filter((a) =>
                line.type === "bank" || line.type === "card" || line.type === "transfer"
                  ? a.type === "bank" || a.type === "card" || a.type === "transfer"
                  : a.type === line.type
              );
              const dropdownAccounts =
                matchingAccounts.length > 0 ? matchingAccounts : accounts;

              return (
                <div
                  key={line.id}
                  className="rounded-lg border border-slate-200 bg-white p-2 space-y-2"
                >
                  <div className="flex items-center gap-1.5">
                    <select
                      value={line.type}
                      onChange={(e) =>
                        onUpdateType(index, e.target.value as PaymentMethodType)
                      }
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                    >
                      {(Object.keys(METHOD_META) as PaymentMethodType[]).map(
                        (m) => (
                          <option key={m} value={m}>
                            {METHOD_META[m].label}
                          </option>
                        )
                      )}
                    </select>

                    <select
                      value={line.accountId ?? ""}
                      onChange={(e) =>
                        onUpdateAccount(
                          index,
                          e.target.value ? Number(e.target.value) : null
                        )
                      }
                      className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="">حساب پیش‌فرض</option>
                      {dropdownAccounts.map((acc) => (
                        <option key={`${acc.type}-${acc.id}`} value={acc.id}>
                          {acc.name}
                        </option>
                      ))}
                    </select>

                    {payments.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveLine(index)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="حذف ردیف پرداخت"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={
                          line.amount > 0 ? line.amount.toLocaleString("en-US") : ""
                        }
                        onChange={(e) =>
                          onUpdateAmount(index, parseNumberInput(e.target.value))
                        }
                        placeholder="مبلغ (ریال)"
                        className="w-full rounded-md border border-slate-200 py-1 pr-2 pl-10 text-left font-mono text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
                      />
                      <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                        ریال
                      </span>
                    </div>

                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() => onFillRemaining(index)}
                        className="shrink-0 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        title="تکمیل مانده در این ردیف"
                      >
                        مانده
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    value={line.reference ?? ""}
                    onChange={(e) => onUpdateReference(index, e.target.value)}
                    placeholder="شماره پیگیری / مرجع (اختیاری)"
                    className="w-full rounded-md border border-slate-100 bg-slate-50 px-2 py-1 text-[11px] text-slate-600 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              disabled={!allowAdd}
              onClick={() => onAddLine("cash_register")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-700 disabled:opacity-40"
            >
              <Plus className="h-3 w-3" />
              نقد
            </button>
            <button
              type="button"
              disabled={!allowAdd}
              onClick={() => onAddLine("bank")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700 disabled:opacity-40"
            >
              <Plus className="h-3 w-3" />
              کارت‌خوان / بانک
            </button>
            <button
              type="button"
              disabled={!allowAdd}
              onClick={() => onAddLine("card")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-40"
            >
              <Plus className="h-3 w-3" />
              کارت به کارت
            </button>
          </div>
        </>
      )}
    </div>
  );
}
