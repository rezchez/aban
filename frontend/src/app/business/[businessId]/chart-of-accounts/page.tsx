"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Edit3,
  FolderTree,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { apiRequest } from "@/lib/api/client";

interface AccountNode {
  id: number;
  code?: string | null;
  name: string;
  account_type?: string | null;
  parent_id?: number | null;
  description?: string | null;
  is_active?: boolean;
  balance?: number | null;
  children?: AccountNode[];
}

function formatBalance(val: number | null | undefined): string {
  if (val == null || Number.isNaN(val)) return "—";
  return val.toLocaleString("fa-IR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function accountTypeLabel(t: string | null | undefined): string {
  switch (t) {
    case "asset":
      return "دارایی";
    case "liability":
      return "بدهی";
    case "equity":
      return "سرمایه";
    case "revenue":
    case "income":
      return "درآمد";
    case "expense":
      return "هزینه";
    default:
      return t || "سایر";
  }
}

export default function ChartOfAccountsPage() {
  const businessId = useRequiredBusinessId();

  const [tree, setTree] = useState<AccountNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  // Add / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<AccountNode | null>(null);
  const [parentNode, setParentNode] = useState<AccountNode | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState("asset");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<AccountNode | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTree = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AccountNode[] | { items?: AccountNode[]; tree?: AccountNode[] }>(
        `/api/v1/accounts/business/${businessId}/tree`,
        { method: "GET" }
      );
      const nodes = Array.isArray(res) ? res : res.tree ?? res.items ?? [];
      setTree(nodes);
      // Auto-expand root nodes
      setExpandedIds(new Set(nodes.map((n) => n.id)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت سرفصل حساب‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadTree();
  }, [loadTree]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const collectAllIds = useCallback((nodes: AccountNode[]): number[] => {
    const ids: number[] = [];
    for (const n of nodes) {
      ids.push(n.id);
      if (n.children?.length) {
        ids.push(...collectAllIds(n.children));
      }
    }
    return ids;
  }, []);

  const expandAll = () => setExpandedIds(new Set(collectAllIds(tree)));
  const collapseAll = () => setExpandedIds(new Set());

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredTree = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tree;
    const filterNodes = (nodes: AccountNode[]): AccountNode[] => {
      const result: AccountNode[] = [];
      for (const n of nodes) {
        const children = n.children ? filterNodes(n.children) : [];
        const matches =
          n.name.toLowerCase().includes(q) ||
          (n.code ?? "").toLowerCase().includes(q);
        if (matches || children.length > 0) {
          result.push({ ...n, children });
        }
      }
      return result;
    };
    return filterNodes(tree);
  }, [tree, search]);

  const openAddModal = (parent: AccountNode | null = null) => {
    setEditingNode(null);
    setParentNode(parent);
    setCode("");
    setName("");
    setAccountType(parent?.account_type ?? "asset");
    setDescription("");
    setIsActive(true);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (node: AccountNode) => {
    setEditingNode(node);
    setParentNode(null);
    setCode(node.code ?? "");
    setName(node.name ?? "");
    setAccountType(node.account_type ?? "asset");
    setDescription(node.description ?? "");
    setIsActive(node.is_active ?? true);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null) return;
    if (!name.trim()) {
      setFormError("نام حساب الزامی است.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editingNode) {
        await apiRequest(
          `/api/v1/accounts/business/${businessId}/account/${editingNode.id}`,
          {
            method: "PUT",
            body: JSON.stringify({
              code: code.trim() || null,
              name: name.trim(),
              account_type: accountType,
              description: description.trim() || null,
              is_active: isActive,
            }),
          }
        );
        showSuccess("حساب با موفقیت ویرایش شد.");
      } else {
        await apiRequest(`/api/v1/accounts/business/${businessId}`, {
          method: "POST",
          body: JSON.stringify({
            code: code.trim() || null,
            name: name.trim(),
            account_type: accountType,
            parent_id: parentNode?.id ?? null,
            description: description.trim() || null,
            is_active: isActive,
          }),
        });
        showSuccess("حساب جدید با موفقیت ثبت شد.");
      }
      setFormOpen(false);
      await loadTree();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره حساب");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (businessId == null || !deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(
        `/api/v1/accounts/business/${businessId}/account/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      setDeleteTarget(null);
      showSuccess("حساب با موفقیت حذف شد.");
      await loadTree();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف حساب");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const renderNode = (node: AccountNode, depth = 0) => {
    const hasChildren = (node.children?.length ?? 0) > 0;
    const isExpanded = search.trim() ? true : expandedIds.has(node.id);

    return (
      <div key={node.id}>
        <div
          className="group flex items-center justify-between border-b border-slate-100 px-4 py-2.5 text-xs transition hover:bg-slate-50"
          style={{ paddingRight: `${depth * 24 + 16}px` }}
        >
          <div className="flex items-center gap-2">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleExpand(node.id)}
                className="rounded p-0.5 text-slate-500 hover:bg-slate-200"
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
            ) : (
              <span className="inline-block w-5" />
            )}

            {node.code && (
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                {node.code}
              </span>
            )}

            <Link
              href={buildBusinessPath(businessId!, `reports/kardex?account_ids=${node.id}`)}
              className="font-medium text-slate-900 hover:text-indigo-600 hover:underline"
            >
              {node.name}
            </Link>

            {node.account_type && (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                {accountTypeLabel(node.account_type)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            <span className="font-mono text-slate-700">
              {formatBalance(node.balance)}
            </span>

            <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
              <button
                type="button"
                onClick={() => openAddModal(node)}
                title="افزودن زیرحساب"
                className="rounded p-1 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => openEditModal(node)}
                title="ویرایش"
                className="rounded p-1 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(node)}
                title="حذف"
                className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {hasChildren &&
          isExpanded &&
          node.children!.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  };

  if (businessId == null) return null;

  return (
    <DashboardShell pageTitle="سرفصل حساب‌ها (کدینگ)" onRefresh={loadTree} isLoading={loading}>
      <div dir="rtl" className="mx-auto max-w-[1440px] space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FolderTree className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">سرفصل حساب‌ها (کدینگ)</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                مدیریت ساختار درختی حساب‌های کل، معین و تفصیلی
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={expandAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              باز کردن همه
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              بستن همه
            </button>
            <button
              type="button"
              onClick={loadTree}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>
            <button
              type="button"
              onClick={() => openAddModal(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              افزودن حساب ریشه
            </button>
          </div>
        </div>

        {/* Alerts */}
        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Search */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس کد یا نام حساب..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm outline-none transition focus:border-indigo-500 focus:bg-white"
            />
          </div>
        </div>

        {/* Tree Container */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <RefreshCw className="h-6 w-6 animate-spin text-indigo-600" />
              <span>در حال بارگذاری درخت حساب‌ها...</span>
            </div>
          ) : filteredTree.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              حسابی یافت نشد.
            </div>
          ) : (
            <div>{filteredTree.map((node) => renderNode(node, 0))}</div>
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingNode
                  ? "ویرایش حساب"
                  : parentNode
                  ? `افزودن زیرحساب برای «${parentNode.name}»`
                  : "افزودن حساب ریشه"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    نام حساب <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">کد حساب</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">نوع حساب</label>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="asset">دارایی</option>
                  <option value="liability">بدهی</option>
                  <option value="equity">سرمایه</option>
                  <option value="revenue">درآمد</option>
                  <option value="expense">هزینه</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">توضیحات</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                حساب فعال است
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? "در حال ذخیره..." : "ذخیره"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">حذف حساب</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف حساب <span className="font-semibold text-slate-900">«{deleteTarget.name}»</span> اطمینان دارید؟
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "در حال حذف..." : "حذف"}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
