"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Copy,
  Download,
  Eye,
  FolderTree,
  Loader2,
  Package,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Square,
  Tag,
  Trash2,
  Upload,
  Warehouse,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { baseDataApi, type CategoryNode } from "@/lib/api/base-data";
import { apiDownloadFile } from "@/lib/api/client";
import { productsApi } from "@/lib/api/products";
import { buildBusinessPath } from "@/lib/business-route";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { ProductRecord } from "@/types/product";

type ProductTypeFilter = "all" | "product" | "service";

interface ColumnDef {
  key: string;
  label: string;
  sortField?: string;
  defaultVisible?: boolean;
  render: (product: ProductRecord) => React.ReactNode;
}

export default function BusinessProductsPage() {
  const { businessId, canAddSection, canDeleteSection } = useBusiness();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<ProductTypeFilter>("all");
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductRecord | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [sortBy, setSortBy] = useState<string | undefined>(undefined);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    code: true,
    name: true,
    category: true,
    unit: true,
    price_sell: true,
    price_buy: false,
    stock: true,
  });

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await productsApi.searchProductsPaginated(businessId, {
        search: search || undefined,
        page,
        limit,
        is_service:
          typeFilter === "all"
            ? undefined
            : typeFilter === "service",
        category_id: categoryId,
        sort_by: sortBy,
        sort_order: sortBy ? sortOrder : undefined,
      });
      setProducts(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در دریافت لیست کالاها"
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, search, page, limit, typeFilter, categoryId, sortBy, sortOrder]);

  useEffect(() => {
    let active = true;
    baseDataApi
      .getCategoryTree(businessId)
      .then((tree) => {
        if (!active) return;
        const flat: Array<{ id: number; name: string }> = [];
        const walk = (nodes: CategoryNode[], prefix = "") => {
          for (const node of nodes) {
            const label = prefix ? `${prefix} / ${node.label}` : node.label;
            flat.push({ id: node.id, name: label });
            if (node.children?.length) walk(node.children, label);
          }
        };
        walk(tree);
        setCategories(flat);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, [businessId]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    setSelectedIds([]);
  }, [products]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  function handleSort(field?: string) {
    if (!field) return;
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
    setPage(1);
  }

  function toggleSelectAll() {
    if (selectedIds.length === products.length && products.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(products.map((p) => p.id));
    }
  }

  function toggleSelectOne(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleDelete(id: number) {
    setDeletingId(id);
    setError(null);
    try {
      await productsApi.deleteProduct(businessId, id);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف کالا");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setBulkDeleting(true);
    setError(null);
    try {
      for (const id of selectedIds) {
        await productsApi.deleteProduct(businessId, id);
      }
      setSelectedIds([]);
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در حذف گروهی کالاها"
      );
    } finally {
      setBulkDeleting(false);
    }
  }

  async function handleDuplicate(p: ProductRecord) {
    setDuplicatingId(p.id);
    setError(null);
    try {
      await productsApi.createProduct(businessId, {
        name: `${p.name} (کپی)`,
        unit: p.unit_name || p.unit,
        price_sell: p.base_sales_price ?? p.price_sell,
        price_buy: p.base_purchase_price ?? p.price_buy,
        is_service: p.is_service,
      });
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در کپی کالا");
    } finally {
      setDuplicatingId(null);
    }
  }

  async function handleExportExcel() {
    setExporting(true);
    setError(null);
    try {
      await apiDownloadFile(
        `/api/v1/products/business/${businessId}/export/excel`,
        {},
        `products-${businessId}.xlsx`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در دریافت خروجی اکسل"
      );
    } finally {
      setExporting(false);
    }
  }

  const columns: ColumnDef[] = useMemo(
    () => [
      {
        key: "code",
        label: "کد",
        sortField: "code",
        render: (p) => (
          <span className="font-mono text-xs text-muted-foreground">
            {p.code || "—"}
          </span>
        ),
      },
      {
        key: "name",
        label: "نام کالا / خدمت",
        sortField: "name",
        render: (p) => (
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2 font-medium">
              <span>{p.name}</span>
              {p.is_service ? (
                <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-600">
                  خدمت
                </span>
              ) : (
                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-700">
                  کالا
                </span>
              )}
            </div>
            {p.barcode && (
              <span className="font-mono text-[11px] text-muted-foreground">
                بارکد: {p.barcode}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "category",
        label: "دسته‌بندی",
        render: (p) => (
          <span className="text-xs text-muted-foreground">
            {p.category_name || "—"}
          </span>
        ),
      },
      {
        key: "unit",
        label: "واحد",
        render: (p) => (
          <span className="text-xs text-muted-foreground">
            {p.unit_name || p.unit || "عدد"}
          </span>
        ),
      },
      {
        key: "price_sell",
        label: "قیمت فروش",
        sortField: "base_sales_price",
        render: (p) => {
          const val = p.base_sales_price ?? p.price_sell ?? 0;
          return (
            <span className="font-semibold">
              {formatCurrency(val)} ریال
            </span>
          );
        },
      },
      {
        key: "price_buy",
        label: "قیمت خرید",
        sortField: "base_purchase_price",
        render: (p) => {
          const val = p.base_purchase_price ?? p.price_buy ?? 0;
          return (
            <span className="text-xs text-muted-foreground">
              {formatCurrency(val)} ریال
            </span>
          );
        },
      },
      {
        key: "stock",
        label: "موجودی",
        sortField: "stock",
        render: (p) => {
          if (p.is_service) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          const qty = p.inventory_quantity ?? p.quantity ?? p.stock ?? 0;
          return (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                qty > 0
                  ? "bg-emerald-500/10 text-emerald-700"
                  : "bg-rose-500/10 text-rose-700"
              }`}
            >
              {formatNumber(qty)}
            </span>
          );
        },
      },
    ],
    []
  );

  const activeColumns = columns.filter((c) => visibleColumns[c.key] !== false);

  return (
    <DashboardShell
      pageTitle="کالاها و خدمات"
      onRefresh={() => void loadProducts()}
      isLoading={loading}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            مدیریت کالاها، خدمات، قیمت فروش و موجودی انبار
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={buildBusinessPath(businessId, "categories")}
              className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-2 text-xs font-medium hover:bg-secondary/60"
            >
              <FolderTree className="h-3.5 w-3.5" />
              گروه‌بندی کالاها
            </Link>
            <Link
              href={buildBusinessPath(businessId, "product-attributes")}
              className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-2 text-xs font-medium hover:bg-secondary/60"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              ویژگی‌های کالا
            </Link>
            <Link
              href={buildBusinessPath(businessId, "barcode-labels")}
              className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-2 text-xs font-medium hover:bg-secondary/60"
            >
              <QrCode className="h-3.5 w-3.5" />
              برچسب بارکد
            </Link>
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-2 text-xs font-medium hover:bg-secondary/60 disabled:opacity-50"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              خروجی اکسل
            </button>
            {canAddSection("products") && (
              <Link
                href={buildBusinessPath(businessId, "products/new")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                کالا / خدمت جدید
              </Link>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5 text-xs">
            <span className="font-medium">
              {formatNumber(selectedIds.length)} مورد انتخاب شده
            </span>
            <div className="flex items-center gap-2">
              {canDeleteSection("products") && (
                <button
                  type="button"
                  onClick={() => void handleBulkDelete()}
                  disabled={bulkDeleting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {bulkDeleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  حذف انتخاب‌شده‌ها
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs hover:bg-secondary/60"
              >
                <X className="h-3.5 w-3.5" />
                لغو انتخاب
              </button>
            </div>
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4 text-primary" />
              فهرست کالاها و خدمات ({formatNumber(total)})
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border bg-background p-0.5 text-xs">
                {(
                  [
                    { key: "all", label: "همه" },
                    { key: "product", label: "کالا" },
                    { key: "service", label: "خدمات" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setTypeFilter(tab.key);
                      setPage(1);
                    }}
                    className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                      typeFilter === tab.key
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="جستجو نام، کد یا بارکد..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                />
              </div>

              {categories.length > 0 && (
                <select
                  value={categoryId ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCategoryId(val ? Number(val) : undefined);
                    setPage(1);
                  }}
                  className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="">همه دسته‌بندی‌ها</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowColumnMenu((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-2 text-xs font-medium hover:bg-secondary/60"
                >
                  <Columns3 className="h-3.5 w-3.5" />
                  ستون‌ها
                </button>
                {showColumnMenu && (
                  <div className="absolute left-0 top-full z-20 mt-1.5 w-48 rounded-xl border bg-popover p-2 shadow-lg">
                    {columns.map((col) => (
                      <label
                        key={col.key}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-secondary/60"
                      >
                        <input
                          type="checkbox"
                          checked={visibleColumns[col.key] !== false}
                          onChange={(e) =>
                            setVisibleColumns((prev) => ({
                              ...prev,
                              [col.key]: e.target.checked,
                            }))
                          }
                          className="rounded border-muted-foreground"
                        />
                        {col.label}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : products.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center text-sm text-muted-foreground">
                <Package className="h-10 w-10 opacity-40" />
                <span>هیچ داده‌ای یافت نشد</span>
                <button
                  type="button"
                  onClick={() => void loadProducts()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  به‌روزرسانی
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead>
                      <tr className="border-b text-xs text-muted-foreground">
                        <th className="w-9 py-3 pl-2">
                          <button
                            type="button"
                            onClick={toggleSelectAll}
                            className="text-muted-foreground hover:text-foreground"
                            aria-label="انتخاب همه"
                          >
                            {selectedIds.length === products.length &&
                            products.length > 0 ? (
                              <CheckSquare className="h-4 w-4 text-primary" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </button>
                        </th>
                        {activeColumns.map((col) => (
                          <th key={col.key} className="py-3 font-medium">
                            {col.sortField ? (
                              <button
                                type="button"
                                onClick={() => handleSort(col.sortField)}
                                className="inline-flex items-center gap-1 hover:text-foreground"
                              >
                                {col.label}
                                <ArrowUpDown className="h-3 w-3" />
                              </button>
                            ) : (
                              col.label
                            )}
                          </th>
                        ))}
                        <th className="py-3 text-left font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {products.map((p) => {
                        const isSelected = selectedIds.includes(p.id);
                        return (
                          <tr
                            key={p.id}
                            className={`hover:bg-secondary/40 ${
                              isSelected ? "bg-primary/5" : ""
                            }`}
                          >
                            <td className="py-3 pl-2">
                              <button
                                type="button"
                                onClick={() => toggleSelectOne(p.id)}
                                className="text-muted-foreground hover:text-foreground"
                                aria-label={`انتخاب ${p.name}`}
                              >
                                {isSelected ? (
                                  <CheckSquare className="h-4 w-4 text-primary" />
                                ) : (
                                  <Square className="h-4 w-4" />
                                )}
                              </button>
                            </td>
                            {activeColumns.map((col) => (
                              <td key={col.key} className="py-3">
                                {col.render(p)}
                              </td>
                            ))}
                            <td className="py-3 text-left">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedProduct(p)}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                                  title="مشاهده جزئیات"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </button>
                                <Link
                                  href={buildBusinessPath(
                                    businessId,
                                    `products/${p.id}/edit`
                                  )}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                                  title="ویرایش"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Link>
                                <Link
                                  href={buildBusinessPath(
                                    businessId,
                                    `barcode-labels?productId=${p.id}`
                                  )}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                                  title="چاپ برچسب بارکد"
                                >
                                  <QrCode className="h-3.5 w-3.5" />
                                </Link>
                                {canAddSection("products") && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDuplicate(p)}
                                    disabled={duplicatingId === p.id}
                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-secondary/60 hover:text-foreground disabled:opacity-50"
                                    title="کپی کالا"
                                  >
                                    {duplicatingId === p.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                )}
                                {canDeleteSection("products") && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(p.id)}
                                    disabled={deletingId === p.id}
                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
                                    title="حذف"
                                  >
                                    {deletingId === p.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <span>تعداد در صفحه:</span>
                    <select
                      value={limit}
                      onChange={(e) => {
                        setLimit(Number(e.target.value));
                        setPage(1);
                      }}
                      className="rounded-lg border bg-background px-2 py-1 text-xs outline-none"
                    >
                      <option value={20}>۲۰</option>
                      <option value={50}>۵۰</option>
                      <option value={100}>۱۰۰</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>
                      صفحه {formatNumber(page)} از {formatNumber(totalPages)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="rounded-lg border bg-background p-1.5 hover:bg-secondary/60 disabled:opacity-40"
                        aria-label="صفحه قبل"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() =>
                          setPage((p) => Math.min(totalPages, p + 1))
                        }
                        className="rounded-lg border bg-background p-1.5 hover:bg-secondary/60 disabled:opacity-40"
                        aria-label="صفحه بعد"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border bg-background p-6 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-primary" />
                <h2 className="text-base font-bold">{selectedProduct.name}</h2>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px]">
                  {selectedProduct.is_service ? "خدمت" : "کالا"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border bg-secondary/20 p-3">
                <div className="text-muted-foreground">کد کالا</div>
                <div className="mt-1 font-mono font-semibold">
                  {selectedProduct.code || "—"}
                </div>
              </div>
              <div className="rounded-xl border bg-secondary/20 p-3">
                <div className="text-muted-foreground">بارکد</div>
                <div className="mt-1 font-mono font-semibold">
                  {selectedProduct.barcode || "—"}
                </div>
              </div>
              <div className="rounded-xl border bg-secondary/20 p-3">
                <div className="text-muted-foreground">دسته‌بندی</div>
                <div className="mt-1 font-semibold">
                  {selectedProduct.category_name || "—"}
                </div>
              </div>
              <div className="rounded-xl border bg-secondary/20 p-3">
                <div className="text-muted-foreground">واحد</div>
                <div className="mt-1 font-semibold">
                  {selectedProduct.unit_name || selectedProduct.unit || "عدد"}
                </div>
              </div>
              <div className="rounded-xl border bg-secondary/20 p-3">
                <div className="text-muted-foreground">قیمت فروش</div>
                <div className="mt-1 font-semibold text-emerald-700">
                  {formatCurrency(
                    selectedProduct.base_sales_price ??
                      selectedProduct.price_sell ??
                      0
                  )}{" "}
                  ریال
                </div>
              </div>
              <div className="rounded-xl border bg-secondary/20 p-3">
                <div className="text-muted-foreground">قیمت خرید</div>
                <div className="mt-1 font-semibold">
                  {formatCurrency(
                    selectedProduct.base_purchase_price ??
                      selectedProduct.price_buy ??
                      0
                  )}{" "}
                  ریال
                </div>
              </div>
              <div className="rounded-xl border bg-secondary/20 p-3">
                <div className="text-muted-foreground">موجودی فعلی</div>
                <div className="mt-1 font-semibold">
                  {selectedProduct.is_service
                    ? "—"
                    : formatNumber(
                        selectedProduct.inventory_quantity ??
                          selectedProduct.quantity ??
                          selectedProduct.stock ??
                          0
                      )}
                </div>
              </div>
              <div className="rounded-xl border bg-secondary/20 p-3">
                <div className="text-muted-foreground">کد مالیاتی</div>
                <div className="mt-1 font-mono font-semibold">
                  {selectedProduct.tax_code || "—"}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="rounded-xl border bg-background px-4 py-2 text-xs font-medium hover:bg-secondary/60"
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
