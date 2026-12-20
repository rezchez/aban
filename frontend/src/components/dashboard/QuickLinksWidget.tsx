"use client";

import { useCallback, useEffect, useState } from "react";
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
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  X,
  Loader2,
  Link2,
} from "lucide-react";
import { buildBusinessPath } from "@/lib/business-route";
import {
  dashboardApi,
  type QuickLinkPresetOption,
  type QuickLinkResolvedItem,
  type QuickLinkStoredItem,
} from "@/lib/api/dashboard";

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

export function QuickLinksWidget({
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

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => {
            const Icon = getIconComponent(item.icon);
            const href = resolveHref(businessId, item);
            const tileClass =
              "group flex items-center gap-3 rounded-xl border border-border/60 bg-background/60 px-3.5 py-3 text-right transition-all hover:border-primary/40 hover:bg-primary/5";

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
                  <span className="truncate text-xs font-medium text-foreground">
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
                <span className="truncate text-xs font-medium text-foreground">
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

function QuickLinksEditorModal({
  businessId,
  onClose,
  onSaved,
}: {
  businessId: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presets, setPresets] = useState<QuickLinkPresetOption[]>([]);
  const [items, setItems] = useState<QuickLinkStoredItem[]>([]);

  const [extTitle, setExtTitle] = useState("");
  const [extUrl, setExtUrl] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [presetsRes, rawRes] = await Promise.all([
        dashboardApi.getQuickLinkPresets(businessId),
        dashboardApi.getQuickLinks(businessId),
      ]);
      setPresets(presetsRes);
      setItems(Array.isArray(rawRes?.items) ? rawRes.items : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بارگذاری میانبرها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const moveItem = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const updateTitle = (id: string, value: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        if (it.kind === "external") {
          return { ...it, title: value };
        }
        return { ...it, title_override: value };
      })
    );
  };

  const addPreset = (preset: QuickLinkPresetOption) => {
    const newId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [
      ...prev,
      {
        id: newId,
        kind: "preset",
        preset_id: preset.id,
      },
    ]);
  };

  const addExternal = () => {
    const trimmedUrl = extUrl.trim();
    if (!trimmedUrl) return;
    const newId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `ext-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [
      ...prev,
      {
        id: newId,
        kind: "external",
        url: trimmedUrl,
        title: extTitle.trim() || "لینک",
      },
    ]);
    setExtTitle("");
    setExtUrl("");
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await dashboardApi.putQuickLinks(businessId, items);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره میانبرها");
    } finally {
      setSaving(false);
    }
  };

  const presetMap = new Map(presets.map((p) => [p.id, p]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-border bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-3.5">
          <h3 className="text-base font-semibold text-foreground">
            ویرایش دسترسی سریع
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {/* Current items */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  کاشی‌های فعلی ({items.length})
                </p>
                {items.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    هنوز کاشی‌ای انتخاب نشده است.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {items.map((it, idx) => {
                      const preset = it.preset_id ? presetMap.get(it.preset_id) : undefined;
                      const displayTitle =
                        it.kind === "external"
                          ? it.title ?? ""
                          : it.title_override ?? preset?.title ?? it.preset_id ?? "";
                      return (
                        <div
                          key={it.id}
                          className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/60 p-2.5"
                        >
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              onClick={() => moveItem(idx, -1)}
                              disabled={idx === 0}
                              className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                              title="بالا"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItem(idx, 1)}
                              disabled={idx === items.length - 1}
                              className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                              title="پایین"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <input
                              type="text"
                              value={displayTitle}
                              onChange={(e) => updateTitle(it.id, e.target.value)}
                              placeholder={preset?.title ?? "عنوان"}
                              className="w-full rounded-lg border border-border/60 bg-background px-2.5 py-1 text-xs text-foreground focus:border-primary focus:outline-none"
                            />
                            {it.kind === "external" && it.url && (
                              <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                                {it.url}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => removeItem(it.id)}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                            title="حذف"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add from presets */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  افزودن از میانبرهای آماده
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((p) => {
                    const Icon = getIconComponent(p.icon);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addPreset(p)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs text-foreground hover:border-primary/40 hover:bg-primary/5 transition-colors"
                      >
                        <Icon className="h-3.5 w-3.5 text-primary" />
                        <span>{p.title}</span>
                        <Plus className="h-3 w-3 text-muted-foreground" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Add external link */}
              <div className="space-y-2 rounded-xl border border-border/60 bg-muted/20 p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Link2 className="h-3.5 w-3.5" />
                  افزودن لینک خارجی
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={extTitle}
                    onChange={(e) => setExtTitle(e.target.value)}
                    placeholder="عنوان لینک"
                    className="rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                  />
                  <input
                    type="url"
                    value={extUrl}
                    onChange={(e) => setExtUrl(e.target.value)}
                    placeholder="https://example.com"
                    dir="ltr"
                    className="rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={addExternal}
                  disabled={!extUrl.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  افزودن لینک
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border/60 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={loading || saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            ذخیره
          </button>
        </div>
      </div>
    </div>
  );
}
