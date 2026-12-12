"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Check,
  Copy,
  CreditCard,
  Download,
  Eye,
  Landmark,
  LayoutGrid,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Table as TableIcon,
  Trash2,
  X,
} from "lucide-react";
import { useRequiredBusinessId, buildBusinessPath } from "@/lib/business-route";
import { treasuryApi, type TreasuryAccount } from "@/lib/api/treasury";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type SortKey =
  | "code"
  | "name"
  | "bank_name"
  | "branch"
  | "account_number"
  | "shaba"
  | "card_number"
  | "owner"
  | "pos_number"
  | "balance";

type ViewMode = "table" | "cards";

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function formatCell(value?: string | null): string {
  const trimmed = value?.trim();
  return trimmed ? toPersianDigits(trimmed) : "—";
}

function CopyableText({
  value,
  dir = "ltr",
}: {
  value?: string | null;
  dir?: "ltr" | "rtl";
}) {
  const [copied, setCopied] = useState(false);
  const trimmed = value?.trim();

  if (!trimmed) {
    return <span className="text-slate-400">—</span>;
  }

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(trimmed).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      });
    }
  };

  return (
    <span className="group inline-flex items-center gap-1.5">
      <span dir={dir} className="tabular-nums text-slate-700">
        {toPersianDigits(trimmed)}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        title="کپی"
        className="rounded p-0.5 text-slate-400 opacity-0 transition-opacity hover:bg-slate-100 hover:text-slate-700 group-hover:opacity-100"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </span>
  );
}

export default function BankAccountsPage() {
  const businessId = useRequiredBusinessId();
  const [items, setItems] = useState<TreasuryAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [detailAccount, setDetailAccount] = useState<TreasuryAccount | null>(
    null
  );
  const [editAccount, setEditAccount] = useState<TreasuryAccount | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    code: "",
    bank_name: "",
    branch: "",
    account_number: "",
    shaba: "",
    card_number: "",
    owner: "",
    pos_number: "",
  });
  const [deleteTarget, setDeleteTarget] = useState<TreasuryAccount | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const openEditModal = (acc: TreasuryAccount) => {
    setEditAccount(acc);
    setEditForm({
      name: acc.name ?? "",
      code: acc.code ?? "",
      bank_name: acc.bank_name ?? "",
      branch: acc.branch ?? acc.branch_name ?? "",
      account_number: acc.account_number ?? "",
      shaba: acc.shaba ?? acc.iban ?? "",
      card_number: acc.card_number ?? "",
      owner: acc.owner ?? "",
      pos_number: acc.pos_number ?? "",
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAccount || !editForm.name.trim() || saving) return;
    const payload = {
      name: editForm.name.trim(),
      code: editForm.code.trim() || undefined,
      bank_name: editForm.bank_name.trim() || undefined,
      branch: editForm.branch.trim() || undefined,
      account_number: editForm.account_number.trim() || undefined,
      shaba: editForm.shaba.trim() || undefined,
      card_number: editForm.card_number.trim() || undefined,
      owner: editForm.owner.trim() || undefined,
      pos_number: editForm.pos_number.trim() || undefined,
    };
    setSaving(true);
    try {
      await treasuryApi.updateBankAccount(editAccount.id, payload);
      setItems((prev) =>
        prev.map((item) =>
          item.id === editAccount.id ? { ...item, ...payload } : item
        )
      );
      setEditAccount(null);
      showToast("تغییرات حساب با موفقیت ذخیره شد");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "خطا در ویرایش حساب بانکی"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || saving) return;
    const targetId = deleteTarget.id;
    setSaving(true);
    try {
      await treasuryApi.deleteBankAccount(targetId);
      setItems((prev) => prev.filter((item) => item.id !== targetId));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(targetId);
        return next;
      });
      if (detailAccount?.id === targetId) setDetailAccount(null);
      setDeleteTarget(null);
      showToast("حساب بانکی حذف شد");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطا در حذف حساب بانکی");
    } finally {
      setSaving(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2200);
  };

  const loadAccounts = useCallback(() => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    treasuryApi
      .listBankAccounts(businessId)
      .then(setItems)
      .catch((e) =>
        setError(
          e instanceof Error ? e.message : "خطا در دریافت حساب‌های بانکی"
        )
      )
      .finally(() => setLoading(false));
  }, [businessId]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    if (openMenuId != null) {
      window.addEventListener("click", closeMenu);
      return () => window.removeEventListener("click", closeMenu);
    }
  }, [openMenuId]);

  const totalBalance = useMemo(
    () => items.reduce((sum, acc) => sum + (acc.balance ?? 0), 0),
    [items]
  );

  const withCardCount = useMemo(
    () => items.filter((acc) => Boolean(acc.card_number?.trim())).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = items;
    if (q) {
      list = items.filter((acc) => {
        const haystack = [
          acc.code,
          acc.name,
          acc.bank_name,
          acc.branch ?? acc.branch_name,
          acc.account_number,
          acc.shaba ?? acc.iban,
          acc.card_number,
          acc.owner,
          acc.pos_number,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    if (sortKey) {
      list = [...list].sort((a, b) => {
        const getVal = (item: TreasuryAccount): string | number => {
          if (sortKey === "branch") return item.branch ?? item.branch_name ?? "";
          if (sortKey === "shaba") return item.shaba ?? item.iban ?? "";
          if (sortKey === "balance") return item.balance ?? 0;
          return (item[sortKey] as string | undefined) ?? "";
        };
        const va = getVal(a);
        const vb = getVal(b);
        if (typeof va === "number" && typeof vb === "number") {
          return sortAsc ? va - vb : vb - va;
        }
        const cmp = String(va).localeCompare(String(vb), "fa");
        return sortAsc ? cmp : -cmp;
      });
    }

    return list;
  }, [items, query, sortKey, sortAsc]);

  const totalCount = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safePage, pageSize]);

  const startIndex = totalCount === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, totalCount);

  const allPageSelected =
    pagedItems.length > 0 &&
    pagedItems.every((item) => selectedIds.has(item.id));

  const toggleAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        pagedItems.forEach((item) => next.delete(item.id));
      } else {
        pagedItems.forEach((item) => next.add(item.id));
      }
      return next;
    });
  };

  const toggleRow = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const copyValue = (val: string | undefined, label: string) => {
    if (!val?.trim()) {
      showToast(`${label} ثبت نشده است`);
      return;
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(val.trim()).then(() => {
        showToast(`${label} کپی شد`);
      });
    }
  };

  const exportSelectedCsv = () => {
    const rowsToExport = items.filter((i) => selectedIds.has(i.id));
    if (rowsToExport.length === 0) return;
    const headers = ["کد", "عنوان", "بانک", "شعبه", "شماره حساب", "شماره شبا", "موجودی"];
    const lines = [
      headers.join(","),
      ...rowsToExport.map((r) =>
        [
          r.code ?? "",
          r.name,
          r.bank_name ?? "",
          r.branch ?? r.branch_name ?? "",
          r.account_number ?? "",
          r.shaba ?? r.iban ?? "",
          r.balance ?? 0,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bank-accounts.csv";
    a.click();
    URL.revokeObjectURL(url);
    showToast("فایل CSV آماده دانلود شد");
  };

  if (businessId == null) return null;

  const sortableColumns: { key: SortKey; label: string }[] = [
    { key: "code", label: "کد" },
    { key: "name", label: "عنوان حساب" },
    { key: "bank_name", label: "بانک" },
    { key: "branch", label: "شعبه" },
    { key: "account_number", label: "شماره حساب" },
    { key: "shaba", label: "شماره شبا" },
    { key: "card_number", label: "شماره کارت" },
    { key: "owner", label: "مالک" },
    { key: "pos_number", label: "شماره پوز" },
    { key: "balance", label: "موجودی" },
  ];

  return (
    <DashboardShell
      pageTitle="حساب‌های بانکی"
      onRefresh={loadAccounts}
      isLoading={loading}
    >
      <div className="space-y-4">
        {/* Toast feedback */}
        {toastMsg && (
          <div className="fixed bottom-5 left-5 z-50 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
            {toastMsg}
          </div>
        )}

        {/* Top Treasury Summary + Quick Navigation */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="grid grid-cols-3 gap-2.5 lg:col-span-7">
            <Card className="border-slate-200/90 shadow-none">
              <CardContent className="px-3.5 py-3">
                <div className="text-[11px] text-slate-500">تعداد حساب‌ها</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-lg font-bold tabular-nums text-slate-900">
                    {toPersianDigits(items.length)}
                  </span>
                  <span className="text-[11px] text-slate-400">حساب</span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200/90 shadow-none">
              <CardContent className="px-3.5 py-3">
                <div className="text-[11px] text-slate-500">مجموع موجودی</div>
                <div className="mt-1 truncate text-base font-bold tabular-nums text-[#1E4E8C] sm:text-lg">
                  {totalBalance.toLocaleString("fa-IR")}
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200/90 shadow-none">
              <CardContent className="px-3.5 py-3">
                <div className="text-[11px] text-slate-500">دارای کارت بانکی</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-lg font-bold tabular-nums text-slate-900">
                    {toPersianDigits(withCardCount)}
                  </span>
                  <span className="text-[11px] text-slate-400">کارت</span>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-slate-200/90 shadow-none lg:col-span-5">
            <CardContent className="flex h-full flex-wrap items-center justify-start gap-2 px-3.5 py-2.5 lg:justify-end">
              <Badge
                variant="secondary"
                className="bg-[#D6E6F7]/80 px-3 py-1.5 text-xs font-semibold text-[#1E4E8C]"
              >
                حساب‌های بانکی
              </Badge>
              <Link
                href={buildBusinessPath(businessId, "cash-box")}
                className="inline-flex h-8 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
              >
                صندوق‌ها
              </Link>
              <Link
                href={buildBusinessPath(businessId, "petty-cash")}
                className="inline-flex h-8 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
              >
                تنخواه‌گردان‌ها
              </Link>
              <Link
                href={buildBusinessPath(businessId, "checks")}
                className="inline-flex h-8 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
              >
                چک‌ها
              </Link>
            </CardContent>
          </Card>
        </div>

        {/* Main Accounts Card */}
        <Card className="border-slate-200/90 shadow-none">
          <CardContent className="p-4 sm:p-5">
            {/* Toolbar */}
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-md">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="جستجو در نام حساب، بانک، کد، شماره حساب یا شبا..."
                  className="bg-slate-50/50 pr-9 text-sm"
                />
              </div>

              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <Tabs
                  value={viewMode}
                  onValueChange={(v) => setViewMode(v as ViewMode)}
                >
                  <TabsList className="h-9 bg-slate-100 p-0.5">
                    <TabsTrigger
                      value="table"
                      className="gap-1.5 px-2.5 text-xs"
                    >
                      <TableIcon className="h-3.5 w-3.5" />
                      <span>جدول</span>
                    </TabsTrigger>
                    <TabsTrigger
                      value="cards"
                      className="gap-1.5 px-2.5 text-xs"
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      <span>کارت</span>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                <Button
                  size="sm"
                  className="h-9 gap-1.5 bg-[#2C4B70] text-xs hover:bg-[#233D5C]"
                  onClick={() =>
                    showToast("فرم افزودن حساب بانکی به‌زودی فعال می‌شود")
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>حساب جدید</span>
                </Button>
              </div>
            </div>

            {/* Bulk Selection Bar */}
            {selectedIds.size > 0 && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C5DCF5] bg-[#F0F6FC] px-3.5 py-2 text-xs">
                <span className="font-medium text-[#1E4E8C]">
                  {toPersianDigits(selectedIds.size)} حساب انتخاب شده
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={exportSelectedCsv}
                    className="h-7 gap-1.5 bg-white text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>خروجی CSV</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedIds(new Set())}
                    className="h-7 text-xs text-slate-600"
                  >
                    لغو انتخاب
                  </Button>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Content */}
            {loading ? (
              <div className="rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                در حال بارگذاری حساب‌های بانکی...
              </div>
            ) : pagedItems.length === 0 ? (
              <div className="rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                {query.trim()
                  ? "حسابی با این مشخصات پیدا نشد."
                  : "هنوز حساب بانکی ثبت نشده است."}
              </div>
            ) : viewMode === "table" ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[960px] border-collapse text-right text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-700">
                      <th className="w-10 bg-white px-3 py-2.5 text-center">
                        <Checkbox
                          checked={allPageSelected}
                          onCheckedChange={toggleAllOnPage}
                          aria-label="انتخاب همه"
                        />
                      </th>
                      <th className="w-12 bg-white px-3 py-2.5 text-center font-medium text-slate-500">
                        #
                      </th>
                      <th className="w-16 bg-white px-3 py-2.5 text-center font-medium text-slate-500">
                        عملیات
                      </th>
                      {sortableColumns.map((col) => (
                        <th
                          key={col.key}
                          className="bg-[#EEF1F5] px-3 py-2.5 font-medium text-slate-700"
                        >
                          <button
                            type="button"
                            onClick={() => handleSort(col.key)}
                            className="inline-flex items-center gap-1 hover:text-slate-950"
                          >
                            <span>{col.label}</span>
                            <ArrowUpDown
                              className={`h-3.5 w-3.5 ${
                                sortKey === col.key
                                  ? "text-[#1E4E8C]"
                                  : "text-slate-400"
                              }`}
                            />
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {pagedItems.map((acc, idx) => {
                      const rowNumber = (safePage - 1) * pageSize + idx + 1;
                      const isSelected = selectedIds.has(acc.id);
                      const isMenuOpen = openMenuId === acc.id;
                      return (
                        <tr
                          key={acc.id}
                          className={`transition-colors ${
                            isSelected ? "bg-[#F0F6FC]" : "hover:bg-slate-50/70"
                          }`}
                        >
                          <td className="px-3 py-3 text-center">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => toggleRow(acc.id)}
                              aria-label={`انتخاب ${acc.name}`}
                            />
                          </td>
                          <td className="px-3 py-3 text-center tabular-nums text-slate-500">
                            {toPersianDigits(rowNumber)}
                          </td>
                          <td className="relative px-3 py-3 text-center">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`عملیات ${acc.name}`}
                              className="h-7 w-7 text-slate-500 hover:text-slate-900"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId(isMenuOpen ? null : acc.id);
                              }}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>

                            {isMenuOpen && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-8 top-9 z-30 w-44 rounded-xl border border-slate-200 bg-white p-1.5 text-right shadow-lg"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailAccount(acc);
                                    setOpenMenuId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                                >
                                  <Eye className="h-3.5 w-3.5 text-slate-500" />
                                  <span>مشاهده جزئیات</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    copyValue(acc.account_number, "شماره حساب");
                                    setOpenMenuId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                                >
                                  <Copy className="h-3.5 w-3.5 text-slate-500" />
                                  <span>کپی شماره حساب</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    copyValue(
                                      acc.shaba ?? acc.iban,
                                      "شماره شبا"
                                    );
                                    setOpenMenuId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                                >
                                  <Copy className="h-3.5 w-3.5 text-slate-500" />
                                  <span>کپی شماره شبا</span>
                                </button>
                                <Separator className="my-1" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    openEditModal(acc);
                                    setOpenMenuId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                                >
                                  <Pencil className="h-3.5 w-3.5 text-slate-500" />
                                  <span>ویرایش</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteTarget(acc);
                                    setOpenMenuId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>حذف</span>
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-slate-600">
                            {formatCell(acc.code)}
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => setDetailAccount(acc)}
                              className="font-semibold text-[#1E4E8C] hover:underline"
                            >
                              {acc.name}
                            </button>
                          </td>
                          <td className="px-3 py-3 text-slate-700">
                            {formatCell(acc.bank_name)}
                          </td>
                          <td className="px-3 py-3 text-slate-700">
                            {formatCell(acc.branch ?? acc.branch_name)}
                          </td>
                          <td className="px-3 py-3">
                            <CopyableText value={acc.account_number} />
                          </td>
                          <td className="px-3 py-3">
                            <CopyableText value={acc.shaba ?? acc.iban} />
                          </td>
                          <td className="px-3 py-3">
                            <CopyableText value={acc.card_number} />
                          </td>
                          <td className="px-3 py-3 text-slate-700">
                            {formatCell(acc.owner)}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-slate-700">
                            {formatCell(acc.pos_number)}
                          </td>
                          <td className="px-3 py-3 tabular-nums font-semibold text-slate-900">
                            {acc.balance != null
                              ? acc.balance.toLocaleString("fa-IR")
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {pagedItems.map((acc) => (
                  <Card
                    key={acc.id}
                    className="flex flex-col justify-between border-slate-200 shadow-none transition-colors hover:border-slate-300"
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E4EDF8] text-[#1E4E8C]">
                            <Landmark className="h-4 w-4" />
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => setDetailAccount(acc)}
                              className="text-right font-semibold text-slate-900 hover:text-[#1E4E8C] hover:underline"
                            >
                              {acc.name}
                            </button>
                            <div className="text-xs text-slate-500">
                              {acc.bank_name || "بانک نامشخص"}
                              {(acc.branch ?? acc.branch_name)
                                ? ` • شعبه ${acc.branch ?? acc.branch_name}`
                                : ""}
                            </div>
                          </div>
                        </div>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-slate-500"
                          onClick={() => setDetailAccount(acc)}
                          title="مشاهده جزئیات"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>

                      <Separator className="my-3" />

                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">شماره حساب</span>
                          <CopyableText value={acc.account_number} />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">شماره شبا</span>
                          <CopyableText value={acc.shaba ?? acc.iban} />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1 text-slate-500">
                            <CreditCard className="h-3.5 w-3.5" />
                            <span>شماره کارت</span>
                          </span>
                          <CopyableText value={acc.card_number} />
                        </div>
                      </div>

                      <Separator className="my-3" />

                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">
                          موجودی فعلی
                        </span>
                        <span className="text-sm font-bold tabular-nums text-[#1E4E8C]">
                          {acc.balance != null
                            ? acc.balance.toLocaleString("fa-IR")
                            : "—"}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pagination Footer Bar */}
        <Card className="border-slate-200/90 shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs text-slate-600">
            <div>
              نمایش{" "}
              <span className="font-medium text-slate-800">
                {toPersianDigits(startIndex)}
              </span>{" "}
              تا{" "}
              <span className="font-medium text-slate-800">
                {toPersianDigits(endIndex)}
              </span>{" "}
              از{" "}
              <span className="font-medium text-slate-800">
                {toPersianDigits(totalCount)}
              </span>{" "}
              نتیجه
            </div>

            <div className="flex items-center gap-2">
              <span>سطر در هر صفحه</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-[#2C4B70] focus:outline-none"
              >
                <option value={10}>۱۰</option>
                <option value={20}>۲۰</option>
                <option value={50}>۵۰</option>
              </select>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Account Detail Slide-over Sheet */}
      {detailAccount && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30">
          <div
            className="flex-1"
            onClick={() => setDetailAccount(null)}
          />
          <div className="flex h-full w-full max-w-md flex-col border-r border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E4EDF8] text-[#1E4E8C]">
                  <Landmark className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {detailAccount.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {detailAccount.bank_name || "حساب بانکی"}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setDetailAccount(null)}
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-xs text-slate-500">موجودی فعلی</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-[#1E4E8C]">
                  {detailAccount.balance != null
                    ? detailAccount.balance.toLocaleString("fa-IR")
                    : "—"}
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">کد حساب</span>
                  <span className="font-medium tabular-nums text-slate-800">
                    {formatCell(detailAccount.code)}
                  </span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">شعبه</span>
                  <span className="font-medium text-slate-800">
                    {formatCell(
                      detailAccount.branch ?? detailAccount.branch_name
                    )}
                  </span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">شماره حساب</span>
                  <CopyableText value={detailAccount.account_number} />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">شماره شبا</span>
                  <CopyableText
                    value={detailAccount.shaba ?? detailAccount.iban}
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">شماره کارت</span>
                  <CopyableText value={detailAccount.card_number} />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">مالک حساب</span>
                  <span className="font-medium text-slate-800">
                    {formatCell(detailAccount.owner)}
                  </span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">شماره پوز</span>
                  <span className="font-medium tabular-nums text-slate-800">
                    {formatCell(detailAccount.pos_number)}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 px-5 py-3">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setDetailAccount(null)}
              >
                بستن
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Edit Account Modal */}
      {editAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                ویرایش حساب بانکی
              </h2>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setEditAccount(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3 p-5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">
                    عنوان حساب *
                  </label>
                  <Input
                    required
                    value={editForm.name}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, name: e.target.value }))
                    }
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">کد حساب</label>
                  <Input
                    value={editForm.code}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, code: e.target.value }))
                    }
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">بانک</label>
                  <Input
                    value={editForm.bank_name}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, bank_name: e.target.value }))
                    }
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">شعبه</label>
                  <Input
                    value={editForm.branch}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, branch: e.target.value }))
                    }
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">
                    شماره حساب
                  </label>
                  <Input
                    dir="ltr"
                    value={editForm.account_number}
                    onChange={(e) =>
                      setEditForm((f) => ({
                        ...f,
                        account_number: e.target.value,
                      }))
                    }
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">
                    شماره شبا
                  </label>
                  <Input
                    dir="ltr"
                    value={editForm.shaba}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, shaba: e.target.value }))
                    }
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">
                    شماره کارت
                  </label>
                  <Input
                    dir="ltr"
                    value={editForm.card_number}
                    onChange={(e) =>
                      setEditForm((f) => ({
                        ...f,
                        card_number: e.target.value,
                      }))
                    }
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">مالک</label>
                  <Input
                    value={editForm.owner}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, owner: e.target.value }))
                    }
                    className="h-9 text-xs"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditAccount(null)}
                >
                  انصراف
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving}
                  className="bg-[#2C4B70] hover:bg-[#233D5C]"
                >
                  {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">
              حذف حساب بانکی
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              آیا از حذف حساب{" "}
              <span className="font-semibold text-slate-900">
                «{deleteTarget.name}»
              </span>{" "}
              مطمئن هستید؟
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeleteTarget(null)}
              >
                انصراف
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={saving}
                className="bg-red-600 text-white hover:bg-red-700"
                onClick={handleConfirmDelete}
              >
                {saving ? "در حال حذف..." : "حذف حساب"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
