"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Users, Phone, Trash2, Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { personsApi } from "@/lib/api/persons";
import { buildBusinessPath } from "@/lib/business-route";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { PersonRecord } from "@/types/person";

export default function BusinessPersonsPage() {
  const { businessId, canAddSection } = useBusiness();
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadPersons = useCallback(
    async (q?: string) => {
      setLoading(true);
      setError(null);
      try {
        const list = await personsApi.listPersons(businessId, { search: q });
        setPersons(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : "خطا در دریافت لیست اشخاص");
      } finally {
        setLoading(false);
      }
    },
    [businessId]
  );

  useEffect(() => {
    void loadPersons();
  }, [loadPersons]);

  async function handleDelete(id: number) {
    setDeletingId(id);
    setError(null);
    try {
      await personsApi.deletePerson(id);
      await loadPersons(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف شخص");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <DashboardShell
      pageTitle="اشخاص و طرف‌حساب‌ها"
      onRefresh={() => void loadPersons(search)}
      isLoading={loading}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            مدیریت مشتریان، تامین‌کنندگان و مانده حساب اشخاص
          </p>
          {canAddSection("people") && (
            <Link
              href={buildBusinessPath(businessId, "persons/new")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              ثبت شخص جدید
            </Link>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" />
              لیست اشخاص ({formatNumber(persons.length)})
            </CardTitle>
            <div className="relative w-full sm:w-72">
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="جستجو نام، موبایل..."
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  void loadPersons(val);
                }}
                className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : persons.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                هیچ شخصی یافت نشد.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="py-3 font-medium">نام / عنوان</th>
                      <th className="py-3 font-medium">نوع</th>
                      <th className="py-3 font-medium">موبایل</th>
                      <th className="py-3 font-medium">مانده حساب</th>
                      <th className="py-3 font-medium text-left">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {persons.map((p) => {
                      const bal = p.balance || 0;
                      return (
                        <tr key={p.id} className="hover:bg-secondary/40">
                          <td className="py-3 font-medium">
                            {p.nikename || p.name || `شخص #${p.id}`}
                          </td>
                          <td className="py-3 text-xs text-muted-foreground">
                            {p.person_type === "supplier" ? "تامین‌کننده" : "مشتری"}
                          </td>
                          <td className="py-3 text-xs">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3 text-muted-foreground" />
                              {p.mobile || "—"}
                            </span>
                          </td>
                          <td
                            className={`py-3 font-semibold ${
                              bal > 0
                                ? "text-emerald-600"
                                : bal < 0
                                  ? "text-rose-600"
                                  : "text-muted-foreground"
                            }`}
                          >
                            {bal === 0 ? "تسویه" : `${formatCurrency(Math.abs(bal))} ریال`}
                          </td>
                          <td className="py-3 text-left">
                            <button
                              type="button"
                              disabled={deletingId === p.id}
                              onClick={() => void handleDelete(p.id)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
                            >
                              {deletingId === p.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              حذف
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
