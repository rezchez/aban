"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, BarChart3, Loader2, Mail, MapPin, Phone, User } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { apiRequest } from "@/lib/api/client";
import { buildBusinessPath } from "@/lib/business-route";

type PersonDetail = Record<string, unknown>;

export default function PersonDetailsPage() {
  const params = useParams();
  const { businessId } = useBusiness();
  const personId = Number(params?.personId);

  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPerson = useCallback(async () => {
    if (!businessId || !personId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<PersonDetail>(
        `/api/v1/persons/businesses/${businessId}/persons/${personId}`,
        { method: "GET" }
      );
      setPerson(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بارگذاری اطلاعات شخص");
    } finally {
      setLoading(false);
    }
  }, [businessId, personId]);

  useEffect(() => {
    void loadPerson();
  }, [loadPerson]);

  const str = (key: string, fallback = "-") => {
    const val = person?.[key];
    if (val == null || val === "") return fallback;
    return String(val);
  };

  const title = person
    ? String(person.alias_name ?? person.nikename ?? person.name ?? `شخص #${personId}`)
    : "جزئیات شخص";

  return (
    <DashboardShell pageTitle={title} onRefresh={loadPerson} isLoading={loading}>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={buildBusinessPath(businessId, "persons")}
            className="inline-flex items-center gap-1.5 rounded-xl border bg-card px-3.5 py-2 text-xs font-medium hover:bg-secondary"
          >
            <ArrowRight className="h-4 w-4" />
            بازگشت به لیست اشخاص
          </Link>

          <Link
            href={buildBusinessPath(businessId, `reports/kardex?person_ids=${personId}`)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <BarChart3 className="h-4 w-4" />
            کاردکس و گردش حساب
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border bg-card py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center text-sm text-rose-600">
            {error}
          </div>
        ) : person ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Basic Info */}
            <div className="space-y-3 rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-2 border-b pb-2.5 text-sm font-semibold">
                <User className="h-4 w-4 text-primary" />
                اطلاعات پایه
              </div>
              <div className="grid grid-cols-2 gap-y-2.5 text-xs">
                <span className="text-muted-foreground">کد شخص:</span>
                <span className="font-medium">{str("person_code", str("code", String(personId)))}</span>

                <span className="text-muted-foreground">نام مستعار / عنوان:</span>
                <span className="font-medium">{title}</span>

                <span className="text-muted-foreground">نام و نام خانوادگی:</span>
                <span className="font-medium">
                  {[person.first_name, person.last_name].filter(Boolean).join(" ") || "-"}
                </span>

                <span className="text-muted-foreground">نام شرکت:</span>
                <span className="font-medium">{str("company_name")}</span>

                <span className="text-muted-foreground">شناسه پرداخت:</span>
                <span className="font-medium" dir="ltr">{str("payment_id")}</span>
              </div>
            </div>

            {/* Economic Info */}
            <div className="space-y-3 rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-2 border-b pb-2.5 text-sm font-semibold">
                <BarChart3 className="h-4 w-4 text-primary" />
                اطلاعات اقتصادی و مالی
              </div>
              <div className="grid grid-cols-2 gap-y-2.5 text-xs">
                <span className="text-muted-foreground">کد ملی / شناسه ملی:</span>
                <span className="font-medium" dir="ltr">{str("national_id", str("national_code"))}</span>

                <span className="text-muted-foreground">شماره ثبت:</span>
                <span className="font-medium" dir="ltr">{str("registration_number")}</span>

                <span className="text-muted-foreground">کد اقتصادی:</span>
                <span className="font-medium" dir="ltr">{str("economic_id", str("economic_code"))}</span>

                <span className="text-muted-foreground">سقف اعتبار:</span>
                <span className="font-medium" dir="ltr">{str("credit_limit")}</span>
              </div>
            </div>

            {/* Contact Info */}
            <div className="space-y-3 rounded-2xl border bg-card p-5 md:col-span-2">
              <div className="flex items-center gap-2 border-b pb-2.5 text-sm font-semibold">
                <Phone className="h-4 w-4 text-primary" />
                اطلاعات تماس و آدرس
              </div>
              <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
                <div className="space-y-1">
                  <span className="text-muted-foreground">موبایل:</span>
                  <p className="font-medium" dir="ltr">{str("mobile")}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-muted-foreground">تلفن ثابت:</span>
                  <p className="font-medium" dir="ltr">{str("phone", str("tel"))}</p>
                </div>
                <div className="space-y-1">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" />
                    ایمیل:
                  </span>
                  <p className="font-medium" dir="ltr">{str("email")}</p>
                </div>
              </div>
              <div className="space-y-1 pt-2 text-xs">
                <span className="flex items-center gap-1 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  آدرس:
                </span>
                <p className="font-medium">
                  {[person.country, person.province, person.city, person.address]
                    .filter(Boolean)
                    .join("، ") || "-"}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </DashboardShell>
  );
}
