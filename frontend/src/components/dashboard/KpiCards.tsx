"use client";

import { memo } from "react";

import {
  TrendingUp,
  ShoppingBag,
  Users,
  ArrowLeftRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { BusinessStatistics } from "@/types/dashboard";

interface KpiCardsProps {
  statistics: BusinessStatistics;
}

export const KpiCards = memo(function KpiCards({ statistics }: KpiCardsProps) {
  const currencySymbol = statistics.currency?.symbol || "ریال";

  const items = [
    {
      title: "مجموع فروش",
      value: formatCurrency(statistics.total_sales, currencySymbol),
      icon: TrendingUp,
      color: "text-emerald-600 bg-emerald-500/10",
    },
    {
      title: "مجموع خرید",
      value: formatCurrency(statistics.total_purchases, currencySymbol),
      icon: ShoppingBag,
      color: "text-blue-600 bg-blue-500/10",
    },
    {
      title: "اعضای فعال",
      value: `${formatNumber(statistics.active_members)} نفر`,
      icon: Users,
      color: "text-violet-600 bg-violet-500/10",
    },
    {
      title: "تراکنش‌های اخیر",
      value: `${formatNumber(statistics.recent_transactions)} مورد`,
      icon: ArrowLeftRight,
      color: "text-amber-600 bg-amber-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.title} className="transition-shadow hover:shadow-md">
            <CardContent className="flex items-center justify-between gap-2 p-5">
              <div className="min-w-0 space-y-1.5">
                <p className="text-sm text-muted-foreground">{item.title}</p>
                <p className="break-words text-lg font-bold tracking-tight tabular-nums sm:text-xl">{item.value}</p>
              </div>
              <div className={`shrink-0 rounded-xl p-3 ${item.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
});
