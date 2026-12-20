"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertCircle,
  Barcode,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Minus,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShoppingCart,
  Trash2,
  User,
  Warehouse,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { QuickSalesParkedBar } from "@/components/quick-sales/QuickSalesParkedBar";
const QuickSalesPaymentComposer = dynamic(
  () =>
    import("@/components/quick-sales/QuickSalesPaymentComposer").then(
      (mod) => mod.QuickSalesPaymentComposer
    ),
  { ssr: false }
);
import {
  DiscountMode,
  MAX_PARKED_SALES,
  MAX_RECENT_PRODUCTS,
  PaymentMethodType,
  QuickSalesAccountOption,
  QuickSalesCartItem,
  QuickSalesCategory,
  QuickSalesCustomer,
  QuickSalesParkedSale,
  QuickSalesPaymentLine,
  QuickSalesProduct,
  QuickSalesSettings,
  QuickSalesWarehouse,
  applyPaymentAmount,
  calculateCartTotals,
  calculateLineAmounts,
  createId,
  formatMoney,
  getDisplayProductCode,
  isParkedSaleBlank,
  parseNumberInput,
  toEnglishDigits,
} from "@/components/quick-sales/types";
import { apiRequest } from "@/lib/api/client";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";

type SaveAction = "none" | "save" | "saveAndPrint";

interface SavedInvoiceSummary {
  id?: number;
  number?: string | number;
  code?: string;
  total: number;
  date: string;
  customerName: string;
  items: QuickSalesCartItem[];
  globalDiscount: number;
  tax: number;
  subtotal: number;
}

function normalizeArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === "object") {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.results)) return obj.results as T[];
  }
  return [];
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function QuickSalesPage() {
  const businessId = useRequiredBusinessId();
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Core data
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(false);
  const [settings, setSettings] = useState<QuickSalesSettings>({});
  const [products, setProducts] = useState<QuickSalesProduct[]>([]);
  const [recentProducts, setRecentProducts] = useState<QuickSalesProduct[]>([]);
  const [categories, setCategories] = useState<QuickSalesCategory[]>([]);
  const [warehouses, setWarehouses] = useState<QuickSalesWarehouse[]>([]);
  const [accounts, setAccounts] = useState<QuickSalesAccountOption[]>([]);
  const [anonymousCustomer, setAnonymousCustomer] = useState<QuickSalesCustomer | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  // Active sale state
  const [cart, setCart] = useState<QuickSalesCartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<QuickSalesCustomer | null>(null);
  const [warehouseId, setWarehouseId] = useState<number | null>(null);
  const [documentDate, setDocumentDate] = useState<string>(todayIso);
  const [documentDescription, setDocumentDescription] = useState("");
  const [globalDiscountMode, setGlobalDiscountMode] = useState<DiscountMode>("percent");
  const [globalDiscountValue, setGlobalDiscountValue] = useState("");
  const [autoCreatePayment, setAutoCreatePayment] = useState(true);
  const [cashFollowsTotal, setCashFollowsTotal] = useState(true);
  const [payments, setPayments] = useState<QuickSalesPaymentLine[]>([
    {
      id: createId("pay"),
      type: "cash_register",
      accountId: null,
      accountName: "صندوق پیش‌فرض",
      amount: 0,
    },
  ]);

  // Customer picker
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerOptions, setCustomerOptions] = useState<QuickSalesCustomer[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);

  // Parked sales
  const [parkedSales, setParkedSales] = useState<QuickSalesParkedSale[]>([]);

  // Saving & feedback
  const [saveAction, setSaveAction] = useState<SaveAction>("none");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [receiptModal, setReceiptModal] = useState<SavedInvoiceSummary | null>(null);
  const [expandedCartItemId, setExpandedCartItemId] = useState<number | null>(null);

  const parkedStorageKey = businessId != null ? `qs_parked_${businessId}` : null;
  const recentStorageKey = businessId != null ? `qs_recent_${businessId}` : null;

  // Derived totals
  const totals = useMemo(
    () => calculateCartTotals(cart, globalDiscountMode, globalDiscountValue),
    [cart, globalDiscountMode, globalDiscountValue]
  );

  // Keep single cash line synced with grandTotal when cashFollowsTotal is true
  useEffect(() => {
    if (!cashFollowsTotal) return;
    setPayments((prev) => {
      if (prev.length !== 1) return prev;
      if (prev[0].amount === totals.grandTotal) return prev;
      return [{ ...prev[0], amount: totals.grandTotal }];
    });
  }, [totals.grandTotal, cashFollowsTotal]);

  // Restore parked sales & recent products from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (parkedStorageKey) {
      try {
        const raw = localStorage.getItem(parkedStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as QuickSalesParkedSale[];
          if (Array.isArray(parsed)) setParkedSales(parsed.slice(0, MAX_PARKED_SALES));
        }
      } catch {
        // ignore invalid storage
      }
    }
    if (recentStorageKey) {
      try {
        const raw = localStorage.getItem(recentStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as QuickSalesProduct[];
          if (Array.isArray(parsed)) setRecentProducts(parsed.slice(0, MAX_RECENT_PRODUCTS));
        }
      } catch {
        // ignore invalid storage
      }
    }
  }, [parkedStorageKey, recentStorageKey]);

  const persistParkedSales = useCallback(
    (next: QuickSalesParkedSale[]) => {
      setParkedSales(next);
      if (parkedStorageKey && typeof window !== "undefined") {
        try {
          localStorage.setItem(parkedStorageKey, JSON.stringify(next));
        } catch {
          // ignore quota errors
        }
      }
    },
    [parkedStorageKey]
  );

  const pushRecentProduct = useCallback(
    (product: QuickSalesProduct) => {
      setRecentProducts((prev) => {
        const next = [product, ...prev.filter((p) => p.id !== product.id)].slice(
          0,
          MAX_RECENT_PRODUCTS
        );
        if (recentStorageKey && typeof window !== "undefined") {
          try {
            localStorage.setItem(recentStorageKey, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return next;
      });
    },
    [recentStorageKey]
  );

  // Load initial page data
  const loadProducts = useCallback(
    async (query = "") => {
      if (businessId == null) return;
      setProductsLoading(true);
      try {
        const payload: Record<string, unknown> = {
          take: 60,
          skip: 0,
        };
        if (query.trim()) payload.search = query.trim();
        const res = await apiRequest<unknown>(
          `/api/v1/products/business/${businessId}/search`,
          { method: "POST", body: JSON.stringify(payload) }
        );
        setProducts(normalizeArray<QuickSalesProduct>(res));
      } catch {
        setProducts([]);
      } finally {
        setProductsLoading(false);
      }
    },
    [businessId]
  );

  useEffect(() => {
    if (businessId == null) return;
    let cancelled = false;

    const init = async () => {
      setLoading(true);
      try {
        const [settingsRes, anonRes, whRes, catRes, cashRes, bankRes] =
          await Promise.allSettled([
            apiRequest<QuickSalesSettings>(
              `/api/v1/businesses/${businessId}/quick-sales/settings`
            ),
            apiRequest<QuickSalesCustomer>(
              `/api/v1/businesses/${businessId}/quick-sales/anonymous-customer`
            ),
            apiRequest<unknown>(`/api/v1/warehouses/business/${businessId}`),
            apiRequest<unknown>(`/api/v1/categories/business/${businessId}`),
            apiRequest<unknown>(`/api/v1/cash-registers/business/${businessId}`),
            apiRequest<unknown>(`/api/v1/banks/business/${businessId}`),
          ]);

        if (cancelled) return;

        const loadedSettings =
          settingsRes.status === "fulfilled" && settingsRes.value
            ? settingsRes.value
            : {};
        setSettings(loadedSettings);

        if (anonRes.status === "fulfilled" && anonRes.value?.id) {
          const anon: QuickSalesCustomer = {
            id: anonRes.value.id,
            name: anonRes.value.name || anonRes.value.alias_name || "مشتری ناشناس",
            is_customer: true,
          };
          setAnonymousCustomer(anon);
          setSelectedCustomer((prev) => prev ?? anon);
        }

        const loadedWh =
          whRes.status === "fulfilled"
            ? normalizeArray<QuickSalesWarehouse>(whRes.value)
            : [];
        setWarehouses(loadedWh);
        const defaultWh =
          loadedSettings.default_warehouse_id ??
          loadedWh.find((w) => w.is_default)?.id ??
          loadedWh[0]?.id ??
          null;
        setWarehouseId(defaultWh);

        if (catRes.status === "fulfilled") {
          setCategories(normalizeArray<QuickSalesCategory>(catRes.value));
        }

        const accs: QuickSalesAccountOption[] = [];
        if (cashRes.status === "fulfilled") {
          for (const c of normalizeArray<{ id: number; name?: string; title?: string }>(
            cashRes.value
          )) {
            accs.push({
              id: c.id,
              name: c.name || c.title || `صندوق ${c.id}`,
              type: "cash_register",
            });
          }
        }
        if (bankRes.status === "fulfilled") {
          for (const b of normalizeArray<{ id: number; name?: string; title?: string }>(
            bankRes.value
          )) {
            accs.push({
              id: b.id,
              name: b.name || b.title || `بانک ${b.id}`,
              type: "bank",
            });
          }
        }
        setAccounts(accs);

        const defaultCashId =
          loadedSettings.default_cash_register_id ??
          accs.find((a) => a.type === "cash_register")?.id ??
          null;
        if (defaultCashId != null) {
          const defaultAcc = accs.find((a) => a.id === defaultCashId);
          setPayments([
            {
              id: createId("pay"),
              type: "cash_register",
              accountId: defaultCashId,
              accountName: defaultAcc?.name || "صندوق پیش‌فرض",
              amount: 0,
            },
          ]);
        }

        if (loadedSettings.auto_create_payment_document === false) {
          setAutoCreatePayment(false);
        }

        await loadProducts("");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [businessId, loadProducts]);

  // Customer search when dropdown is open
  useEffect(() => {
    if (!customerDropdownOpen || businessId == null) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setCustomersLoading(true);
      try {
        const res = await apiRequest<unknown>(
          `/api/v1/persons/business/${businessId}?search=${encodeURIComponent(
            customerQuery.trim()
          )}&limit=20`
        );
        if (!cancelled) {
          const raw = normalizeArray<{
            id: number;
            name?: string;
            alias_name?: string;
            mobile?: string;
            phone?: string;
          }>(res);
          setCustomerOptions(
            raw.map((p) => ({
              id: p.id,
              name: p.alias_name || p.name || `شخص #${p.id}`,
              mobile: p.mobile,
              phone: p.phone,
            }))
          );
        }
      } catch {
        if (!cancelled) setCustomerOptions([]);
      } finally {
        if (!cancelled) setCustomersLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [customerDropdownOpen, customerQuery, businessId]);

  // Cart operations
  const addToCart = useCallback(
    (product: QuickSalesProduct) => {
      setErrorMsg(null);
      const price = Number(product.sell_price ?? product.price ?? 0);
      const taxRate = Number(product.tax_rate ?? product.vat_rate ?? 0);

      setCart((prev) => {
        const existing = prev.find((c) => c.product.id === product.id);
        if (existing) {
          return prev.map((c) =>
            c.product.id === product.id ? { ...c, qty: c.qty + 1 } : c
          );
        }
        return [
          ...prev,
          {
            product,
            qty: 1,
            unitPrice: Number.isFinite(price) ? price : 0,
            discountMode: "percent",
            discountValue: 0,
            taxRate: Number.isFinite(taxRate) ? taxRate : 0,
          },
        ];
      });
      pushRecentProduct(product);
    },
    [pushRecentProduct]
  );

  const updateCartItem = (
    productId: number,
    patch: Partial<QuickSalesCartItem>
  ) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, ...patch } : item
      )
    );
  };

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  };

  const resetActiveSale = useCallback(() => {
    setCart([]);
    setSelectedCustomer(anonymousCustomer);
    setDocumentDescription("");
    setGlobalDiscountMode("percent");
    setGlobalDiscountValue("");
    setCashFollowsTotal(true);
    setExpandedCartItemId(null);
    const defaultCash = accounts.find((a) => a.type === "cash_register");
    setPayments([
      {
        id: createId("pay"),
        type: "cash_register",
        accountId: settings.default_cash_register_id ?? defaultCash?.id ?? null,
        accountName: defaultCash?.name || "صندوق پیش‌فرض",
        amount: 0,
      },
    ]);
  }, [anonymousCustomer, accounts, settings.default_cash_register_id]);

  // Parked sales handlers
  const handleParkCurrent = useCallback(() => {
    if (cart.length === 0) return;
    if (parkedSales.length >= MAX_PARKED_SALES) {
      setErrorMsg(`حداکثر ${MAX_PARKED_SALES} فروش معلق مجاز است.`);
      return;
    }
    const now = new Date().toISOString();
    const sale: QuickSalesParkedSale = {
      id: createId("park"),
      createdAt: now,
      updatedAt: now,
      customer: selectedCustomer,
      cartItems: cart,
      payments,
      cashFollowsTotal,
      cashRegisterId: payments[0]?.accountId ?? null,
      warehouseId,
      documentDate,
      documentDescription,
      globalDiscountType: globalDiscountMode,
      globalDiscountValue,
      autoCreatePaymentDocument: autoCreatePayment,
      itemCount: totals.itemCount,
      totalAmount: totals.grandTotal,
    };
    if (isParkedSaleBlank(sale, anonymousCustomer?.id)) return;
    persistParkedSales([sale, ...parkedSales].slice(0, MAX_PARKED_SALES));
    resetActiveSale();
    setSuccessMsg("سبد فعلی پارک شد و می‌توانید فروش جدیدی ثبت کنید.");
  }, [
    cart,
    parkedSales,
    selectedCustomer,
    payments,
    cashFollowsTotal,
    warehouseId,
    documentDate,
    documentDescription,
    globalDiscountMode,
    globalDiscountValue,
    autoCreatePayment,
    totals.itemCount,
    totals.grandTotal,
    anonymousCustomer?.id,
    persistParkedSales,
    resetActiveSale,
  ]);

  const handleRestoreParked = (id: string) => {
    const target = parkedSales.find((s) => s.id === id);
    if (!target) return;

    let remaining = parkedSales.filter((s) => s.id !== id);
    // If current cart has items, park it automatically before restoring
    if (cart.length > 0 && remaining.length < MAX_PARKED_SALES) {
      const now = new Date().toISOString();
      remaining = [
        {
          id: createId("park"),
          createdAt: now,
          updatedAt: now,
          customer: selectedCustomer,
          cartItems: cart,
          payments,
          cashFollowsTotal,
          cashRegisterId: payments[0]?.accountId ?? null,
          warehouseId,
          documentDate,
          documentDescription,
          globalDiscountType: globalDiscountMode,
          globalDiscountValue,
          autoCreatePaymentDocument: autoCreatePayment,
          itemCount: totals.itemCount,
          totalAmount: totals.grandTotal,
        },
        ...remaining,
      ];
    }

    setCart(target.cartItems);
    setSelectedCustomer(target.customer ?? anonymousCustomer);
    setPayments(target.payments.length > 0 ? target.payments : payments);
    setCashFollowsTotal(target.cashFollowsTotal);
    setWarehouseId(target.warehouseId ?? warehouseId);
    setDocumentDate(target.documentDate || todayIso());
    setDocumentDescription(target.documentDescription || "");
    setGlobalDiscountMode(target.globalDiscountType || "percent");
    setGlobalDiscountValue(target.globalDiscountValue || "");
    setAutoCreatePayment(target.autoCreatePaymentDocument);
    persistParkedSales(remaining);
    setSuccessMsg("فروش معلق بازیابی شد.");
  };

  const handleDeleteParked = (id: string) => {
    persistParkedSales(parkedSales.filter((s) => s.id !== id));
  };

  // Payment composer handlers
  const handleAddPaymentLine = (type: PaymentMethodType) => {
    setCashFollowsTotal(false);
    const matchingAcc = accounts.find((a) =>
      type === "bank" || type === "card" || type === "transfer"
        ? a.type === "bank"
        : a.type === type
    );
    setPayments((prev) => [
      ...prev,
      {
        id: createId("pay"),
        type,
        accountId: matchingAcc?.id ?? null,
        accountName: matchingAcc?.name || "حساب پیش‌فرض",
        amount: 0,
      },
    ]);
  };

  const handleUpdatePaymentAmount = (index: number, amount: number) => {
    setCashFollowsTotal(false);
    setPayments((prev) =>
      applyPaymentAmount(prev, index, amount, totals.grandTotal, 0)
    );
  };

  const handleFillRemaining = (index: number) => {
    const others = payments.reduce(
      (sum, p, i) => (i === index ? sum : sum + p.amount),
      0
    );
    const rem = Math.max(0, totals.grandTotal - others);
    handleUpdatePaymentAmount(index, rem);
  };

  // Submit / Save sale
  const handleSave = useCallback(
    async (mode: "save" | "saveAndPrint") => {
      if (businessId == null || cart.length === 0 || saveAction !== "none") return;
      setSaveAction(mode);
      setErrorMsg(null);
      setSuccessMsg(null);

      try {
        const payload = {
          business_id: businessId,
          type: "sell",
          date: documentDate,
          person_id: selectedCustomer?.id ?? anonymousCustomer?.id ?? undefined,
          warehouse_id: warehouseId ?? undefined,
          description: documentDescription.trim() || "فروش سریع (صندوق)",
          discount: totals.globalDiscount,
          discount_type: globalDiscountMode,
          discount_value: parseNumberInput(globalDiscountValue),
          auto_create_payment_document: autoCreatePayment,
          items: cart.map((item) => {
            const calc = calculateLineAmounts(item);
            return {
              product_id: item.product.id,
              quantity: item.qty,
              unit_price: item.unitPrice,
              discount: calc.discount,
              discount_type: item.discountMode,
              discount_value: item.discountValue,
              tax_rate: item.taxRate,
              tax: calc.tax,
              total: calc.total,
              description: item.description || undefined,
            };
          }),
          payments: autoCreatePayment
            ? payments
                .filter((p) => p.amount > 0)
                .map((p) => ({
                  type: p.type,
                  account_id: p.accountId,
                  amount: p.amount,
                  reference: p.reference?.trim() || undefined,
                }))
            : [],
        };

        const res = await apiRequest<{
          id?: number;
          number?: string | number;
          code?: string;
        }>(`/api/v1/invoices`, {
          method: "POST",
          body: JSON.stringify(payload),
        });

        const summary: SavedInvoiceSummary = {
          id: res?.id,
          number: res?.number ?? res?.code ?? res?.id,
          code: res?.code,
          total: totals.grandTotal,
          date: documentDate,
          customerName:
            selectedCustomer?.name || anonymousCustomer?.name || "مشتری ناشناس",
          items: [...cart],
          globalDiscount: totals.globalDiscount,
          tax: totals.tax,
          subtotal: totals.subtotal,
        };

        setSuccessMsg(
          `فاکتور فروش سریع ${
            summary.number ? `شماره ${summary.number}` : ""
          } با موفقیت ثبت شد.`
        );
        resetActiveSale();

        if (mode === "saveAndPrint" || settings.auto_print_receipt) {
          setReceiptModal(summary);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "خطا در ثبت فاکتور فروش سریع. لطفاً اطلاعات را بررسی کنید."
        );
      } finally {
        setSaveAction("none");
      }
    },
    [
      businessId,
      cart,
      saveAction,
      documentDate,
      selectedCustomer,
      anonymousCustomer,
      warehouseId,
      documentDescription,
      totals,
      globalDiscountMode,
      globalDiscountValue,
      autoCreatePayment,
      payments,
      resetActiveSale,
      settings.auto_print_receipt,
    ]
  );

  // Filtered products
  const filteredProducts = useMemo(() => {
    const q = toEnglishDigits(search.trim().toLowerCase());
    return products.filter((p) => {
      if (selectedCategoryId != null && p.category_id !== selectedCategoryId) {
        return false;
      }
      if (!q) return true;
      const code = toEnglishDigits(getDisplayProductCode(p) ?? "").toLowerCase();
      const barcodes = toEnglishDigits(p.general_barcodes ?? "").toLowerCase();
      const name = (p.name ?? "").toLowerCase();
      return name.includes(q) || code.includes(q) || barcodes.includes(q);
    });
  }, [products, search, selectedCategoryId]);

  // Barcode / Enter submit on search
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = toEnglishDigits(search.trim().toLowerCase());
    if (!q) return;

    const exact = products.find((p) => {
      const code = toEnglishDigits(getDisplayProductCode(p) ?? "").toLowerCase();
      const barcodes = toEnglishDigits(p.general_barcodes ?? "").toLowerCase();
      return code === q || barcodes.split(/[\s,;|\n]+/).includes(q);
    });

    if (exact) {
      addToCart(exact);
      setSearch("");
      return;
    }
    if (filteredProducts.length === 1) {
      addToCart(filteredProducts[0]);
      setSearch("");
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "F8") {
        e.preventDefault();
        handleParkCurrent();
      } else if (e.key === "F9") {
        e.preventDefault();
        void handleSave("save");
      } else if (e.key === "Escape") {
        setCustomerDropdownOpen(false);
        setReceiptModal(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleParkCurrent, handleSave]);

  return (
    <DashboardShell title="فروش سریع (صندوق)">
      <div className="space-y-4">
        {/* Top Action & Meta Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ShoppingCart className="h-4 w-4" />
              </div>
              <span>صندوق فروش سریع</span>
            </div>

            {warehouses.length > 0 && (
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
                <Warehouse className="h-3.5 w-3.5 text-slate-500" />
                <select
                  value={warehouseId ?? ""}
                  onChange={(e) =>
                    setWarehouseId(e.target.value ? Number(e.target.value) : null)
                  }
                  className="bg-transparent font-medium text-slate-700 focus:outline-none"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              <input
                type="date"
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
                className="bg-transparent font-mono text-[11px] text-slate-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {businessId != null && (
              <>
                <Link
                  href={buildBusinessPath(businessId, "invoice/sell")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>فاکتورهای فروش</span>
                </Link>
                <Link
                  href={buildBusinessPath(businessId, "settings/quick-sales")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>تنظیمات</span>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Feedback banners */}
        {errorMsg && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="rounded p-0.5 hover:bg-rose-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="rounded p-0.5 hover:bg-emerald-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Parked sales bar */}
        <QuickSalesParkedBar
          parkedSales={parkedSales}
          activeCartCount={totals.itemCount}
          activeCartTotal={totals.grandTotal}
          onParkCurrent={handleParkCurrent}
          onRestoreSale={handleRestoreParked}
          onDeleteSale={handleDeleteParked}
        />

        {/* Main POS Grid */}
        <div className="grid gap-4 xl:grid-cols-12">
          {/* Right / Main: Products */}
          <div className="space-y-3 xl:col-span-7 2xl:col-span-8">
            {/* Search & Barcode bar */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="جستجوی نام کالا، کد یا اسکن بارکد... (F2)"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-10 text-sm shadow-xs focus:border-indigo-500 focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => void loadProducts(search)}
                className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                title="جستجو در سرور"
              >
                <Barcode className="h-4 w-4 text-indigo-600" />
                <span className="hidden sm:inline">بروزرسانی</span>
              </button>
            </div>

            {/* Recent products strip */}
            {recentProducts.length > 0 && !search.trim() && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <span className="shrink-0 text-[11px] font-medium text-slate-500">
                  اخیر:
                </span>
                {recentProducts.map((p) => (
                  <button
                    key={`recent-${p.id}`}
                    type="button"
                    onClick={() => addToCart(p)}
                    className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}

            {/* Category filter chips */}
            {categories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId(null)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    selectedCategoryId == null
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  همه کالاها
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                      selectedCategoryId === cat.id
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}

            {/* Product Grid */}
            {loading || productsLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
                در حال بارگذاری کالاها...
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
                <Package className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">کالایی یافت نشد</p>
                <p className="mt-1 text-xs text-slate-400">
                  عبارت جستجو یا دسته‌بندی انتخاب‌شده را تغییر دهید.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredProducts.map((p) => {
                  const code = getDisplayProductCode(p);
                  const price = Number(p.sell_price ?? p.price ?? 0);
                  const inCart = cart.find((c) => c.product.id === p.id);

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addToCart(p)}
                      className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-3.5 text-right transition hover:shadow-sm ${
                        inCart
                          ? "border-indigo-300 ring-1 ring-indigo-100"
                          : "border-slate-200 hover:border-indigo-300"
                      }`}
                    >
                      {inCart && (
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-indigo-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                          {inCart.qty.toLocaleString("fa-IR")}×
                        </span>
                      )}

                      <div>
                        <div className="line-clamp-2 pl-8 text-sm font-semibold text-slate-800">
                          {p.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                          {code && <span className="font-mono">کد: {code}</span>}
                          {typeof p.stock === "number" && (
                            <span
                              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                                p.stock > 0
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-600"
                              }`}
                            >
                              موجودی: {p.stock.toLocaleString("fa-IR")}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                        <span className="font-mono text-xs font-bold text-indigo-700">
                          {formatMoney(price)}
                        </span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-indigo-600 group-hover:text-white">
                          <Plus className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Left: Cart & Checkout Panel */}
          <div className="xl:col-span-5 2xl:col-span-4">
            <div className="sticky top-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              {/* Customer selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCustomerDropdownOpen((v) => !v)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs hover:border-indigo-300"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <User className="h-4 w-4 shrink-0 text-indigo-600" />
                    <span className="truncate font-semibold text-slate-800">
                      {selectedCustomer?.name ||
                        anonymousCustomer?.name ||
                        "مشتری ناشناس"}
                    </span>
                  </div>
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                </button>

                {customerDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                    <input
                      type="text"
                      value={customerQuery}
                      onChange={(e) => setCustomerQuery(e.target.value)}
                      placeholder="جستجوی نام یا موبایل مشتری..."
                      className="mb-2 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      autoFocus
                    />
                    <div className="max-h-48 space-y-1 overflow-y-auto">
                      {anonymousCustomer && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCustomer(anonymousCustomer);
                            setCustomerDropdownOpen(false);
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-right text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                        >
                          <span>{anonymousCustomer.name}</span>
                          <span className="text-[10px] text-indigo-500">پیش‌فرض</span>
                        </button>
                      )}
                      {customersLoading ? (
                        <div className="py-3 text-center text-[11px] text-slate-400">
                          در حال جستجو...
                        </div>
                      ) : (
                        customerOptions.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSelectedCustomer(c);
                              setCustomerDropdownOpen(false);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-right text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <span className="font-medium">{c.name}</span>
                            {(c.mobile || c.phone) && (
                              <span className="font-mono text-[10px] text-slate-400">
                                {c.mobile || c.phone}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Cart header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <ShoppingCart className="h-4 w-4 text-indigo-600" />
                  <span>سبد فروش</span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] text-indigo-700">
                    {totals.itemCount.toLocaleString("fa-IR")}
                  </span>
                </div>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={resetActiveSale}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:text-rose-700"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>پاک کردن</span>
                  </button>
                )}
              </div>

              {/* Cart items list */}
              <div className="max-h-[300px] space-y-2 overflow-y-auto pl-0.5">
                {cart.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    سبد فروش خالی است. برای افزودن روی کالا کلیک کنید یا بارکد را
                    اسکن کنید.
                  </div>
                ) : (
                  cart.map((item) => {
                    const line = calculateLineAmounts(item);
                    const expanded = expandedCartItemId === item.product.id;

                    return (
                      <div
                        key={item.product.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCartItemId(expanded ? null : item.product.id)
                            }
                            className="min-w-0 flex-1 text-right"
                          >
                            <div className="truncate font-semibold text-slate-800">
                              {item.product.name}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {formatMoney(item.unitPrice)}
                              {line.discount > 0 && (
                                <span className="mr-1.5 text-rose-500">
                                  تخفیف: {formatMoney(line.discount, "")}
                                </span>
                              )}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => removeFromCart(item.product.id)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                            <button
                              type="button"
                              onClick={() =>
                                item.qty > 1
                                  ? updateCartItem(item.product.id, {
                                      qty: item.qty - 1,
                                    })
                                  : removeFromCart(item.product.id)
                              }
                              className="px-2 py-1 text-slate-600 hover:bg-slate-50"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={item.qty}
                              onChange={(e) => {
                                const val = parseNumberInput(e.target.value);
                                updateCartItem(item.product.id, {
                                  qty: val > 0 ? val : 1,
                                });
                              }}
                              className="w-10 border-x border-slate-200 py-1 text-center font-mono text-xs font-semibold text-slate-800 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateCartItem(item.product.id, { qty: item.qty + 1 })
                              }
                              className="px-2 py-1 text-slate-600 hover:bg-slate-50"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <div className="font-mono font-bold text-slate-800">
                            {formatMoney(line.total)}
                          </div>
                        </div>

                        {expanded && (
                          <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2">
                            <div>
                              <label className="mb-1 block text-[10px] text-slate-500">
                                فی واحد (ریال)
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={item.unitPrice.toLocaleString("en-US")}
                                onChange={(e) =>
                                  updateCartItem(item.product.id, {
                                    unitPrice: parseNumberInput(e.target.value),
                                  })
                                }
                                className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] focus:border-indigo-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] text-slate-500">
                                تخفیف ردیف
                              </label>
                              <div className="flex rounded-md border border-slate-200 bg-white overflow-hidden">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={item.discountValue || ""}
                                  onChange={(e) =>
                                    updateCartItem(item.product.id, {
                                      discountValue: parseNumberInput(e.target.value),
                                    })
                                  }
                                  placeholder="0"
                                  className="min-w-0 flex-1 px-2 py-1 font-mono text-[11px] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartItem(item.product.id, {
                                      discountMode:
                                        item.discountMode === "percent"
                                          ? "amount"
                                          : "percent",
                                    })
                                  }
                                  className="border-r border-slate-200 bg-slate-50 px-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100"
                                >
                                  {item.discountMode === "percent" ? "%" : "ریال"}
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Global discount & description */}
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5">
                <div>
                  <label className="mb-1 block text-[10px] font-medium text-slate-500">
                    تخفیف کل فاکتور
                  </label>
                  <div className="flex overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={globalDiscountValue}
                      onChange={(e) => setGlobalDiscountValue(e.target.value)}
                      placeholder="0"
                      className="min-w-0 flex-1 px-2 py-1.5 font-mono text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setGlobalDiscountMode((m) =>
                          m === "percent" ? "amount" : "percent"
                        )
                      }
                      className="border-r border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {globalDiscountMode === "percent" ? "%" : "ریال"}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-medium text-slate-500">
                    توضیحات فاکتور
                  </label>
                  <input
                    type="text"
                    value={documentDescription}
                    onChange={(e) => setDocumentDescription(e.target.value)}
                    placeholder="اختیاری..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Payment composer */}
              <QuickSalesPaymentComposer
                invoiceTotal={totals.grandTotal}
                payments={payments}
                accounts={accounts}
                enabled={autoCreatePayment}
                onToggleEnabled={setAutoCreatePayment}
                onAddLine={handleAddPaymentLine}
                onUpdateAmount={handleUpdatePaymentAmount}
                onUpdateAccount={(idx, accountId) => {
                  const acc = accounts.find((a) => a.id === accountId);
                  setPayments((prev) =>
                    prev.map((p, i) =>
                      i === idx
                        ? {
                            ...p,
                            accountId,
                            accountName: acc?.name || "حساب پیش‌فرض",
                          }
                        : p
                    )
                  );
                }}
                onUpdateType={(idx, type) => {
                  setPayments((prev) =>
                    prev.map((p, i) => (i === idx ? { ...p, type } : p))
                  );
                }}
                onUpdateReference={(idx, reference) => {
                  setPayments((prev) =>
                    prev.map((p, i) => (i === idx ? { ...p, reference } : p))
                  );
                }}
                onRemoveLine={(idx) => {
                  setPayments((prev) => prev.filter((_, i) => i !== idx));
                }}
                onFillRemaining={handleFillRemaining}
              />

              {/* Totals summary */}
              <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>جمع اقلام</span>
                  <span className="font-mono">{formatMoney(totals.subtotal)}</span>
                </div>
                {(totals.lineDiscounts > 0 || totals.globalDiscount > 0) && (
                  <div className="flex justify-between text-rose-600">
                    <span>جمع تخفیف‌ها</span>
                    <span className="font-mono">
                      - {formatMoney(totals.lineDiscounts + totals.globalDiscount)}
                    </span>
                  </div>
                )}
                {totals.tax > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>مالیات</span>
                    <span className="font-mono">{formatMoney(totals.tax)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>قابل پرداخت</span>
                  <span className="font-mono text-base text-indigo-700">
                    {formatMoney(totals.grandTotal)}
                  </span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={cart.length === 0 || saveAction !== "none"}
                  onClick={() => void handleSave("save")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>{saveAction === "save" ? "در حال ثبت..." : "ثبت فروش (F9)"}</span>
                </button>
                <button
                  type="button"
                  disabled={cart.length === 0 || saveAction !== "none"}
                  onClick={() => void handleSave("saveAndPrint")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 py-2.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Printer className="h-4 w-4" />
                  <span>
                    {saveAction === "saveAndPrint" ? "در حال ثبت..." : "ثبت و چاپ"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Printable Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl print:max-w-none print:shadow-none">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 print:hidden">
              <h3 className="text-sm font-bold text-slate-800">فیش فروش سریع</h3>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-800">
              <div className="text-center">
                <div className="text-base font-bold">رسید فروش</div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {receiptModal.number ? `شماره: ${receiptModal.number} • ` : ""}
                  تاریخ: {receiptModal.date}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  مشتری: {receiptModal.customerName}
                </div>
              </div>

              <div className="divide-y divide-dashed divide-slate-200 border-y border-dashed border-slate-300 py-2">
                {receiptModal.items.map((item) => {
                  const line = calculateLineAmounts(item);
                  return (
                    <div
                      key={item.product.id}
                      className="flex items-center justify-between py-1"
                    >
                      <div>
                        <div className="font-medium">{item.product.name}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {item.qty} × {formatMoney(item.unitPrice, "")}
                        </div>
                      </div>
                      <div className="font-mono font-semibold">
                        {formatMoney(line.total, "")}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>جمع کل</span>
                  <span className="font-mono">
                    {formatMoney(receiptModal.subtotal)}
                  </span>
                </div>
                {receiptModal.globalDiscount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>تخفیف</span>
                    <span className="font-mono">
                      {formatMoney(receiptModal.globalDiscount)}
                    </span>
                  </div>
                )}
                {receiptModal.tax > 0 && (
                  <div className="flex justify-between">
                    <span>مالیات</span>
                    <span className="font-mono">{formatMoney(receiptModal.tax)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold">
                  <span>مبلغ قابل پرداخت</span>
                  <span className="font-mono">
                    {formatMoney(receiptModal.total)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Printer className="h-4 w-4" />
                چاپ فیش
              </button>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
