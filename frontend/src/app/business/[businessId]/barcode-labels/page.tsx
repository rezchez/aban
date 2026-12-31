"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QrCode, Search, Star, Copy, Archive, Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  baseDataApi,
  type BarcodeLabelTemplateItem,
} from "@/lib/api/base-data";

export default function BusinessBarcodeLabelsPage() {
  const { businessId } = useBusiness();
  const [templates, setTemplates] = useState<BarcodeLabelTemplateItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await baseDataApi.listBarcodeTemplates(businessId, {
        status: statusFilter,
        q: search.trim() || undefined,
      });
      setTemplates(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "خطا در دریافت قالب‌های برچسب بارکد"
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, statusFilter, search]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  async function handleAction(
    id: number,
    action: "default" | "duplicate" | "archive"
  ) {
    setBusyId(id);
    setError(null);
    try {
      if (action === "default") {
        await baseDataApi.setDefaultBarcodeTemplate(businessId, id);
      } else if (action === "duplicate") {
        await baseDataApi.duplicateBarcodeTemplate(businessId, id);
      } else {
        await baseDataApi.archiveBarcodeTemplate(businessId, id);
      }
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در اجرای عملیات");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <DashboardShell
      pageTitle="طراحی و مدیریت برچسب بارکد"
      onRefresh={() => void loadTemplates()}
      isLoading={loading}
    >
      <div className="space-y-6">
        {error &&
          (error.includes("Barcode label studio add-on") ||
          error.includes("BARCODE_LABEL_PLUGIN_NOT_ACTIVE") ||
          error.includes("طراحی و مدیریت برچسب بارکد") ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-4 text-sm text-amber-900 dark:text-amber-200 space-y-2.5">
              <p className="font-semibold">
                افزونه «طراحی و مدیریت برچسب بارکد» برای این کسب‌وکار فعال نیست.
              </p>
              <p className="text-xs leading-6 text-amber-800 dark:text-amber-300">
                مسیر فعال‌سازی: وارد بخش{" "}
                <span className="font-semibold">بازار افزونه‌ها</span> شوید،
                افزونه{" "}
                <span className="font-semibold">
                  طراحی و مدیریت برچسب بارکد
                </span>{" "}
                را انتخاب و برای این کسب‌وکار فعال کنید.
              </p>
              <Link
                href={`/business/${businessId}/plugin-marketplace`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-700 transition-colors"
              >
                رفتن به صفحه فعال‌سازی (بازار افزونه‌ها)
              </Link>
            </div>
          ) : (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
              {error}
            </div>
          ))}

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <QrCode className="h-4 w-4 text-primary" />
              طرح‌های برچسب بارکد ({templates.length})
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              >
                <option value="all">همه وضعیت‌ها</option>
                <option value="published">منتشرشده</option>
                <option value="draft">پیش‌نویس</option>
                <option value="archived">بایگانی</option>
              </select>
              <div className="relative w-full sm:w-56">
                <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="جستجوی طرح..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : templates.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                هیچ طرح برچسب بارکدی یافت نشد.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-col justify-between rounded-2xl border bg-card p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold">{tpl.name}</h3>
                        {tpl.is_default && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                            <Star className="h-3 w-3" />
                            پیش‌فرض
                          </span>
                        )}
                      </div>
                      {tpl.description && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {tpl.description}
                        </p>
                      )}
                      {tpl.status && (
                        <span className="mt-2 inline-block rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                          {tpl.status}
                        </span>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
                      {!tpl.is_default && (
                        <button
                          type="button"
                          disabled={busyId === tpl.id}
                          onClick={() => void handleAction(tpl.id, "default")}
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs hover:bg-secondary disabled:opacity-50"
                        >
                          <Star className="h-3.5 w-3.5" />
                          پیش‌فرض
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === tpl.id}
                        onClick={() => void handleAction(tpl.id, "duplicate")}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs hover:bg-secondary disabled:opacity-50"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        کپی
                      </button>
                      <button
                        type="button"
                        disabled={busyId === tpl.id}
                        onClick={() => void handleAction(tpl.id, "archive")}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        بایگانی
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
