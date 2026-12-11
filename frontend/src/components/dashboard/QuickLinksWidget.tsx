"use client";

import Link from "next/link";
import { useOptionalBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath } from "@/lib/business-route";
import {
  FilePlus2,
  Receipt,
  Landmark,
  UserPlus,
  BarChart3,
  PackagePlus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const DEFAULT_LINKS = [
  {
    id: "sales-invoice",
    title: "فاکتور فروش جدید",
    href: "/sales/new",
    icon: FilePlus2,
    color: "text-emerald-600 bg-emerald-500/10 hover:bg-emerald-500/20",
  },
  {
    id: "sales-list",
    title: "لیست فاکتورها",
    href: "/sales",
    icon: Receipt,
    color: "text-blue-600 bg-blue-500/10 hover:bg-blue-500/20",
  },
  {
    id: "checks",
    title: "بانک و چک‌ها",
    href: "/banking",
    icon: Landmark,
    color: "text-amber-600 bg-amber-500/10 hover:bg-amber-500/20",
  },
  {
    id: "new-person",
    title: "ثبت شخص جدید",
    href: "/persons/new",
    icon: UserPlus,
    color: "text-violet-600 bg-violet-500/10 hover:bg-violet-500/20",
  },
  {
    id: "new-product",
    title: "کالا / خدمت جدید",
    href: "/products/new",
    icon: PackagePlus,
    color: "text-cyan-600 bg-cyan-500/10 hover:bg-cyan-500/20",
  },
  {
    id: "reports",
    title: "گزارش‌های مالی",
    href: "/reports",
    icon: BarChart3,
    color: "text-slate-600 bg-slate-500/10 hover:bg-slate-500/20",
  },
];

export function QuickLinksWidget() {
  const businessCtx = useOptionalBusiness();
  const businessId = businessCtx?.businessId;

  const links = DEFAULT_LINKS.map((item) => {
    if (!businessId) return item;
    if (item.id === "new-person") {
      return { ...item, href: buildBusinessPath(businessId, "persons/new") };
    }
    if (item.id === "new-product") {
      return { ...item, href: buildBusinessPath(businessId, "products/new") };
    }
    return item;
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>دسترسی سریع</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.id}
                href={link.href}
                className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-transparent p-4 text-center transition-all ${link.color}`}
              >
                <Icon className="h-6 w-6" />
                <span className="text-xs font-medium text-foreground">
                  {link.title}
                </span>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
