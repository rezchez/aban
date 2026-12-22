"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Building2,
  Calculator,
  CalendarDays,
  Clock,
  CreditCard,
  Factory,
  FileBarChart2,
  FileCheck2,
  FileSpreadsheet,
  Landmark,
  Layers,
  Package,
  Phone,
  Printer,
  Search,
  ShoppingBag,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";

type ReportCategory =
  | "accounting"
  | "treasury"
  | "persons"
  | "sales"
  | "inventory"
  | "modules";

interface ReportItem {
  id: string;
  title: string;
  description: string;
  category: ReportCategory;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export default function ReportsHubPage() {
  const businessId = useRequiredBusinessId();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const reports: ReportItem[] = useMemo(
    () => [
      // حسابداری و مالی
      {
        id: "kardex",
        title: "گزارش جامع گردش حساب (کاردکس)",
        description: "مشاهده ریز گردش اسناد، مانده در لحظه، فیلترهای ترکیبی و خروجی اکسل/PDF",
        category: "accounting",
        href: "reports/kardex",
        icon: FileBarChart2,
        badge: "پرکاربرد",
      },
      {
        id: "account-review",
        title: "مرور حساب‌ها",
        description: "بررسی گردش و مانده حساب‌های کل، معین و تفصیلی",
        category: "accounting",
        href: "reports/account-review",
        icon: BarChart3,
      },
      {
        id: "trial-balance",
        title: "تراز آزمایشی",
        description: "گزارش تراز آزمایشی ۲، ۴ و ۶ ستونی سرفصل حساب‌ها",
        category: "accounting",
        href: "reports/trial-balance",
        icon: Calculator,
      },
      {
        id: "balance-sheet",
        title: "ترازنامه",
        description: "وضعیت دارایی‌ها، بدهی‌ها و سرمایه کسب‌وکار",
        category: "accounting",
        href: "reports/balance-sheet",
        icon: BookOpen,
      },
      {
        id: "pnl-period",
        title: "سود و زیان دوره‌ای",
        description: "گزارش درآمدها، هزینه‌ها و سود و زیان در بازه زمانی انتخابی",
        category: "accounting",
        href: "reports/pnl-period",
        icon: TrendingUp,
      },
      {
        id: "pnl-cumulative",
        title: "سود و زیان تجمعی",
        description: "گزارش تجمعی سود و زیان از ابتدای سال مالی",
        category: "accounting",
        href: "reports/pnl-cumulative",
        icon: TrendingUp,
      },
      {
        id: "journal-ledger",
        title: "دفتر روزنامه",
        description: "ثبت و نمایش اسناد حسابداری به ترتیب تاریخ",
        category: "accounting",
        href: "reports/journal-ledger",
        icon: BookOpen,
      },
      {
        id: "general-ledger",
        title: "دفتر کل",
        description: "گردش حساب‌های کل به همراه مانده ابتدا و انتهای دوره",
        category: "accounting",
        href: "reports/general-ledger",
        icon: Layers,
      },
      {
        id: "detailed-tafsil",
        title: "گزارش تفصیلی",
        description: "گردش و مانده حساب‌های تفصیلی به صورت جزئی",
        category: "accounting",
        href: "reports/detailed-tafsil",
        icon: FileSpreadsheet,
      },
      {
        id: "cumulative-tafsil",
        title: "گزارش تفصیلی تجمعی",
        description: "خلاصه تجمعی گردش حساب‌های تفصیلی",
        category: "accounting",
        href: "reports/cumulative-tafsil",
        icon: FileSpreadsheet,
      },
      {
        id: "financial-package",
        title: "پکیج گزارش‌های مالی",
        description: "مجموعه کامل صورت‌های مالی برای ارائه و چاپ",
        category: "accounting",
        href: "reports/financial-package",
        icon: FileCheck2,
      },
      {
        id: "fx-revaluation",
        title: "گزارش تسعیر ارز",
        description: "محاسبه سود و زیان ناشی از تغییرات نرخ ارز",
        category: "accounting",
        href: "reports/fx-revaluation",
        icon: Calculator,
      },
      {
        id: "pending-documents",
        title: "اسناد در انتظار تایید",
        description: "لیست اسناد حسابداری پیش‌نویس و منتظر تایید نهایی",
        category: "accounting",
        href: "reports/pending-documents",
        icon: Clock,
      },
      {
        id: "adjustment-documents",
        title: "اسناد تعدیلی",
        description: "گزارش اسناد تعدیل و بستن حساب‌ها",
        category: "accounting",
        href: "reports/adjustment-documents",
        icon: FileCheck2,
      },

      // خزانه‌داری
      {
        id: "bank-turnover",
        title: "گردش حساب‌های بانکی",
        description: "گزارش واریز، برداشت و مانده حساب‌های بانکی",
        category: "treasury",
        href: "reports/bank-accounts-turnover",
        icon: Landmark,
      },
      {
        id: "cash-petty-turnover",
        title: "گردش صندوق و تنخواه",
        description: "گزارش تراکنش‌ها و مانده صندوق‌ها و تنخواه‌گردان‌ها",
        category: "treasury",
        href: "reports/cash-petty-turnover",
        icon: Wallet,
      },
      {
        id: "cash-flow",
        title: "جریان وجوه نقد",
        description: "تحلیل ورودی و خروجی نقدینگی در بازه زمانی",
        category: "treasury",
        href: "reports/cash-flow",
        icon: TrendingUp,
      },
      {
        id: "installments",
        title: "گزارش اقساط",
        description: "پیگیری اقساط سررسیدشده، معوق و تسویه‌شده",
        category: "treasury",
        href: "reports/installments",
        icon: CreditCard,
      },

      // اشخاص
      {
        id: "debtors",
        title: "گزارش بدهکاران",
        description: "لیست اشخاص بدهکار به همراه مانده و جزئیات تماس",
        category: "persons",
        href: "reports/debtors",
        icon: Users,
      },
      {
        id: "creditors",
        title: "گزارش بستانکاران",
        description: "لیست اشخاص بستانکار به همراه مانده حساب",
        category: "persons",
        href: "reports/creditors",
        icon: Users,
      },
      {
        id: "ar-aging",
        title: "سنی بدهکاران (AR Aging)",
        description: "تحلیل سنی مطالبات بر اساس بازه‌های سررسید",
        category: "persons",
        href: "reports/ar-aging",
        icon: Clock,
      },
      {
        id: "ap-aging",
        title: "سنی بستانکاران (AP Aging)",
        description: "تحلیل سنی بدهی‌ها به تامین‌کنندگان",
        category: "persons",
        href: "reports/ap-aging",
        icon: Clock,
      },
      {
        id: "people-transactions",
        title: "تراکنش‌های اشخاص",
        description: "گزارش جامع تراکنش‌های مالی و فاکتورهای اشخاص",
        category: "persons",
        href: "reports/people-transactions",
        icon: FileBarChart2,
      },
      {
        id: "person-balances-currency",
        title: "مانده اشخاص به تفکیک ارز",
        description: "مشاهده مانده حساب اشخاص در ارزهای مختلف",
        category: "persons",
        href: "reports/person-balances-by-currency",
        icon: Users,
      },
      {
        id: "top-customers",
        title: "برترین مشتریان",
        description: "رتبه‌بندی مشتریان بر اساس حجم خرید و سودآوری",
        category: "persons",
        href: "reports/top-customers",
        icon: TrendingUp,
      },
      {
        id: "top-suppliers",
        title: "برترین تامین‌کنندگان",
        description: "رتبه‌بندی تامین‌کنندگان بر اساس حجم خرید",
        category: "persons",
        href: "reports/top-suppliers",
        icon: TrendingUp,
      },

      // فروش و خرید
      {
        id: "daily-sales",
        title: "گزارش فروش روزانه",
        description: "آمار و نمودار فروش به تفکیک روز",
        category: "sales",
        href: "reports/daily-sales",
        icon: ShoppingBag,
      },
      {
        id: "monthly-sales",
        title: "گزارش فروش ماهانه",
        description: "مقایسه عملکرد فروش در ماه‌های سال",
        category: "sales",
        href: "reports/monthly-sales",
        icon: CalendarDays,
      },
      {
        id: "sales-by-product",
        title: "فروش به تفکیک کالا",
        description: "تعداد و مبلغ فروش هر کالا یا خدمت",
        category: "sales",
        href: "reports/sales-by-product",
        icon: Package,
      },
      {
        id: "daily-purchases",
        title: "گزارش خرید روزانه",
        description: "آمار خریدهای ثبت‌شده به تفکیک روز",
        category: "sales",
        href: "reports/daily-purchases",
        icon: ShoppingCart,
      },

      // انبار و تولید
      {
        id: "inventory-kardex",
        title: "کاردکس کالا",
        description: "ورود و خروج تعدادی و ریالی کالاها در انبار",
        category: "inventory",
        href: "reports/inventory-kardex",
        icon: Package,
      },
      {
        id: "inventory-stock",
        title: "موجودی کالا",
        description: "موجودی لحظه‌ای کالاها به تفکیک انبار",
        category: "inventory",
        href: "reports/inventory-stock",
        icon: Building2,
      },
      {
        id: "inventory-valuation",
        title: "ارزش‌گذاری موجودی",
        description: "محاسبه ارزش ریالی موجودی انبار",
        category: "inventory",
        href: "reports/inventory-valuation",
        icon: Calculator,
      },
      {
        id: "inventory-turnover",
        title: "گردش موجودی کالا",
        description: "نرخ گردش و سرعت فروش کالاهای انبار",
        category: "inventory",
        href: "reports/inventory-turnover",
        icon: TrendingUp,
      },
      {
        id: "critical-stock",
        title: "موجودی بحرانی و نقطه سفارش",
        description: "کالاهایی که به حداقل موجودی رسیده‌اند",
        category: "inventory",
        href: "reports/critical-stock",
        icon: TrendingDown,
      },
      {
        id: "slow-moving",
        title: "کالاهای کم‌گردش",
        description: "شناسایی کالاهای راکد و کم‌فروش در انبار",
        category: "inventory",
        href: "reports/slow-moving-items",
        icon: TrendingDown,
      },
      {
        id: "product-movement-history",
        title: "تاریخچه گردش کالا",
        description: "ردیابی کامل جابجایی و تراکنش‌های هر کالا",
        category: "inventory",
        href: "reports/product-movement-history",
        icon: Clock,
      },
      {
        id: "item-movements",
        title: "گزارش جابجایی کالا",
        description: "لیست ورود، خروج و انتقال کالاها",
        category: "inventory",
        href: "reports/item-movements",
        icon: Truck,
      },
      {
        id: "inter-warehouse-transfers",
        title: "انتقال بین انبارها",
        description: "گزارش حواله‌های انتقال کالا بین انبارهای کسب‌وکار",
        category: "inventory",
        href: "reports/inter-warehouse-transfers",
        icon: Truck,
      },
      {
        id: "warehouse-docs-summary",
        title: "خلاصه اسناد انبار",
        description: "گزارش تجمیعی رسیدها و حواله‌های انبار",
        category: "inventory",
        href: "reports/warehouse-documents-summary",
        icon: Building2,
      },
      {
        id: "warehouse-performance",
        title: "عملکرد انبار",
        description: "شاخص‌های بهره‌وری و گردش انبارها",
        category: "inventory",
        href: "reports/warehouse-performance",
        icon: BarChart3,
      },
      {
        id: "stock-count",
        title: "گزارش انبارگردانی",
        description: "مغایرت‌گیری موجودی شمارش‌شده با سیستم",
        category: "inventory",
        href: "reports/stock-count",
        icon: FileCheck2,
      },
      {
        id: "production",
        title: "گزارش تولید",
        description: "آمار تولید محصولات و بهای تمام‌شده",
        category: "inventory",
        href: "reports/production",
        icon: Factory,
      },
      {
        id: "materials-consumption",
        title: "مصرف مواد اولیه",
        description: "گزارش مواد اولیه مصرف‌شده در فرآیند تولید",
        category: "inventory",
        href: "reports/materials-consumption",
        icon: Factory,
      },

      // سایر ماژول‌ها
      {
        id: "payroll",
        title: "گزارش‌های حقوق و دستمزد",
        description: "لیست حقوق، بیمه، مالیات و فیش‌های حقوقی",
        category: "modules",
        href: "reports/payroll",
        icon: Users,
      },
      {
        id: "crm",
        title: "گزارش‌های CRM",
        description: "عملکرد فروش، سرنخ‌ها و پیگیری مشتریان",
        category: "modules",
        href: "reports/crm",
        icon: BarChart3,
      },
      {
        id: "distribution",
        title: "گزارش‌های پخش مویرگی",
        description: "عملکرد ویزیتورها، مسیرها و تحویل سفارش‌ها",
        category: "modules",
        href: "reports/distribution",
        icon: Truck,
      },
      {
        id: "telephony",
        title: "گزارش‌های تلفن‌خانه",
        description: "آمار تماس‌های ورودی و خروجی متصل به CRM",
        category: "modules",
        href: "reports/telephony",
        icon: Phone,
      },
      {
        id: "report-templates",
        title: "قالب‌های چاپ گزارش",
        description: "مدیریت و ویرایش قالب‌های HTML چاپ فاکتور و گزارش",
        category: "modules",
        href: "reports/templates",
        icon: Printer,
      },
    ],
    []
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (activeCategory !== "all" && r.category !== activeCategory) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [reports, search, activeCategory]);

  if (businessId == null) return null;

  const categories = [
    { key: "all", label: `همه گزارش‌ها (${reports.length.toLocaleString("fa-IR")})` },
    { key: "accounting", label: "حسابداری و مالی" },
    { key: "treasury", label: "خزانه‌داری" },
    { key: "persons", label: "اشخاص" },
    { key: "sales", label: "فروش و خرید" },
    { key: "inventory", label: "انبار و تولید" },
    { key: "modules", label: "سایر ماژول‌ها" },
  ];

  return (
    <DashboardShell pageTitle="گزارش‌ها">
      <div dir="rtl" className="mx-auto max-w-[1440px] space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BarChart3 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">مرکز گزارش‌ها</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                دسترسی سریع به {reports.length.toLocaleString("fa-IR")} گزارش مالی، خزانه‌داری، اشخاص، فروش و انبار
              </p>
            </div>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی گزارش..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
            />
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:pb-0">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition sm:px-3.5 sm:py-2 sm:text-xs ${
                activeCategory === cat.key
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Reports Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
            گزارشی با این عنوان یافت نشد.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  href={buildBusinessPath(businessId, item.href)}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-indigo-300 hover:shadow-md sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-600 group-hover:text-white sm:h-10 sm:w-10">
                        <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                      {item.badge && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 sm:px-2.5 sm:text-[11px]">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2.5 text-sm font-bold text-slate-900 group-hover:text-indigo-700 sm:mt-4">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-slate-500 sm:mt-1.5">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center gap-1 text-xs font-medium text-indigo-600 sm:mt-4">
                    <span>مشاهده گزارش</span>
                    <ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
