"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, ArrowLeft, Plus, RefreshCw, Search } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api/client";
import { setSelectedBusiness } from "@/lib/auth";

interface BusinessItem {
  id: number;
  name: string;
  role?: string | null;
  role_name?: string | null;
  fiscal_year?: string | null;
}

export default function ProfileBusinessesPage() {
  const router = useRouter();
  const [items, setItems] = useState<BusinessItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const loadBusinesses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items?: BusinessItem[]; businesses?: BusinessItem[] } | BusinessItem[]>(
        "/api/v1/businesses",
        { method: "GET" }
      );
      if (Array.isArray(res)) {
        setItems(res);
      } else {
        setItems(res.items ?? res.businesses ?? []);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBusinesses();
  }, [loadBusinesses]);

  const filtered = items.filter((b) =>
    !search.trim() ? true : b.name?.toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleEnter = (b: BusinessItem) => {
    setSelectedBusiness(b.id, b.name);
    router.push(`/business/${b.id}/dashboard`);
  };

  return (
    <ProfileShell title="کسب‌وکارها">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <span className="rounded-lg bg-indigo-50 px-3 py-1.5 text-sm font-bold text-indigo-700">
              کسب‌وکارها
            </span>
            <Link
              href="/user/profile/new-business"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
            >
              کسب‌وکار جدید
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadBusinesses}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>
            <Link
              href="/user/profile/new-business"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              کسب‌وکار جدید
            </Link>
          </div>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
            <CardTitle className="text-base">فهرست کسب‌وکارهای شما</CardTitle>
            <div className="relative w-64">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجوی کسب‌وکار..."
                className="w-full rounded-lg border border-slate-200 py-1.5 pr-9 pl-3 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-10 text-center text-sm text-slate-500">در حال بارگذاری...</div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">کسب‌وکاری یافت نشد.</div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-200 hover:shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-800">{b.name}</div>
                        <div className="text-xs text-slate-500">
                          {b.role_name || b.role || "مالک"}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleEnter(b)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      ورود
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
