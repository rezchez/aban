"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calculator,
  Check,
  Columns3,
  Eye,
  EyeOff,
  HelpCircle,
  Inbox,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  UserSearch,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { treasuryApi, type CheckItem } from "@/lib/api/treasury";
import { personsApi } from "@/lib/api/persons";
import type { PersonRecord } from "@/types/person";

interface ColumnConfig {
  key: string;
  label: string;
  visible: boolean;
}

const DEFAULT_COLUMNS: ColumnConfig[] = [
  { key: "type", label: "نوع", visible: true },
  { key: "issuer", label: "صادرکننده / طرف", visible: true },
  { key: "endorsed_to", label: "واگذار به", visible: true },
  { key: "issue_date", label: "تاریخ صدور", visible: true },
  { key: "due_date", label: "تاریخ سررسید", visible: true },
  { key: "check_number", label: "شماره چک", visible: true },
  { key: "sayad_id", label: "شناسه صیاد", visible: true },
  { key: "bank", label: "بانک", visible: true },
  { key: "branch", label: "شعبه", visible: true },
  { key: "amount", label: "مبلغ", visible: true },
  { key: "currency", label: "ارز", visible: true },
];

export default function ChecksPage() {
  const router = useRouter();
  const businessId = useRequiredBusinessId();

  const [items, setItems] = useState<CheckItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & table state
  const [search, setSearch] = useState("");
  const [personSearch, setPersonSearch] = useState("");
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [personDropdownOpen, setPersonDropdownOpen] = useState(false);

  const [pageSize, setPageSize] = useState(20);
  const [compactMode, setCompactMode] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);

  // Columns
  const [columns, setColumns] = useState<ColumnConfig[]>(DEFAULT_COLUMNS);
  const [columnsModalOpen, setColumnsModalOpen] = useState(false);
  const [draftColumns, setDraftColumns] = useState<ColumnConfig[]>(DEFAULT_COLUMNS);

  // Help modal
  const [helpModalOpen, setHelpModalOpen] = useState(false);

  // Add Check modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [checkType, setCheckType] = useState<"received" | "paid">("received");
  const [formPersonId, setFormPersonId] = useState<string>("");
  const [formIssueDate, setFormIssueDate] = useState("1405/09/26");
  const [formDueDate, setFormDueDate] = useState("1405/09/26");
  const [formCheckNumber, setFormCheckNumber] = useState("");
  const [formSayadId, setFormSayadId] = useState("");
  const [formBank, setFormBank] = useState("");
  const [formBranch, setFormBranch] = useState("");
  const [formAmount, setFormAmount] = useState("");
  const [formCurrency, setFormCurrency] = useState("IRR");
  const [formDocDate, setFormDocDate] = useState("1405/09/26");
  const [formDescription, setFormDescription] = useState("");

  const loadChecks = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const data = await treasuryApi.listChecks(businessId);
      setItems(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت چک‌ها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadChecks();
  }, [loadChecks]);

  useEffect(() => {
    if (businessId == null) return;
    personsApi
      .listPersons(businessId, { limit: 50 })
      .then((res) => setPersons(res.items ?? []))
      .catch(() => setPersons([]));
  }, [businessId]);

  const filteredPersons = useMemo(() => {
    const list = Array.isArray(persons) ? persons : [];
    if (!personSearch.trim()) return list.slice(0, 15);
    const q = personSearch.trim().toLowerCase();
    return list.filter((p) => (p.name ?? "").toLowerCase().includes(q)).slice(0, 15);
  }, [persons, personSearch]);

  const filteredItems = useMemo(() => {
    let list = items;
    if (selectedPersonId != null) {
      list = list.filter((c) => c.person_id === selectedPersonId);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          String(c.check_number ?? "").toLowerCase().includes(q) ||
          String(c.sayad_id ?? "").toLowerCase().includes(q) ||
          String(c.bank_name ?? "").toLowerCase().includes(q) ||
          String(c.person_name ?? "").toLowerCase().includes(q) ||
          String(c.description ?? "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [items, selectedPersonId, search]);

  const visibleColumns = columns.filter((c) => c.visible);

  if (businessId == null) return null;

  return (
    <DashboardShell title="مدیریت چک‌ها">
      <div className="space-y-4">
        {/* Main Card */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => router.back()}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                title="برگشتن"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
              <h1 className="text-base font-bold text-slate-800">چک‌ها</h1>
            </div>

            {/* Left Toolbar */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Person Filter */}
              <div className="relative">
                <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <UserSearch className="ml-2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={personSearch}
                    onFocus={() => setPersonDropdownOpen(true)}
                    onChange={(e) => {
                      setPersonSearch(e.target.value);
                      setPersonDropdownOpen(true);
                      if (!e.target.value) setSelectedPersonId(null);
                    }}
                    placeholder="جستوجوی شخص"
                    className="w-40 bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
                  />
                  {selectedPersonId != null && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPersonId(null);
                        setPersonSearch("");
                      }}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {personDropdownOpen && (
                  <div className="absolute right-0 z-30 mt-1 max-h-56 w-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                    {filteredPersons.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-400">شخصی یافت نشد</div>
                    ) : (
                      filteredPersons.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPersonId(p.id);
                            setPersonSearch(p.name ?? "");
                            setPersonDropdownOpen(false);
                          }}
                          className="flex w-full items-center justify-between px-3 py-2 text-right text-xs text-slate-700 hover:bg-slate-50"
                        >
                          <span>{p.name}</span>
                          {selectedPersonId === p.id && <Check className="h-3.5 w-3.5 text-indigo-600" />}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Reconciliation / راسگیری چکها */}
              <Link
                href={buildBusinessPath(businessId, "checks/reconciliation")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                title="راسگیری چکها"
              >
                <Calculator className="h-4 w-4" />
              </Link>

              {/* Add Check */}
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white transition hover:bg-indigo-700"
                title="افزودن"
              >
                <Plus className="h-4 w-4" />
              </button>

              {/* More Actions (⋮) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setActionsMenuOpen((v) => !v)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                  title="عملیات"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {actionsMenuOpen && (
                  <div className="absolute left-0 z-30 mt-1 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setActionsMenuOpen(false);
                        loadChecks();
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                      به‌روزرسانی
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionsMenuOpen(false);
                        setDraftColumns(columns);
                        setColumnsModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <Columns3 className="h-3.5 w-3.5 text-slate-500" />
                      تنظیمات ستون‌ها
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCompactMode((v) => !v);
                        setActionsMenuOpen(false);
                      }}
                      className="flex w-full items-center justify-between px-3.5 py-2 text-right text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <span>حالت فشرده</span>
                      {compactMode && <Check className="h-3.5 w-3.5 text-indigo-600" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionsMenuOpen(false);
                        setHelpModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-slate-500" />
                      راهنما
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-Width Search Bar */}
          <div className="border-b border-slate-100 px-5 py-3">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pr-9 pl-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Table / Empty State */}
          {error && (
            <div className="m-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-sm text-slate-500">در حال دریافت چک‌ها...</div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Inbox className="mb-3 h-12 w-12 text-slate-300" />
              <div className="text-sm font-semibold text-slate-600">هیچ داده‌ای یافت نشد</div>
              <button
                type="button"
                onClick={loadChecks}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                به‌روزرسانی
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    {visibleColumns.map((col) => (
                      <th key={col.key} className="whitespace-nowrap px-3 py-3 font-semibold">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.slice(0, pageSize).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      {visibleColumns.map((col) => {
                        const pad = compactMode ? "py-1.5" : "py-3";
                        switch (col.key) {
                          case "type":
                            return (
                              <td key={col.key} className={`px-3 ${pad}`}>
                                {item.check_type === "paid" ? "پرداختنی" : "دریافتی"}
                              </td>
                            );
                          case "issuer":
                            return <td key={col.key} className={`px-3 ${pad}`}>{item.person_name || "—"}</td>;
                          case "endorsed_to":
                            return <td key={col.key} className={`px-3 ${pad}`}>—</td>;
                          case "issue_date":
                            return <td key={col.key} className={`px-3 font-mono ${pad}`}>{item.issue_date || "—"}</td>;
                          case "due_date":
                            return <td key={col.key} className={`px-3 font-mono ${pad}`}>{item.due_date || "—"}</td>;
                          case "check_number":
                            return <td key={col.key} className={`px-3 font-mono font-semibold ${pad}`}>{item.check_number || "—"}</td>;
                          case "sayad_id":
                            return <td key={col.key} className={`px-3 font-mono ${pad}`}>{item.sayad_id || "—"}</td>;
                          case "bank":
                            return <td key={col.key} className={`px-3 ${pad}`}>{item.bank_name || "—"}</td>;
                          case "branch":
                            return <td key={col.key} className={`px-3 ${pad}`}>{item.branch_name || "—"}</td>;
                          case "amount":
                            return (
                              <td key={col.key} className={`px-3 font-mono font-bold text-slate-800 ${pad}`}>
                                {(item.amount ?? 0).toLocaleString("fa-IR")}
                              </td>
                            );
                          case "currency":
                            return <td key={col.key} className={`px-3 font-mono ${pad}`}>IRR</td>;
                          default:
                            return <td key={col.key} className={`px-3 ${pad}`}>—</td>;
                        }
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            <div>
              نمایش {Math.min(filteredItems.length, pageSize).toLocaleString("fa-IR")} از{" "}
              {filteredItems.length.toLocaleString("fa-IR")} نتیجه
            </div>
            <div className="flex items-center gap-2">
              <span>سطر در هر صفحه</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:outline-none"
              >
                <option value={10}>۱۰</option>
                <option value={20}>۲۰</option>
                <option value={50}>۵۰</option>
                <option value={100}>۱۰۰</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Add Check Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">افزودن</h3>
              <button type="button" onClick={() => setAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">نوع چک *</label>
                <select
                  value={checkType}
                  onChange={(e) => setCheckType(e.target.value as "received" | "paid")}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                >
                  <option value="received">دریافتی</option>
                  <option value="paid">پرداختنی (صادرشده)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {checkType === "received" ? "شخص (صادرکننده چک دریافتی)" : "شخص (گیرنده چک پرداختنی)"}
                </label>
                <select
                  value={formPersonId}
                  onChange={(e) => setFormPersonId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">انتخاب شخص...</option>
                  {persons.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">تاریخ صدور *</label>
                <input
                  type="text"
                  value={formIssueDate}
                  onChange={(e) => setFormIssueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">تاریخ سررسید *</label>
                <input
                  type="text"
                  value={formDueDate}
                  onChange={(e) => setFormDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">شماره چک *</label>
                <input
                  type="text"
                  value={formCheckNumber}
                  onChange={(e) => setFormCheckNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">شناسه صیاد</label>
                <input
                  type="text"
                  value={formSayadId}
                  onChange={(e) => setFormSayadId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">بانک صادرکننده</label>
                <input
                  type="text"
                  value={formBank}
                  onChange={(e) => setFormBank(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">شعبه</label>
                <input
                  type="text"
                  value={formBranch}
                  onChange={(e) => setFormBranch(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">مبلغ *</label>
                <input
                  type="number"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">واحد پول</label>
                <select
                  value={formCurrency}
                  onChange={(e) => setFormCurrency(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                >
                  <option value="IRR">ریال ایران (IRR) — پیش‌فرض</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">تاریخ سند</label>
                <input
                  type="text"
                  value={formDocDate}
                  onChange={(e) => setFormDocDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">شرح سند</label>
                <input
                  type="text"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                ذخیره
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Column Settings Modal */}
      {columnsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setColumnsModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-800">تنظیمات ستون‌ها</h3>
                <p className="mt-0.5 text-xs text-slate-500">مدیریت نمایش و ترتیب ستون‌های این جدول</p>
              </div>
              <button type="button" onClick={() => setColumnsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
              {draftColumns.map((col) => (
                <div key={col.key} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="font-medium text-slate-700">{col.label}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftColumns((prev) =>
                        prev.map((c) => (c.key === col.key ? { ...c, visible: !c.visible } : c))
                      )
                    }
                    className={`rounded-lg p-1.5 ${
                      col.visible ? "text-indigo-600 hover:bg-indigo-50" : "text-slate-400 hover:bg-slate-100"
                    }`}
                  >
                    {col.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setDraftColumns(DEFAULT_COLUMNS)}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                بازگردانی به پیش‌فرض
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setColumnsModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setColumns(draftColumns);
                    setColumnsModalOpen(false);
                  }}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  ذخیره
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {helpModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setHelpModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">راهنمای کار با این جدول</h3>
              <button type="button" onClick={() => setHelpModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-600">
              <p>• <strong>جست‌وجو و فیلتر:</strong> از کادر جستجو و فیلتر شخص در بالای جدول استفاده کنید.</p>
              <p>• <strong>مرتب‌سازی و ستون‌ها:</strong> از منوی عملیات (⋮) می‌توانید ستون‌ها را مخفی یا نمایش دهید.</p>
              <p>• <strong>حالت فشرده:</strong> برای نمایش ردیف‌های بیشتر در صفحه، حالت فشرده را فعال کنید.</p>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="rounded-lg bg-slate-700 px-4 py-2 text-xs font-semibold text-white"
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
