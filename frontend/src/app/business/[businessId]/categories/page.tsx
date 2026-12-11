"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FolderTree, Plus, Trash2, Edit3, Loader2, Folder } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { baseDataApi, type CategoryNode } from "@/lib/api/base-data";

interface FlatCategory {
  id: number;
  label: string;
  parent_id?: number | null;
  description?: string | null;
  depth: number;
}

function flattenTree(nodes: CategoryNode[], depth = 0): FlatCategory[] {
  const out: FlatCategory[] = [];
  for (const n of nodes) {
    out.push({
      id: n.id,
      label: n.label,
      parent_id: n.parent_id,
      description: n.description,
      depth,
    });
    if (n.children && n.children.length > 0) {
      out.push(...flattenTree(n.children, depth + 1));
    }
  }
  return out;
}

export default function BusinessCategoriesPage() {
  const { businessId, canAddSection } = useBusiness();
  const [tree, setTree] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [label, setLabel] = useState("");
  const [parentId, setParentId] = useState<string>("");
  const [description, setDescription] = useState("");

  const loadTree = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await baseDataApi.getCategoryTree(businessId);
      setTree(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت دسته‌بندی‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadTree();
  }, [loadTree]);

  const flat = useMemo(() => flattenTree(tree), [tree]);

  function resetForm() {
    setEditingId(null);
    setLabel("");
    setParentId("");
    setDescription("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim()) {
      setError("عنوان دسته‌بندی الزامی است");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editingId != null) {
        await baseDataApi.updateCategory(businessId, {
          category_id: editingId,
          label: label.trim(),
          parent_id: parentId ? Number(parentId) : null,
          description: description.trim() || null,
        });
      } else {
        await baseDataApi.createCategory(businessId, {
          label: label.trim(),
          parent_id: parentId ? Number(parentId) : null,
          description: description.trim() || null,
        });
      }
      resetForm();
      await loadTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره دسته‌بندی");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    try {
      await baseDataApi.deleteCategory(businessId, id);
      if (editingId === id) resetForm();
      await loadTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف دسته‌بندی");
    }
  }

  return (
    <DashboardShell
      pageTitle="گروه‌بندی کالاها"
      onRefresh={() => void loadTree()}
      isLoading={loading}
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {canAddSection("categories") && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {editingId ? "ویرایش دسته‌بندی" : "افزودن دسته‌بندی جدید"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">عنوان *</label>
                    <input
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      placeholder="مثال: کالای دیجیتال"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">دسته والد</label>
                    <select
                      value={parentId}
                      onChange={(e) => setParentId(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    >
                      <option value="">بدون والد (ریشه)</option>
                      {flat
                        .filter((c) => c.id !== editingId)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {"— ".repeat(c.depth)}
                            {c.label}
                          </option>
                        ))}
                    </select>
                  </div>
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
                      {editingId ? "بروزرسانی" : "ثبت دسته"}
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

          <Card className={canAddSection("categories") ? "lg:col-span-2" : "lg:col-span-3"}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FolderTree className="h-4 w-4 text-primary" />
                درخت دسته‌بندی کالاها ({flat.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : flat.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  هیچ دسته‌بندی ثبت نشده است.
                </div>
              ) : (
                <div className="divide-y">
                  {flat.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between py-2.5"
                      style={{ paddingRight: `${c.depth * 20}px` }}
                    >
                      <div className="flex items-center gap-2">
                        <Folder className="h-4 w-4 text-amber-500" />
                        <div>
                          <p className="text-sm font-medium">{c.label}</p>
                          {c.description && (
                            <p className="text-xs text-muted-foreground">
                              {c.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(c.id);
                            setLabel(c.label);
                            setParentId(c.parent_id ? String(c.parent_id) : "");
                            setDescription(c.description || "");
                          }}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                          title="ویرایش"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(c.id)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                          title="حذف"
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
