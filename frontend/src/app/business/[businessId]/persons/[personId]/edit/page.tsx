"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Loader2, Save } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { apiRequest } from "@/lib/api/client";
import { buildBusinessPath } from "@/lib/business-route";

export default function EditBusinessPersonPage() {
  const params = useParams();
  const router = useRouter();
  const { businessId } = useBusiness();
  const personId = Number(params?.personId);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [aliasName, setAliasName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [mobile, setMobile] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");

  const loadPerson = useCallback(async () => {
    if (!businessId || !personId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<Record<string, unknown>>(
        `/api/v1/persons/businesses/${businessId}/persons/${personId}`,
        { method: "GET" }
      );
      setAliasName(String(data.alias_name ?? data.nikename ?? data.name ?? ""));
      setFirstName(String(data.first_name ?? ""));
      setLastName(String(data.last_name ?? ""));
      setCompanyName(String(data.company_name ?? ""));
      setMobile(String(data.mobile ?? ""));
      setPhone(String(data.phone ?? data.tel ?? ""));
      setEmail(String(data.email ?? ""));
      setAddress(String(data.address ?? ""));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بارگذاری اطلاعات شخص");
    } finally {
      setLoading(false);
    }
  }, [businessId, personId]);

  useEffect(() => {
    void loadPerson();
  }, [loadPerson]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aliasName.trim()) {
      setError("نام مستعار / عنوان شخص الزامی است");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest(
        `/api/v1/persons/businesses/${businessId}/persons/${personId}`,
        {
          method: "PUT",
          body: JSON.stringify({
            alias_name: aliasName.trim(),
            first_name: firstName.trim() || undefined,
            last_name: lastName.trim() || undefined,
            company_name: companyName.trim() || undefined,
            mobile: mobile.trim() || undefined,
            phone: phone.trim() || undefined,
            email: email.trim() || undefined,
            address: address.trim() || undefined,
          }),
        }
      );
      router.push(buildBusinessPath(businessId, "persons"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ویرایش شخص");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell pageTitle="ویرایش شخص" onRefresh={loadPerson} isLoading={loading}>
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          href={buildBusinessPath(businessId, "persons")}
          className="inline-flex items-center gap-1.5 rounded-xl border bg-card px-3.5 py-2 text-xs font-medium hover:bg-secondary"
        >
          <ArrowRight className="h-4 w-4" />
          بازگشت به لیست اشخاص
        </Link>

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border bg-card py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border bg-card p-6">
            {error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                نام مستعار / عنوان <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={aliasName}
                onChange={(e) => setAliasName(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">نام</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">نام خانوادگی</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">نام شرکت</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">موبایل</label>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  dir="ltr"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">تلفن ثابت</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  dir="ltr"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">ایمیل</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  dir="ltr"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">آدرس</label>
              <textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                ذخیره تغییرات
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardShell>
  );
}
