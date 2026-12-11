"use client";

import { useCallback, useEffect, useState } from "react";
import { SlidersHorizontal, Plus, Trash2, Edit3, Search, Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  baseDataApi,
  type AttributeDataType,
  type ProductAttributeItem,
} from "@/lib/api/base-data";

const DATA_TYPE_LABELS: Record<AttributeDataType, string> = {
  text: "متنی",
  number: "عددی",
  date: "تاریخ",
  select: "انتخابی (لیست)",
  boolean: "بله / خیر",
};

export default function BusinessProductAttributesPage() {
  const { businessId, canAddSection } = useBusiness();
  const [items, setItems] = useState<ProductAttributeItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dataType, setDataType] = useState<AttributeDataType>("text");
  const [optionsText, setOptionsText] = useState("");

  const loadItems = useCallback(
    async (q?: string) => {
      setLoading(true);
      setError(null);
      try {
        const list = await baseDataApi.searchProductAttributes(businessId, {
          search: q,
        });
        setItems(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : "خطا در دریافت ویژگی‌های کالا");
      } finally {
        setLoading(false);
      }
    },
    [businessId]
  );

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setDataType("text");
    setOptionsText("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("عنوان ویژگی الزامی است");
      return;
    }
    const parsedOptions =
      dataType === "select"
        ? optionsText
            .split(/[,،\n]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : null;

    if (dataType === "select" && (!parsedOptions || parsedOptions.length === 0)) {
      setError("برای نوع انتخابی حداقل یک گزینه وارد کنید");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (editingId != null) {
        await baseDataApi.updateProductAttribute(businessId, editingId, {
          title: title.trim(),
          description: description.trim() || null,
          data_type: dataType,
          options: parsedOptions,
        });
      } else {
        await baseDataApi.createProductAttribute(businessId, {
          title: title.trim(),
          description: description.trim() || null,
          data_type: dataType,
          options: parsedOptions,
        });
      }
      resetForm();
      await loadItems(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره ویژگی");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    try {
      await baseDataApi.deleteProductAttribute(businessId, id);
      if (editingId === id) resetForm();
      await loadItems(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف ویژگی");
    }
  }

  return (
    <DashboardShell
      pageTitle="ویژگی‌های کالا"
      onRefresh={() => void loadItems(search)}
      isLoading={loading}
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {canAddSection("product_attributes") && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {editingId ? "ویرایش ویژگی" : "افزودن ویژگی جدید"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">عنوان ویژگی *</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      placeholder="مثال: رنگ، سایز، گارانتی"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">نوع داده</label>
                    <select
                      value={dataType}
                      onChange={(e) => setDataType(e.target.value as AttributeDataType)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    >
                      {(Object.keys(DATA_TYPE_LABELS) as AttributeDataType[]).map((k) => (
                        <option key={k} value={k}>
                          {DATA_TYPE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  {dataType === "select" && (
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        گزینه‌ها (با کاما یا خط جدید جدا کنید) *
                      </label>
                      <textarea
                        rows={3}
                        value={optionsText}
                        onChange={(e) => setOptionsText(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                        placeholder="قرمز، آبی، مشکی"
                      />
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-medium">توضیحات</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                      {editingId ? "بروزرسانی" : "ثبت ویژگی"}
                    </button>
                    {editingId && (
                      <button
                        type="button"
                        onClick={resetForm}
                        className="rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                      >
                        انصراف
                      </button>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <Card
            className={
              canAddSection("product_attributes") ? "lg:col-span-2" : "lg:col-span-3"
            }
          >
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                لیست ویژگی‌های کالا ({items.length})
              </CardTitle>
              <div className="relative w-full sm:w-64">
                <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="جستجو..."
                  value={search}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearch(val);
                    void loadItems(val);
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
              ) : items.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  هیچ ویژگی‌ای ثبت نشده است.
                </div>
              ) : (
                <div className="divide-y">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{item.title}</span>
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                            {DATA_TYPE_LABELS[item.data_type] || item.data_type}
                          </span>
                        </div>
                        {item.options && item.options.length > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            گزینه‌ها: {item.options.join("، ")}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setTitle(item.title);
                            setDescription(item.description || "");
                            setDataType(item.data_type);
                            setOptionsText((item.options || []).join("، "));
                          }}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
