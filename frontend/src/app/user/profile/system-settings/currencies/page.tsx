"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface CurrencyItem {
  id: number;
  code: string;
  name?: string;
  symbol?: string;
  is_active?: boolean;
}

export default function CurrenciesAdminPage() {
  const [items, setItems] = useState<CurrencyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");

  const loadCurrencies = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<CurrencyItem[] | { items?: CurrencyItem[]; currencies?: CurrencyItem[] }>(
        "/api/v1/admin/currencies"
      );
      setItems(Array.isArray(data) ? data : data?.items || data?.currencies || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت فهرست ارزها");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrencies();
  }, [loadCurrencies]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/currencies", {
        method: "POST",
        body: JSON.stringify({ code: code.trim().toUpperCase(), name: name.trim(), symbol: symbol.trim(), is_active: true }),
      });
      setCode("");
      setName("");
      setSymbol("");
      setSuccess("ارز جدید ثبت شد.");
      await loadCurrencies();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ثبت ارز");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/currencies/${id}`, { method: "DELETE" });
      setSuccess("ارز حذف شد.");
      await loadCurrencies();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف ارز");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  return (
    <AdminSectionShell
      title="مدیریت ارزها"
      description="تعریف ارزهای پایه و فرعی سیستم"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadCurrencies}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-base">افزودن ارز جدید</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-4">
            <input
              type="text"
              dir="ltr"
              required
              placeholder="کد ارز (e.g. USD)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="نام ارز"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="نماد ($)"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              افزودن ارز
            </button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست ارزها ({items.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ ارزی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium text-slate-900">
                      {c.code} {c.name ? `- ${c.name}` : ""}
                    </div>
                    <div className="text-xs text-slate-500">نماد: {c.symbol || "—"}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminSectionShell>
  );
}
