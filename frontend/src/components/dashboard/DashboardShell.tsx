"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useParams, usePathname } from "next/navigation";
import { useSidebarState } from "@/lib/use-sidebar-state";
import { useOptionalBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath, parseBusinessId } from "@/lib/business-route";
import { authApi, type LoginResponse } from "@/lib/api/auth";
import { hasClientSession } from "@/lib/auth";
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
  Calendar,
  RefreshCw,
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
  Calculator,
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
  children: Array<NavSimpleItem | NavGroupItem>;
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
    type: "group",
    key: "group:accounting",
    label: "حسابداری",
    icon: Calculator,
    children: [
      {
        type: "simple",
        key: "documents",
        label: "مدیریت اسناد مالی",
        icon: FileText,
        tail: "documents",
      },
      {
        type: "group",
        key: "group:chart-of-accounts",
        label: "دفاتر و عملیات حسابداری",
        icon: BookOpen,
        children: [
          {
            type: "simple",
            key: "chart-of-accounts",
            label: "مدیریت سرفصل‌ها",
            icon: FolderTree,
            tail: "chart-of-accounts",
          },
          {
            type: "simple",
            key: "opening-balance",
            label: "سند افتتاحیه (ابتدای دوره)",
            icon: Play,
            tail: "opening-balance",
          },
          {
            type: "simple",
            key: "year-end-closing",
            label: "بستن سال مالی (انتهای دوره)",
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
        key: "group:ledgers",
        label: "دفاتر حساب",
        icon: BookOpen,
        children: [
          {
            type: "simple",
            key: "reports/journal-ledger",
            label: "دفتر روزنامه",
            icon: FileText,
            tail: "reports/journal-ledger",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/general-ledger",
            label: "دفتر کل (حساب)",
            icon: BookOpen,
            tail: "reports/general-ledger",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/detailed-tafsil",
            label: "دفتر تفصیلی",
            icon: ListChecks,
            tail: "reports/detailed-tafsil",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/cumulative-tafsil",
            label: "دفتر تجمعی",
            icon: ClipboardList,
            tail: "reports/cumulative-tafsil",
            section: "reports",
          },
        ],
      },
      {
        type: "group",
        key: "group:reports",
        label: "گزارش‌های مالی",
        icon: BarChart3,
        children: [
          {
            type: "simple",
            key: "reports",
            label: "همه گزارش‌های مالی",
            icon: BarChart3,
            tail: "reports",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/trial-balance",
            label: "تراز آزمایشی",
            icon: Scale,
            tail: "reports/trial-balance",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/account-review",
            label: "مرور حساب‌ها",
            icon: History,
            tail: "reports/account-review",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/balance-sheet",
            label: "ترازنامه",
            icon: FileSpreadsheet,
            tail: "reports/balance-sheet",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/pnl-period",
            label: "صورت سود و زیان",
            icon: TrendingUp,
            tail: "reports/pnl-period",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/fx-revaluation",
            label: "گزارش‌های ارزی",
            icon: RefreshCw,
            tail: "reports/fx-revaluation",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/pending-documents",
            label: "رسیدگی اسناد",
            icon: ClipboardCheck,
            tail: "reports/pending-documents",
            section: "reports",
          },
          {
            type: "simple",
            key: "hscript",
            label: "گزارش ساز پیشرفته",
            icon: Code,
            tail: "hscript",
            section: "reports",
          },
        ],
      },
    ],
  },
  {
    type: "group",
    key: "group:treasury-section",
    label: "خزانه‌داری",
    icon: Landmark,
    children: [
      {
        type: "group",
        key: "group:accounts",
        label: "اطلاعات پایه خزانه",
        icon: Landmark,
        children: [
          {
            type: "simple",
            key: "accounts",
            label: "بانک‌ها",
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
        type: "group",
        key: "group:treasury",
        label: "دریافت، پرداخت و اسناد",
        icon: ArrowUpDown,
        children: [
          {
            type: "simple",
            key: "receipts-payments",
            label: "رسید دریافت و پرداخت",
            icon: ArrowUpDown,
            tail: "receipts-payments",
          },
          {
            type: "simple",
            key: "checks",
            label: "اسناد دریافتنی و پرداختنی",
            icon: FileSpreadsheet,
            tail: "checks",
          },
          {
            type: "simple",
            key: "checks/reconciliation",
            label: "صورت مغایرت چک و بانک",
            icon: ClipboardCheck,
            tail: "checks/reconciliation",
          },
          {
            type: "simple",
            key: "transfers",
            label: "حواله و انتقال بین حساب‌ها",
            icon: ArrowLeftRight,
            tail: "transfers",
          },
          {
            type: "simple",
            key: "loan-facilities",
            label: "تعهدات اقساطی و تسهیلات",
            icon: Landmark,
            tail: "loan-facilities",
          },
          {
            type: "simple",
            key: "expense-income",
            label: "منابع و مصارف (هزینه و درآمد)",
            icon: TrendingUp,
            tail: "expense-income",
          },
          {
            type: "simple",
            key: "petty-cash-report",
            label: "ثبت اقلام هزینه تنخواه",
            icon: ClipboardList,
            tail: "expense-income?openAdd=petty_cash",
          },
        ],
      },
      {
        type: "group",
        key: "group:treasury-reports",
        label: "گزارش‌های خزانه‌داری",
        icon: BarChart3,
        children: [
          {
            type: "simple",
            key: "reports/bank-accounts-turnover",
            label: "دفتر حساب بانک",
            icon: Landmark,
            tail: "reports/bank-accounts-turnover",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/cash-petty-turnover",
            label: "دفتر دریافت و پرداخت",
            icon: Wallet,
            tail: "reports/cash-petty-turnover",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/cash-flow",
            label: "صورت جریان وجوه نقد",
            icon: TrendingUp,
            tail: "reports/cash-flow",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/installments",
            label: "گزارش تعهدات اقساطی",
            icon: Calendar,
            tail: "reports/installments",
            section: "reports",
          },
        ],
      },
    ],
  },
  {
    type: "group",
    key: "group:trade-inventory",
    label: "بازرگانی",
    icon: ShoppingBag,
    children: [
      {
        type: "group",
        key: "group:products",
        label: "اطلاعات پایه بازرگانی",
        icon: Package,
        children: [
          {
            type: "simple",
            key: "products",
            label: "کالا و خدمات",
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
          {
            type: "simple",
            key: "products/bulk-prices",
            label: "لیست قیمت",
            icon: Banknote,
            tail: "products/bulk-prices",
            section: "products",
          },
        ],
      },
      {
        type: "simple",
        key: "invoice",
        label: "عملیات خرید و فروش",
        icon: Receipt,
        tail: "invoice",
        section: "invoices",
      },
      {
        type: "simple",
        key: "quick-sales",
        label: "پیشخوان فروش",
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
          {
            type: "simple",
            key: "warehouses/locations",
            label: "مراکز استقرار انبار",
            icon: FolderTree,
            tail: "warehouses/locations",
            section: "warehouses",
          },
        ],
      },
      {
        type: "group",
        key: "group:trade-reports",
        label: "گزارش‌های بازرگانی",
        icon: BarChart3,
        children: [
          {
            type: "simple",
            key: "reports/people-transactions",
            label: "صورت حساب اشخاص",
            icon: Users,
            tail: "reports/people-transactions",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/inventory-kardex",
            label: "کاردکس کالا",
            icon: History,
            tail: "reports/inventory-kardex",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/inventory-stock",
            label: "موجودی کالا",
            icon: Package,
            tail: "reports/inventory-stock",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/inventory-turnover",
            label: "گزارش تراکنش کالا",
            icon: ArrowUpDown,
            tail: "reports/inventory-turnover",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/inventory-valuation",
            label: "گزارش ارزیابی موجودی",
            icon: Scale,
            tail: "reports/inventory-valuation",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/critical-stock",
            label: "نقطه سفارش",
            icon: ClipboardList,
            tail: "reports/critical-stock",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/daily-sales",
            label: "گزارش فروش روزانه",
            icon: ShoppingCart,
            tail: "reports/daily-sales",
            section: "reports",
          },
          {
            type: "simple",
            key: "reports/daily-purchases",
            label: "گزارش خرید روزانه",
            icon: Receipt,
            tail: "reports/daily-purchases",
            section: "reports",
          },
        ],
      },
      {
        type: "group",
        key: "group:moadian",
        label: "سامانه مودیان و مالیات",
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
            label: "تنظیمات و شرکت‌های معتمد",
            icon: Settings,
            tail: "settings/tax",
          },
        ],
      },
    ],
  },
  {
    type: "group",
    key: "group:assets-production",
    label: "دارایی ثابت و تولید",
    icon: Factory,
    children: [
      {
        type: "simple",
        key: "fixed-assets",
        label: "دارایی ثابت",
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
    ],
  },
  {
    type: "group",
    key: "group:others",
    label: "امکانات و تنظیمات",
    icon: Settings,
    children: [
      {
        type: "simple",
        key: "persons",
        label: "مدیریت اشخاص",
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
        key: "group:settings",
        label: "مدیریت و تنظیمات شرکت",
        icon: Settings,
        children: [
          {
            type: "simple",
            key: "settings",
            label: "تنظیمات کسب‌وکار",
            icon: Settings,
            tail: "settings",
          },
          {
            type: "simple",
            key: "settings/business-info",
            label: "مشخصات شرکت",
            icon: Store,
            tail: "settings/business-info",
          },
          {
            type: "simple",
            key: "settings/users",
            label: "مدیریت کاربران",
            icon: Users,
            tail: "settings/users",
          },
          {
            type: "simple",
            key: "settings/currencies",
            label: "معرفی ارز",
            icon: RefreshCw,
            tail: "settings/currencies",
          },
          {
            type: "simple",
            key: "settings/document-numbering",
            label: "الگوی سریال اسناد",
            icon: ListChecks,
            tail: "settings/document-numbering",
          },
          {
            type: "simple",
            key: "settings/fiscal-year",
            label: "ابتدا و انتهای دوره",
            icon: Calendar,
            tail: "settings/fiscal-year",
          },
        ],
      },
      {
        type: "simple",
        key: "report-templates",
        label: "مدیریت چاپ و گزارش‌ها",
        icon: Printer,
        tail: "report-templates",
      },
    ],
  },
  {
    type: "group",
    key: "group:services-plugins",
    label: "ماژول‌های تکمیلی",
    icon: Sparkles,
    children: [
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
    ],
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

  // Stable identity: this feeds an effect dependency below. A fresh function
  // on every render re-ran that effect after every render, and the effect's
  // setExpandedGroups (new object each time) rendered again — an endless
  // re-render loop on any page with an active nav group, which made sidebar
  // taps laggy/unreliable on mobile.
  const isTailActive = useCallback(
    (tail: string) => {
      if (businessId == null) return false;
      const cleanTail = tail.split("?")[0];
      const href = buildBusinessPath(businessId, cleanTail);
      if (cleanTail === "dashboard" || cleanTail === "reports") {
        return pathname === href;
      }
      return pathname === href || pathname.startsWith(`${href}/`);
    },
    [businessId, pathname]
  );

  useEffect(() => {
    const activeGroupKeys: Record<string, boolean> = {};
    const collectActiveGroups = (entry: NavSimpleItem | NavGroupItem): boolean => {
      if (entry.type === "simple") {
        return isTailActive(entry.tail);
      }
      let hasActive = false;
      for (const child of entry.children) {
        if (collectActiveGroups(child)) {
          hasActive = true;
        }
      }
      if (hasActive) {
        activeGroupKeys[entry.key] = true;
      }
      return hasActive;
    };
    for (const entry of BUSINESS_NAV_ITEMS) {
      if (entry.type === "group") {
        collectActiveGroups(entry);
      }
    }
    if (Object.keys(activeGroupKeys).length > 0) {
      setExpandedGroups((prev) => {
        const missing = Object.keys(activeGroupKeys).filter((k) => !prev[k]);
        if (missing.length === 0) return prev;
        const next = { ...prev };
        for (const k of missing) next[k] = true;
        return next;
      });
    }
  }, [isTailActive]);

  const toggleGroup = useCallback((key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const visibleEntries = useMemo(() => {
    const query = menuSearch.trim().toLowerCase();
    const canRead = (section?: string) =>
      !section || !businessCtx || businessCtx.canReadSection(section);

    const filterGroup = (
      entry: NavGroupItem,
      parentMatched: boolean
    ): NavGroupItem | null => {
      if (!canRead(entry.section)) return null;
      const groupMatches =
        parentMatched || (query ? entry.label.toLowerCase().includes(query) : false);
      const children: Array<NavSimpleItem | NavGroupItem> = [];
      for (const child of entry.children) {
        if (child.type === "simple") {
          if (!canRead(child.section)) continue;
          if (!query || groupMatches || child.label.toLowerCase().includes(query)) {
            children.push(child);
          }
        } else {
          const filteredChild = filterGroup(child, groupMatches);
          if (filteredChild) children.push(filteredChild);
        }
      }
      return children.length > 0 ? { ...entry, children } : null;
    };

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
      const filteredGroup = filterGroup(entry, false);
      if (filteredGroup) {
        filtered.push(filteredGroup);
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
  const closeMobileSidebar = useCallback(
    () => setSidebarOpen(false),
    [setSidebarOpen]
  );
  const handleQuickAction = useCallback((key: string) => {
    if (key === "persons") {
      setQuickPersonModalOpen(true);
    }
  }, []);

  return (
    <div className="flex min-h-screen bg-background">
      <DashboardSidebar
        businessId={businessId}
        businessName={businessName}
        sidebarOpen={sidebarOpen}
        onCloseMobileSidebar={closeMobileSidebar}
        desktopSidebarOpen={desktopSidebarOpen}
        menuSearch={menuSearch}
        onMenuSearchChange={setMenuSearch}
        visibleEntries={visibleEntries}
        expandedGroups={expandedGroups}
        onToggleGroup={toggleGroup}
        isTailActive={isTailActive}
        onQuickAction={handleQuickAction}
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
