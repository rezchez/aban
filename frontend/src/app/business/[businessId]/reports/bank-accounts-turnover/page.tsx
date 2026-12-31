"use client";

import { useEffect, useMemo, useState } from "react";
import { ReportPageTemplate, type ReportColumnDef } from "@/components/reports/ReportPageTemplate";
import { apiRequest } from "@/lib/api/client";
import { useRequiredBusinessId } from "@/lib/business-route";

interface BankAccountOption {
  id: number;
  name?: string;
  code?: string;
  bank_name?: string;
}

const COLUMNS: ReportColumnDef[] = [
  { key: "document_date", label: "تاریخ" },
  { key: "document_type_name", label: "نوع سند" },
  { key: "document_code", label: "شماره سند" },
  { key: "bank_account_code", label: "کد حساب" },
  { key: "bank_account_name", label: "نام حساب" },
  { key: "deposit", label: "واریز", isMoney: true, align: "left" },
  { key: "withdrawal", label: "برداشت", isMoney: true, align: "left" },
  { key: "balance", label: "مانده", isMoney: true, align: "left" },
  { key: "description", label: "توضیحات" },
];

export default function Page() {
  const businessId = useRequiredBusinessId();
  const [bankAccounts, setBankAccounts] = useState<BankAccountOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    let active = true;
    async function loadAccounts() {
      try {
        const res = await apiRequest<{
          data?: { items?: BankAccountOption[] } | BankAccountOption[];
          items?: BankAccountOption[];
        }>(`/api/v1/bank-accounts/businesses/${businessId}/bank-accounts`, {
          method: "POST",
          body: JSON.stringify({ take: 1000, skip: 0 }),
        });
        if (!active) return;
        const data = res?.data;
        const items = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(res?.items)
              ? res.items
              : [];
        setBankAccounts(items.filter((x) => typeof x?.id === "number"));
      } catch {
        // ignore bank account list fetch errors
      }
    }
    void loadAccounts();
    return () => {
      active = false;
    };
  }, [businessId]);

  const toggleAccount = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const extraQueryParams = useMemo(
    () => (selectedIds.length > 0 ? { bank_account_ids: selectedIds } : undefined),
    [selectedIds]
  );

  const filterSlot =
    bankAccounts.length > 0 ? (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-600">حساب بانکی:</span>
        <button
          type="button"
          onClick={() => setSelectedIds([])}
          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
            selectedIds.length === 0
              ? "border-blue-600 bg-blue-600 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          همه حساب‌ها
        </button>
        {bankAccounts.map((acc) => {
          const active = selectedIds.includes(acc.id);
          const label = [acc.code, acc.name || acc.bank_name].filter(Boolean).join(" - ") || `#${acc.id}`;
          return (
            <button
              key={acc.id}
              type="button"
              onClick={() => toggleAccount(acc.id)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <ReportPageTemplate
      reportKey="bank-accounts-turnover"
      title="گردش حساب‌های بانکی"
      description="ریز واریزها، برداشت‌ها و مانده حساب‌های بانکی"
      endpoint="/api/v1/bank-accounts/businesses/{businessId}/reports/bank-accounts-turnover"
      columns={COLUMNS}
      extraQueryParams={extraQueryParams}
      filterSlot={filterSlot}
    />
  );
}
