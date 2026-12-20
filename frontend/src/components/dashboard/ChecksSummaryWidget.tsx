"use client";

import { memo } from "react";

import { ArrowDownLeft, ArrowUpRight, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { CheckSummary } from "@/types/dashboard";

interface ChecksSummaryWidgetProps {
  summary: CheckSummary;
  currencySymbol?: string;
}

export const ChecksSummaryWidget = memo(function ChecksSummaryWidget({
  summary,
  currencySymbol = "ریال",
}: ChecksSummaryWidgetProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>وضعیت چک‌ها</CardTitle>
        {summary.due_soon_count > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-600">
            <Clock className="h-3.5 w-3.5" />
            {formatNumber(summary.due_soon_count)} چک نزدیک سررسید
          </span>
        )}
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">چک‌های دریافتی</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-lg font-bold text-emerald-700 dark:text-emerald-400">
            {formatCurrency(summary.receivable_amount, currencySymbol)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatNumber(summary.receivable_count)} فقره چک
          </p>
        </div>

        <div className="rounded-xl border bg-rose-500/5 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">چک‌های پرداختی</span>
            <ArrowUpRight className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-lg font-bold text-rose-700 dark:text-rose-400">
            {formatCurrency(summary.payable_amount, currencySymbol)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatNumber(summary.payable_count)} فقره چک
          </p>
        </div>
      </CardContent>
    </Card>
  );
});
