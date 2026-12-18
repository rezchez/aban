"use client";

import { useCallback, useEffect, useState } from "react";
import { Headphones, Plus, RefreshCw, Search, X } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api/client";

interface SupportTicket {
  id: number;
  title?: string;
  subject?: string;
  status?: string;
  priority?: string;
  created_at?: string;
  updated_at?: string;
}

const STATUS_FILTERS = [
  { key: "all", label: "همه" },
  { key: "open", label: "باز" },
  { key: "new", label: "جدید" },
  { key: "pending", label: "منتظر پاسخ" },
  { key: "closed", label: "بسته‌شده" },
];

export default function ProfileSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newCategoryId, setNewCategoryId] = useState<string>("");
  const [newPriorityId, setNewPriorityId] = useState<string>("");
  const [categories, setCategories] = useState<{ id: number; name?: string; title?: string }[]>([]);
  const [priorities, setPriorities] = useState<{ id: number; name?: string; title?: string }[]>([]);
  const [createError, setCreateError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ id: number; name?: string; title?: string }[]>("/api/v1/metadata/categories")
      .then((res) => setCategories(Array.isArray(res) ? res : []))
      .catch(() => setCategories([]));
    apiRequest<{ id: number; name?: string; title?: string }[]>("/api/v1/metadata/priorities")
      .then((res) => setPriorities(Array.isArray(res) ? res : []))
      .catch(() => setPriorities([]));
  }, []);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items?: SupportTicket[] }>("/api/v1/support/search", {
        method: "POST",
        body: JSON.stringify({
          take: 50,
          skip: 0,
          search: search.trim() || undefined,
          filters:
            statusFilter === "all"
              ? undefined
              : [{ property: "status", operator: "=", value: statusFilter }],
        }),
      });
      setTickets(res.items ?? []);
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    if (!newCategoryId || !newPriorityId) {
      setCreateError("دسته‌بندی و اولویت تیکت را انتخاب کنید.");
      return;
    }
    setSubmitting(true);
    setCreateError(null);
    try {
      await apiRequest("/api/v1/support", {
        method: "POST",
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newBody.trim(),
          category_id: Number(newCategoryId),
          priority_id: Number(newPriorityId),
        }),
      });
      setNewTitle("");
      setNewBody("");
      setShowCreate(false);
      loadTickets();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "خطا در ثبت تیکت");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProfileShell title="پشتیبانی">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  statusFilter === f.key
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadTickets}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              تیکت جدید
            </button>
          </div>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Headphones className="h-4 w-4 text-indigo-600" />
              تیکت‌های پشتیبانی
            </CardTitle>
            <div className="relative w-64">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در تیکت‌ها..."
                className="w-full rounded-lg border border-slate-200 py-1.5 pr-9 pl-3 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-10 text-center text-sm text-slate-500">در حال بارگذاری...</div>
            ) : tickets.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">تیکتی یافت نشد.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {tickets.map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-3">
                    <div>
                      <div className="font-semibold text-slate-800">
                        #{t.id} — {t.title || t.subject || "بدون عنوان"}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">{t.created_at || "—"}</div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {t.status || "باز"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800">ثبت تیکت جدید</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              {createError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {createError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">توضیحات</label>
                <textarea
                  required
                  rows={4}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">دسته‌بندی *</label>
                  <select
                    required
                    value={newCategoryId}
                    onChange={(e) => setNewCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">انتخاب کنید</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name || c.title || `#${c.id}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">اولویت *</label>
                  <select
                    required
                    value={newPriorityId}
                    onChange={(e) => setNewPriorityId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">انتخاب کنید</option>
                    {priorities.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || p.title || `#${p.id}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? "در حال ارسال..." : "ثبت تیکت"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ProfileShell>
  );
}
