"use client";

import { memo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  FilePlus2,
  Receipt,
  CreditCard,
  Users,
  Package,
  FileText,
  Landmark,
  ArrowLeftRight,
  BarChart3,
  Wallet,
  FileSpreadsheet,
  Warehouse,
  Truck,
  ShoppingCart,
  Settings,
  Network,
  ExternalLink,
  SlidersHorizontal,
  LayoutGrid,
} from "lucide-react";
import { buildBusinessPath } from "@/lib/business-route";
import { type QuickLinkResolvedItem } from "@/lib/api/dashboard";

const QuickLinksEditorModal = dynamic(
  () =>
    import("@/components/dashboard/QuickLinksEditorModal").then(
      (mod) => mod.QuickLinksEditorModal
    ),
  { ssr: false }
);

const ROUTE_NAME_MAP: Record<string, string> = {
  business_new_invoice: "invoice/new",
  business_invoice: "invoice",
  business_receipts_payments: "receipts-payments",
  business_persons: "persons",
  business_products: "products",
  business_documents: "documents",
  business_expense_income: "expense-income",
  business_transfers: "transfers",
  business_reports: "reports",
  business_accounts: "accounts",
  business_checks: "checks",
  business_warehouses: "warehouses",
  business_warehouse_docs: "warehouse-docs",
  business_quick_sales: "quick-sales",
  business_settings: "settings",
  business_crm_dashboard_page: "crm",
};

const DEFAULT_QUICK_LINKS: QuickLinkResolvedItem[] = [
  { id: "default-new-invoice", kind: "internal", title: "فاکتور جدید", icon: "note_add", route_name: "business_new_invoice" },
  { id: "default-invoice", kind: "internal", title: "فاکتورها", icon: "receipt_long", route_name: "business_invoice" },
  { id: "default-receipts", kind: "internal", title: "دریافت و پرداخت", icon: "payments", route_name: "business_receipts_payments" },
  { id: "default-persons", kind: "internal", title: "اشخاص", icon: "people", route_name: "business_persons" },
  { id: "default-products", kind: "internal", title: "کالاها و خدمات", icon: "inventory_2", route_name: "business_products" },
  { id: "default-documents", kind: "internal", title: "اسناد حسابداری", icon: "description", route_name: "business_documents" },
  { id: "default-expense-income", kind: "internal", title: "هزینه و درآمد", icon: "account_balance_wallet", route_name: "business_expense_income" },
  { id: "default-transfers", kind: "internal", title: "انتقال وجه", icon: "swap_horiz", route_name: "business_transfers" },
  { id: "default-reports", kind: "internal", title: "گزارش‌ها", icon: "assessment", route_name: "business_reports" },
  { id: "default-accounts", kind: "internal", title: "بانک و صندوق", icon: "account_balance", route_name: "business_accounts" },
  { id: "default-checks", kind: "internal", title: "چک‌ها", icon: "request_quote", route_name: "business_checks" },
  { id: "default-warehouses", kind: "internal", title: "انبارها", icon: "warehouse", route_name: "business_warehouses" },
];

function getIconComponent(iconName: string) {
  switch (iconName) {
    case "note_add":
      return FilePlus2;
    case "receipt_long":
      return Receipt;
    case "payments":
      return CreditCard;
    case "people":
      return Users;
    case "inventory_2":
      return Package;
    case "description":
      return FileText;
    case "account_balance":
      return Landmark;
    case "swap_horiz":
      return ArrowLeftRight;
    case "assessment":
      return BarChart3;
    case "account_balance_wallet":
      return Wallet;
    case "request_quote":
      return FileSpreadsheet;
    case "warehouse":
      return Warehouse;
    case "local_shipping":
      return Truck;
    case "point_of_sale":
      return ShoppingCart;
    case "settings":
      return Settings;
    case "hub":
      return Network;
    case "link":
    default:
      return ExternalLink;
  }
}

function sanitizeExternalUrl(raw?: string | null): string {
  if (!raw) return "#";
  const trimmed = raw.trim();
  if (!trimmed) return "#";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "#";
  } catch {
    return "#";
  }
}

function resolveHref(businessId: number, item: QuickLinkResolvedItem): string {
  if (item.kind === "external") {
    return sanitizeExternalUrl(item.url);
  }
  const routeName = item.route_name ?? "";
  const subPath = ROUTE_NAME_MAP[routeName] ?? routeName.replace(/^business_/, "").replace(/_/g, "-");
  return buildBusinessPath(businessId, subPath || "dashboard");
}

interface QuickLinksWidgetProps {
  businessId: number;
  data?: unknown;
  editMode?: boolean;
  onRefresh?: () => void;
}

export const QuickLinksWidget = memo(function QuickLinksWidget({
  businessId,
  data,
  editMode = false,
  onRefresh,
}: QuickLinksWidgetProps) {
  const [editorOpen, setEditorOpen] = useState(false);

  const payload =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};

  if (payload.error) {
    return (
      <div className="py-6 text-center text-sm text-rose-600">
        {String(payload.error)}
      </div>
    );
  }

  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  const apiItems: QuickLinkResolvedItem[] = rawItems
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === "object"))
    .map((e) => ({
      id: String(e.id ?? ""),
      kind: e.kind === "external" ? "external" : "internal",
      title: String(e.title ?? ""),
      icon: String(e.icon ?? "link"),
      route_name: typeof e.route_name === "string" ? e.route_name : undefined,
      url: typeof e.url === "string" ? e.url : undefined,
    }));

  const items = apiItems.length > 0 ? apiItems : DEFAULT_QUICK_LINKS;

  if (items.length === 0) {
    return (
      <>
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <LayoutGrid className="mb-3 h-10 w-10 text-muted-foreground/60" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">
            هنوز میانبری اضافه نکرده‌اید
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            در حالت ویرایش چیدمان، کاشی‌های دسترسی سریع را اضافه و مرتب کنید.
          </p>
          {editMode && (
            <button
              type="button"
              onClick={() => setEditorOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3.5 py-2 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              ویرایش میانبرها
            </button>
          )}
        </div>
        {editorOpen && (
          <QuickLinksEditorModal
            businessId={businessId}
            getIconComponent={getIconComponent}
            onClose={() => setEditorOpen(false)}
            onSaved={() => {
              setEditorOpen(false);
              onRefresh?.();
            }}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {editMode && (
          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => setEditorOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              ویرایش کاشی‌ها
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:gap-2.5 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => {
            const Icon = getIconComponent(item.icon);
            const href = resolveHref(businessId, item);
            const tileClass =
              "group flex flex-col items-center justify-center gap-2 rounded-xl border border-border/60 bg-background/60 px-2.5 py-3 text-center transition-all hover:border-primary/40 hover:bg-primary/5 sm:flex-row sm:justify-start sm:gap-3 sm:px-3.5 sm:text-right";

            if (item.kind === "external") {
              return (
                <a
                  key={item.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={tileClass}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="line-clamp-2 w-full text-xs font-medium text-foreground sm:truncate">
                    {item.title}
                  </span>
                </a>
              );
            }

            return (
              <Link key={item.id} href={href} className={tileClass}>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="line-clamp-2 w-full text-xs font-medium text-foreground sm:truncate">
                  {item.title}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {editorOpen && (
        <QuickLinksEditorModal
          businessId={businessId}
          getIconComponent={getIconComponent}
          onClose={() => setEditorOpen(false)}
          onSaved={() => {
            setEditorOpen(false);
            onRefresh?.();
          }}
        />
      )}
    </>
  );
});
