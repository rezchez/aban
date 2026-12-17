"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Wallet } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId } from "@/lib/business-route";
import { apiRequest } from "@/lib/api/client";

interface WalletTx {
  id: number;
  amount?: number;
  type?: string;
  description?: string;
  created_at?: string;
}

export default function BusinessWalletPage() {
  const businessId = useRequiredBusinessId();
  const [balance, setBalance] = useState<number>(0);
  const [transactions, setTransactions] = useState<WalletTx[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWallet = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ balance?: number; transactions?: WalletTx[]; items?: WalletTx[] }>(
        `/api/v1/businesses/${businessId}/wallet`,
        { method: "GET" }
      );
      setBalance(res.balance ?? 0);
      setTransactions(res.transactions ?? res.items ?? []);
    } catch {
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  return (
    <DashboardShell title="کیف پول">
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Wallet className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs text-slate-500">موجودی کیف پول</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-800">
                {balance.toLocaleString("fa-IR")} ریال
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={loadWallet}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            بروزرسانی
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="mb-4 text-sm font-bold text-slate-800">تراکنش‌های کیف پول</h3>
          {loading ? (
            <div className="py-8 text-center text-sm text-slate-500">در حال بارگذاری...</div>
          ) : transactions.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-400">تراکنشی ثبت نشده است.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <div className="font-medium text-slate-800">{tx.description || "تراکنش"}</div>
                    <div className="text-xs text-slate-400">{tx.created_at || "—"}</div>
                  </div>
                  <div className="font-mono font-bold text-slate-800">
                    {(tx.amount ?? 0).toLocaleString("fa-IR")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
