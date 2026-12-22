"use client";

import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface BusinessItem {
  id: number;
  name: string;
  owner_email?: string;
  is_active?: boolean;
  created_at?: string;
}

export default function BusinessesAdminPage() {
  const [items, setItems] = useState<BusinessItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const loadBusinesses = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<BusinessItem[] | { items?: BusinessItem[]; businesses?: BusinessItem[] }>(
        "/api/v1/admin/businesses/list",
        {
          method: "POST",
          body: JSON.stringify({ search: search.trim() || undefined, page: 1, page_size: 50 }),
        }
      );
      setItems(Array.isArray(data) ? data : data?.items || data?.businesses || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت فهرست کسب‌وکارها");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadBusinesses();
  }, [loadBusinesses]);

  return (
    <AdminSectionShell
      title="مدیریت کسب‌وکارها"
      description="مشاهده، جستجو و پایش کسب‌وکارهای ثبت‌شده در سیستم"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      onRefresh={loadBusinesses}
    >
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-base">فهرست کسب‌وکارها ({items.length})</CardTitle>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="جستجو..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-200 py-1.5 pr-9 pl-3 text-sm"
            />
          </div>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">کسب‌وکاری یافت نشد.</p>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-sm">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 font-medium">شناسه</th>
                    <th className="py-2.5 font-medium">نام کسب‌وکار</th>
                    <th className="py-2.5 font-medium">مالک</th>
                    <th className="py-2.5 font-medium">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 text-slate-500">{b.id}</td>
                      <td className="py-2.5 font-medium text-slate-900">{b.name}</td>
                      <td className="py-2.5 text-slate-600" dir="ltr">{b.owner_email || "—"}</td>
                      <td className="py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${b.is_active !== false ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                          {b.is_active !== false ? "فعال" : "تعلیق"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </AdminSectionShell>
  );
}
