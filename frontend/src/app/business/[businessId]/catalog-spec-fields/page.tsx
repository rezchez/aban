"use client";

import { useCallback, useEffect, useState } from "react";
import { ListChecks, Plus, Trash2, Edit3, Search, Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  baseDataApi,
  type AttributeDataType,
  type CatalogSpecFieldItem,
} from "@/lib/api/base-data";

const DATA_TYPE_LABELS: Record<AttributeDataType, string> = {
  text: "متنی",
  number: "عددی",
  date: "تاریخ",
  select: "انتخابی (لیست)",
  boolean: "بله / خیر",
};

export default function BusinessCatalogSpecFieldsPage() {
  const { businessId, canAddSection } = useBusiness();
  const [items, setItems] = useState<CatalogSpecFieldItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dataType, setDataType] = useState<AttributeDataType>("text");
  const [optionsText, setOptionsText] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isRequired, setIsRequired] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const loadItems = useCallback(
    async (q?: string) => {
      setLoading(true);
      setError(null);
      try {
        const list = await baseDataApi.listCatalogSpecFields(businessId, {
          search: q || undefined,
        });
        setItems(list);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "خطا در دریافت قالب مشخصات تأمین"
        );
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
    setSortOrder(0);
    setIsRequired(false);
    setIsActive(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("عنوان فیلد مشخصات الزامی است");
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
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        data_type: dataType,
        options: parsedOptions,
        sort_order: sortOrder,
        is_required: isRequired,
        is_active: isActive,
      };
      if (editingId != null) {
        await baseDataApi.updateCatalogSpecField(businessId, editingId, payload);
      } else {
        await baseDataApi.createCatalogSpecField(businessId, payload);
      }
      resetForm();
      await loadItems(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره فیلد مشخصات");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    try {
      await baseDataApi.deleteCatalogSpecField(businessId, id);
      if (editingId === id) resetForm();
      await loadItems(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف فیلد مشخصات");
    }
  }

  return (
    <DashboardShell
      pageTitle="قالب مشخصات تأمین"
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
          {canAddSection("products") && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {editingId ? "ویرایش فیلد مشخصات" : "افزودن فیلد مشخصات"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">عنوان *</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">نوع داده</label>
                      <select
                        value={dataType}
                        onChange={(e) =>
                          setDataType(e.target.value as AttributeDataType)
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      >
                        {(Object.keys(DATA_TYPE_LABELS) as AttributeDataType[]).map(
                          (k) => (
                            <option key={k} value={k}>
                              {DATA_TYPE_LABELS[k]}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">ترتیب</label>
                      <input
                        type="number"
                        min={0}
                        value={sortOrder}
                        onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                        className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                  {dataType === "select" && (
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        گزینه‌ها (با کاما جدا کنید) *
                      </label>
                      <textarea
                        rows={2}
                        value={optionsText}
                        onChange={(e) => setOptionsText(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-medium">توضیحات راهنما</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={isRequired}
                        onChange={(e) => setIsRequired(e.target.checked)}
                      />
                      اجباری
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                      />
                      فعال
                    </label>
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
                      {editingId ? "بروزرسانی" : "ثبت فیلد"}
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
            className={canAddSection("products") ? "lg:col-span-2" : "lg:col-span-3"}
          >
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <ListChecks className="h-4 w-4 text-primary" />
                فیلدهای مشخصات تأمین ({items.length})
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
                  هیچ فیلد مشخصاتی ثبت نشده است.
                </div>
              ) : (
                <div className="divide-y">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{item.title}</span>
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                            {DATA_TYPE_LABELS[item.data_type] || item.data_type}
                          </span>
                          {item.is_required && (
                            <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-700">
                              اجباری
                            </span>
                          )}
                          {!item.is_active && (
                            <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-700">
                              غیرفعال
                            </span>
                          )}
                        </div>
                        {item.description && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {item.description}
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
                            setSortOrder(item.sort_order ?? 0);
                            setIsRequired(Boolean(item.is_required));
                            setIsActive(Boolean(item.is_active));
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
