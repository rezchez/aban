"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Save, Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { personsApi } from "@/lib/api/persons";
import { buildBusinessPath } from "@/lib/business-route";

export default function NewBusinessPersonPage() {
  const router = useRouter();
  const { businessId } = useBusiness();
  const [nikename, setNikename] = useState("");
  const [mobile, setMobile] = useState("");
  const [tel, setTel] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [personType, setPersonType] = useState("customer");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nikename.trim()) {
      setError("نام / عنوان شخص الزامی است");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await personsApi.createPerson(businessId, {
        nikename: nikename.trim(),
        mobile: mobile.trim() || undefined,
        tel: tel.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        person_type: personType,
      });
      router.push(buildBusinessPath(businessId, "persons"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ثبت شخص");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell pageTitle="ثبت شخص جدید">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href={buildBusinessPath(businessId, "persons")}
            className="inline-flex items-center gap-1 rounded-xl border bg-card px-3 py-2 text-xs font-medium hover:bg-secondary"
          >
            <ArrowRight className="h-4 w-4" />
            لیست اشخاص
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">مشخصات طرف‌حساب</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium">
                  نام / عنوان مستعار *
                </label>
                <input
                  type="text"
                  value={nikename}
                  onChange={(e) => setNikename(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="مثال: شرکت پارس الکترونیک"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">نوع شخص</label>
                  <select
                    value={personType}
                    onChange={(e) => setPersonType(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  >
                    <option value="customer">مشتری</option>
                    <option value="supplier">تامین‌کننده</option>
                    <option value="employee">کارمند</option>
                    <option value="other">سایر</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">موبایل</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    placeholder="09123456789"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">تلفن ثابت</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={tel}
                    onChange={(e) => setTel(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">ایمیل</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">آدرس</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Link
                  href={buildBusinessPath(businessId, "persons")}
                  className="rounded-xl border px-4 py-2 text-xs font-medium hover:bg-secondary"
                >
                  انصراف
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  ذخیره شخص
                </button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
