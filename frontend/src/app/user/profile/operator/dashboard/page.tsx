"use client";

import Link from "next/link";
import { Headphones, Inbox } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ProfileOperatorDashboardPage() {
  return (
    <ProfileShell title="نمای کلی داشبورد پشتیبانی">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/user/profile/operator"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Inbox className="h-4 w-4" />
            صندوق ورودی
          </Link>
          <Link
            href="/user/profile/support"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Headphones className="h-4 w-4" />
            پشتیبانی
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-slate-500">تیکت‌های باز</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-bold text-slate-800">۰</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-slate-500">خوانده‌نشده</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-bold text-amber-600">۰</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-slate-500">بدون تخصیص</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-bold text-indigo-600">۰</div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ProfileShell>
  );
}
