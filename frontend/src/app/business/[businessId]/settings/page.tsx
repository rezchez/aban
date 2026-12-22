"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  Award,
  Bot,
  Building2,
  Calendar,
  CalendarClock,
  Coins,
  CreditCard,
  FileDigit,
  FileText,
  HardDrive,
  History,
  Link2,
  Percent,
  Plug,
  Printer,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Truck,
  Users,
  Wrench,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";

type SettingsCategory = "business" | "accounting" | "automation" | "integrations";

interface SettingItem {
  id: string;
  title: string;
  description: string;
  category: SettingsCategory;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export default function BusinessSettingsPage() {
  const businessId = useRequiredBusinessId();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const items: SettingItem[] = useMemo(
    () => [
      {
        id: "business-info",
        title: "اطلاعات کسب‌وکار",
        description: "نام، شناسه ملی، کد اقتصادی، آدرس، لوگو و اطلاعات تماس کسب‌وکار",
        category: "business",
        href: "settings/business-info",
        icon: Building2,
      },
      {
        id: "fiscal-year",
        title: "سال‌های مالی",
        description: "تعریف، ویرایش و انتخاب سال مالی فعال کسب‌وکار",
        category: "business",
        href: "settings/fiscal-year",
        icon: Calendar,
      },
      {
        id: "currencies",
        title: "ارزهای کسب‌وکار",
        description: "مدیریت ارز پایه، ارزهای فرعی و نرخ تبدیل ارز",
        category: "business",
        href: "settings/currencies",
        icon: Coins,
      },
      {
        id: "users-permissions",
        title: "کاربران و دسترسی‌ها",
        description: "دعوت همکاران و تعیین سطح دسترسی به بخش‌های مختلف",
        category: "business",
        href: "settings/users",
        icon: Users,
      },
      {
        id: "document-numbering",
        title: "شماره‌گذاری اسناد",
        description: "تنظیم الگو، پیشوند و شماره شروع اسناد و فاکتورها",
        category: "accounting",
        href: "settings/document-numbering",
        icon: FileDigit,
      },
      {
        id: "tax",
        title: "تنظیمات مالیات و مودیان",
        description: "نرخ مالیات بر ارزش افزوده و تنظیمات سامانه مودیان",
        category: "accounting",
        href: "settings/tax",
        icon: Percent,
      },
      {
        id: "fx-revaluation",
        title: "تسعیر ارز",
        description: "تنظیم حساب‌های سود و زیان تسعیر ارز",
        category: "accounting",
        href: "settings/fx-revaluation",
        icon: Coins,
      },
      {
        id: "fx-auto-sync",
        title: "همگام‌سازی خودکار نرخ ارز",
        description: "به‌روزرسانی خودکار نرخ ارزها از منابع معتبر",
        category: "accounting",
        href: "settings/fx-auto-sync",
        icon: Sparkles,
      },
      {
        id: "credit",
        title: "تنظیمات اعتبار مشتریان",
        description: "مدیریت سقف اعتبار و کنترل مانده حساب مشتریان",
        category: "accounting",
        href: "settings/credit",
        icon: CreditCard,
      },
      {
        id: "print",
        title: "تنظیمات چاپ و فاکتور",
        description: "پیکربندی اندازه کاغذ، لوگو، مهر، امضا و پاورقی چاپ",
        category: "accounting",
        href: "settings/print",
        icon: Printer,
      },
      {
        id: "quick-sales",
        title: "تنظیمات فروش سریع",
        description: "پیکربندی صندوق، چاپ خودکار فیش و کنترل موجودی فروش سریع",
        category: "accounting",
        href: "settings/quick-sales",
        icon: ShoppingBag,
      },
      {
        id: "invoice-share-payment",
        title: "اشتراک‌گذاری و پرداخت آنلاین فاکتور",
        description: "فعال‌سازی لینک پرداخت آنلاین برای فاکتورهای اشتراک‌گذاری‌شده",
        category: "accounting",
        href: "settings/invoice-share-payment",
        icon: Link2,
      },
      {
        id: "installments",
        title: "تنظیمات فروش اقساطی",
        description: "نرخ سود، تعداد اقساط پیش‌فرض، جریمه دیرکرد و یادآور پیامکی",
        category: "accounting",
        href: "settings/installments",
        icon: CalendarClock,
      },
      {
        id: "customer-club",
        title: "تنظیمات باشگاه مشتریان",
        description: "مدیریت امتیازدهی، نرخ تبدیل امتیاز و پاداش خرید مشتریان",
        category: "business",
        href: "settings/customer-club",
        icon: Award,
      },
      {
        id: "repair-shop",
        title: "تنظیمات تعمیرگاه",
        description: "پیکربندی پذیرش دستگاه، گارانتی تعمیرات و اطلاع‌رسانی پیامکی",
        category: "business",
        href: "settings/repair-shop",
        icon: Wrench,
      },
      {
        id: "warranty",
        title: "تنظیمات گارانتی و خدمات",
        description: "پیکربندی شرایط گارانتی کالاها و خدمات پس از فروش",
        category: "business",
        href: "settings/warranty",
        icon: ShieldCheck,
      },
      {
        id: "ai-provider",
        title: "تنظیمات هوش مصنوعی",
        description: "انتخاب سرویس‌دهنده و کلید API دستیار هوشمند حسابداری",
        category: "automation",
        href: "settings/ai-provider",
        icon: Bot,
      },
      {
        id: "sms-bank",
        title: "دستیار پیامک بانکی",
        description: "تبدیل خودکار پیامک‌های واریز و برداشت بانکی به سند",
        category: "automation",
        href: "settings/sms-bank",
        icon: Smartphone,
      },
      {
        id: "backup",
        title: "پشتیبان‌گیری از کسب‌وکار",
        description: "تهیه نسخه پشتیبان کامل، مشاهده لیست، دانلود و حذف بکاپ‌ها",
        category: "automation",
        href: "settings/backup",
        icon: Archive,
      },
      {
        id: "restore",
        title: "بازیابی نسخه پشتیبان",
        description: "بازگردانی داده‌ها از بکاپ سرور یا آپلود فایل بکاپ (.abn / .hbx / .zip)",
        category: "automation",
        href: "settings/restore",
        icon: History,
      },
      {
        id: "ftp-backup",
        title: "پشتیبان‌گیری خودکار (FTP)",
        description: "ارسال زمان‌بندی‌شده نسخه پشتیبان به سرور FTP",
        category: "automation",
        href: "settings/ftp-backup",
        icon: HardDrive,
      },
      {
        id: "woocommerce",
        title: "اتصال به ووکامرس",
        description: "همگام‌سازی محصولات، موجودی و سفارش‌ها با فروشگاه ووکامرس",
        category: "integrations",
        href: "settings/woocommerce",
        icon: Plug,
      },
      {
        id: "basalam",
        title: "اتصال به باسلام",
        description: "مدیریت غرفه و همگام‌سازی سفارش‌های باسلام",
        category: "integrations",
        href: "settings/basalam",
        icon: Plug,
      },
      {
        id: "crm-settings",
        title: "تنظیمات CRM و باشگاه مشتریان",
        description: "پیکربندی قیف فروش، امتیازدهی و باشگاه مشتریان",
        category: "integrations",
        href: "settings/crm",
        icon: Users,
      },
      {
        id: "period-end-fx",
        title: "تسعیر پایان دوره",
        description: "محاسبه و ثبت سند تسعیر ارز پایان دوره مالی",
        category: "accounting",
        href: "currency-revaluation",
        icon: Coins,
      },
      {
        id: "report-templates",
        title: "قالب‌های گزارش و چاپ",
        description: "مدیریت و سفارشی‌سازی قالب‌های گزارش و فاکتور",
        category: "accounting",
        href: "report-templates",
        icon: FileText,
      },
      {
        id: "distribution",
        title: "پخش و توزیع",
        description: "مدیریت تنظیمات و عملیات پخش و توزیع",
        category: "business",
        href: "distribution",
        icon: Truck,
      },
    ],
    []
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [items, search, activeCategory]);

  if (businessId == null) return null;

  const categories = [
    { key: "all", label: `همه تنظیمات (${items.length.toLocaleString("fa-IR")})` },
    { key: "business", label: "کسب‌وکار" },
    { key: "accounting", label: "حسابداری و مالی" },
    { key: "automation", label: "اتوماسیون و هوش مصنوعی" },
    { key: "integrations", label: "اتصال‌ها و افزونه‌ها" },
  ];

  return (
    <DashboardShell pageTitle="تنظیمات کسب‌وکار">
      <div dir="rtl" className="mx-auto max-w-[1440px] space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Settings className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">تنظیمات کسب‌وکار</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                پیکربندی اطلاعات پایه، حسابداری، مالیات، هوش مصنوعی و اتصال‌های خارجی
              </p>
            </div>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در تنظیمات..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm outline-none transition focus:border-slate-500 focus:bg-white"
            />
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                activeCategory === cat.key
                  ? "bg-slate-900 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Settings Grid */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={buildBusinessPath(businessId, item.href)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-slate-400 hover:shadow-md sm:p-5"
              >
                <div>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition group-hover:bg-slate-900 group-hover:text-white sm:h-10 sm:w-10">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <h2 className="mt-2.5 text-sm font-bold text-slate-900 sm:mt-4">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-slate-500 sm:mt-1.5">
                    {item.description}
                  </p>
                </div>

                <div className="mt-3 flex items-center gap-1 text-xs font-medium text-slate-700 group-hover:text-slate-900 sm:mt-4">
                  <span>ورود به بخش</span>
                  <ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </DashboardShell>
  );
}
