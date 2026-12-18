"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Unlock,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { apiRequest } from "@/lib/api/client";
import { isoToJalali, toApiDate } from "@/lib/jalali";
import { formatNumber } from "@/lib/utils";

interface AccountOption {
  id: number;
  code: string;
  name: string;
}

interface CurrencyOption {
  id: number;
  name?: string;
  title?: string;
  code?: string;
  is_default?: boolean;
}

interface ObLine {
  id?: number;
  account_id?: number | null;
  account_code?: string | null;
  account_name?: string | null;
  product_id?: number | null;
  debit?: number | null;
  credit?: number | null;
  description?: string | null;
}

interface ObDocument {
  id: number;
  code?: string | number;
  document_date?: string;
  document_date_raw?: string;
  description?: string | null;
  extra_info?: { posted?: boolean; auto_balance_to_equity?: boolean; equity_account_id?: number };
  lines?: ObLine[];
}

interface LineRow {
  key: string;
  account_id: string;
  debit: string;
  credit: string;
  description: string;
}

function newRow(): LineRow {
  return {
    key: `ob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    account_id: "",
    debit: "",
    credit: "",
    description: "",
  };
}

function num(v: string | number | null | undefined): number {
  const n = Number(String(v ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

export default function OpeningBalancePage() {
  const { businessId, fiscalYears, selectedFiscalYearId } = useBusiness();

  const [fyId, setFyId] = useState<string>(
    selectedFiscalYearId != null ? String(selectedFiscalYearId) : ""
  );
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [currencies, setCurrencies] = useState<CurrencyOption[]>([]);
  const [currencyId, setCurrencyId] = useState("");

  const [doc, setDoc] = useState<ObDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [documentDate, setDocumentDate] = useState("");
  const [description, setDescription] = useState("");
  const [rows, setRows] = useState<LineRow[]>([newRow(), newRow()]);
  const [autoBalance, setAutoBalance] = useState(false);
  const [equityAccountId, setEquityAccountId] = useState("");

  useEffect(() => {
    if (!fyId && selectedFiscalYearId != null) {
      setFyId(String(selectedFiscalYearId));
    }
  }, [fyId, selectedFiscalYearId]);

  // Load reference data once
  useEffect(() => {
    apiRequest<{ items?: Array<{ id: number; code?: string; name?: string; children?: unknown[] }> }>(
      `/api/v1/accounts/business/${businessId}/tree`,
      { method: "GET" }
    )
      .then((res) => {
        const flat: AccountOption[] = [];
        const walk = (
          nodes: Array<{ id: number; code?: string; name?: string; children?: unknown[] }>
        ) => {
          for (const n of nodes) {
            if (n.id && n.name) flat.push({ id: n.id, code: n.code || "", name: n.name });
            if (Array.isArray(n.children)) {
              walk(n.children as Array<{ id: number; code?: string; name?: string; children?: unknown[] }>);
            }
          }
        };
        walk(res?.items ?? []);
        setAccounts(flat);
      })
      .catch(() => setAccounts([]));

    apiRequest<CurrencyOption[] | { items?: CurrencyOption[] }>(
      `/api/v1/currencies/business/${businessId}`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res) ? res : res.items ?? [];
        setCurrencies(list);
        const def = list.find((c) => c.is_default) ?? list[0];
        if (def) setCurrencyId((prev) => prev || String(def.id));
      })
      .catch(() => setCurrencies([]));
  }, [businessId]);

  const loadDoc = useCallback(async () => {
    if (!fyId) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<ObDocument | null>(
        `/api/v1/businesses/${businessId}/opening-balance?fiscal_year_id=${fyId}`,
        { method: "GET" }
      );
      setDoc(res);
      if (res) {
        setDescription(res.description || "");
        setDocumentDate(
          isoToJalali(res.document_date_raw || res.document_date || "")
        );
        const ex = res.extra_info || {};
        if (ex.auto_balance_to_equity) setAutoBalance(true);
        if (ex.equity_account_id) setEquityAccountId(String(ex.equity_account_id));
        if (res.id) {
          // دریافت جزئیات کامل سند برای خطوط (GET تراز ممکن است فاقد خطوط باشد)
          apiRequest<{ lines?: ObLine[] } | ObLine[]>(`/api/v1/documents/${res.id}`, {
            method: "GET",
          })
            .then((detail) => {
              const lines = Array.isArray(detail)
                ? detail
                : detail?.lines ?? [];
              const accountLines = lines.filter(
                (ln) =>
                  ln.account_id &&
                  !ln.product_id &&
                  (num(ln.debit) > 0 || num(ln.credit) > 0) &&
                  ln.description !== "بستن اختلاف تراز افتتاحیه" &&
                  ln.description !== "موجودی ابتدای دوره"
              );
              if (accountLines.length > 0) {
                setRows(
                  accountLines.map((ln, idx) => ({
                    key: `existing_${ln.id ?? idx}_${idx}`,
                    account_id: ln.account_id ? String(ln.account_id) : "",
                    debit: ln.debit ? String(ln.debit) : "",
                    credit: ln.credit ? String(ln.credit) : "",
                    description: ln.description || "",
                  }))
                );
              }
            })
            .catch(() => undefined);
        }
      } else {
        setDescription("");
        setDocumentDate("");
        setRows([newRow(), newRow()]);
        setAutoBalance(false);
        setEquityAccountId("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت تراز افتتاحیه");
    } finally {
      setLoading(false);
    }
  }, [businessId, fyId]);

  useEffect(() => {
    void loadDoc();
  }, [loadDoc]);

  const posted = Boolean(doc?.extra_info?.posted);

  const totals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    for (const r of rows) {
      debit += num(r.debit);
      credit += num(r.credit);
    }
    return { debit, credit, diff: debit - credit };
  }, [rows]);

  const buildPayload = () => {
    const apiDate = documentDate.trim() ? toApiDate(documentDate) : toApiDate(new Date().toISOString().slice(0, 10));
    if (!apiDate) throw new Error("فرمت تاریخ سند نامعتبر است. مثال: 1405/01/01");
    if (!currencyId) throw new Error("ارز سند را انتخاب کنید.");
    if (autoBalance && !equityAccountId) {
      throw new Error("برای بستن خودکار اختلاف، حساب سود و زیان انباشته را انتخاب کنید.");
    }
    const account_lines = rows
      .filter((r) => r.account_id && (num(r.debit) > 0 || num(r.credit) > 0))
      .map((r) => ({
        account_id: Number(r.account_id),
        debit: num(r.debit),
        credit: num(r.credit),
        description: r.description.trim() || undefined,
      }));
    if (account_lines.length === 0) {
      throw new Error("حداقل یک ردیف با حساب و مبلغ بدهکار یا بستانکار وارد کنید.");
    }
    const body: Record<string, unknown> = {
      fiscal_year_id: Number(fyId),
      document_date: apiDate,
      currency_id: Number(currencyId),
      description: description.trim() || undefined,
      account_lines,
      inventory_lines: [],
      auto_balance_to_equity: autoBalance,
      ...(equityAccountId ? { equity_account_id: Number(equityAccountId) } : {}),
    };
    if (autoBalance && equityAccountId) body.equity_account_id = Number(equityAccountId);
    return body;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    let body: Record<string, unknown>;
    try {
      body = buildPayload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "اطلاعات فرم نامعتبر است");
      return;
    }
    setSaving(true);
    try {
      await apiRequest(`/api/v1/businesses/${businessId}/opening-balance`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      setSuccess("تراز افتتاحیه با موفقیت ذخیره شد.");
      await loadDoc();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تراز افتتاحیه");
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async () => {
    setPosting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/opening-balance/post?fiscal_year_id=${fyId}`,
        { method: "POST" }
      );
      setSuccess("تراز افتتاحیه نهایی و قفل شد.");
      await loadDoc();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در نهایی‌سازی تراز افتتاحیه");
    } finally {
      setPosting(false);
    }
  };

  const handleUnpost = async () => {
    setPosting(true);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/opening-balance/unpost?fiscal_year_id=${fyId}`,
        { method: "POST" }
      );
      setSuccess("قفل تراز افتتاحیه باز شد.");
      await loadDoc();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در لغو نهایی‌سازی");
    } finally {
      setPosting(false);
    }
  };

  const accountLabel = (id: string) => {
    const a = accounts.find((x) => String(x.id) === id);
    return a ? `${a.code ? `${a.code} – ` : ""}${a.name}` : "";
  };

  return (
    <DashboardShell pageTitle="سند افتتاحیه (اول دوره)">
      <div className="space-y-4" dir="rtl">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-indigo-600" />
              <div>
                <h1 className="text-base font-bold text-slate-900">
                  سند افتتاحیه (اول دوره)
                </h1>
                <p className="text-xs text-slate-500">
                  ثبت مانده حساب‌ها در ابتدای سال مالی و نهایی‌سازی سند افتتاحیه
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {doc ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    posted
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {posted ? "نهایی و قفل‌شده" : "ذخیره‌شده (غیرنهایی)"}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  سندی ثبت نشده
                </span>
              )}
              <button
                type="button"
                onClick={() => void loadDoc()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                بروزرسانی
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">سال مالی</label>
              <select
                value={fyId}
                onChange={(e) => setFyId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
              >
                <option value="">انتخاب سال مالی...</option>
                {fiscalYears.map((fy) => (
                  <option key={fy.id} value={fy.id}>
                    {fy.title || fy.name || `سال مالی #${fy.id}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                تاریخ سند (شمسی)
              </label>
              <input
                type="text"
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
                placeholder="1405/01/01"
                dir="ltr"
                disabled={posted}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ارز</label>
              <select
                value={currencyId}
                onChange={(e) => setCurrencyId(e.target.value)}
                disabled={posted}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 disabled:bg-slate-100"
              >
                <option value="">انتخاب ارز...</option>
                {currencies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title || c.name || c.code || `ارز #${c.id}`}
                    {c.code ? ` (${c.code})` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
            <Loader2 className="ml-2 h-5 w-5 animate-spin text-indigo-600" />
            در حال بارگذاری تراز افتتاحیه...
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800">ردیف‌های حساب</h2>
                {!posted && (
                  <button
                    type="button"
                    onClick={() => setRows((prev) => [...prev, newRow()])}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    افزودن ردیف
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {rows.map((row, idx) => (
                  <div
                    key={row.key}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] text-slate-500">
                        حساب (ردیف {(idx + 1).toLocaleString("fa-IR")})
                      </label>
                      <select
                        value={row.account_id}
                        disabled={posted}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.key === row.key ? { ...r, account_id: e.target.value } : r
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none disabled:bg-slate-100"
                      >
                        <option value="">انتخاب حساب...</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.code ? `${a.code} – ` : ""}
                            {a.name}
                          </option>
                        ))}
                      </select>
                      {row.account_id && accountLabel(row.account_id) ? (
                        <div className="mt-1 text-[10px] text-slate-400">
                          {accountLabel(row.account_id)}
                        </div>
                      ) : null}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] text-slate-500">بدهکار</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={row.debit}
                        disabled={posted}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.key === row.key ? { ...r, debit: e.target.value } : r
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs outline-none disabled:bg-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] text-slate-500">بستانکار</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={row.credit}
                        disabled={posted}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.key === row.key ? { ...r, credit: e.target.value } : r
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs outline-none disabled:bg-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] text-slate-500">توضیحات</label>
                      <input
                        type="text"
                        value={row.description}
                        disabled={posted}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.key === row.key ? { ...r, description: e.target.value } : r
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none disabled:bg-slate-100"
                      />
                    </div>
                    <div className="flex items-end sm:col-span-1">
                      {!posted && rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) => prev.filter((r) => r.key !== row.key))
                          }
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                          title="حذف ردیف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    توضیحات سند
                  </label>
                  <input
                    type="text"
                    value={description}
                    disabled={posted}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500 disabled:bg-slate-100"
                  />
                </div>
                <div className="rounded-xl bg-slate-50 p-3 text-xs">
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">جمع بدهکار:</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {formatNumber(Math.round(totals.debit))}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">جمع بستانکار:</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {formatNumber(Math.round(totals.credit))}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1.5">
                    <span className="font-bold text-slate-700">اختلاف:</span>
                    <span
                      className={`font-mono font-bold ${
                        Math.abs(totals.diff) < 0.01 ? "text-emerald-700" : "text-amber-600"
                      }`}
                    >
                      {formatNumber(Math.round(Math.abs(totals.diff)))}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-xs">
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={autoBalance}
                    disabled={posted}
                    onChange={(e) => setAutoBalance(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  بستن خودکار اختلاف در حساب سود و زیان انباشته
                </label>
                {autoBalance && (
                  <select
                    value={equityAccountId}
                    disabled={posted}
                    onChange={(e) => setEquityAccountId(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none disabled:bg-slate-100"
                  >
                    <option value="">انتخاب حساب سود و زیان انباشته...</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code ? `${a.code} – ` : ""}
                        {a.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {!posted && (
              <div className="flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
                <button
                  type="submit"
                  disabled={saving || !fyId}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  ذخیره تراز افتتاحیه
                </button>
                {doc && (
                  <button
                    type="button"
                    disabled={posting}
                    onClick={() => void handlePost()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {posting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                    نهایی‌سازی و قفل سند
                  </button>
                )}
              </div>
            )}

            {posted && (
              <div className="flex items-center justify-end gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
                <button
                  type="button"
                  disabled={posting}
                  onClick={() => void handleUnpost()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                >
                  {posting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Unlock className="h-4 w-4" />
                  )}
                  لغو قفل تراز افتتاحیه
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </DashboardShell>
  );
}
