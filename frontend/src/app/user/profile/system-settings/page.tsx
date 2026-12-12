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
  KeyRound,
  Cpu,
  Mic,
  CreditCard as CreditCardIcon,
  MessageSquareCode,
  Wand2,
  Store,
  Globe,
  Settings2,
  Receipt,
  Landmark,
  ShieldCheck,
  Activity,
  ScrollText,
  History,
  DatabaseZap,
  CheckCircle2,
  MessageSquareWarning,
  BadgeDollarSign,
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
      {
        id: "notification_event_defaults",
        title: "قالب‌های پیش‌فرض کسب‌وکار",
        description: "تنظیم قالب پیام برای رویدادهای سیستم و ارسال تست",
        route: "/user/profile/system-settings/notification-event-defaults",
        icon: CheckCircle2,
      },
      {
        id: "notification_moderation",
        title: "بررسی قالب‌های نوتیفیکیشن",
        description: "تایید یا رد قالب‌های ارسال‌شده توسط کسب‌وکارها",
        route: "/user/profile/system-settings/notification-moderation",
        icon: MessageSquareWarning,
      },
      {
        id: "notification_sms_pricing",
        title: "قیمت‌گذاری پیامک نوتیفیکیشن",
        description: "تنظیم قیمت هر پیامک برای نوتیفیکیشن‌های کسب‌وکارها",
        route: "/user/profile/system-settings/notification-sms-pricing",
        icon: BadgeDollarSign,
      },
    ],
  },
  {
    id: "ai",
    title: "هوش مصنوعی",
    items: [
      {
        id: "ai_settings",
        title: "تنظیمات هوش مصنوعی",
        description: "مدیریت مدل‌ها، کلیدها و پرامپت‌های هوش مصنوعی",
        route: "/user/profile/system-settings/ai-settings",
        icon: Sparkles,
      },
      {
        id: "ai_provider_credentials",
        title: "اعتبارنامه Providerها",
        description: "API Key جداگانه برای OpenAI، Anthropic و Local",
        route: "/user/profile/system-settings/ai-provider-credentials",
        icon: KeyRound,
      },
      {
        id: "ai_models",
        title: "مدل‌های AI",
        description: "مدیریت کاتالوگ مدل‌های هوش مصنوعی",
        route: "/user/profile/system-settings/ai-models",
        icon: Cpu,
      },
      {
        id: "ai_voice_models",
        title: "مدل‌های صوت AI",
        description: "مدیریت موتورهای صدا به متن و متن به صدا (محلی و API)",
        route: "/user/profile/system-settings/ai-voice-models",
        icon: Mic,
      },
      {
        id: "ai_plans",
        title: "پلن‌های AI",
        description: "مدیریت پلن‌های استفاده از AI و تعیین قیمت‌ها",
        route: "/user/profile/system-settings/ai-plans",
        icon: CreditCardIcon,
      },
      {
        id: "ai_prompts",
        title: "Prompt های AI",
        description: "مدیریت Prompt های پیش‌فرض برای نقش‌های مختلف",
        route: "/user/profile/system-settings/ai-prompts",
        icon: MessageSquareCode,
      },
      {
        id: "ai_skills",
        title: "مهارت‌های AI",
        description: "بررسی و تأیید مهارت‌های منتشرشده در مارکت‌پلیس",
        route: "/user/profile/system-settings/ai-skills",
        icon: Wand2,
      },
      {
        id: "ai_marketplace",
        title: "مارکت‌پلیس AI",
        description: "تنظیم سهم درآمد ناشر از فروش مهارت‌ها",
        route: "/user/profile/system-settings/ai-marketplace",
        icon: Store,
      },
    ],
  },
  {
    id: "external_services",
    title: "سرویس‌های خارجی",
    items: [
      {
        id: "zohal_services",
        title: "سرویس‌های زحل",
        description: "مدیریت سرویس‌های استعلامات زحل و تنظیمات API",
        route: "/user/profile/system-settings/zohal-services",
        icon: Globe,
      },
      {
        id: "zohal_settings",
        title: "تنظیمات زحل",
        description: "تنظیم API Key و پیکربندی سرویس زحل",
        route: "/user/profile/system-settings/zohal-settings",
        icon: Settings2,
      },
      {
        id: "tax_product_codes",
        title: "کدهای مالیاتی کالا",
        description: "جستجو و ایمپورت لیست جدید از فایل XML",
        route: "/user/profile/system-settings/tax-product-codes",
        icon: Receipt,
      },
      {
        id: "tax_providers",
        title: "ارائه‌دهندگان ارسال مالیاتی",
        description: "تنظیم اتصال بروکرهای مالیاتی مانند همراه فن‌آوا",
        route: "/user/profile/system-settings/tax-providers",
        icon: Landmark,
      },
      {
        id: "tax_provider_motamed_asa",
        title: "اتصال معتمد آسا",
        description: "اعتبارنامه همکاری با شرکت معتمد مالیاتی «معتمد آسا»",
        route: "/user/profile/system-settings/tax-provider-motamed-asa",
        icon: ShieldCheck,
      },
    ],
  },
  {
    id: "monitoring_logs",
    title: "مانیتورینگ و لاگ‌ها",
    items: [
      {
        id: "system_monitoring",
        title: "مانیتورینگ سیستم",
        description: "بررسی وضعیت سیستم، منابع سخت‌افزاری و سرویس‌ها",
        route: "/user/profile/system-settings/monitoring",
        icon: Activity,
      },
      {
        id: "service_logs",
        title: "لاگ‌های سرویس‌ها",
        description: "مشاهده لاگ سرویس‌های سیستم و مدیریت سرویس‌ها",
        route: "/user/profile/system-settings/service-logs",
        icon: ScrollText,
      },
      {
        id: "business_activity_logs",
        title: "لاگ کسب و کارها",
        description: "مشاهده فعالیت کاربران در همه کسب و کارها با فیلترهای پیشرفته",
        route: "/user/profile/system-settings/business-activity-logs",
        icon: History,
      },
      {
        id: "database_backup",
        title: "پشتیبان‌گیری دیتابیس",
        description: "تهیه نسخه پشتیبان و بازیابی اطلاعات",
        route: "/user/profile/system-settings/database-backup",
        icon: HardDriveDownload,
      },
      {
        id: "legacy_database_import",
        title: "ایمپورت دیتابیس قدیمی",
        description: "وارد کردن داده‌ها از نسخه قدیمی سیستم",
        route: "/user/profile/system-settings/legacy-import",
        icon: DatabaseZap,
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
