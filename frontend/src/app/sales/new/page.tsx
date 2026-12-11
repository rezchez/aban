"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Plus,
  Trash2,
  Save,
  Loader2,
  Search,
  Copy,
  FileText,
  User,
  Package,
  Warehouse as WarehouseIcon,
  Calculator,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { invoicesApi } from "@/lib/api/invoices";
import { personsApi } from "@/lib/api/persons";
import { productsApi } from "@/lib/api/products";
import { warehousesApi, type Warehouse } from "@/lib/api/warehouses";
import { getSelectedBusinessId } from "@/lib/auth";
import { formatCurrency } from "@/lib/utils";
import type { PersonRecord } from "@/types/person";
import type { ProductRecord } from "@/types/product";
import type { CreateInvoicePayload, InvoiceLinePayload } from "@/types/invoice";

type InvoiceTypeOption =
  | "invoice_sales"
  | "invoice_sales_return"
  | "invoice_purchase"
  | "invoice_purchase_return";

type WarehouseMode = "posted" | "draft" | "none";

interface LineRow {
  key: string;
  product_id: number | null;
  product_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  discount_type: "percent" | "amount";
  discount_value: number;
  tax_rate: number;
  warehouse_id: number | null;
  description: string;
}

const INVOICE_TYPES: { value: InvoiceTypeOption; label: string; partyLabel: string; movement: "in" | "out" }[] = [
  { value: "invoice_sales", label: "فاکتور فروش", partyLabel: "مشتری", movement: "out" },
  { value: "invoice_sales_return", label: "برگشت از فروش", partyLabel: "مشتری", movement: "in" },
  { value: "invoice_purchase", label: "فاکتور خرید", partyLabel: "تامین‌کننده", movement: "in" },
  { value: "invoice_purchase_return", label: "برگشت از خرید", partyLabel: "تامین‌کننده", movement: "out" },
];

function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}

function createEmptyRow(defaultWarehouseId: number | null): LineRow {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    product_id: null,
    product_name: "",
    unit: "عدد",
    quantity: 1,
    unit_price: 0,
    discount_type: "percent",
    discount_value: 0,
    tax_rate: 0,
    warehouse_id: defaultWarehouseId,
    description: "",
  };
}

function calcLine(row: LineRow) {
  const qty = Math.max(0, Number(row.quantity) || 0);
  const price = Math.max(0, Number(row.unit_price) || 0);
  const gross = qty * price;
  const discVal = Math.max(0, Number(row.discount_value) || 0);
  const discount =
    row.discount_type === "percent"
      ? Math.min(gross, (gross * Math.min(100, discVal)) / 100)
      : Math.min(gross, discVal);
  const afterDiscount = Math.max(0, gross - discount);
  const taxRate = Math.max(0, Math.min(100, Number(row.tax_rate) || 0));
  const tax = (afterDiscount * taxRate) / 100;
  const total = afterDiscount + tax;
  return { gross, discount, tax, total };
}

export default function NewInvoicePage() {
  const router = useRouter();
  const [businessId, setBusinessId] = useState<number | null>(null);

  // Reference data
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loadingRefs, setLoadingRefs] = useState(true);

  // Form header
  const [invoiceType, setInvoiceType] = useState<InvoiceTypeOption>("invoice_sales");
  const [isProforma, setIsProforma] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [personSearch, setPersonSearch] = useState("");
  const [showPersonDropdown, setShowPersonDropdown] = useState(false);

  const [documentDate, setDocumentDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(todayIso());
  const [autoNumber, setAutoNumber] = useState(true);
  const [manualCode, setManualCode] = useState("");
  const [defaultWarehouseId, setDefaultWarehouseId] = useState<number | null>(null);
  const [warehouseMode, setWarehouseMode] = useState<WarehouseMode>("posted");
  const [description, setDescription] = useState("");

  // Line items
  const [rows, setRows] = useState<LineRow[]>([createEmptyRow(null)]);
  const [activeProductRowKey, setActiveProductRowKey] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState("");

  // Global discount
  const [globalDiscountType, setGlobalDiscountType] = useState<"percent" | "amount">("amount");
  const [globalDiscountValue, setGlobalDiscountValue] = useState<number>(0);

  // Submission state
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const bid = getSelectedBusinessId();
    if (!bid) {
      router.replace("/businesses");
      return;
    }
    setBusinessId(bid);

    let cancelled = false;
    async function loadData() {
      setLoadingRefs(true);
      try {
        const [pList, prodList, whList] = await Promise.all([
          personsApi.listPersons(bid!, { limit: 100 }).catch(() => []),
          productsApi.searchProducts(bid!, { limit: 100 }).catch(() => []),
          warehousesApi.list(bid!).catch(() => []),
        ]);
        if (cancelled) return;
        setPersons(pList);
        setProducts(prodList);
        setWarehouses(whList);
        if (whList.length > 0) {
          const firstWh = whList[0].id;
          setDefaultWarehouseId(firstWh);
          setRows((prev) =>
            prev.map((r) => (r.warehouse_id == null ? { ...r, warehouse_id: firstWh } : r))
          );
        }
      } finally {
        if (!cancelled) setLoadingRefs(false);
      }
    }
    loadData();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const currentTypeMeta = useMemo(
    () => INVOICE_TYPES.find((t) => t.value === invoiceType) ?? INVOICE_TYPES[0],
    [invoiceType]
  );

  const selectedPerson = useMemo(
    () => persons.find((p) => p.id === selectedPersonId) ?? null,
    [persons, selectedPersonId]
  );

  const filteredPersons = useMemo(() => {
    const q = personSearch.trim().toLowerCase();
    if (!q) return persons.slice(0, 30);
    return persons
      .filter(
        (p) =>
          (p.nikename || "").toLowerCase().includes(q) ||
          (p.name || "").toLowerCase().includes(q) ||
          (p.mobile || "").includes(q)
      )
      .slice(0, 30);
  }, [persons, personSearch]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 30);
    return products
      .filter(
        (p) =>
          (p.name || "").toLowerCase().includes(q) ||
          (p.code || "").toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [products, productSearch]);

  const totals = useMemo(() => {
    let gross = 0;
    let lineDiscount = 0;
    let tax = 0;
    for (const r of rows) {
      const c = calcLine(r);
      gross += c.gross;
      lineDiscount += c.discount;
      tax += c.tax;
    }
    const afterLineDiscount = Math.max(0, gross - lineDiscount);
    const gVal = Math.max(0, Number(globalDiscountValue) || 0);
    const globalDiscount =
      globalDiscountType === "percent"
        ? Math.min(afterLineDiscount, (afterLineDiscount * Math.min(100, gVal)) / 100)
        : Math.min(afterLineDiscount, gVal);
    const totalDiscount = lineDiscount + globalDiscount;
    const net = Math.max(0, gross - totalDiscount + tax);
    return { gross, lineDiscount, globalDiscount, totalDiscount, tax, net };
  }, [rows, globalDiscountType, globalDiscountValue]);

  function updateRow(key: string, patch: Partial<LineRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function selectProductForRow(key: string, product: ProductRecord) {
    const isPurchase =
      invoiceType === "invoice_purchase" || invoiceType === "invoice_purchase_return";
    const price = isPurchase
      ? Number(product.price_buy ?? product.price_sell ?? 0)
      : Number(product.price_sell ?? product.price_buy ?? 0);

    updateRow(key, {
      product_id: product.id,
      product_name: product.name,
      unit: product.unit || "عدد",
      unit_price: price,
    });
    setActiveProductRowKey(null);
    setProductSearch("");
  }

  function addRow() {
    setRows((prev) => [...prev, createEmptyRow(defaultWarehouseId)]);
  }

  function duplicateRow(row: LineRow) {
    setRows((prev) => [
      ...prev,
      {
        ...row,
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      },
    ]);
  }

  function removeRow(key: string) {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  async function submitInvoice(andNew: boolean) {
    setError(null);
    setSuccessMsg(null);

    if (!businessId) {
      router.replace("/businesses");
      return;
    }
    if (!selectedPersonId) {
      setError(`لطفاً ${currentTypeMeta.partyLabel} را انتخاب کنید.`);
      return;
    }
    if (!documentDate) {
      setError("تاریخ سند الزامی است.");
      return;
    }
    if (!autoNumber && !manualCode.trim()) {
      setError("در حالت شماره‌گذاری دستی، وارد کردن شماره فاکتور الزامی است.");
      return;
    }

    const validRows = rows.filter((r) => r.product_id != null && r.quantity > 0);
    if (validRows.length === 0) {
      setError("حداقل یک ردیف کالا/خدمت با تعداد بیشتر از صفر انتخاب کنید.");
      return;
    }

    const lines: InvoiceLinePayload[] = validRows.map((r) => {
      const c = calcLine(r);
      return {
        product_id: r.product_id!,
        quantity: Number(r.quantity),
        ...(r.description.trim() ? { description: r.description.trim() } : {}),
        extra_info: {
          unit_price: Number(r.unit_price) || 0,
          line_discount: c.discount,
          tax_amount: c.tax,
          line_total: c.total,
          unit: r.unit || "عدد",
          discount_type: r.discount_type,
          discount_value: Number(r.discount_value) || 0,
          tax_rate: Number(r.tax_rate) || 0,
          movement: currentTypeMeta.movement,
          ...(r.warehouse_id ? { warehouse_id: r.warehouse_id } : {}),
        },
      };
    });

    const payload: CreateInvoicePayload = {
      invoice_type: invoiceType,
      document_date: documentDate,
      currency_id: 1,
      is_proforma: isProforma,
      ...(autoNumber ? {} : { code: manualCode.trim() }),
      ...(description.trim() ? { description: description.trim() } : {}),
      extra_info: {
        person_id: selectedPersonId,
        ...(defaultWarehouseId ? { warehouse_id: defaultWarehouseId } : {}),
        due_date: dueDate || documentDate,
        post_inventory: warehouseMode !== "none",
        auto_post_warehouse: warehouseMode === "posted",
        ignore_credit_check: false,
        ...(globalDiscountValue > 0
          ? {
              global_discount: {
                type: globalDiscountType,
                value: Number(globalDiscountValue),
              },
            }
          : {}),
        totals: {
          gross: totals.gross,
          discount: totals.totalDiscount,
          tax: totals.tax,
          net: totals.net,
        },
      },
      lines,
    };

    setSaving(true);
    try {
      const created = await invoicesApi.createInvoice(businessId, payload);
      if (andNew) {
        setSuccessMsg(
          `فاکتور ${created?.invoice_number ? `به شماره ${created.invoice_number}` : ""} با موفقیت ثبت شد.`
        );
        setRows([createEmptyRow(defaultWarehouseId)]);
        setDescription("");
        setGlobalDiscountValue(0);
        setManualCode("");
      } else {
        router.push("/sales");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "خطا در ثبت فاکتور. لطفاً اطلاعات را بررسی کرده و دوباره تلاش کنید."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 lg:p-6" dir="rtl">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/sales"
              className="inline-flex items-center gap-1.5 rounded-xl border bg-card px-3.5 py-2 text-xs font-medium hover:bg-secondary transition-colors"
            >
              <ArrowRight className="h-4 w-4" />
              بازگشت به لیست
            </Link>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                {isProforma ? `ثبت پیش‌فاکتور (${currentTypeMeta.label})` : `ثبت ${currentTypeMeta.label} جدید`}
              </h1>
              <p className="text-xs text-muted-foreground">
                تکمیل اطلاعات طرف حساب، اقلام کالا و محاسبه خودکار مالیات و تخفیف
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border bg-card px-3.5 py-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={isProforma}
                onChange={(e) => setIsProforma(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              ثبت به عنوان پیش‌فاکتور
            </label>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Header Info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-primary" />
              اطلاعات پایه سند
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Invoice Type */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">نوع فاکتور</label>
              <select
                value={invoiceType}
                onChange={(e) => setInvoiceType(e.target.value as InvoiceTypeOption)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              >
                {INVOICE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Customer / Supplier Searchable Picker */}
            <div className="relative space-y-1.5 sm:col-span-2 lg:col-span-1">
              <label className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <User className="h-3.5 w-3.5" />
                {currentTypeMeta.partyLabel} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={
                    showPersonDropdown
                      ? personSearch
                      : selectedPerson
                      ? selectedPerson.nikename || selectedPerson.name || ""
                      : personSearch
                  }
                  onFocus={() => {
                    setShowPersonDropdown(true);
                    setPersonSearch("");
                  }}
                  onChange={(e) => {
                    setPersonSearch(e.target.value);
                    setShowPersonDropdown(true);
                  }}
                  placeholder={loadingRefs ? "در حال بارگذاری..." : `جستجوی ${currentTypeMeta.partyLabel}...`}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
                {showPersonDropdown && (
                  <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border bg-card p-1 shadow-lg">
                    {filteredPersons.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-muted-foreground">
                        موردی یافت نشد
                      </div>
                    ) : (
                      filteredPersons.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPersonId(p.id);
                            setPersonSearch(p.nikename || p.name || "");
                            setShowPersonDropdown(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-right text-xs hover:bg-secondary ${
                            selectedPersonId === p.id ? "bg-primary/10 font-semibold text-primary" : ""
                          }`}
                        >
                          <span>{p.nikename || p.name}</span>
                          {p.mobile && (
                            <span className="text-[11px] text-muted-foreground">{p.mobile}</span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Document Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">تاریخ سند</label>
              <input
                type="date"
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>

            {/* Due Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">تاریخ سررسید</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>

            {/* Invoice Number */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground">شماره فاکتور</label>
                <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-primary">
                  <input
                    type="checkbox"
                    checked={autoNumber}
                    onChange={(e) => setAutoNumber(e.target.checked)}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  خودکار
                </label>
              </div>
              <input
                type="text"
                disabled={autoNumber}
                value={autoNumber ? "تخصیص خودکار توسط سیستم" : manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="شماره فاکتور..."
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary disabled:opacity-60"
              />
            </div>

            {/* Default Warehouse */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <WarehouseIcon className="h-3.5 w-3.5" />
                انبار پیش‌فرض
              </label>
              <select
                value={defaultWarehouseId ?? ""}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  setDefaultWarehouseId(val);
                  if (val) {
                    setRows((prev) =>
                      prev.map((r) => (r.warehouse_id == null ? { ...r, warehouse_id: val } : r))
                    );
                  }
                }}
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value="">بدون انبار پیش‌فرض</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Warehouse Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">وضعیت حواله انبار</label>
              <select
                value={warehouseMode}
                onChange={(e) => setWarehouseMode(e.target.value as WarehouseMode)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value="posted">ثبت خودکار و قطعی در انبار</option>
                <option value="draft">ثبت پیش‌نویس انبار</option>
                <option value="none">بدون ثبت سند انبار</option>
              </select>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">توضیحات / عنوان</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="توضیحات اختیاری فاکتور..."
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
          </CardContent>
        </Card>

        {/* Line Items */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4 text-primary" />
              اقلام کالا و خدمات
            </CardTitle>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary/10 px-3.5 py-2 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
            >
              <Plus className="h-4 w-4" />
              افزودن ردیف
            </button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-right text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="py-2.5 px-2 font-medium w-8">#</th>
                    <th className="py-2.5 px-2 font-medium min-w-[200px]">کالا / خدمت</th>
                    <th className="py-2.5 px-2 font-medium w-24">تعداد</th>
                    <th className="py-2.5 px-2 font-medium w-32">قیمت واحد</th>
                    <th className="py-2.5 px-2 font-medium w-36">تخفیف</th>
                    <th className="py-2.5 px-2 font-medium w-20">مالیات %</th>
                    <th className="py-2.5 px-2 font-medium w-32">انبار</th>
                    <th className="py-2.5 px-2 font-medium w-32">جمع کل</th>
                    <th className="py-2.5 px-2 font-medium w-20 text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((row, idx) => {
                    const calc = calcLine(row);
                    const isPicking = activeProductRowKey === row.key;
                    return (
                      <tr key={row.key} className="hover:bg-secondary/30">
                        <td className="py-2.5 px-2 text-muted-foreground">{idx + 1}</td>
                        <td className="relative py-2.5 px-2">
                          <div className="relative">
                            <input
                              type="text"
                              value={isPicking ? productSearch : row.product_name}
                              onFocus={() => {
                                setActiveProductRowKey(row.key);
                                setProductSearch("");
                              }}
                              onChange={(e) => {
                                setActiveProductRowKey(row.key);
                                setProductSearch(e.target.value);
                              }}
                              placeholder="جستجوی کالا یا خدمت..."
                              className="w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                            />
                            <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          {isPicking && (
                            <div className="absolute right-2 z-30 mt-1 max-h-52 w-72 overflow-y-auto rounded-xl border bg-card p-1 shadow-xl">
                              {filteredProducts.length === 0 ? (
                                <div className="px-3 py-2 text-xs text-muted-foreground">
                                  کالایی یافت نشد
                                </div>
                              ) : (
                                filteredProducts.map((p) => (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => selectProductForRow(row.key, p)}
                                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-right text-xs hover:bg-secondary"
                                  >
                                    <span className="truncate font-medium">{p.name}</span>
                                    <span className="shrink-0 text-[11px] text-muted-foreground">
                                      {formatCurrency(p.price_sell ?? 0)}
                                    </span>
                                  </button>
                                ))
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="number"
                            min="0.001"
                            step="any"
                            value={row.quantity}
                            onChange={(e) =>
                              updateRow(row.key, { quantity: Number(e.target.value) })
                            }
                            className="w-full rounded-lg border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={row.unit_price}
                            onChange={(e) =>
                              updateRow(row.key, { unit_price: Number(e.target.value) })
                            }
                            className="w-full rounded-lg border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.discount_value}
                              onChange={(e) =>
                                updateRow(row.key, { discount_value: Number(e.target.value) })
                              }
                              className="w-full rounded-lg border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateRow(row.key, {
                                  discount_type:
                                    row.discount_type === "percent" ? "amount" : "percent",
                                })
                              }
                              className="shrink-0 rounded-lg border bg-secondary px-2 py-1.5 text-[11px] font-medium"
                              title="تغییر نوع تخفیف"
                            >
                              {row.discount_type === "percent" ? "%" : "مبلغ"}
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            value={row.tax_rate}
                            onChange={(e) =>
                              updateRow(row.key, { tax_rate: Number(e.target.value) })
                            }
                            className="w-full rounded-lg border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <select
                            value={row.warehouse_id ?? ""}
                            onChange={(e) =>
                              updateRow(row.key, {
                                warehouse_id: e.target.value ? Number(e.target.value) : null,
                              })
                            }
                            className="w-full rounded-lg border bg-background px-2 py-1.5 text-xs outline-none focus:border-primary"
                          >
                            <option value="">-</option>
                            {warehouses.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-2 font-semibold">
                          {formatCurrency(calc.total)}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => duplicateRow(row)}
                              className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                              title="کپی ردیف"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRow(row.key)}
                              disabled={rows.length <= 1}
                              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10 disabled:opacity-30"
                              title="حذف ردیف"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Summary & Actions */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Calculator className="h-4 w-4 text-primary" />
                تخفیف کلی فاکتور
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <select
                  value={globalDiscountType}
                  onChange={(e) =>
                    setGlobalDiscountType(e.target.value as "percent" | "amount")
                  }
                  className="rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value="amount">مبلغی</option>
                  <option value="percent">درصدی (%)</option>
                </select>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={globalDiscountValue}
                  onChange={(e) => setGlobalDiscountValue(Number(e.target.value) || 0)}
                  className="w-44 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="مقدار تخفیف..."
                />
              </div>
              <p className="text-xs text-muted-foreground">
                تخفیف کلی پس از محاسبه تخفیف ردیف‌ها اعمال می‌شود.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 pt-6 text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>جمع ناخالص:</span>
                <span>{formatCurrency(totals.gross)}</span>
              </div>
              <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
                <span>جمع تخفیف‌ها:</span>
                <span>- {formatCurrency(totals.totalDiscount)}</span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>مالیات و عوارض:</span>
                <span>+ {formatCurrency(totals.tax)}</span>
              </div>
              <div className="border-t pt-3 flex items-center justify-between text-base font-bold">
                <span>مبلغ قابل پرداخت:</span>
                <span className="text-primary">{formatCurrency(totals.net)}</span>
              </div>

              <div className="flex flex-col gap-2 pt-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitInvoice(false)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  ثبت و بازگشت به لیست
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitInvoice(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border bg-card px-4 py-2.5 text-xs font-medium hover:bg-secondary disabled:opacity-50 transition-colors"
                >
                  ثبت و ایجاد فاکتور جدید
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
