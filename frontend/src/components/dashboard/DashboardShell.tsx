"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useSidebarState } from "@/lib/use-sidebar-state";
import { useOptionalBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath, parseBusinessId } from "@/lib/business-route";
import { authApi, type LoginResponse } from "@/lib/api/auth";
import { hasClientSession } from "@/lib/auth";
import { AbanLogo } from "@/components/ui/AbanLogo";
import { DashboardTopBar } from "@/components/dashboard/DashboardTopBar";
import {
  DashboardSidebar,
} from "@/components/dashboard/DashboardSidebar";
const QuickPersonModal = dynamic(
  () =>
    import("@/components/persons/QuickPersonModal").then(
      (mod) => mod.QuickPersonModal
    ),
  { ssr: false }
);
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
  title?: string;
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
  quickAction?: {
    tail: string;
    label: string;
  };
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
    quickAction: {
      tail: "persons/new",
      label: "ثبت شخص جدید",
    },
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
        quickAction: {
          tail: "products/new",
          label: "ثبت کالا یا خدمات جدید",
        },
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
    key: "invoice",
    label: "فاکتورهای خرید و فروش",
    icon: Receipt,
    tail: "invoice",
    section: "invoices",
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
    type: "group",
    key: "group:treasury",
    label: "خزانه‌داری و عملیات نقدی",
    icon: Landmark,
    children: [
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
    ],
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
    type: "group",
    key: "group:reports",
    label: "گزارشات و تحلیل مالی",
    icon: BarChart3,
    children: [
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
        key: "hscript",
        label: "گزارش‌ساز پیشرفته",
        icon: Code,
        tail: "hscript",
        section: "reports",
      },
    ],
  },
  {
    type: "simple",
    key: "fixed-assets",
    label: "اموال و دارایی ثابت",
    icon: Package,
    tail: "fixed-assets",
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
    type: "group",
    key: "group:automation",
    label: "اتوماسیون و اسناد",
    icon: Workflow,
    children: [
      {
        type: "simple",
        key: "workflows",
        label: "گردش کارها",
        icon: Workflow,
        tail: "workflows",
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
    ],
  },
  {
    type: "group",
    key: "group:operations",
    label: "ماژول‌های تخصصی",
    icon: Truck,
    children: [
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
    ],
  },
  {
    type: "group",
    key: "group:integrations",
    label: "کانال‌های فروش و ارتباط",
    icon: Store,
    children: [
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
    ],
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
  pageTitle: propPageTitle,
  title,
  businessName: propBusinessName,
  fiscalYears: propFiscalYears,
  selectedFiscalYearId: propSelectedFyId,
  onSelectFiscalYear: propOnSelectFy,
  onRefresh: propOnRefresh,
  isLoading = false,
  children,
}: DashboardShellProps) {
  const pageTitle = title ?? propPageTitle ?? "داشبورد کسب‌وکار";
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
  const [isUserLoading, setIsUserLoading] = useState(true);

  useEffect(() => {
    if (!hasClientSession()) {
      setCurrentUser(null);
      setIsUserLoading(false);
      return;
    }
    let cancelled = false;
    setIsUserLoading(true);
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
      })
      .finally(() => {
        if (!cancelled) {
          setIsUserLoading(false);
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

  const [quickPersonModalOpen, setQuickPersonModalOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      <DashboardSidebar
        businessId={businessId}
        businessName={businessName}
        sidebarOpen={sidebarOpen}
        onCloseMobileSidebar={() => setSidebarOpen(false)}
        desktopSidebarOpen={desktopSidebarOpen}
        menuSearch={menuSearch}
        onMenuSearchChange={setMenuSearch}
        visibleEntries={visibleEntries}
        expandedGroups={expandedGroups}
        onToggleGroup={toggleGroup}
        isTailActive={isTailActive}
        onQuickAction={(key) => {
          if (key === "persons") {
            setQuickPersonModalOpen(true);
          }
        }}
      />

      {businessId != null && quickPersonModalOpen && (
        <QuickPersonModal
          businessId={businessId}
          open={quickPersonModalOpen}
          onClose={() => setQuickPersonModalOpen(false)}
          onCreated={onRefresh}
        />
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <DashboardTopBar
          pageTitle={pageTitle}
          sidebarOpen={sidebarOpen}
          onOpenMobileSidebar={() => setSidebarOpen(true)}
          desktopSidebarOpen={desktopSidebarOpen}
          onToggleDesktopSidebar={toggleDesktopSidebar}
          fiscalYears={fiscalYears}
          selectedFiscalYearId={selectedFiscalYearId}
          onSelectFiscalYear={onSelectFiscalYear}
          userDisplayName={userDisplayName}
          isUserLoading={isUserLoading}
          onRefresh={onRefresh}
          isLoading={isLoading}
        />

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
