"use client";

import { memo } from "react";

import { useState } from "react";
import { BarChart3, List } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { TopProductItem } from "@/types/dashboard";

interface TopProductsWidgetProps {
  products: TopProductItem[];
  currencySymbol?: string;
}

export const TopProductsWidget = memo(function TopProductsWidget({
  products,
  currencySymbol = "ریال",
}: TopProductsWidgetProps) {
  const [view, setView] = useState<"bar" | "list">("bar");
  const maxAmount = Math.max(...products.map((p) => p.total_amount), 1);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>پرفروش‌ترین کالاها</CardTitle>
        <div className="flex items-center gap-1 rounded-lg border p-0.5">
          <button
            type="button"
            onClick={() => setView("bar")}
            className={`rounded-md p-1.5 text-xs ${
              view === "bar"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            title="نمودار"
          >
            <BarChart3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            className={`rounded-md p-1.5 text-xs ${
              view === "list"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            title="لیست"
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            داده‌ای برای نمایش وجود ندارد.
          </p>
        ) : view === "bar" ? (
          <div className="space-y-3">
            {products.map((item) => {
              const widthPct = Math.max((item.total_amount / maxAmount) * 100, 4);
              return (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{item.name}</span>
                    <span className="text-muted-foreground">
                      {formatCurrency(item.total_amount, currencySymbol)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="divide-y">
            {products.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    تعداد فروش: {formatNumber(item.quantity)}
                  </p>
                </div>
                <span className="font-semibold">
                  {formatCurrency(item.total_amount, currencySymbol)}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
});
