"use client";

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

export function KpiCards({ statistics }: KpiCardsProps) {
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
            <CardContent className="flex items-center justify-between p-5">
              <div className="space-y-1.5">
                <p className="text-sm text-muted-foreground">{item.title}</p>
                <p className="text-xl font-bold tracking-tight">{item.value}</p>
              </div>
              <div className={`rounded-xl p-3 ${item.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
