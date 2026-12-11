"use client";

import Link from "next/link";
import {
  Palette,
  Bell,
  PenTool,
  Key,
  MonitorSmartphone,
  KeyRound,
  ShieldCheck,
  ChevronLeft,
  Megaphone,
  History,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent } from "@/components/ui/card";

const ACCOUNT_CARDS = [
  {
    title: "تنظیمات ظاهر",
    description: "تغییر تم روشن و تاریک، نوع تقویم و زبان",
    href: "/user/profile/appearance-settings",
    icon: Palette,
    color: "text-purple-600 bg-purple-500/10",
  },
  {
    title: "تنظیمات اعلان‌ها",
    description: "مدیریت کانال‌های دریافت اعلان (پیامک، ایمیل، پوش)",
    href: "/user/profile/notifications",
    icon: Bell,
    color: "text-sky-600 bg-sky-500/10",
  },
  {
    title: "تاریخچه اعلان‌ها",
    description: "مشاهده گزارش و وضعیت اعلان‌های ارسال‌شده",
    href: "/user/profile/notification-history",
    icon: History,
    color: "text-cyan-600 bg-cyan-500/10",
  },
  {
    title: "امضای دیجیتال",
    description: "رسم و ذخیره امضا برای استفاده در فاکتورها و گزارش‌ها",
    href: "/user/profile/signature",
    icon: PenTool,
    color: "text-fuchsia-600 bg-fuchsia-500/10",
  },
  {
    title: "کلیدهای API",
    description: "ایجاد و لغو کلیدهای دسترسی API",
    href: "/user/profile/api-keys",
    icon: Key,
    color: "text-emerald-600 bg-emerald-500/10",
  },
  {
    title: "نشست‌های ورود",
    description: "بررسی و بستن نشست‌های فعال در سایر دستگاه‌ها",
    href: "/user/profile/sessions",
    icon: MonitorSmartphone,
    color: "text-indigo-600 bg-indigo-500/10",
  },
  {
    title: "تغییر رمز عبور",
    description: "تغییر رمز عبور فعلی به رمز عبور جدید",
    href: "/user/profile/change-password",
    icon: KeyRound,
    color: "text-amber-600 bg-amber-500/10",
  },
  {
    title: "احراز هویت",
    description: "مشاهده وضعیت تایید هویت و ثبت اطلاعات",
    href: "/user/profile/verification",
    icon: ShieldCheck,
    color: "text-teal-600 bg-teal-500/10",
  },
  {
    title: "بازاریابی",
    description: "مدیریت لینک دعوت، زیرمجموعه‌ها و درآمد بازاریابی",
    href: "/user/profile/marketing",
    icon: Megaphone,
    color: "text-rose-600 bg-rose-500/10",
  },
];

export default function AccountSettingsPage() {
  return (
    <ProfileShell title="تنظیمات حساب">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {ACCOUNT_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link key={card.href} href={card.href}>
                <Card className="h-full transition-colors hover:border-primary/50 hover:bg-muted/30">
                  <CardContent className="flex items-center justify-between gap-4 p-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.color}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{card.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {card.description}
                        </p>
                      </div>
                    </div>
                    <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </ProfileShell>
  );
}
