"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AbanLogo } from "@/components/ui/AbanLogo";
import {
  ArrowRight,
  Plus,
  Trash2,
  Save,
  Loader2,
  Search,
  FileText,
  Package,
  Receipt,
  SlidersHorizontal,
  Settings,
  Calendar,
  ShoppingCart,
  AlertTriangle,
  GripVertical,
  Calculator,
  Keyboard,
  Info,
  CheckCircle2,
  AlertCircle,
  Tag,
  PanelRightOpen,
  PanelRightClose,
  LayoutDashboard,
  Users,
  Wallet,
  Warehouse,
  BookOpen,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { invoicesApi } from "@/lib/api/invoices";
import { personsApi } from "@/lib/api/persons";
import { productsApi } from "@/lib/api/products";
import { warehousesApi, type Warehouse as WarehouseRecord } from "@/lib/api/warehouses";
import { getSelectedBusinessId } from "@/lib/auth";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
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

interface ExtraRow {
  key: string;
  type: "add" | "deduct";
  title: string;
  amount: number;
  tax_rate: number;
  account: string;
}

interface TransactionRow {
  key: string;
  method: string;
  amount: number;
  date: string;
  description: string;
}

const INVOICE_TYPES: {
  value: InvoiceTypeOption;
  label: string;
  partyLabel: string;
  movement: "in" | "out";
}[] = [
  { value: "invoice_sales", label: "فروش", partyLabel: "طرف حساب", movement: "out" },
  { value: "invoice_sales_return", label: "برگشت از فروش", partyLabel: "طرف حساب", movement: "in" },
  { value: "invoice_purchase", label: "خرید", partyLabel: "تامین‌کننده", movement: "in" },
  { value: "invoice_purchase_return", label: "برگشت از خرید", partyLabel: "تامین‌کننده", movement: "out" },
];

const DEFAULT_TAGS = [
  "فروش سایت",
  "دیجیکالا",
  "باسلام",
  "اسنپ‌شاپ",
  "اسنپ‌فود",
  "فروش حضوری",
  "آگهی دیوار",
  "سایر",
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
  const [activeTab, setActiveTab] = useState("info");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState("");

  // Reference data
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRecord[]>([]);
  const [loadingRefs, setLoadingRefs] = useState(true);

  // Tab 1: Invoice Info
  const [isDraft, setIsDraft] = useState(false);
  const [autoNumber, setAutoNumber] = useState(true);
  const [invoiceType, setInvoiceType] = useState<InvoiceTypeOption>("invoice_sales");
  const [manualCode, setManualCode] = useState("");
  const [documentDate, setDocumentDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(todayIso());
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [personSearch, setPersonSearch] = useState("");
  const [showPersonDropdown, setShowPersonDropdown] = useState(false);
  const [currencyCode, setCurrencyCode] = useState("IRR");
  const [project, setProject] = useState("");
  const [reference, setReference] = useState("");
  const [salesperson, setSalesperson] = useState("");
  const [availableTags, setAvailableTags] = useState<string[]>(DEFAULT_TAGS);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [showNewTagInput, setShowNewTagInput] = useState(false);
  const [description, setDescription] = useState("");

  // Tab 2: Items & Services
  const [rows, setRows] = useState<LineRow[]>([createEmptyRow(null)]);
  const [activeProductRowKey, setActiveProductRowKey] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [globalDiscountType, setGlobalDiscountType] = useState<"percent" | "amount">("percent");
  const [globalDiscountValue, setGlobalDiscountValue] = useState<number>(0);

  // Tab 3: Transactions
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);

  // Tab 4: Additions & Deductions
  const [extras, setExtras] = useState<ExtraRow[]>([]);

  // Tab 5: Settings
  const [defaultWarehouseId, setDefaultWarehouseId] = useState<number | null>(null);
  const [warehouseMode, setWarehouseMode] = useState<WarehouseMode>("posted");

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
          personsApi
            .listPersons(bid!, { limit: 100 })
            .then((result) => result.items)
            .catch(() => []),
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
    let totalQty = 0;
    let validItemsCount = 0;

    for (const r of rows) {
      const c = calcLine(r);
      gross += c.gross;
      lineDiscount += c.discount;
      tax += c.tax;
      if (r.product_id != null) {
        validItemsCount += 1;
        totalQty += Number(r.quantity) || 0;
      }
    }

    const afterLineDiscount = Math.max(0, gross - lineDiscount);
    const gVal = Math.max(0, Number(globalDiscountValue) || 0);
    const globalDiscount =
      globalDiscountType === "percent"
        ? Math.min(afterLineDiscount, (afterLineDiscount * Math.min(100, gVal)) / 100)
        : Math.min(afterLineDiscount, gVal);
    const totalDiscount = lineDiscount + globalDiscount;
    const afterRows = Math.max(0, gross - totalDiscount + tax);

    let extrasNet = 0;
    let extrasTax = 0;
    for (const ex of extras) {
      const amt = Math.max(0, Number(ex.amount) || 0);
      const tRate = Math.max(0, Math.min(100, Number(ex.tax_rate) || 0));
      const exTax = (amt * tRate) / 100;
      if (ex.type === "add") {
        extrasNet += amt;
        extrasTax += exTax;
      } else {
        extrasNet -= amt;
        extrasTax -= exTax;
      }
    }

    const net = Math.max(0, afterRows + extrasNet + extrasTax);
    return {
      gross,
      lineDiscount,
      globalDiscount,
      totalDiscount,
      tax,
      afterRows,
      extrasNet,
      extrasTax,
      net,
      totalQty,
      validItemsCount,
    };
  }, [rows, globalDiscountType, globalDiscountValue, extras]);

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function handleAddTag() {
    const trimmed = newTagInput.trim();
    if (!trimmed) return;
    if (!availableTags.includes(trimmed)) {
      setAvailableTags((prev) => [...prev, trimmed]);
    }
    if (!selectedTags.includes(trimmed)) {
      setSelectedTags((prev) => [...prev, trimmed]);
    }
    setNewTagInput("");
    setShowNewTagInput(false);
  }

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

  function removeRow(key: string) {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function addExtraRow() {
    setExtras((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: "add",
        title: "",
        amount: 0,
        tax_rate: 0,
        account: "",
      },
    ]);
  }

  function addTransactionRow() {
    setTransactions((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        method: "نقدی / کارت‌خوان",
        amount: totals.net,
        date: documentDate,
        description: "",
      },
    ]);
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
      setActiveTab("info");
      return;
    }
    if (!documentDate) {
      setError("تاریخ فاکتور الزامی است.");
      setActiveTab("info");
      return;
    }
    if (!autoNumber && !manualCode.trim()) {
      setError("در حالت شماره‌گذاری دستی، وارد کردن شماره فاکتور الزامی است.");
      setActiveTab("info");
      return;
    }

    const validRows = rows.filter((r) => r.product_id != null && r.quantity > 0);
    if (validRows.length === 0) {
      setError("حداقل یک ردیف کالا/خدمت با تعداد بیشتر از صفر انتخاب کنید.");
      setActiveTab("items");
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
      is_proforma: isDraft,
      ...(autoNumber ? {} : { code: manualCode.trim() }),
      ...(description.trim() ? { description: description.trim() } : {}),
      extra_info: {
        person_id: selectedPersonId,
        ...(defaultWarehouseId ? { warehouse_id: defaultWarehouseId } : {}),
        due_date: dueDate || documentDate,
        post_inventory: warehouseMode !== "none",
        auto_post_warehouse: warehouseMode === "posted",
        ignore_credit_check: false,
        ...(selectedTags.length > 0 ? { tags: selectedTags } : {}),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        ...(project.trim() ? { project: project.trim() } : {}),
        ...(salesperson.trim() ? { salesperson: salesperson.trim() } : {}),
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
          tax: totals.tax + totals.extrasTax,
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
        setExtras([]);
        setTransactions([]);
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
    <div className="min-h-screen bg-slate-50/70" dir="rtl">
      {/* Top App Bar (Dark Navy Blue #365985) */}
      <div className="flex h-12 items-center justify-between bg-[#365985] px-4 text-white">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen((v) => !v)}
            title={sidebarOpen ? "پنهان کردن منوی کناری" : "نمایش منوی کناری"}
            className="h-8 w-8 text-white hover:bg-white/15 hover:text-white"
          >
            {sidebarOpen ? (
              <PanelRightClose className="h-5 w-5" />
            ) : (
              <PanelRightOpen className="h-5 w-5" />
            )}
          </Button>
          <AbanLogo className="h-7 w-7 shrink-0" />
          <span className="text-base font-bold tracking-tight">آبان</span>
        </div>
        <div className="text-xs text-white/80">
          فاکتورهای خرید و فروش
        </div>
      </div>

      <div className="flex">
        {/* Collapsible Right Navigation Sidebar (closed by default) */}
        {sidebarOpen && (
          <aside className="w-60 shrink-0 border-l border-slate-200 bg-white p-3 shadow-xs">
            <div className="mb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  placeholder="جستجو در منوها..."
                  className="h-8 pr-8 text-xs"
                />
              </div>
            </div>

            <nav className="space-y-4 text-xs">
              <Link
                href={businessId ? `/business/${businessId}` : "/businesses"}
                className="flex items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-slate-700 hover:bg-slate-100"
              >
                <LayoutDashboard className="h-4 w-4 text-slate-500" />
                <span>داشبورد مدیریت</span>
              </Link>

              <div className="space-y-1">
                <div className="px-2 text-[11px] font-semibold text-slate-400">
                  اطلاعات پایه
                </div>
                <Link
                  href="/persons"
                  className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 text-slate-500" />
                    اشخاص و طرف حساب‌ها
                  </span>
                </Link>
                <Link
                  href="/products"
                  className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2">
                    <Package className="h-3.5 w-3.5 text-slate-500" />
                    کالاها و خدمات
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </Link>
                <Link
                  href="/banks"
                  className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2">
                    <Wallet className="h-3.5 w-3.5 text-slate-500" />
                    بانک، صندوق و تنخواه
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </Link>
              </div>

              <div className="space-y-1">
                <div className="px-2 text-[11px] font-semibold text-slate-400">
                  خرید، فروش و انبار
                </div>
                <Link
                  href="/sales/quick"
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100"
                >
                  <ShoppingCart className="h-3.5 w-3.5 text-slate-500" />
                  <span>فروش سریع (صندوق)</span>
                </Link>
                <Link
                  href="/sales"
                  className="flex items-center justify-between rounded-lg bg-[#365985]/10 px-2.5 py-1.5 font-semibold text-[#365985]"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5" />
                    فاکتورهای خرید و فروش
                  </span>
                  <Plus className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/warehouses"
                  className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2">
                    <Warehouse className="h-3.5 w-3.5 text-slate-500" />
                    انبار و موجودی کالا
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </Link>
              </div>

              <div className="space-y-1">
                <div className="px-2 text-[11px] font-semibold text-slate-400">
                  حسابداری و مالیات
                </div>
                <Link
                  href="/accounting"
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100"
                >
                  <BookOpen className="h-3.5 w-3.5 text-slate-500" />
                  <span>اسناد حسابداری</span>
                </Link>
              </div>
            </nav>
          </aside>
        )}

        <div className="min-w-0 flex-1">
          {/* Page Action Header (White Bar) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 py-3 shadow-xs lg:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link
            href="/sales"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowRight className="h-4 w-4" />
            <span>برگشتن</span>
          </Link>

          <h1 className="text-base font-bold text-slate-900 sm:text-lg">
            افزودن فاکتور
          </h1>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => submitInvoice(true)}
              className="hidden sm:inline-flex"
            >
              ثبت و جدید
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => submitInvoice(false)}
              title="ذخیره فاکتور"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>ذخیره</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 lg:px-6">
        {/* Alerts */}
        {error && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* 5-Tab Navigation Bar */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <TabsList>
              <TabsTrigger value="info">
                <Info className="h-4 w-4" />
                <span>اطلاعات فاکتور</span>
              </TabsTrigger>
              <TabsTrigger value="items">
                <Package className="h-4 w-4" />
                <span>کالاها و خدمات</span>
              </TabsTrigger>
              <TabsTrigger value="transactions">
                <Receipt className="h-4 w-4" />
                <span>تراکنش‌ها</span>
              </TabsTrigger>
              <TabsTrigger value="extras">
                <SlidersHorizontal className="h-4 w-4" />
                <span>اضافات و کسورات</span>
              </TabsTrigger>
              <TabsTrigger value="settings">
                <Settings className="h-4 w-4" />
                <span>تنظیمات</span>
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: اطلاعات فاکتور */}
            <TabsContent value="info" className="p-5 sm:p-6">
              <div className="space-y-6">
                {/* Top Toggles */}
                <div className="flex flex-wrap items-center gap-6">
                  <div className="flex items-center gap-2.5">
                    <Switch
                      id="draft-switch"
                      checked={isDraft}
                      onCheckedChange={setIsDraft}
                    />
                    <Label htmlFor="draft-switch" className="cursor-pointer text-sm">
                      پیش‌نویس
                    </Label>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Switch
                      id="auto-number-switch"
                      checked={autoNumber}
                      onCheckedChange={setAutoNumber}
                    />
                    <Label htmlFor="auto-number-switch" className="cursor-pointer text-sm">
                      شماره خودکار
                    </Label>
                  </div>
                </div>

                {/* 4-Column Form Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Row 1 */}
                  <div className="space-y-1.5">
                    <Label htmlFor="invoice-type">نوع فاکتور</Label>
                    <div className="relative">
                      <ShoppingCart className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
                      <select
                        id="invoice-type"
                        value={invoiceType}
                        onChange={(e) => setInvoiceType(e.target.value as InvoiceTypeOption)}
                        className="flex h-9 w-full rounded-lg border border-slate-200 bg-white pr-9 pl-3 text-sm text-slate-900 focus:border-[#365985] focus:outline-none focus:ring-2 focus:ring-[#365985]/30"
                      >
                        {INVOICE_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="invoice-code">شماره فاکتور</Label>
                    <Input
                      id="invoice-code"
                      value={autoNumber ? "خودکار" : manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      disabled={autoNumber}
                      placeholder="شماره فاکتور"
                      className={autoNumber ? "bg-slate-50 text-slate-500" : ""}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="document-date">
                      تاریخ فاکتور <span className="text-red-500">*</span>
                    </Label>
                    <div className="relative">
                      <Input
                        id="document-date"
                        type="date"
                        value={documentDate}
                        onChange={(e) => setDocumentDate(e.target.value)}
                        className="pl-9"
                      />
                      <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="due-date">تاریخ سررسید</Label>
                    <div className="relative">
                      <Input
                        id="due-date"
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="pl-9"
                      />
                      <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    </div>
                  </div>

                  {/* Row 2 */}
                  <div className="relative space-y-1.5">
                    <Label>{currentTypeMeta.partyLabel}</Label>
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
                        <Input
                          value={
                            selectedPerson && !showPersonDropdown
                              ? selectedPerson.nikename || selectedPerson.name
                              : personSearch
                          }
                          onFocus={() => setShowPersonDropdown(true)}
                          onChange={(e) => {
                            setPersonSearch(e.target.value);
                            setSelectedPersonId(null);
                            setShowPersonDropdown(true);
                          }}
                          placeholder={loadingRefs ? "در حال بارگذاری..." : "جستجو و انتخاب طرف حساب"}
                          className="pr-9"
                        />
                      </div>
                      <Link href="/persons/new" title="افزودن طرف حساب جدید">
                        <Button type="button" variant="outline" size="icon">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>

                    {showPersonDropdown && (
                      <div className="absolute right-0 top-full z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                        {filteredPersons.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-slate-500">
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
                              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-right text-sm hover:bg-slate-100"
                            >
                              <span className="font-medium text-slate-800">
                                {p.nikename || p.name}
                              </span>
                              {p.mobile && (
                                <span className="text-xs text-slate-400">{p.mobile}</span>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="currency">ارز فاکتور</Label>
                    <div className="flex items-center gap-2">
                      <select
                        id="currency"
                        value={currencyCode}
                        onChange={(e) => setCurrencyCode(e.target.value)}
                        className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#365985] focus:outline-none focus:ring-2 focus:ring-[#365985]/30"
                      >
                        <option value="IRR">ریال ایران (IRR)</option>
                        <option value="IRT">تومان (IRT)</option>
                      </select>
                      <Badge variant="secondary" className="shrink-0">
                        پیش‌فرض
                      </Badge>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="project">پروژه</Label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        id="project"
                        value={project}
                        onChange={(e) => setProject(e.target.value)}
                        placeholder="بدون پروژه"
                      />
                      <span
                        title="پروژه‌ای انتخاب نشده است"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600"
                      >
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reference">ارجاع</Label>
                    <Input
                      id="reference"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="شماره ارجاع یا پیگیری"
                    />
                  </div>

                  {/* Row 3 */}
                  <div className="space-y-1.5">
                    <Label htmlFor="salesperson">فروشنده/بازاریاب</Label>
                    <Input
                      id="salesperson"
                      value={salesperson}
                      onChange={(e) => setSalesperson(e.target.value)}
                      placeholder="انتخاب فروشنده"
                    />
                  </div>
                </div>

                <Separator />

                {/* برچسب‌ها (Tags) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-slate-500" />
                      <span className="text-sm font-semibold text-slate-800">
                        برچسب‌ها
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowNewTagInput((v) => !v)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>برچسب جدید</span>
                    </Button>
                  </div>

                  {showNewTagInput && (
                    <div className="flex max-w-sm items-center gap-2">
                      <Input
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        placeholder="نام برچسب جدید..."
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddTag();
                          }
                        }}
                      />
                      <Button type="button" size="sm" onClick={handleAddTag}>
                        افزودن
                      </Button>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    {availableTags.map((tag) => {
                      const checked = selectedTags.includes(tag);
                      return (
                        <label
                          key={tag}
                          className={cn(
                            "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                            checked
                              ? "border-[#365985] bg-blue-50/70 text-[#365985]"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          )}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleTag(tag)}
                          />
                          <span>{tag}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* شرح فاکتور */}
                <div className="space-y-2">
                  <Label htmlFor="invoice-description">شرح فاکتور</Label>
                  <Textarea
                    id="invoice-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="توضیحات یا شرح فاکتور را وارد کنید..."
                    rows={3}
                  />
                </div>
              </div>
            </TabsContent>

            {/* TAB 2: کالاها و خدمات */}
            <TabsContent value="items" className="p-5 sm:p-6">
              <div className="space-y-5">
                {/* Shortcut Hint Strip */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-2.5 text-xs text-slate-600">
                  <span>
                    Tab یا Enter روی نرخ مالیات آخرین ردیف، ردیف جدید می‌سازد.
                  </span>
                  <Keyboard className="h-4 w-4 shrink-0 text-[#365985]" />
                </div>

                {/* Items Table Header */}
                <div className="hidden grid-cols-12 gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 lg:grid">
                  <div className="col-span-1 text-center">#</div>
                  <div className="col-span-3">کالا/خدمت</div>
                  <div className="col-span-2">تعداد/واحد</div>
                  <div className="col-span-2">انبارداری</div>
                  <div className="col-span-2">قیمت واحد</div>
                  <div className="col-span-1">مبلغ کل</div>
                  <div className="col-span-1 text-center">حذف</div>
                </div>

                {/* Item Row Cards */}
                <div className="space-y-3">
                  {rows.map((row, idx) => {
                    const calc = calcLine(row);
                    return (
                      <Card key={row.key} className="border-slate-200 shadow-none">
                        <CardContent className="space-y-3 p-3.5">
                          {/* Upper sub-row */}
                          <div className="grid grid-cols-1 items-center gap-2.5 lg:grid-cols-12">
                            <div className="flex items-center gap-1.5 lg:col-span-1 lg:justify-center">
                              <GripVertical className="h-4 w-4 text-slate-400" />
                              <span className="text-xs font-semibold text-slate-600">
                                {formatNumber(idx + 1)}
                              </span>
                            </div>

                            {/* کالا/خدمت */}
                            <div className="relative lg:col-span-3">
                              <div className="flex items-center gap-1">
                                <div className="relative flex-1">
                                  <Package className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-slate-400" />
                                  <Input
                                    value={
                                      activeProductRowKey === row.key
                                        ? productSearch
                                        : row.product_name
                                    }
                                    onFocus={() => {
                                      setActiveProductRowKey(row.key);
                                      setProductSearch(row.product_name);
                                    }}
                                    onChange={(e) => {
                                      setActiveProductRowKey(row.key);
                                      setProductSearch(e.target.value);
                                    }}
                                    placeholder="جست‌وجو و انتخاب کالا/خدمت"
                                    className="pr-8 text-xs"
                                  />
                                </div>
                                <Link href="/products/new" title="افزودن کالای جدید">
                                  <Button type="button" variant="outline" size="icon" className="h-9 w-9">
                                    <Plus className="h-3.5 w-3.5" />
                                  </Button>
                                </Link>
                              </div>

                              {activeProductRowKey === row.key && (
                                <div className="absolute right-0 top-full z-40 mt-1 max-h-56 w-full min-w-[240px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                                  {filteredProducts.length === 0 ? (
                                    <div className="px-3 py-2 text-xs text-slate-500">
                                      کالایی یافت نشد
                                    </div>
                                  ) : (
                                    filteredProducts.map((prod) => (
                                      <button
                                        key={prod.id}
                                        type="button"
                                        onClick={() => selectProductForRow(row.key, prod)}
                                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-right text-xs hover:bg-slate-100"
                                      >
                                        <span className="font-medium text-slate-800">
                                          {prod.name}
                                        </span>
                                        <span className="text-slate-400">
                                          {formatCurrency(Number(prod.price_sell ?? 0))}
                                        </span>
                                      </button>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>

                            {/* تعداد/واحد */}
                            <div className="flex items-center gap-1.5 lg:col-span-2">
                              <Input
                                type="number"
                                min={0}
                                value={row.quantity}
                                onChange={(e) =>
                                  updateRow(row.key, { quantity: Number(e.target.value) })
                                }
                                className="w-20 text-center text-xs"
                              />
                              <Input
                                value={row.unit}
                                onChange={(e) => updateRow(row.key, { unit: e.target.value })}
                                placeholder="واحد"
                                className="flex-1 text-xs"
                              />
                            </div>

                            {/* انبارداری */}
                            <div className="lg:col-span-2">
                              <select
                                value={row.warehouse_id ?? ""}
                                onChange={(e) =>
                                  updateRow(row.key, {
                                    warehouse_id: e.target.value ? Number(e.target.value) : null,
                                  })
                                }
                                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#365985] focus:outline-none"
                              >
                                <option value="">بدون انبار</option>
                                {warehouses.map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* قیمت واحد */}
                            <div className="relative lg:col-span-2">
                              <Input
                                type="number"
                                min={0}
                                value={row.unit_price}
                                onChange={(e) =>
                                  updateRow(row.key, { unit_price: Number(e.target.value) })
                                }
                                className="pl-8 text-xs"
                              />
                              <Calculator className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                            </div>

                            {/* مبلغ کل */}
                            <div className="lg:col-span-1">
                              <div className="flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700">
                                {formatNumber(Math.round(calc.gross))}
                              </div>
                            </div>

                            {/* حذف */}
                            <div className="flex justify-end lg:col-span-1 lg:justify-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeRow(row.key)}
                                disabled={rows.length <= 1}
                                className="text-red-500 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>

                          {/* Lower sub-row */}
                          <div className="grid grid-cols-1 items-center gap-2.5 border-t border-slate-100 pt-2.5 lg:grid-cols-12">
                            <div className="lg:col-span-5">
                              <Input
                                value={row.description}
                                onChange={(e) =>
                                  updateRow(row.key, { description: e.target.value })
                                }
                                placeholder="شرح (اختیاری)"
                                className="h-8 text-xs"
                              />
                            </div>

                            <div className="flex items-center gap-1.5 lg:col-span-3">
                              <span className="shrink-0 text-xs text-slate-500">تخفیف:</span>
                              <select
                                value={row.discount_type}
                                onChange={(e) =>
                                  updateRow(row.key, {
                                    discount_type: e.target.value as "percent" | "amount",
                                  })
                                }
                                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                              >
                                <option value="percent">%</option>
                                <option value="amount">مبلغ</option>
                              </select>
                              <Input
                                type="number"
                                min={0}
                                value={row.discount_value}
                                onChange={(e) =>
                                  updateRow(row.key, {
                                    discount_value: Number(e.target.value),
                                  })
                                }
                                className="h-8 text-xs"
                              />
                            </div>

                            <div className="flex items-center gap-1.5 lg:col-span-2">
                              <span className="shrink-0 text-xs text-slate-500">مالیات %:</span>
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                value={row.tax_rate}
                                onChange={(e) =>
                                  updateRow(row.key, { tax_rate: Number(e.target.value) })
                                }
                                onKeyDown={(e) => {
                                  if (
                                    (e.key === "Enter" || e.key === "Tab") &&
                                    idx === rows.length - 1
                                  ) {
                                    e.preventDefault();
                                    addRow();
                                  }
                                }}
                                className="h-8 text-xs"
                              />
                            </div>

                            <div className="flex items-center justify-end gap-1.5 text-xs lg:col-span-2">
                              <span className="text-slate-500">مبلغ کل این ردیف:</span>
                              <span className="font-bold text-[#365985]">
                                {formatNumber(Math.round(calc.total))}
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {/* Add Row Button */}
                <div className="flex justify-end">
                  <Button type="button" onClick={addRow}>
                    <Plus className="h-4 w-4" />
                    <span>افزودن</span>
                  </Button>
                </div>

                {/* تخفیف کلی فاکتور */}
                <Card className="border-slate-200 shadow-none">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                    <CardTitle className="text-sm font-semibold">
                      تخفیف کلی فاکتور
                    </CardTitle>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => setGlobalDiscountType("percent")}
                        className={cn(
                          "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                          globalDiscountType === "percent"
                            ? "bg-white text-[#365985] shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        درصدی
                      </button>
                      <button
                        type="button"
                        onClick={() => setGlobalDiscountType("amount")}
                        className={cn(
                          "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                          globalDiscountType === "amount"
                            ? "bg-white text-[#365985] shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        مبلغ
                      </button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="max-w-xs">
                      <Input
                        type="number"
                        min={0}
                        value={globalDiscountValue}
                        onChange={(e) => setGlobalDiscountValue(Number(e.target.value))}
                        placeholder="مقدار تخفیف کلی"
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      جمع تخفیف ردیف‌ها: {formatCurrency(totals.lineDiscount)}
                    </p>
                  </CardContent>
                </Card>

                {/* Summary / Totals Footer Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm">
                  <span className="text-slate-600">
                    تعداد اقلام: <strong>{formatNumber(totals.validItemsCount)}</strong> قلم، جمع مقدار:{" "}
                    <strong>{formatNumber(totals.totalQty)}</strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-4 text-slate-700">
                    <span>
                      جمع مبلغ: <strong>{formatCurrency(totals.gross)}</strong>
                    </span>
                    <span>
                      جمع تخفیف: <strong>{formatCurrency(totals.totalDiscount)}</strong>
                    </span>
                    <span>
                      جمع مالیات: <strong>{formatCurrency(totals.tax)}</strong>
                    </span>
                    <span>
                      جمع پس از ردیف‌ها: <strong>{formatCurrency(totals.afterRows)}</strong>
                    </span>
                    <span className="text-base font-bold text-[#365985]">
                      جمع کل: {formatCurrency(totals.net)}
                    </span>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* TAB 3: تراکنش‌ها */}
            <TabsContent value="transactions" className="p-5 sm:p-6">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Receipt className="h-5 w-5 text-[#365985]" />
                    <h2 className="text-base font-bold text-slate-900">تراکنش‌ها</h2>
                  </div>
                  <Button
                    type="button"
                    onClick={addTransactionRow}
                    disabled={totals.net <= 0}
                  >
                    <Plus className="h-4 w-4" />
                    <span>افزودن تراکنش</span>
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Right ~72%: لیست تراکنش‌ها */}
                  <Card className="border-slate-200 shadow-none lg:col-span-8">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center justify-between text-sm">
                        <span>لیست تراکنش‌ها</span>
                        <Badge variant="outline">
                          {formatNumber(transactions.length)} تراکنش
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {transactions.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-12 text-center">
                          <Receipt className="mb-3 h-10 w-10 text-slate-300" />
                          <p className="text-sm font-semibold text-slate-700">
                            هیچ تراکنشی اضافه نشده است
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            برای افزودن تراکنش روی دکمه &quot;افزودن تراکنش&quot; کلیک کنید
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {transactions.map((tr) => (
                            <div
                              key={tr.key}
                              className="grid grid-cols-1 items-center gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-4"
                            >
                              <Input
                                value={tr.method}
                                onChange={(e) =>
                                  setTransactions((prev) =>
                                    prev.map((x) =>
                                      x.key === tr.key ? { ...x, method: e.target.value } : x
                                    )
                                  )
                                }
                                placeholder="روش پرداخت"
                              />
                              <Input
                                type="number"
                                min={0}
                                value={tr.amount}
                                onChange={(e) =>
                                  setTransactions((prev) =>
                                    prev.map((x) =>
                                      x.key === tr.key
                                        ? { ...x, amount: Number(e.target.value) }
                                        : x
                                    )
                                  )
                                }
                                placeholder="مبلغ"
                              />
                              <Input
                                type="date"
                                value={tr.date}
                                onChange={(e) =>
                                  setTransactions((prev) =>
                                    prev.map((x) =>
                                      x.key === tr.key ? { ...x, date: e.target.value } : x
                                    )
                                  )
                                }
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-red-500 hover:bg-red-50"
                                onClick={() =>
                                  setTransactions((prev) =>
                                    prev.filter((x) => x.key !== tr.key)
                                  )
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                                <span>حذف</span>
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Left ~28%: خلاصه مالی */}
                  <Card className="border-slate-200 shadow-none lg:col-span-4">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">خلاصه مالی</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {totals.net <= 0 ? (
                        <>
                          <div className="flex flex-col items-center rounded-xl bg-slate-50 p-4 text-center">
                            <Package className="mb-2 h-8 w-8 text-slate-400" />
                            <p className="text-sm font-semibold text-slate-800">
                              فاکتور بدون ردیف کالا
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              برای افزودن تراکنش، ابتدا باید ردیف‌های کالا و خدمات را در تب &quot;کالاها و خدمات&quot; اضافه کنید.
                            </p>
                          </div>
                          <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
                            <Info className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>
                              مبلغ کل فاکتور باید بیشتر از صفر باشد تا بتوانید تراکنش اضافه کنید.
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-slate-600">مبلغ کل فاکتور:</span>
                            <span className="font-bold text-slate-900">
                              {formatCurrency(totals.net)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-600">جمع تراکنش‌ها:</span>
                            <span className="font-semibold text-emerald-700">
                              {formatCurrency(
                                transactions.reduce((acc, t) => acc + (Number(t.amount) || 0), 0)
                              )}
                            </span>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>

            {/* TAB 4: اضافات و کسورات */}
            <TabsContent value="extras" className="p-5 sm:p-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      اضافات و کسورات فاکتور
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      برای هر ردیف نوع (اضافه/کسر)، مبلغ خالص، در صورت نیاز نرخ مالیات و حساب طرف را مشخص کنید. مبلغ نهایی فاکتور پس از کالاها با این مقادیر به‌روز می‌شود.
                    </p>
                  </div>
                  <Button type="button" onClick={addExtraRow}>
                    <Plus className="h-4 w-4" />
                    <span>ردیف جدید</span>
                  </Button>
                </div>

                {extras.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 text-center text-sm text-slate-500">
                    ردیفی ثبت نشده است.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {extras.map((ex) => (
                      <div
                        key={ex.key}
                        className="grid grid-cols-1 items-center gap-2.5 rounded-xl border border-slate-200 p-3 sm:grid-cols-6"
                      >
                        <select
                          value={ex.type}
                          onChange={(e) =>
                            setExtras((prev) =>
                              prev.map((x) =>
                                x.key === ex.key
                                  ? { ...x, type: e.target.value as "add" | "deduct" }
                                  : x
                              )
                            )
                          }
                          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                        >
                          <option value="add">اضافه</option>
                          <option value="deduct">کسر</option>
                        </select>
                        <Input
                          value={ex.title}
                          onChange={(e) =>
                            setExtras((prev) =>
                              prev.map((x) =>
                                x.key === ex.key ? { ...x, title: e.target.value } : x
                              )
                            )
                          }
                          placeholder="عنوان (مثلاً هزینه حمل)"
                        />
                        <Input
                          type="number"
                          min={0}
                          value={ex.amount}
                          onChange={(e) =>
                            setExtras((prev) =>
                              prev.map((x) =>
                                x.key === ex.key
                                  ? { ...x, amount: Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          placeholder="مبلغ خالص"
                        />
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={ex.tax_rate}
                          onChange={(e) =>
                            setExtras((prev) =>
                              prev.map((x) =>
                                x.key === ex.key
                                  ? { ...x, tax_rate: Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          placeholder="نرخ مالیات %"
                        />
                        <Input
                          value={ex.account}
                          onChange={(e) =>
                            setExtras((prev) =>
                              prev.map((x) =>
                                x.key === ex.key ? { ...x, account: e.target.value } : x
                              )
                            )
                          }
                          placeholder="حساب طرف"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-red-500 hover:bg-red-50"
                          onClick={() =>
                            setExtras((prev) => prev.filter((x) => x.key !== ex.key))
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>حذف</span>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-6 pt-2 text-sm text-slate-700">
                  <span>
                    جمع خالص اضافات/کسورات:{" "}
                    <strong>{formatCurrency(totals.extrasNet)}</strong>
                  </span>
                  <span>
                    جمع مالیات: <strong>{formatCurrency(totals.extrasTax)}</strong>
                  </span>
                </div>
              </div>
            </TabsContent>

            {/* TAB 5: تنظیمات */}
            <TabsContent value="settings" className="p-5 sm:p-6">
              <div className="max-w-xl space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="default-warehouse">انبار پیش‌فرض</Label>
                  <select
                    id="default-warehouse"
                    value={defaultWarehouseId ?? ""}
                    onChange={(e) =>
                      setDefaultWarehouseId(e.target.value ? Number(e.target.value) : null)
                    }
                    className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="">بدون انبار</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label>وضعیت ثبت انبار</Label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {(
                      [
                        { value: "posted", label: "ثبت قطعی در انبار" },
                        { value: "draft", label: "حواله پیش‌نویس" },
                        { value: "none", label: "بدون تاثیر بر انبار" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setWarehouseMode(opt.value)}
                        className={cn(
                          "rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors",
                          warehouseMode === opt.value
                            ? "border-[#365985] bg-blue-50 text-[#365985]"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </main>
        </div>
      </div>
    </div>
  );
}
