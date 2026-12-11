"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Landmark, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { bankingApi } from "@/lib/api/banking";
import { getSelectedBusinessId } from "@/lib/auth";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { CheckRecord, PettyCashRecord } from "@/types/banking";

const DEMO_CHECKS: CheckRecord[] = [
  {
    id: 1,
    sayadi_code: "1234567890123456",
    amount: 45000000,
    due_date: "1403/10/05",
    bank_name: "بانک ملت",
    person_name: "شرکت پارس",
    type: "receivable",
    status: "pending",
  },
  {
    id: 2,
    sayadi_code: "9876543210987654",
    amount: 18500000,
    due_date: "1403/10/12",
    bank_name: "بانک سامان",
    person_name: "فروشگاه آبان",
    type: "payable",
    status: "cashed",
  },
];

const DEMO_CASHBOXES: PettyCashRecord[] = [
  { id: 1, name: "صندوق اصلی فروشگاه", balance: 32500000, description: "تنخواه روزانه" },
  { id: 2, name: "صندوق شعبه ۲", balance: 12000000, description: "پرداخت‌های خرد" },
];

export default function BankingPage() {
  const [tab, setTab] = useState<"checks" | "cash">("checks");
  const [checks, setChecks] = useState<CheckRecord[]>(DEMO_CHECKS);
  const [cashboxes, setCashboxes] = useState<PettyCashRecord[]>(DEMO_CASHBOXES);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    const businessId = getSelectedBusinessId();
    if (!businessId) return;
    setLoading(true);
    try {
      const [cList, pList] = await Promise.all([
        bankingApi.listChecks(businessId),
        bankingApi.listPettyCash(businessId),
      ]);
      setChecks(cList);
      setCashboxes(pList);
    } catch {
      // Keep demo data when backend is unauthenticated
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="min-h-screen bg-background p-4 lg:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-xl border bg-card px-3 py-2 text-xs font-medium hover:bg-secondary"
            >
              <ArrowRight className="h-4 w-4" />
              داشبورد
            </Link>
            <div>
              <h1 className="text-xl font-bold">بانک، صندوق و چک‌ها</h1>
              <p className="text-xs text-muted-foreground">
                مدیریت چک‌های دریافتی/پرداختی و صندوق‌های تنخواه در آبان
              </p>
            </div>
          </div>

          <div className="flex gap-2 rounded-xl bg-secondary p-1">
            <button
              type="button"
              onClick={() => setTab("checks")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium ${
                tab === "checks" ? "bg-card shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Landmark className="h-3.5 w-3.5" />
              چک‌ها ({formatNumber(checks.length)})
            </button>
            <button
              type="button"
              onClick={() => setTab("cash")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium ${
                tab === "cash" ? "bg-card shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              صندوق‌ها ({formatNumber(cashboxes.length)})
            </button>
          </div>
        </div>

        {tab === "checks" ? (
          <Card>
            <CardHeader>
              <CardTitle>لیست چک‌ها</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  در حال بارگذاری...
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead>
                      <tr className="border-b text-xs text-muted-foreground">
                        <th className="py-3 px-2 font-medium">شناسه صیادی / شماره</th>
                        <th className="py-3 px-2 font-medium">نوع</th>
                        <th className="py-3 px-2 font-medium">بانک</th>
                        <th className="py-3 px-2 font-medium">سررسید</th>
                        <th className="py-3 px-2 font-medium">مبلغ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {checks.map((c) => (
                        <tr key={c.id} className="hover:bg-secondary/40">
                          <td className="py-3 px-2 font-mono text-xs">
                            {c.sayadi_code || c.check_number || `#${c.id}`}
                          </td>
                          <td className="py-3 px-2">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                c.type === "receivable"
                                  ? "bg-emerald-500/10 text-emerald-600"
                                  : "bg-rose-500/10 text-rose-600"
                              }`}
                            >
                              {c.type === "receivable" ? "دریافتی" : "پرداختی"}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-muted-foreground">
                            {c.bank_name || "—"}
                          </td>
                          <td className="py-3 px-2 text-muted-foreground">
                            {c.due_date || "—"}
                          </td>
                          <td className="py-3 px-2 font-semibold">
                            {formatCurrency(c.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {cashboxes.map((box) => (
              <Card key={box.id}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-base">{box.name}</CardTitle>
                  <Wallet className="h-4 w-4 text-primary" />
                </CardHeader>
                <CardContent className="space-y-1">
                  <p className="text-xl font-bold text-primary">
                    {formatCurrency(box.balance)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {box.description || "موجودی فعلی صندوق"}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
