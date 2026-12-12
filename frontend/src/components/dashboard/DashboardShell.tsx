"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useSidebarState } from "@/lib/use-sidebar-state";
import { useOptionalBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath, parseBusinessId } from "@/lib/business-route";
import { authApi, type LoginResponse } from "@/lib/api/auth";
import { getAuthToken } from "@/lib/auth";
import {
  LayoutDashboard,
  FileText,
  Package,
  Users,
  Landmark,
  BarChart3,
  FolderTree,
  SlidersHorizontal,
  ListChecks,
  QrCode,
  Menu,
  X,
  Calendar,
  RefreshCw,
  Building2,
  LogIn,
  User,
  ChevronDown,
  Search,
  ShoppingBag,
  Wallet,
  PiggyBank,
  Banknote,
  ShoppingCart,
  Receipt,
  Warehouse,
  Store,
  ClipboardCheck,
  ArrowUpDown,
  ArrowLeftRight,
  TrendingUp,
  ClipboardList,
  Factory,
  BookOpen,
  Play,
  Lock,
  Scale,
  Code,
  BadgeCheck,
  Handshake,
  CheckSquare,
  PhoneCall,
  History,
  UserSearch,
  MessageSquare,
  GitBranch,
  Mail,
  Bot,
  Sparkles,
  Workflow,
  Truck,
  Gift,
  ShieldCheck,
  Wrench,
  FolderOpen,
  Settings,
  Printer,
  FileSpreadsheet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { FiscalYear } from "@/types/dashboard";

interface DashboardShellProps {
  pageTitle?: string;
  businessName?: string;
  fiscalYears?: FiscalYear[];
  selectedFiscalYearId?: number | null;
  onSelectFiscalYear?: (id: number) => void;
  onRefresh?: () => void;
  isLoading?: boolean;
  children: React.ReactNode;
}

interface NavSimpleItem {
  type: "simple";
  key: string;
  label: string;
  icon: LucideIcon;
  tail: string;
  section?: string;
}

interface NavSeparatorItem {
  type: "separator";
  key: string;
  label: string;
}

interface NavGroupItem {
  type: "group";
  key: string;
  label: string;
  icon: LucideIcon;
  section?: string;
  children: NavSimpleItem[];
}

type BusinessNavEntry = NavSimpleItem | NavSeparatorItem | NavGroupItem;

const BUSINESS_NAV_ITEMS: BusinessNavEntry[] = [
  {
    type: "simple",
    key: "dashboard",
    label: "داشبورد مدیریت",
    icon: LayoutDashboard,
    tail: "dashboard",
  },
  {
    type: "separator",
    key: "sep_practical_tools",
    label: "اطلاعات پایه",
  },
  {
    type: "simple",
    key: "persons",
    label: "اشخاص و طرف‌حساب‌ها",
    icon: Users,
    tail: "persons",
    section: "people",
  },
  {
    type: "group",
    key: "group:products",
    label: "کالاها و خدمات",
    icon: Package,
    children: [
      {
        type: "simple",
        key: "products",
        label: "کالاها و خدمات",
        icon: ShoppingBag,
        tail: "products",
        section: "products",
      },
      {
        type: "simple",
        key: "categories",
        label: "گروه‌بندی کالاها",
        icon: FolderTree,
        tail: "categories",
        section: "categories",
      },
      {
        type: "simple",
        key: "product-attributes",
        label: "ویژگی‌های کالا",
        icon: SlidersHorizontal,
        tail: "product-attributes",
        section: "product_attributes",
      },
      {
        type: "simple",
        key: "catalog-spec-fields",
        label: "قالب مشخصات تأمین",
        icon: ListChecks,
        tail: "catalog-spec-fields",
        section: "products",
      },
      {
        type: "simple",
        key: "barcode-labels",
        label: "برچسب بارکد",
        icon: QrCode,
        tail: "barcode-labels",
        section: "barcode_labels",
      },
    ],
  },
  {
    type: "group",
    key: "group:accounts",
    label: "بانک، صندوق و تنخواه",
    icon: Landmark,
    children: [
      {
        type: "simple",
        key: "accounts",
        label: "حساب‌های بانکی",
        icon: Wallet,
        tail: "accounts",
        section: "bank_accounts",
      },
      {
        type: "simple",
        key: "cash-box",
        label: "صندوق‌ها",
        icon: PiggyBank,
        tail: "cash-box",
        section: "cash_box",
      },
      {
        type: "simple",
        key: "petty-cash",
        label: "تنخواه‌گردان‌ها",
        icon: Banknote,
        tail: "petty-cash",
        section: "petty_cash",
      },
      {
        type: "simple",
        key: "wallet",
        label: "کیف پول",
        icon: Wallet,
        tail: "wallet",
      },
    ],
  },
  {
    type: "separator",
    key: "sep_trade_inventory",
    label: "خرید، فروش و انبار",
  },
  {
    type: "simple",
    key: "quick-sales",
    label: "فروش سریع (صندوق)",
    icon: ShoppingCart,
    tail: "quick-sales",
    section: "invoices",
  },
  {
    type: "simple",
    key: "invoice",
    label: "فاکتورهای خرید و فروش",
    icon: Receipt,
    tail: "invoice",
    section: "invoices",
  },
  {
    type: "group",
    key: "group:warehouses",
    label: "انبار و موجودی کالا",
    icon: Warehouse,
    children: [
      {
        type: "simple",
        key: "warehouses",
        label: "انبارها",
        icon: Store,
        tail: "warehouses",
        section: "warehouses",
      },
      {
        type: "simple",
        key: "warehouse-docs",
        label: "اسناد و حواله‌های انبار",
        icon: FileText,
        tail: "warehouse-docs",
        section: "warehouses",
      },
      {
        type: "simple",
        key: "stock-count",
        label: "انبارگردانی",
        icon: ClipboardCheck,
        tail: "stock-count",
        section: "warehouses",
      },
      {
        type: "simple",
        key: "goods-expense-income",
        label: "کالای مصرفی و درآمدی",
        icon: Package,
        tail: "goods-expense-income",
        section: "warehouses",
      },
    ],
  },
  {
    type: "separator",
    key: "sep_treasury",
    label: "خزانه‌داری",
  },
  {
    type: "simple",
    key: "receipts-payments",
    label: "دریافت و پرداخت",
    icon: ArrowUpDown,
    tail: "receipts-payments",
  },
  {
    type: "simple",
    key: "checks",
    label: "مدیریت چک‌ها",
    icon: FileSpreadsheet,
    tail: "checks",
  },
  {
    type: "simple",
    key: "transfers",
    label: "انتقال بین حساب‌ها",
    icon: ArrowLeftRight,
    tail: "transfers",
  },
  {
    type: "simple",
    key: "loan-facilities",
    label: "تسهیلات دریافتی و اقساط",
    icon: Landmark,
    tail: "loan-facilities",
  },
  {
    type: "simple",
    key: "expense-income",
    label: "هزینه‌ها و درآمدها",
    icon: TrendingUp,
    tail: "expense-income",
  },
  {
    type: "simple",
    key: "petty-cash-report",
    label: "ثبت روکش تنخواه",
    icon: ClipboardList,
    tail: "expense-income?openAdd=petty_cash",
  },
  {
    type: "separator",
    key: "sep_accounting",
    label: "حسابداری و مالیات",
  },
  {
    type: "simple",
    key: "documents",
    label: "اسناد حسابداری",
    icon: FileText,
    tail: "documents",
  },
  {
    type: "simple",
    key: "advanced-production",
    label: "تولید پیشرفته",
    icon: Factory,
    tail: "advanced-production",
  },
  {
    type: "group",
    key: "group:chart-of-accounts",
    label: "دفاتر و عملیات مالی",
    icon: BookOpen,
    children: [
      {
        type: "simple",
        key: "chart-of-accounts",
        label: "کدینگ و سرفصل حساب‌ها",
        icon: FolderTree,
        tail: "chart-of-accounts",
      },
      {
        type: "simple",
        key: "opening-balance",
        label: "سند افتتاحیه (اول دوره)",
        icon: Play,
        tail: "opening-balance",
      },
      {
        type: "simple",
        key: "year-end-closing",
        label: "بستن سال مالی",
        icon: Lock,
        tail: "year-end-closing",
      },
      {
        type: "simple",
        key: "currency-revaluation",
        label: "تسعیر ارز",
        icon: RefreshCw,
        tail: "currency-revaluation",
      },
    ],
  },
  {
    type: "simple",
    key: "reports",
    label: "گزارشات مالی",
    icon: BarChart3,
    tail: "reports",
    section: "reports",
  },
  {
    type: "simple",
    key: "reports/kardex",
    label: "کاردکس و گردش حساب‌ها",
    icon: History,
    tail: "reports/kardex",
    section: "reports",
  },
  {
    type: "simple",
    key: "fixed-assets",
    label: "اموال و دارایی ثابت",
    icon: Package,
    tail: "fixed-assets",
  },
  {
    type: "group",
    key: "group:moadian",
    label: "سامانه مودیان",
    icon: Scale,
    children: [
      {
        type: "simple",
        key: "tax-workspace",
        label: "کارپوشه سامانه مودیان",
        icon: FileSpreadsheet,
        tail: "tax-workspace",
      },
      {
        type: "simple",
        key: "tax-settings",
        label: "تنظیمات و شرکت‌های معتمد مودیان",
        icon: Settings,
        tail: "settings/tax",
      },
    ],
  },
  {
    type: "simple",
    key: "hscript",
    label: "گزارش‌ساز پیشرفته",
    icon: Code,
    tail: "hscript",
    section: "reports",
  },
  {
    type: "separator",
    key: "sep_services_plugins",
    label: "ماژول‌ها و ابزارهای تکمیلی",
  },
  {
    type: "simple",
    key: "payroll",
    label: "حقوق و دستمزد",
    icon: BadgeCheck,
    tail: "payroll",
  },
  {
    type: "group",
    key: "group:crm",
    label: "ارتباط با مشتری (CRM)",
    icon: Handshake,
    section: "crm",
    children: [
      {
        type: "simple",
        key: "crm/dashboard",
        label: "داشبورد CRM",
        icon: LayoutDashboard,
        tail: "crm/dashboard",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/tasks",
        label: "صف کار",
        icon: CheckSquare,
        tail: "crm/tasks",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/leads",
        label: "سرنخ‌ها",
        icon: PhoneCall,
        tail: "crm/leads",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/deals",
        label: "فرصت‌های فروش",
        icon: TrendingUp,
        tail: "crm/deals",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/activities",
        label: "فعالیت‌ها",
        icon: History,
        tail: "crm/activities",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/customer-360",
        label: "نمای ۳۶۰ مشتری",
        icon: UserSearch,
        tail: "crm/customer-360",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/web-chat",
        label: "چت وب",
        icon: MessageSquare,
        tail: "crm/web-chat",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/notes-calendar",
        label: "یادداشت‌ها و تقویم",
        icon: Calendar,
        tail: "crm/notes-calendar",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/reports",
        label: "گزارشات CRM",
        icon: BarChart3,
        tail: "crm/reports",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/process-definitions",
        label: "فرایندها و مراحل قیف",
        icon: GitBranch,
        tail: "crm/process-definitions",
        section: "crm",
      },
      {
        type: "simple",
        key: "crm/sequences",
        label: "توالی‌های خودکار",
        icon: Workflow,
        tail: "crm/sequences",
        section: "crm",
      },
    ],
  },
  {
    type: "simple",
    key: "office-automation",
    label: "اتوماسیون اداری",
    icon: Mail,
    tail: "office-automation",
  },
  {
    type: "group",
    key: "group:ai",
    label: "هوش مصنوعی",
    icon: Bot,
    children: [
      {
        type: "simple",
        key: "ai/chat",
        label: "دستیار هوشمند",
        icon: MessageSquare,
        tail: "ai/chat",
      },
      {
        type: "simple",
        key: "ai/subscription",
        label: "اشتراک AI",
        icon: Sparkles,
        tail: "ai/subscription",
      },
      {
        type: "simple",
        key: "ai/usage",
        label: "آمار استفاده",
        icon: BarChart3,
        tail: "ai/usage",
      },
      {
        type: "simple",
        key: "ai/skills/marketplace",
        label: "فروشگاه مهارت‌ها",
        icon: Store,
        tail: "ai/skills/marketplace",
      },
      {
        type: "simple",
        key: "ai/skills/publisher",
        label: "درآمد مهارت‌ها",
        icon: Banknote,
        tail: "ai/skills/publisher",
      },
    ],
  },
  {
    type: "simple",
    key: "workflows",
    label: "گردش کارها",
    icon: Workflow,
    tail: "workflows",
  },
  {
    type: "simple",
    key: "distribution",
    label: "پخش و توزیع",
    icon: Truck,
    tail: "distribution",
  },
  {
    type: "simple",
    key: "customer-club",
    label: "باشگاه مشتریان",
    icon: Gift,
    tail: "customer-club",
  },
  {
    type: "simple",
    key: "warranty",
    label: "گارانتی",
    icon: ShieldCheck,
    tail: "warranty",
  },
  {
    type: "simple",
    key: "repair-shop",
    label: "تعمیرگاه",
    icon: Wrench,
    tail: "repair-shop",
  },
  {
    type: "simple",
    key: "telephony",
    label: "مرکز تماس",
    icon: PhoneCall,
    tail: "telephony",
  },
  {
    type: "simple",
    key: "basalam",
    label: "باسلام",
    icon: Store,
    tail: "basalam",
  },
  {
    type: "simple",
    key: "woocommerce",
    label: "ووکامرس",
    icon: ShoppingCart,
    tail: "woocommerce",
  },
  {
    type: "simple",
    key: "storage-files",
    label: "بایگانی اسناد و فایل‌ها",
    icon: FolderOpen,
    tail: "storage-files",
  },
  {
    type: "simple",
    key: "zohal/inquiries",
    label: "استعلامات رسمی",
    icon: Search,
    tail: "zohal/inquiries",
  },
  {
    type: "simple",
    key: "plugin-marketplace",
    label: "فروشگاه افزونه‌ها",
    icon: Store,
    tail: "plugin-marketplace",
  },
  {
    type: "separator",
    key: "sep_others",
    label: "تنظیمات و چاپ",
  },
  {
    type: "simple",
    key: "settings",
    label: "تنظیمات کسب‌وکار",
    icon: Settings,
    tail: "settings",
  },
  {
    type: "simple",
    key: "report-templates",
    label: "قالب‌های چاپ و خروجی",
    icon: Printer,
    tail: "report-templates",
  },
];

export function DashboardShell({
  pageTitle = "داشبورد کسب‌وکار",
  businessName: propBusinessName,
  fiscalYears: propFiscalYears,
  selectedFiscalYearId: propSelectedFyId,
  onSelectFiscalYear: propOnSelectFy,
  onRefresh: propOnRefresh,
  isLoading = false,
  children,
}: DashboardShellProps) {
  const {
    sidebarOpen,
    setSidebarOpen,
    desktopSidebarOpen,
    toggleDesktopSidebar,
  } = useSidebarState();
  const pathname = usePathname();
  const params = useParams();
  const businessCtx = useOptionalBusiness();
  const [currentUser, setCurrentUser] = useState<LoginResponse["user"] | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setCurrentUser(null);
      return;
    }
    let cancelled = false;
    authApi
      .getMe()
      .then((user) => {
        if (!cancelled && user) {
          setCurrentUser(user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentUser(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const userDisplayName = currentUser
    ? [currentUser.first_name, currentUser.last_name]
        .filter(Boolean)
        .join(" ")
        .trim() ||
      currentUser.mobile ||
      currentUser.email ||
      "حساب کاربری"
    : null;

  const businessId =
    businessCtx?.businessId ?? parseBusinessId(params?.businessId);
  const businessName =
    propBusinessName ?? businessCtx?.businessName ?? "کسب‌وکار";
  const fiscalYears = propFiscalYears ?? businessCtx?.fiscalYears ?? [];
  const selectedFiscalYearId =
    propSelectedFyId !== undefined
      ? propSelectedFyId
      : businessCtx?.selectedFiscalYearId ?? null;
  const onSelectFiscalYear =
    propOnSelectFy ?? businessCtx?.setSelectedFiscalYearId ?? (() => {});
  const onRefresh =
    propOnRefresh ??
    (() => {
      if (businessCtx) void businessCtx.reload();
    });

  const [menuSearch, setMenuSearch] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const isTailActive = (tail: string) => {
    if (businessId == null) return false;
    const cleanTail = tail.split("?")[0];
    const href = buildBusinessPath(businessId, cleanTail);
    if (cleanTail === "dashboard" || cleanTail === "reports") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  useEffect(() => {
    const activeGroupKeys: Record<string, boolean> = {};
    for (const entry of BUSINESS_NAV_ITEMS) {
      if (entry.type === "group") {
        if (entry.children.some((child) => isTailActive(child.tail))) {
          activeGroupKeys[entry.key] = true;
        }
      }
    }
    if (Object.keys(activeGroupKeys).length > 0) {
      setExpandedGroups((prev) => ({ ...prev, ...activeGroupKeys }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, businessId]);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const visibleEntries = useMemo(() => {
    const query = menuSearch.trim().toLowerCase();
    const canRead = (section?: string) =>
      !section || !businessCtx || businessCtx.canReadSection(section);

    const filtered: BusinessNavEntry[] = [];
    for (const entry of BUSINESS_NAV_ITEMS) {
      if (entry.type === "separator") {
        filtered.push(entry);
        continue;
      }
      if (entry.type === "simple") {
        if (!canRead(entry.section)) continue;
        if (query && !entry.label.toLowerCase().includes(query)) continue;
        filtered.push(entry);
        continue;
      }
      if (!canRead(entry.section)) continue;
      const groupMatches = query ? entry.label.toLowerCase().includes(query) : false;
      const children = entry.children.filter((child) => {
        if (!canRead(child.section)) return false;
        if (!query || groupMatches) return true;
        return child.label.toLowerCase().includes(query);
      });
      if (children.length > 0) {
        filtered.push({ ...entry, children });
      }
    }

    // Remove trailing or consecutive separators with no items beneath them
    return filtered.filter((entry, idx) => {
      if (entry.type !== "separator") return true;
      const next = filtered[idx + 1];
      return next != null && next.type !== "separator";
    });
  }, [menuSearch, businessCtx]);

  return (
    <div className="flex min-h-screen bg-background">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        id="dashboard-sidebar"
        className={`fixed inset-y-0 right-0 z-50 flex w-64 flex-col border-l bg-card transition-[width,transform,opacity] duration-200 lg:static lg:shrink-0 lg:overflow-hidden lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        } ${
          desktopSidebarOpen
            ? "lg:w-64 lg:border-l lg:opacity-100 lg:visible"
            : "lg:w-0 lg:border-l-0 lg:opacity-0 lg:pointer-events-none lg:invisible"
        }`}
      >
        <div className="flex h-full w-64 shrink-0 flex-col">
          <div className="flex h-16 items-center justify-between border-b px-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold">
                آ
              </div>
              <div>
                <p className="text-sm font-bold">آبان</p>
                <p className="text-xs text-muted-foreground truncate max-w-[140px]">
                  {businessName}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="lg:hidden text-muted-foreground"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="border-b px-3 py-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="جستجو در منو..."
                className="w-full rounded-lg border bg-background py-1.5 pr-8 pl-7 text-xs outline-none focus:border-primary"
              />
              {menuSearch && (
                <button
                  type="button"
                  onClick={() => setMenuSearch("")}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="پاک کردن جستجو"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {visibleEntries.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                موردی یافت نشد
              </p>
            ) : (
              visibleEntries.map((entry) => {
                if (entry.type === "separator") {
                  return (
                    <div
                      key={entry.key}
                      className="px-3 pt-3 pb-1 text-[11px] font-semibold text-muted-foreground/80"
                    >
                      {entry.label}
                    </div>
                  );
                }

                if (entry.type === "group") {
                  const Icon = entry.icon;
                  const isSearching = menuSearch.trim().length > 0;
                  const isExpanded = isSearching || Boolean(expandedGroups[entry.key]);
                  const hasActiveChild = entry.children.some((c) => isTailActive(c.tail));

                  return (
                    <div key={entry.key} className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => toggleGroup(entry.key)}
                        className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                          hasActiveChild
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{entry.label}</span>
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {isExpanded && (
                        <div className="mr-3 space-y-0.5 border-r pr-2.5">
                          {entry.children.map((child) => {
                            const ChildIcon = child.icon;
                            const href =
                              businessId != null
                                ? buildBusinessPath(businessId, child.tail)
                                : "/businesses";
                            const isActive = isTailActive(child.tail);
                            return (
                              <Link
                                key={child.key}
                                href={href}
                                onClick={() => setSidebarOpen(false)}
                                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                                  isActive
                                    ? "bg-primary text-primary-foreground"
                                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                                }`}
                              >
                                <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{child.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                const Icon = entry.icon;
                const href =
                  businessId != null
                    ? buildBusinessPath(businessId, entry.tail)
                    : "/businesses";
                const isActive = isTailActive(entry.tail);
                return (
                  <Link
                    key={entry.key}
                    href={href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{entry.label}</span>
                  </Link>
                );
              })
            )}
          </nav>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-card/80 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-muted-foreground hover:bg-secondary lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="باز کردن نوار کناری"
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              className="hidden rounded-lg p-2 text-muted-foreground hover:bg-secondary lg:inline-flex"
              onClick={toggleDesktopSidebar}
              aria-label={desktopSidebarOpen ? "بستن نوار کناری" : "باز کردن نوار کناری"}
              aria-expanded={desktopSidebarOpen}
              aria-controls="dashboard-sidebar"
            >
              {desktopSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <h1 className="text-lg font-bold">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-3">
            {fiscalYears.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-xs">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                <select
                  value={selectedFiscalYearId ?? ""}
                  onChange={(e) => {
                    if (e.target.value) {
                      onSelectFiscalYear(Number(e.target.value));
                    }
                  }}
                  className="bg-transparent font-medium outline-none"
                >
                  {fiscalYears.map((fy) => (
                    <option key={fy.id} value={fy.id}>
                      {fy.title || fy.name || `سال مالی ${fy.id}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Link
              href="/businesses"
              className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary"
              title="تغییر کسب‌وکار"
            >
              <Building2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">کسب‌وکارها</span>
            </Link>

            {userDisplayName ? (
              <Link
                href="/user/profile/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary"
                title="پروفایل کاربری"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{userDisplayName}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary"
                title="ورود به حساب"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ورود</span>
              </Link>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">بروزرسانی</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
