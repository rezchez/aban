"use client";

import Link from "next/link";
import {
  UserCog,
  Palette,
  Bell,
  PenTool,
  KeyRound,
  ShieldCheck,
  Key,
  MonitorSmartphone,
  ChevronLeft,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent } from "@/components/ui/card";

const SETTINGS_ITEMS = [
  {
    title: "تنظیمات حساب",
    description: "مدیریت ظاهر، اعلان‌ها، امنیت و ابزارهای حساب کاربری",
    href: "/user/profile/account-settings",
    icon: UserCog,
    color: "text-primary bg-primary/10",
  },
  {
    title: "تنظیمات ظاهر",
    description: "تم روشن/تاریک، تقویم و زبان برنامه",
    href: "/user/profile/appearance-settings",
    icon: Palette,
    color: "text-purple-600 bg-purple-500/10",
  },
  {
    title: "اعلان‌ها",
    description: "تنظیمات دریافت اعلان‌های پیامکی، ایمیلی و درون‌برنامه‌ای",
    href: "/user/profile/notifications",
    icon: Bell,
    color: "text-sky-600 bg-sky-500/10",
  },
  {
    title: "امضای دیجیتال",
    description: "ثبت و ویرایش امضای دیجیتال برای اسناد و فاکتورها",
    href: "/user/profile/signature",
    icon: PenTool,
    color: "text-fuchsia-600 bg-fuchsia-500/10",
  },
  {
    title: "تغییر رمز عبور",
    description: "به‌روزرسانی رمز عبور حساب کاربری",
    href: "/user/profile/change-password",
    icon: KeyRound,
    color: "text-amber-600 bg-amber-500/10",
  },
  {
    title: "احراز هویت",
    description: "تایید هویت و ثبت کد ملی",
    href: "/user/profile/verification",
    icon: ShieldCheck,
    color: "text-emerald-600 bg-emerald-500/10",
  },
  {
    title: "کلیدهای API",
    description: "ساخت و مدیریت کلیدهای دسترسی برنامه‌نویسی",
    href: "/user/profile/api-keys",
    icon: Key,
    color: "text-teal-600 bg-teal-500/10",
  },
  {
    title: "نشست‌های فعال",
    description: "مشاهده و مدیریت دستگاه‌های متصل به حساب شما",
    href: "/user/profile/sessions",
    icon: MonitorSmartphone,
    color: "text-indigo-600 bg-indigo-500/10",
  },
];

export default function ProfileSettingsHubPage() {
  return (
    <ProfileShell title="تنظیمات">
      <div className="mx-auto max-w-5xl space-y-5">
        <p className="text-sm text-muted-foreground">
          بخش مورد نظر خود را برای مدیریت تنظیمات حساب کاربری انتخاب کنید.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {SETTINGS_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}>
                <Card className="h-full transition-colors hover:border-primary/50 hover:bg-muted/30">
                  <CardContent className="flex items-center justify-between gap-4 p-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.color}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{item.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {item.description}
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
