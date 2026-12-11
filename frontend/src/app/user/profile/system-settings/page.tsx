"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  ChevronDown,
  ChevronLeft,
  Sliders,
  Share2,
  Database,
  Shield,
  HardDrive,
  Layers,
  FileText,
  Puzzle,
  Wallet,
  Coins,
  ArrowLeftRight,
  CreditCard,
  Banknote,
  BarChart3,
  Users,
  UserCheck,
  FileSearch,
  Building2,
  Headphones,
  ClipboardList,
  PieChart,
  Mail,
  Megaphone,
  Bell,
  LayoutTemplate,
  Sparkles,
  Terminal,
  HardDriveDownload,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface SystemSettingItem {
  id: string;
  title: string;
  description: string;
  route: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface SystemSettingCategory {
  id: string;
  title: string;
  items: SystemSettingItem[];
}

const SYSTEM_CATEGORIES: SystemSettingCategory[] = [
  {
    id: "core_configuration",
    title: "پیکربندی هسته و امنیت",
    items: [
      {
        id: "system_configuration",
        title: "پیکربندی سیستم",
        description: "تنظیمات عمومی، دامنه‌ها و متغیرهای هسته",
        route: "/user/profile/system-settings/configuration",
        icon: Sliders,
      },
      {
        id: "share_links",
        title: "لینک‌های اشتراک‌گذاری",
        description: "مدیریت لینک‌های عمومی و دسترسی‌های موقت",
        route: "/user/profile/system-settings/share-links",
        icon: Share2,
      },
      {
        id: "redis_cache",
        title: "کش Redis",
        description: "پایش و پاک‌سازی حافظه کش سیستم",
        route: "/user/profile/system-settings/redis",
        icon: Database,
      },
      {
        id: "firewall",
        title: "فایروال و امنیت",
        description: "محدودیت IP، قوانین امنیتی و مسدودسازی",
        route: "/user/profile/system-settings/firewall",
        icon: Shield,
      },
    ],
  },
  {
    id: "storage_files",
    title: "فضای ذخیره‌سازی و فایل‌ها",
    items: [
      {
        id: "storage_management",
        title: "مدیریت فضای ذخیره‌سازی",
        description: "پیکربندی S3، دیسک محلی و سهمیه فایل‌ها",
        route: "/user/profile/system-settings/storage",
        icon: HardDrive,
      },
      {
        id: "storage_plans",
        title: "پلن‌های ذخیره‌سازی",
        description: "تعریف بسته‌های ارتقای فضای ذخیره‌سازی",
        route: "/user/profile/system-settings/storage-plans",
        icon: Layers,
      },
      {
        id: "document_monetization",
        title: "درآمدزایی اسناد",
        description: "تعرفه‌گذاری و محدودیت صدور اسناد",
        route: "/user/profile/system-settings/document-monetization",
        icon: FileText,
      },
      {
        id: "marketplace_plugins",
        title: "افزونه‌های مارکت‌پلیس",
        description: "مدیریت پلاگین‌ها و ماژول‌های قابل نصب",
        route: "/user/profile/system-settings/marketplace-plugins",
        icon: Puzzle,
      },
    ],
  },
  {
    id: "financial_payment",
    title: "مالی و پرداخت",
    items: [
      {
        id: "wallet_settings",
        title: "تنظیمات کیف پول",
        description: "کارمزدها، سقف تراکنش و قوانین کیف پول",
        route: "/user/profile/system-settings/wallet",
        icon: Wallet,
      },
      {
        id: "currencies_admin",
        title: "مدیریت ارزها",
        description: "تعریف ارزهای پایه و فرعی سیستم",
        route: "/user/profile/system-settings/currencies",
        icon: Coins,
      },
      {
        id: "fx_providers_admin",
        title: "سرویس‌دهندگان نرخ ارز",
        description: "تنظیم منابع دریافت خودکار نرخ ارز",
        route: "/user/profile/system-settings/fx-providers",
        icon: ArrowLeftRight,
      },
      {
        id: "payment_gateways",
        title: "درگاه‌های پرداخت",
        description: "مدیریت درگاه‌های بانکی و کلیدهای اتصال",
        route: "/user/profile/system-settings/payment-gateways",
        icon: CreditCard,
      },
      {
        id: "wallet_payouts_admin",
        title: "تسویه حساب کیف پول",
        description: "بررسی و تایید درخواست‌های تسویه کاربران",
        route: "/user/profile/system-settings/wallet-payouts",
        icon: Banknote,
      },
    ],
  },
  {
    id: "users_businesses",
    title: "کاربران، کسب‌وکارها و پشتیبانی",
    items: [
      {
        id: "system_reports",
        title: "گزارش‌های سیستم",
        description: "آمار کاربران فعال، ثبت‌نام‌ها و عملکرد",
        route: "/user/profile/system-settings/reports",
        icon: BarChart3,
      },
      {
        id: "user_management",
        title: "مدیریت کاربران",
        description: "جستجو، ویرایش و مدیریت دسترسی کاربران",
        route: "/user/profile/system-settings/users",
        icon: Users,
      },
      {
        id: "workgroups_management",
        title: "گروه‌های کاری و نقش‌های دسترسی",
        description: "تعریف نقش‌ها و مجوزهای سطح سیستم",
        route: "/user/profile/system-settings/workgroups",
        icon: UserCheck,
      },
      {
        id: "access_audit_analyzer",
        title: "آنالیزور دسترسی و لاگ ممیزی",
        description: "بررسی لاگ‌های امنیتی و تغییرات حساس",
        route: "/user/profile/system-settings/access-audit",
        icon: FileSearch,
      },
      {
        id: "businesses_management",
        title: "مدیریت کسب‌وکارها",
        description: "مشاهده و مدیریت کسب‌وکارهای ثبت‌شده",
        route: "/user/profile/system-settings/businesses",
        icon: Building2,
      },
      {
        id: "support_operators",
        title: "اپراتورهای پشتیبانی",
        description: "مدیریت کارشناسان و سطح دسترسی تیکت‌ها",
        route: "/user/profile/system-settings/support-operators",
        icon: Headphones,
      },
      {
        id: "support_plans",
        title: "پلن‌های پشتیبانی",
        description: "تعریف بسته‌های پشتیبانی و SLA",
        route: "/user/profile/system-settings/support-plans",
        icon: ClipboardList,
      },
      {
        id: "support_billing_stats",
        title: "آمار مالی پشتیبانی",
        description: "گزارش درآمد و اشتراک‌های پشتیبانی",
        route: "/user/profile/system-settings/support-billing-stats",
        icon: PieChart,
      },
    ],
  },
  {
    id: "communications",
    title: "ارتباطات و اعلان‌ها",
    items: [
      {
        id: "email_settings",
        title: "تنظیمات ایمیل",
        description: "پیکربندی SMTP و ارسال ایمیل‌های سیستم",
        route: "/user/profile/system-settings/email",
        icon: Mail,
      },
      {
        id: "announcements",
        title: "اطلاعیه‌ها",
        description: "انتشار و مدیریت اطلاعیه‌های عمومی کاربران",
        route: "/user/profile/system-settings/announcements",
        icon: Megaphone,
      },
      {
        id: "notifications",
        title: "اعلان‌های سیستم",
        description: "مدیریت سرویس‌های ارسال پیامک و اعلان",
        route: "/user/profile/system-settings/notifications",
        icon: Bell,
      },
      {
        id: "notification_templates",
        title: "قالب‌های اعلان",
        description: "ویرایش متن قالب‌های پیامکی و ایمیلی",
        route: "/user/profile/system-settings/notification-templates",
        icon: LayoutTemplate,
      },
    ],
  },
  {
    id: "ai_maintenance",
    title: "هوش مصنوعی و نگهداری",
    items: [
      {
        id: "ai_settings",
        title: "تنظیمات هوش مصنوعی",
        description: "مدیریت مدل‌ها، کلیدها و پرامپت‌های هوش مصنوعی",
        route: "/user/profile/system-settings/ai-settings",
        icon: Sparkles,
      },
      {
        id: "database_backup",
        title: "پشتیبان‌گیری دیتابیس",
        description: "تهیه نسخه پشتیبان و بازیابی اطلاعات",
        route: "/user/profile/system-settings/database-backup",
        icon: HardDriveDownload,
      },
      {
        id: "scripts",
        title: "اسکریپت‌های سیستم",
        description: "اجرای اسکریپت‌های نگهداری و مهاجرت داده",
        route: "/user/profile/system-settings/scripts",
        icon: Terminal,
      },
    ],
  },
];

export default function SystemSettingsPage() {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SYSTEM_CATEGORIES.map((c) => [c.id, true]))
  );

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SYSTEM_CATEGORIES;
    return SYSTEM_CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
      ),
    })).filter((cat) => cat.items.length > 0);
  }, [search]);

  function toggleCategory(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <ProfileShell title="تنظیمات سیستم">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو در تنظیمات سیستم..."
            className="w-full rounded-xl border bg-card py-2.5 pr-10 pl-4 text-sm outline-none focus:border-primary"
          />
        </div>

        {filteredCategories.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              موردی با عبارت «{search}» یافت نشد.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredCategories.map((cat) => {
              const isOpen = expanded[cat.id] ?? true;
              return (
                <Card key={cat.id}>
                  <CardHeader
                    onClick={() => toggleCategory(cat.id)}
                    className="flex cursor-pointer flex-row items-center justify-between border-b bg-muted/20 px-5 py-3.5"
                  >
                    <CardTitle className="text-sm font-semibold">
                      {cat.title}
                    </CardTitle>
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </CardHeader>
                  {isOpen && (
                    <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                      {cat.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.id}
                            href={item.route}
                            className="flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors hover:border-primary/50 hover:bg-muted/30"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold">
                                  {item.title}
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                                  {item.description}
                                </p>
                              </div>
                            </div>
                            <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                          </Link>
                        );
                      })}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </ProfileShell>
  );
}
