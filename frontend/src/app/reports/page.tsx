"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, PackageCheck, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { reportsApi, type PnlSummary, type StockReportItem } from "@/lib/api/reports";
import { getSelectedBusinessId } from "@/lib/auth";
import { formatCurrency, formatNumber } from "@/lib/utils";

const DEMO_PNL: PnlSummary = {
  total_revenue: 1485000000,
  total_cost: 892000000,
  gross_profit: 593000000,
  operating_expenses: 145000000,
  net_profit: 448000000,
};

const DEMO_STOCK: StockReportItem[] = [
  { id: 1, product_name: "لپ‌تاپ لنوو ThinkPad", warehouse_name: "انبار مرکزی", quantity: 12, valuation: 480000000 },
  { id: 2, product_name: "مانیتور ۲۷ اینچ ال‌جی", warehouse_name: "انبار مرکزی", quantity: 24, valuation: 264000000 },
  { id: 3, product_name: "کیبورد مکانیکال", warehouse_name: "انبار شعبه ۲", quantity: 45, valuation: 112500000 },
];

export default function ReportsPage() {
  const [tab, setTab] = useState<"pnl" | "stock">("pnl");
  const [pnl, setPnl] = useState<PnlSummary>(DEMO_PNL);
  const [stock, setStock] = useState<StockReportItem[]>(DEMO_STOCK);
  const [loading, setLoading] = useState(false);

  const loadReports = useCallback(async () => {
    const businessId = getSelectedBusinessId();
    if (!businessId) return;
    setLoading(true);
    try {
      const [stats, stockItems] = await Promise.all([
        reportsApi.getStatistics(businessId),
        reportsApi.getStockReport(businessId).catch(() => []),
      ]);
      const rev = Number(stats.total_sales ?? DEMO_PNL.total_revenue);
      const cost = Number(stats.total_purchases ?? DEMO_PNL.total_cost);
      setPnl({
        total_revenue: rev,
        total_cost: cost,
        gross_profit: rev - cost,
        operating_expenses: DEMO_PNL.operating_expenses,
        net_profit: rev - cost - DEMO_PNL.operating_expenses,
      });
      if (stockItems.length > 0) setStock(stockItems);
    } catch {
      // Keep demo data when backend is unauthenticated
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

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
              <h1 className="text-xl font-bold">گزارش‌های مالی</h1>
              <p className="text-xs text-muted-foreground">
                گزارش سود و زیان، عملکرد فروش و ارزش موجودی انبار در آبان
              </p>
            </div>
          </div>

          <div className="flex gap-2 rounded-xl bg-secondary p-1">
            <button
              type="button"
              onClick={() => setTab("pnl")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium ${
                tab === "pnl" ? "bg-card shadow-sm" : "text-muted-foreground"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              سود و زیان
            </button>
            <button
              type="button"
              onClick={() => setTab("stock")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium ${
                tab === "stock" ? "bg-card shadow-sm" : "text-muted-foreground"
              }`}
            >
              <PackageCheck className="h-3.5 w-3.5" />
              موجودی انبار
            </button>
          </div>
        </div>

        {tab === "pnl" ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                صورت سود و زیان خلاصه
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  در حال بارگذاری...
                </p>
              ) : (
                <div className="divide-y text-sm">
                  <div className="flex items-center justify-between py-3">
                    <span className="text-muted-foreground">درآمد فروش</span>
                    <span className="font-semibold text-emerald-600">
                      {formatCurrency(pnl.total_revenue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-muted-foreground">بهای تمام‌شده / خرید</span>
                    <span className="font-semibold text-rose-600">
                      {formatCurrency(pnl.total_cost)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="font-medium">سود ناخالص</span>
                    <span className="font-bold">
                      {formatCurrency(pnl.gross_profit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-muted-foreground">هزینه‌های عملیاتی</span>
                    <span className="font-semibold text-amber-600">
                      {formatCurrency(pnl.operating_expenses)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-4 text-base">
                    <span className="font-bold">سود خالص</span>
                    <span
                      className={`font-bold ${
                        pnl.net_profit >= 0 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {formatCurrency(pnl.net_profit)}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>گزارش موجودی و ارزش انبار</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="py-3 px-2 font-medium">کالا</th>
                      <th className="py-3 px-2 font-medium">انبار</th>
                      <th className="py-3 px-2 font-medium">موجودی</th>
                      <th className="py-3 px-2 font-medium">ارزش برآوردی</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {stock.map((item) => (
                      <tr key={item.id} className="hover:bg-secondary/40">
                        <td className="py-3 px-2 font-medium">{item.product_name}</td>
                        <td className="py-3 px-2 text-muted-foreground">
                          {item.warehouse_name || "انبار مرکزی"}
                        </td>
                        <td className="py-3 px-2">{formatNumber(item.quantity)}</td>
                        <td className="py-3 px-2 font-semibold">
                          {formatCurrency(item.valuation || 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
