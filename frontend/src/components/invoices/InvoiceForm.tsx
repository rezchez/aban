"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { buildBusinessPath } from "@/lib/business-route";
import { apiRequest } from "@/lib/api/client";
import { personsApi } from "@/lib/api/persons";
import { productsApi } from "@/lib/api/products";
import { warehousesApi, type Warehouse as WarehouseRecord } from "@/lib/api/warehouses";
import {
  INVOICE_TYPE_OPTIONS,
  invoicesApi,
  invoiceTypeMeta,
  type InvoiceCreateInput,
  type InvoiceDetail,
  type InvoiceLineInput,
  type InvoiceTypeValue,
} from "@/lib/api/invoices";
import { isoToJalali, toApiDate } from "@/lib/jalali";
import { formatNumber } from "@/lib/utils";

interface CurrencyOption {
  id: number;
  name?: string;
  title?: string;
  symbol?: string;
  code?: string;
  is_default?: boolean;
}

interface PersonOption {
  id: number;
  name: string;
  code?: string | number | null;
}

interface ProductOption {
  id: number;
  name: string;
  code?: string;
  unit?: string;
  price_sell?: number;
  price_buy?: number;
  base_sales_price?: number;
  base_purchase_price?: number;
  sales_tax_rate?: number | null;
  purchase_tax_rate?: number | null;
  is_service?: boolean;
}

interface LineRow {
  key: string;
  product_id: number | null;
  product_name: string;
  product_code?: string;
  unit: string;
  quantity: string;
  unit_price: string;
  discount_type: "percent" | "amount";
  discount_value: string;
  tax_rate: string;
  description: string;
}

export interface InvoiceFormProps {
  businessId: number;
  fiscalYearId?: number | null;
  mode: "create" | "edit";
  invoiceId?: number;
  initialInvoice?: InvoiceDetail | null;
  onSaved?: (invoice: InvoiceDetail) => void;
}

function newLine(): LineRow {
  return {
    key: `line_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    product_id: null,
    product_name: "",
    unit: "عدد",
    quantity: "1",
    unit_price: "0",
    discount_type: "amount",
    discount_value: "0",
    tax_rate: "0",
    description: "",
  };
}

function num(v: string | number | null | undefined): number {
  if (v == null) return 0;
  const n = Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

function calcLine(row: LineRow) {
  const qty = num(row.quantity);
  const unitPrice = num(row.unit_price);
  const gross = qty * unitPrice;
  const discountValue = num(row.discount_value);
  const discount =
    row.discount_type === "percent"
      ? Math.min(gross, (gross * discountValue) / 100)
      : Math.min(gross, Math.max(0, discountValue));
  const taxable = gross - discount;
  const taxRate = Math.max(0, num(row.tax_rate));
  const tax = (taxable * taxRate) / 100;
  const total = taxable + tax;
  return { qty, unitPrice, gross, discount, tax, total };
}

function personDisplayName(p: Record<string, unknown>): string {
  const alias = p.alias_name ?? p.nikename ?? p.name;
  if (alias) return String(alias);
  const full = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
  if (full) return full;
  if (p.company_name) return String(p.company_name);
  return `شخص #${p.id}`;
}

function mapPersons(res: unknown): PersonOption[] {
  const raw = res as
    | { items?: Array<Record<string, unknown>> }
    | Array<Record<string, unknown>>;
  const items = Array.isArray(raw) ? raw : raw?.items ?? [];
  return items.map((p) => ({
    id: Number(p.id),
    name: personDisplayName(p),
    code: (p.code as string | number | null | undefined) ?? null,
  }));
}

function LineProductPicker({
  businessId,
  row,
  partyType,
  onChange,
  onRemove,
  canRemove,
}: {
  businessId: number;
  row: LineRow;
  partyType: string;
  onChange: (patch: Partial<LineRow>) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const [query, setQuery] = useState(row.product_name);
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setQuery(row.product_name);
  }, [row.product_name]);

  const search = useCallback(
    async (q: string) => {
      setLoading(true);
      try {
        const res = await productsApi.searchProducts(businessId, {
          search: q || undefined,
          limit: 15,
        });
        setOptions(res as unknown as ProductOption[]);
      } catch {
        setOptions([]);
      } finally {
        setLoading(false);
      }
    },
    [businessId]
  );

  useEffect(() => {
    if (!open) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void search(query.trim()), 250);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [open, query, search]);

  const selectProduct = (p: ProductOption) => {
    const defaultPrice =
      partyType === "invoice_purchase" || partyType === "invoice_sales_return"
        ? p.price_buy ?? p.base_purchase_price ?? p.price_sell ?? p.base_sales_price ?? 0
        : p.price_sell ?? p.base_sales_price ?? p.price_buy ?? p.base_purchase_price ?? 0;
    const taxRate =
      partyType === "invoice_purchase" || partyType === "invoice_sales_return"
        ? p.purchase_tax_rate ?? p.sales_tax_rate ?? 0
        : p.sales_tax_rate ?? p.purchase_tax_rate ?? 0;
    onChange({
      product_id: p.id,
      product_name: p.name,
      product_code: p.code,
      unit: p.unit || "عدد",
      unit_price: String(defaultPrice ?? 0),
      tax_rate: String(taxRate ?? 0),
      description: row.description || p.name,
    });
    setQuery(p.name);
    setOpen(false);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="relative sm:col-span-4">
          <label className="mb-1 block text-[11px] font-medium text-slate-600">
            کالا / خدمت <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
                if (!e.target.value.trim()) {
                  onChange({ product_id: null, product_name: "", product_code: undefined });
                }
              }}
              placeholder="جستجوی نام یا کد کالا..."
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-8 pl-2 text-xs outline-none focus:border-indigo-500"
            />
          </div>
          {row.product_id ? (
            <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-600">
              <CheckCircle2 className="h-3 w-3" />
              انتخاب‌شده{row.product_code ? ` (${row.product_code})` : ""}
            </div>
          ) : null}
          {open && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => {
                  setOpen(false);
                  setQuery(row.product_name);
                }}
              />
              <div className="absolute right-0 top-full z-40 mt-1 max-h-56 w-full min-w-[260px] overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                {loading ? (
                  <div className="flex items-center justify-center gap-1.5 px-3 py-3 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> در حال جستجو...
                  </div>
                ) : options.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-500">
                    کالایی یافت نشد. ابتدا از بخش کالاها و خدمات کالا/خدمت ثبت کنید.
                  </div>
                ) : (
                  options.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectProduct(p)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-right text-xs hover:bg-indigo-50"
                    >
                      <span className="font-medium text-slate-800">
                        {p.name}
                        {p.code ? ` — ${p.code}` : ""}
                      </span>
                      <span className="font-mono text-[11px] text-indigo-600">
                        {formatNumber(Number(p.price_sell ?? p.base_sales_price ?? 0))}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </>
          )}
        </div>
        <div className="sm:col-span-1">
          <label className="mb-1 block text-[11px] font-medium text-slate-600">تعداد</label>
          <input
            type="text"
            inputMode="decimal"
            value={row.quantity}
            onChange={(e) => onChange({ quantity: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-indigo-500"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-medium text-slate-600">
            قیمت واحد (ریال)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={row.unit_price}
            onChange={(e) => onChange({ unit_price: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-medium text-slate-600">تخفیف</label>
          <div className="flex gap-1">
            <input
              type="text"
              inputMode="decimal"
              value={row.discount_value}
              onChange={(e) => onChange({ discount_value: e.target.value })}
              className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
            />
            <select
              value={row.discount_type}
              onChange={(e) =>
                onChange({ discount_type: e.target.value as "percent" | "amount" })
              }
              className="rounded-lg border border-slate-300 bg-white px-1.5 py-1.5 text-[11px] outline-none"
            >
              <option value="amount">ریال</option>
              <option value="percent">٪</option>
            </select>
          </div>
        </div>
        <div className="sm:col-span-1">
          <label className="mb-1 block text-[11px] font-medium text-slate-600">مالیات ٪</label>
          <input
            type="text"
            inputMode="decimal"
            value={row.tax_rate}
            onChange={(e) => onChange({ tax_rate: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex items-end justify-between gap-2 sm:col-span-2">
          <div className="min-w-0">
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              جمع ردیف
            </label>
            <div className="truncate rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs font-semibold text-slate-800">
              {formatNumber(Math.round(calcLine(row).total))}
            </div>
          </div>
          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              title="حذف ردیف"
              className="mb-0.5 rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="mt-2">
        <input
          type="text"
          value={row.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="شرح ردیف (اختیاری)"
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] outline-none focus:border-indigo-400"
        />
      </div>
    </div>
  );
}

export function InvoiceForm({
  businessId,
  fiscalYearId,
  mode,
  invoiceId,
  initialInvoice,
  onSaved,
}: InvoiceFormProps) {
  const [invoiceType, setInvoiceType] = useState<InvoiceTypeValue>(
    (initialInvoice?.document_type as InvoiceTypeValue) || "invoice_sales"
  );
  const [documentDate, setDocumentDate] = useState<string>(() =>
    initialInvoice
      ? isoToJalali(initialInvoice.document_date_raw || initialInvoice.document_date || "")
      : isoToJalali(new Date().toISOString().slice(0, 10))
  );
  const [dueDate, setDueDate] = useState<string>(() => {
    const raw = initialInvoice?.extra_info?.due_date;
    return typeof raw === "string" ? isoToJalali(raw) : "";
  });
  const [code, setCode] = useState<string>(
    initialInvoice?.code != null ? String(initialInvoice.code) : ""
  );
  const [description, setDescription] = useState<string>(
    initialInvoice?.description || ""
  );
  const [isProforma, setIsProforma] = useState<boolean>(
    Boolean(initialInvoice?.is_proforma)
  );
  const [ignoreCreditCheck, setIgnoreCreditCheck] = useState<boolean>(
    Boolean(initialInvoice?.extra_info?.ignore_credit_check)
  );

  const [currencies, setCurrencies] = useState<CurrencyOption[]>([]);
  const [currencyId, setCurrencyId] = useState<string>(
    initialInvoice?.currency_id ? String(initialInvoice.currency_id) : ""
  );
  const [warehouses, setWarehouses] = useState<WarehouseRecord[]>([]);
  const [warehouseId, setWarehouseId] = useState<string>(() => {
    const wh = initialInvoice?.extra_info?.warehouse_id;
    return wh != null ? String(wh) : "";
  });

  const [persons, setPersons] = useState<PersonOption[]>([]);
  const [personId, setPersonId] = useState<string>(() => {
    const pid = initialInvoice?.extra_info?.person_id;
    return pid != null ? String(pid) : "";
  });
  const [personQuery, setPersonQuery] = useState("");
  const [personOpen, setPersonOpen] = useState(false);
  const [personsLoading, _setPersonsLoading] = useState(false);

  const [globalDiscountType, setGlobalDiscountType] = useState<"percent" | "amount">(
    (initialInvoice?.extra_info?.global_discount as { type?: "percent" | "amount" } | undefined)
      ?.type || "amount"
  );
  const [globalDiscountValue, setGlobalDiscountValue] = useState<string>(() => {
    const gd = initialInvoice?.extra_info?.global_discount as
      | { value?: number }
      | undefined;
    return gd?.value != null ? String(gd.value) : "0";
  });

  const [rows, setRows] = useState<LineRow[]>(() => {
    const lines = initialInvoice?.product_lines ?? [];
    if (lines.length === 0) return [newLine()];
    return lines.map((ln, idx) => {
      const ex = (ln.extra_info ?? {}) as Record<string, unknown>;
      return {
        key: `init_${ln.id ?? idx}_${Date.now()}_${idx}`,
        product_id: ln.product_id ?? null,
        product_name: ln.product_name || "",
        product_code: ln.product_code || undefined,
        unit: String(ex.unit ?? ln.product_main_unit ?? "عدد"),
        quantity: String(ln.quantity ?? 1),
        unit_price: String(ln.unit_price ?? ex.unit_price ?? 0),
        discount_type: (String(ex.discount_type || "amount") as "percent" | "amount"),
        discount_value: String(ex.discount_value ?? ln.line_discount ?? 0),
        tax_rate: String(ex.tax_rate ?? 0),
        description: ln.description || "",
      };
    });
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load reference data
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      apiRequest<CurrencyOption[] | { items?: CurrencyOption[] }>(
        `/api/v1/currencies/business/${businessId}`,
        { method: "GET" }
      )
        .then((res) => (Array.isArray(res) ? res : res.items ?? []))
        .catch(() => [] as CurrencyOption[]),
      warehousesApi.list(businessId).catch(() => [] as WarehouseRecord[]),
      personsApi
        .listPersons(businessId, { limit: 200 })
        .then((res) => mapPersons(res))
        .catch(() => [] as PersonOption[]),
    ])
      .then(([curList, whList, personList]) => {
        if (cancelled) return;
        setCurrencies(curList);
        if (!currencyId) {
          const def = curList.find((c) => c.is_default) ?? curList[0];
          if (def) setCurrencyId(String(def.id));
        }
        setWarehouses(whList);
        setPersons(personList);
        if (personId) {
          const found = personList.find((p) => String(p.id) === personId);
          if (found) setPersonQuery(found.name);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId, personId, currencyId]);

  const typeMeta = invoiceTypeMeta(invoiceType);

  const filteredPersons = useMemo(() => {
    const q = personQuery.trim().toLowerCase();
    if (!q) return persons.slice(0, 30);
    return persons
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          String(p.code ?? "").toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [persons, personQuery]);

  const totals = useMemo(() => {
    let gross = 0;
    let discount = 0;
    let tax = 0;
    let net = 0;
    for (const r of rows) {
      const c = calcLine(r);
      gross += c.gross;
      discount += c.discount;
      tax += c.tax;
      net += c.total;
    }
    const gdVal = num(globalDiscountValue);
    let globalDiscount = 0;
    if (gdVal > 0) {
      globalDiscount =
        globalDiscountType === "percent"
          ? (net * Math.min(100, gdVal)) / 100
          : Math.min(net, gdVal);
    }
    return {
      gross,
      discount,
      tax,
      globalDiscount,
      net: Math.max(0, net - globalDiscount),
    };
  }, [rows, globalDiscountValue, globalDiscountType]);

  const updateRow = (key: string, patch: Partial<LineRow>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const apiDate = toApiDate(documentDate);
    if (!apiDate) {
      setError("تاریخ فاکتور الزامی است و باید به قالب شمسی ۱۴۰۵/۰۱/۱۷ یا میلادی 2026-04-06 باشد.");
      return;
    }
    if (!currencyId) {
      setError("ارز فاکتور را انتخاب کنید.");
      return;
    }
    if (typeMeta.partyRequired && !personId) {
      setError(`${typeMeta.partyLabel} را انتخاب کنید.`);
      return;
    }
    const validRows = rows.filter((r) => r.product_id != null && num(r.quantity) > 0);
    if (validRows.length === 0) {
      setError("حداقل یک ردیف کالا/خدمت با تعداد بیشتر از صفر انتخاب کنید.");
      return;
    }

    const dueApi = dueDate.trim() ? toApiDate(dueDate) : null;
    if (dueDate.trim() && !dueApi) {
      setError("فرمت تاریخ سررسید نامعتبر است.");
      return;
    }

    const lines: InvoiceLineInput[] = validRows.map((r) => {
      const c = calcLine(r);
      return {
        product_id: r.product_id,
        quantity: c.qty,
        ...(r.description.trim() ? { description: r.description.trim() } : {}),
        extra_info: {
          unit_price: c.unitPrice,
          line_discount: c.discount,
          tax_amount: c.tax,
          line_total: c.total,
          unit: r.unit || "عدد",
          unit_price_source: "manual",
          discount_type: r.discount_type,
          discount_value: num(r.discount_value),
          tax_rate: Math.max(0, num(r.tax_rate)),
          movement: typeMeta.movement,
          ...(warehouseId ? { warehouse_id: Number(warehouseId) } : {}),
        },
      };
    });

    const gdVal = num(globalDiscountValue);
    const payload: InvoiceCreateInput = {
      invoice_type: invoiceType,
      document_date: apiDate,
      currency_id: Number(currencyId),
      is_proforma: isProforma,
      ...(code.trim() ? { code: code.trim() } : {}),
      ...(description.trim() ? { description: description.trim() } : {}),
      extra_info: {
        ...(personId ? { person_id: Number(personId) } : {}),
        ...(warehouseId ? { warehouse_id: Number(warehouseId) } : {}),
        ...(dueApi ? { due_date: dueApi } : {}),
        post_inventory: Boolean(warehouseId),
        auto_post_warehouse: false,
        ignore_credit_check: ignoreCreditCheck,
        ...(gdVal > 0
          ? { global_discount: { type: globalDiscountType, value: gdVal } }
          : {}),
        totals: {
          gross: totals.gross,
          discount: totals.discount + totals.globalDiscount,
          tax: totals.tax,
          net: totals.net,
        },
      },
      lines,
    };

    setSaving(true);
    try {
      const saved =
        mode === "edit" && invoiceId != null
          ? await invoicesApi.updateInvoice(businessId, invoiceId, payload, fiscalYearId)
          : await invoicesApi.createInvoice(businessId, payload, fiscalYearId);
      onSaved?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ثبت فاکتور");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
        <Loader2 className="ml-2 h-5 w-5 animate-spin text-indigo-600" />
        در حال بارگذاری اطلاعات...
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" dir="rtl">
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-800">
            {mode === "edit" ? "ویرایش فاکتور" : "ثبت فاکتور جدید"}
          </h2>
          <Link
            href={buildBusinessPath(businessId, "invoice")}
            className="text-xs font-medium text-slate-500 hover:text-indigo-600"
          >
            بازگشت به لیست فاکتورها
          </Link>
        </div>

        {/* Invoice type tabs */}
        <div className="mb-4 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1.5">
          {INVOICE_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setInvoiceType(opt.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                invoiceType === opt.value
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              تاریخ فاکتور <span className="text-rose-500">*</span>{" "}
              <span className="text-[10px] font-normal text-slate-400">(شمسی)</span>
            </label>
            <input
              type="text"
              value={documentDate}
              onChange={(e) => setDocumentDate(e.target.value)}
              placeholder="1405/01/17"
              dir="ltr"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <div className="relative">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {typeMeta.partyLabel}{" "}
              {typeMeta.partyRequired ? <span className="text-rose-500">*</span> : null}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={personQuery}
                onFocus={() => setPersonOpen(true)}
                onChange={(e) => {
                  setPersonQuery(e.target.value);
                  setPersonOpen(true);
                  setPersonId("");
                }}
                placeholder="جستجوی نام یا کد شخص..."
                className="w-full rounded-lg border border-slate-300 py-2 pr-8 pl-3 text-xs outline-none focus:border-indigo-500"
              />
            </div>
            {personOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setPersonOpen(false)}
                />
                <div className="absolute right-0 top-full z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                  {personsLoading ? (
                    <div className="px-3 py-2 text-xs text-slate-500">در حال بارگذاری...</div>
                  ) : filteredPersons.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-slate-500">
                      شخصی یافت نشد.
                    </div>
                  ) : (
                    filteredPersons.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setPersonId(String(p.id));
                          setPersonQuery(p.name);
                          setPersonOpen(false);
                        }}
                        className="flex w-full items-center justify-between px-3 py-1.5 text-right text-xs hover:bg-indigo-50"
                      >
                        <span className="font-medium text-slate-800">{p.name}</span>
                        {p.code != null ? (
                          <span className="font-mono text-[10px] text-slate-400">
                            {p.code}
                          </span>
                        ) : null}
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
            {personId ? (
              <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-600">
                <CheckCircle2 className="h-3 w-3" /> انتخاب‌شده
              </div>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">ارز</label>
            <select
              value={currencyId}
              onChange={(e) => setCurrencyId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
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

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              انبار (اختیاری)
            </label>
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
            >
              <option value="">بدون انبار / پیش‌فرض</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              شماره فاکتور
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="خودکار"
              dir="ltr"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              تاریخ سررسید (اختیاری)
            </label>
            <input
              type="text"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              placeholder={documentDate || "1405/01/17"}
              dir="ltr"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              شرح فاکتور
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="توضیحات کلی فاکتور..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-end gap-4 pb-1">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isProforma}
                onChange={(e) => setIsProforma(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              پیش‌نویس (پیش‌فاکتور)
            </label>
            {invoiceType === "invoice_sales" && (
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={ignoreCreditCheck}
                  onChange={(e) => setIgnoreCreditCheck(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                نادیده‌گرفتن بررسی اعتبار مشتری
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Lines card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">اقلام فاکتور</h3>
          <button
            type="button"
            onClick={() => setRows((prev) => [...prev, newLine()])}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Plus className="h-3.5 w-3.5" />
            افزودن ردیف
          </button>
        </div>

        <div className="space-y-2.5">
          {rows.map((row, idx) => (
            <div key={row.key}>
              <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                <span>ردیف {(idx + 1).toLocaleString("fa-IR")}</span>
              </div>
              <LineProductPicker
                businessId={businessId}
                row={row}
                partyType={invoiceType}
                onChange={(patch) => updateRow(row.key, patch)}
                onRemove={() =>
                  setRows((prev) =>
                    prev.length > 1 ? prev.filter((r) => r.key !== row.key) : prev
                  )
                }
                canRemove={rows.length > 1}
              />
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                تخفیف کلی فاکتور (اختیاری)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={globalDiscountValue}
                  onChange={(e) => setGlobalDiscountValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
                />
                <select
                  value={globalDiscountType}
                  onChange={(e) =>
                    setGlobalDiscountType(e.target.value as "percent" | "amount")
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none"
                >
                  <option value="amount">ریال</option>
                  <option value="percent">درصد</option>
                </select>
              </div>
            </div>
            <p className="text-[11px] leading-5 text-slate-500">
              {warehouseId
                ? "با انتخاب انبار، کالاهای انبارداری پس از ثبت فاکتور روی موجودی اعمال می‌شوند."
                : "انبار انتخاب نشده است؛ در این حالت اسناد انبار به‌صورت خودکار پست نمی‌شوند."}
            </p>
          </div>

          <div className="space-y-1.5 rounded-xl bg-white p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">جمع ناخالص:</span>
              <span className="font-mono font-semibold text-slate-800">
                {formatNumber(Math.round(totals.gross))} ریال
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">تخفیف:</span>
              <span className="font-mono font-semibold text-rose-600">
                {formatNumber(Math.round(totals.discount + totals.globalDiscount))} ریال
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">مالیات:</span>
              <span className="font-mono font-semibold text-amber-600">
                {formatNumber(Math.round(totals.tax))} ریال
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 text-sm">
              <span className="font-bold text-slate-800">مبلغ قابل پرداخت:</span>
              <span className="font-mono font-bold text-indigo-700">
                {formatNumber(Math.round(totals.net))} ریال
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer actions */}
      <div className="flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
        <Link
          href={buildBusinessPath(businessId, "invoice")}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          انصراف
        </Link>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saving
            ? "در حال ذخیره..."
            : mode === "edit"
              ? "ذخیره تغییرات"
              : "ثبت فاکتور"}
        </button>
      </div>

      <ChevronDown className="hidden" />
    </form>
  );
}
