"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { apiDownloadFile } from "@/lib/api/client";
import { useRequiredBusinessId } from "@/lib/business-route";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import {
  treasuryApi,
  type BusinessCurrency,
  type TreasuryAccount,
} from "@/lib/api/treasury";
import { accountingApi, type AccountNode } from "@/lib/api/accounting";
import { personsApi } from "@/lib/api/persons";
import type { PersonRecord } from "@/types/person";
import {
  expenseIncomeApi,
  getCounterpartyDisplayName,
  getTransactionTypeLabel,
  isPettyCashReportDoc,
  type ExpenseIncomeDocument,
  type ExpenseIncomeDocumentType,
  type ExpenseIncomePayload,
  type ExpenseIncomeTransactionType,
} from "@/lib/api/expense-income";

type TabMode = "all" | "expense" | "income" | "petty_cash";

function formatAmount(val: number | null | undefined): string {
  if (val == null || Number.isNaN(val)) return "۰";
  return Number(val).toLocaleString("fa-IR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatDateFa(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("fa-IR");
  } catch {
    return iso;
  }
}

function toInputDate(iso?: string | null): string {
  if (iso) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
}

interface ItemLineForm {
  key: string;
  account_id: string;
  amount: string;
  description: string;
}

interface CounterpartyLineForm {
  key: string;
  transaction_type: ExpenseIncomeTransactionType;
  target_id: string;
  amount: string;
  transaction_date: string;
  description: string;
}

function newKey(): string {
  return Math.random().toString(36).slice(2, 10);
}

export default function ExpenseIncomePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const businessId = useRequiredBusinessId();

  const openAddParam = searchParams.get("openAdd");
  const didHandleOpenAddRef = useRef(false);

  const [tab, setTab] = useState<TabMode>(
    openAddParam === "petty_cash" ? "petty_cash" : "all"
  );

  // List state
  const [items, setItems] = useState<ExpenseIncomeDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Lookup data
  const [currencies, setCurrencies] = useState<BusinessCurrency[]>([]);
  const [accounts, setAccounts] = useState<AccountNode[]>([]);
  const [pettyCashList, setPettyCashList] = useState<TreasuryAccount[]>([]);
  const [bankAccounts, setBankAccounts] = useState<TreasuryAccount[]>([]);
  const [cashRegisters, setCashRegisters] = useState<TreasuryAccount[]>([]);
  const [persons, setPersons] = useState<PersonRecord[]>([]);

  // Form modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<ExpenseIncomeDocument | null>(null);
  const [formDocType, setFormDocType] = useState<ExpenseIncomeDocumentType>("expense");
  const [formIsPettyCashReport, setFormIsPettyCashReport] = useState(false);
  const [formDate, setFormDate] = useState(toInputDate());
  const [formCurrencyId, setFormCurrencyId] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [itemLines, setItemLines] = useState<ItemLineForm[]>([]);
  const [counterpartyLines, setCounterpartyLines] = useState<CounterpartyLineForm[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Details modal
  const [detailsDoc, setDetailsDoc] = useState<ExpenseIncomeDocument | null>(null);

  // Delete modals
  const [deleteTarget, setDeleteTarget] = useState<ExpenseIncomeDocument | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useBodyScrollLock(formOpen || detailsDoc !== null || deleteTarget !== null || bulkDeleteOpen);

  const showSuccess = useCallback((msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => {
      setSuccessMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const loadLookups = useCallback(async () => {
    if (businessId == null) return;
    const [curRes, accRes, pcRes, bankRes, cashRes, personRes] = await Promise.allSettled([
      treasuryApi.listBusinessCurrencies(businessId),
      accountingApi.listAccounts(businessId),
      treasuryApi.listPettyCash(businessId),
      treasuryApi.listBankAccounts(businessId, { page: 1, page_size: 100 }),
      "listCashRegisters" in treasuryApi &&
      typeof (treasuryApi as { listCashRegisters?: (id: number) => Promise<TreasuryAccount[]> }).listCashRegisters === "function"
        ? (treasuryApi as { listCashRegisters: (id: number) => Promise<TreasuryAccount[]> }).listCashRegisters(businessId)
        : Promise.resolve([] as TreasuryAccount[]),
      personsApi.listPersons(businessId, { page: 1, limit: 100 }),
    ]);

    if (curRes.status === "fulfilled") {
      setCurrencies(curRes.value);
      if (curRes.value.length > 0) {
        setFormCurrencyId((prev) => prev || String(curRes.value[0].id));
      }
    }
    if (accRes.status === "fulfilled") setAccounts(accRes.value);
    if (pcRes.status === "fulfilled") setPettyCashList(pcRes.value);
    if (bankRes.status === "fulfilled") setBankAccounts(bankRes.value);
    if (cashRes.status === "fulfilled") setCashRegisters(cashRes.value);
    if (personRes.status === "fulfilled") {
      setPersons(personRes.value.items ?? []);
    }
  }, [businessId]);

  const loadList = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const apiDocType: ExpenseIncomeDocumentType | null =
        tab === "expense" || tab === "petty_cash"
          ? "expense"
          : tab === "income"
          ? "income"
          : null;

      const res = await expenseIncomeApi.list(businessId, {
        page,
        pageSize,
        documentType: apiDocType,
        search: searchQuery || null,
        fromDate: fromDate || null,
        toDate: toDate || null,
      });

      const filtered =
        tab === "petty_cash" ? res.items.filter(isPettyCashReportDoc) : res.items;

      setItems(filtered);
      setTotal(tab === "petty_cash" ? filtered.length : res.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت لیست اسناد هزینه و درآمد");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [businessId, tab, page, pageSize, searchQuery, fromDate, toDate]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const openCreateModal = useCallback(
    (mode: "expense" | "income" | "petty_cash") => {
      const isPC = mode === "petty_cash";
      const docType: ExpenseIncomeDocumentType = mode === "income" ? "income" : "expense";
      const today = toInputDate();

      setEditingDoc(null);
      setFormDocType(docType);
      setFormIsPettyCashReport(isPC);
      setFormDate(today);
      setFormCurrencyId(currencies[0]?.id ? String(currencies[0].id) : "");
      setFormDescription(isPC ? "روکش تنخواه" : "");
      setFormError(null);

      setItemLines([
        {
          key: newKey(),
          account_id: "",
          amount: "",
          description: "",
        },
      ]);

      setCounterpartyLines([
        {
          key: newKey(),
          transaction_type: isPC ? "petty_cash" : "bank",
          target_id: isPC && pettyCashList[0]?.id ? String(pettyCashList[0].id) : "",
          amount: "",
          transaction_date: today,
          description: "",
        },
      ]);

      setFormOpen(true);
    },
    [currencies, pettyCashList]
  );

  // Auto-open petty cash modal when ?openAdd=petty_cash is passed
  useEffect(() => {
    if (openAddParam === "petty_cash" && !didHandleOpenAddRef.current) {
      didHandleOpenAddRef.current = true;
      setTab("petty_cash");
      openCreateModal("petty_cash");
    }
  }, [openAddParam, openCreateModal]);

  const openEditModal = (doc: ExpenseIncomeDocument) => {
    const isPC = isPettyCashReportDoc(doc);
    setEditingDoc(doc);
    setFormDocType(doc.document_type);
    setFormIsPettyCashReport(isPC);
    setFormDate(toInputDate(doc.document_date));
    setFormCurrencyId(String(doc.currency_id));
    setFormDescription(doc.description ?? "");
    setFormError(null);

    setItemLines(
      (doc.item_lines ?? []).length > 0
        ? doc.item_lines.map((l) => ({
            key: newKey(),
            account_id: String(l.account_id),
            amount: String(l.amount ?? ""),
            description: l.description ?? "",
          }))
        : [{ key: newKey(), account_id: "", amount: "", description: "" }]
    );

    setCounterpartyLines(
      (doc.counterparty_lines ?? []).length > 0
        ? doc.counterparty_lines.map((l) => {
            let targetId = "";
            if (l.transaction_type === "petty_cash") targetId = String(l.petty_cash_id ?? "");
            else if (l.transaction_type === "bank") targetId = String(l.bank_account_id ?? l.bank_id ?? "");
            else if (l.transaction_type === "cash_register") targetId = String(l.cash_register_id ?? "");
            else if (l.transaction_type === "person") targetId = String(l.person_id ?? "");
            else if (l.transaction_type === "account") targetId = String(l.account_id ?? "");
            return {
              key: newKey(),
              transaction_type: l.transaction_type,
              target_id: targetId === "null" || targetId === "undefined" ? "" : targetId,
              amount: String(l.amount ?? ""),
              transaction_date: toInputDate(l.transaction_date),
              description: l.description ?? "",
            };
          })
        : [
            {
              key: newKey(),
              transaction_type: isPC ? "petty_cash" : "bank",
              target_id: "",
              amount: "",
              transaction_date: toInputDate(doc.document_date),
              description: "",
            },
          ]
    );

    setFormOpen(true);
  };

  // Totals in form
  const totalItemsAmount = useMemo(
    () =>
      itemLines.reduce((sum, l) => {
        const n = Number(l.amount.replace(/,/g, ""));
        return sum + (Number.isFinite(n) && n > 0 ? n : 0);
      }, 0),
    [itemLines]
  );

  const totalCounterpartyAmount = useMemo(
    () =>
      counterpartyLines.reduce((sum, l) => {
        const n = Number(l.amount.replace(/,/g, ""));
        return sum + (Number.isFinite(n) && n > 0 ? n : 0);
      }, 0),
    [counterpartyLines]
  );

  const balanceDiff = totalItemsAmount - totalCounterpartyAmount;

  // KPIs from current items
  const kpis = useMemo(() => {
    let expenseSum = 0;
    let incomeSum = 0;
    let pettyCashSum = 0;
    for (const doc of items) {
      if (doc.document_type === "income") {
        incomeSum += Number(doc.total_amount || 0);
      } else {
        expenseSum += Number(doc.total_amount || 0);
        if (isPettyCashReportDoc(doc)) {
          pettyCashSum += Number(doc.total_amount || 0);
        }
      }
    }
    return { expenseSum, incomeSum, pettyCashSum };
  }, [items]);

  const handleSave = async () => {
    if (businessId == null) return;
    setFormError(null);

    const parsedCurrencyId = Number(formCurrencyId);
    if (!parsedCurrencyId) {
      setFormError("لطفاً ارز سند را انتخاب کنید.");
      return;
    }

    const validItems = itemLines.filter(
      (l) => Number(l.account_id) > 0 && Number(l.amount.replace(/,/g, "")) > 0
    );
    if (validItems.length === 0) {
      setFormError("حداقل یک ردیف هزینه/درآمد با حساب و مبلغ معتبر وارد کنید.");
      return;
    }

    const validCounterparties = counterpartyLines.filter(
      (l) => Number(l.amount.replace(/,/g, "")) > 0
    );
    if (validCounterparties.length === 0) {
      setFormError("حداقل یک طرف‌حساب / تنخواه با مبلغ معتبر وارد کنید.");
      return;
    }

    if (Math.abs(balanceDiff) > 0.01) {
      setFormError(
        `جمع آیتم‌ها (${formatAmount(totalItemsAmount)}) با جمع طرف‌حساب‌ها (${formatAmount(
          totalCounterpartyAmount
        )}) برابر نیست.`
      );
      return;
    }

    const payload: ExpenseIncomePayload = {
      document_type: formDocType,
      document_date: new Date(formDate).toISOString(),
      currency_id: parsedCurrencyId,
      description: formDescription.trim() || undefined,
      extra_info: formIsPettyCashReport ? { is_petty_cash_report: true } : undefined,
      item_lines: validItems.map((l) => ({
        account_id: Number(l.account_id),
        amount: Number(l.amount.replace(/,/g, "")),
        description: l.description.trim() || undefined,
      })),
      counterparty_lines: validCounterparties.map((l) => {
        const amt = Number(l.amount.replace(/,/g, ""));
        const tid = Number(l.target_id);
        const base: ExpenseIncomePayload["counterparty_lines"][number] = {
          transaction_type: l.transaction_type,
          amount: amt,
          transaction_date: new Date(l.transaction_date || formDate).toISOString(),
          description: l.description.trim() || undefined,
        };
        if (l.transaction_type === "petty_cash" && tid > 0) {
          base.petty_cash_id = tid;
          base.petty_cash_name = pettyCashList.find((p) => p.id === tid)?.name;
        } else if (l.transaction_type === "bank" && tid > 0) {
          base.bank_account_id = tid;
          base.bank_id = tid;
          const bName = bankAccounts.find((b) => b.id === tid)?.name;
          base.bank_account_name = bName;
          base.bank_name = bName;
        } else if (l.transaction_type === "cash_register" && tid > 0) {
          base.cash_register_id = tid;
          base.cash_register_name = cashRegisters.find((c) => c.id === tid)?.name;
        } else if (l.transaction_type === "person" && tid > 0) {
          base.person_id = tid;
          const p = persons.find((x) => x.id === tid);
          base.person_name = p?.name;
        } else if (l.transaction_type === "account" && tid > 0) {
          base.account_id = tid;
          base.account_name = accounts.find((a) => a.id === tid)?.name;
        }
        return base;
      }),
    };

    setSaving(true);
    try {
      if (editingDoc) {
        await expenseIncomeApi.update(editingDoc.id, {
          document_date: payload.document_date,
          currency_id: payload.currency_id,
          description: payload.description,
          extra_info: payload.extra_info,
          item_lines: payload.item_lines,
          counterparty_lines: payload.counterparty_lines,
        });
        showSuccess("سند با موفقیت ویرایش شد.");
      } else {
        await expenseIncomeApi.create(businessId, payload);
        showSuccess(
          formIsPettyCashReport
            ? "روکش تنخواه با موفقیت ثبت شد."
            : formDocType === "income"
            ? "سند درآمد با موفقیت ثبت شد."
            : "سند هزینه با موفقیت ثبت شد."
        );
      }
      setFormOpen(false);
      await loadList();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره سند.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await expenseIncomeApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      showSuccess("سند با موفقیت حذف شد.");
      await loadList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف سند.");
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setDeleting(true);
    try {
      await expenseIncomeApi.bulkDelete(selectedIds);
      setBulkDeleteOpen(false);
      setSelectedIds([]);
      showSuccess("اسناد انتخاب‌شده با موفقیت حذف شدند.");
      await loadList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف گروهی اسناد.");
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async (kind: "excel" | "pdf") => {
    if (businessId == null) return;
    try {
      const params = new URLSearchParams();
      if (tab === "expense" || tab === "petty_cash") params.set("document_type", "expense");
      else if (tab === "income") params.set("document_type", "income");
      if (fromDate) params.set("from_date", fromDate);
      if (toDate) params.set("to_date", toDate);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const path = `/api/v1/businesses/${businessId}/expense-income/export/${kind}${qs}`;
      await apiDownloadFile(
        path,
        {},
        `expense-income-${businessId}.${kind === "excel" ? "xlsx" : "pdf"}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : `خطا در خروجی ${kind === "excel" ? "اکسل" : "PDF"}`);
    }
  };

  const allSelected = items.length > 0 && items.every((i) => selectedIds.includes(i.id));
  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i.id));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <DashboardShell title="هزینه‌ها و درآمدها / روکش تنخواه">
      <div className="space-y-4">
        {/* Notifications */}
        {successMsg && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {successMsg}
            </span>
            <button type="button" onClick={() => setSuccessMsg(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </span>
            <button type="button" onClick={() => setError(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Header actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                { id: "all", label: "همه" },
                { id: "expense", label: "هزینه‌ها" },
                { id: "income", label: "درآمدها" },
                { id: "petty_cash", label: "روکش تنخواه" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setPage(1);
                  setSelectedIds([]);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === t.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateModal("income")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <TrendingUp className="h-4 w-4 text-slate-500" />
              ثبت درآمد
            </button>
            <button
              type="button"
              onClick={() => openCreateModal("expense")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <TrendingDown className="h-4 w-4 text-slate-500" />
              ثبت هزینه
            </button>
            <button
              type="button"
              onClick={() => openCreateModal("petty_cash")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-700"
            >
              <Coins className="h-4 w-4" />
              ثبت روکش تنخواه
            </button>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs text-slate-500">تعداد اسناد</div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
              {total.toLocaleString("fa-IR")}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs text-slate-500">جمع هزینه‌ها (صفحه فعلی)</div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
              {formatAmount(kpis.expenseSum)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs text-slate-500">جمع درآمدها (صفحه فعلی)</div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-emerald-700">
              {formatAmount(kpis.incomeSum)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs text-slate-500">جمع روکش تنخواه (صفحه فعلی)</div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-slate-900">
              {formatAmount(kpis.pettyCashSum)}
            </div>
          </div>
        </div>

        {/* Filter & Export Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearchQuery(searchInput.trim());
              setPage(1);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="جستجو"
                className="w-56 rounded-lg border border-slate-200 py-1.5 pe-3 ps-8 text-xs text-slate-700 outline-none transition-colors focus:border-indigo-500"
              />
            </div>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500"
              title="از تاریخ"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500"
              title="تا تاریخ"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
            >
              جستجو
            </button>
            {(searchQuery || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSearchQuery("");
                  setFromDate("");
                  setToDate("");
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
              >
                پاک کردن
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setBulkDeleteOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                حذف انتخاب‌شده ({selectedIds.length.toLocaleString("fa-IR")})
              </button>
            )}
            <button
              type="button"
              onClick={() => handleExport("excel")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              اکسل
            </button>
            <button
              type="button"
              onClick={() => handleExport("pdf")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5 text-rose-600" />
              PDF
            </button>
            <button
              type="button"
              onClick={loadList}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              بروزرسانی
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="min-w-full divide-y divide-slate-200 text-start text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300"
                    />
                  </th>
                  <th className="px-3 py-3 font-medium">کد سند</th>
                  <th className="px-3 py-3 font-medium">نوع</th>
                  <th className="px-3 py-3 font-medium">تاریخ</th>
                  <th className="px-3 py-3 font-medium">طرف حساب / تنخواه</th>
                  <th className="px-3 py-3 font-medium">شرح</th>
                  <th className="px-3 py-3 text-end font-medium">مبلغ کل</th>
                  <th className="px-3 py-3 text-center font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                      در حال بارگذاری...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center">
                      <Receipt className="mx-auto mb-2 h-9 w-9 text-slate-300" />
                      <p className="text-sm font-semibold text-slate-700">
                        {tab === "petty_cash"
                          ? "هیچ روکش تنخواهی ثبت نشده است"
                          : tab === "income"
                          ? "هیچ سند درآمدی ثبت نشده است"
                          : tab === "expense"
                          ? "هیچ سند هزینه‌ای ثبت نشده است"
                          : "هیچ سندی ثبت نشده است"}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          openCreateModal(tab === "income" ? "income" : tab === "petty_cash" ? "petty_cash" : "expense")
                        }
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <Plus className="h-4 w-4" />
                        {tab === "petty_cash"
                          ? "ثبت اولین روکش تنخواه"
                          : tab === "income"
                          ? "ثبت اولین درآمد"
                          : "ثبت اولین هزینه"}
                      </button>
                    </td>
                  </tr>
                ) : (
                  items.map((doc) => {
                    const isPC = isPettyCashReportDoc(doc);
                    const checked = selectedIds.includes(doc.id);
                    const cpNames = (doc.counterparty_lines ?? [])
                      .map(getCounterpartyDisplayName)
                      .join("، ");
                    return (
                      <tr key={doc.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                checked ? prev.filter((id) => id !== doc.id) : [...prev, doc.id]
                              )
                            }
                            className="rounded border-slate-300"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-700">
                          {doc.code || `#${doc.id}`}
                        </td>
                        <td className="px-3 py-2.5">
                          {isPC ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                              <Coins className="h-3 w-3" />
                              روکش تنخواه
                            </span>
                          ) : doc.document_type === "income" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              درآمد
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                              هزینه
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{formatDateFa(doc.document_date)}</td>
                        <td className="max-w-[180px] truncate px-3 py-2.5 text-slate-600" title={cpNames}>
                          {cpNames || "—"}
                        </td>
                        <td
                          className="max-w-[220px] truncate px-3 py-2.5 text-slate-600"
                          title={doc.description ?? ""}
                        >
                          {doc.description || "—"}
                        </td>
                        <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-slate-800">
                          {formatAmount(doc.total_amount)}
                          {doc.currency_code ? (
                            <span className="ms-1 text-[11px] font-normal text-slate-400">
                              <bdi>{doc.currency_code}</bdi>
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDetailsDoc(doc)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                              title="مشاهده جزئیات"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(doc)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                              title="ویرایش"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(doc)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              title="حذف"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>تعداد در صفحه:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
              >
                {[10, 20, 25, 50, 75, 100, 500, 1000].map((s) => (
                  <option key={s} value={s}>
                    {s.toLocaleString("fa-IR")}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {page > 1 && (
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs hover:bg-slate-50"
                >
                  اولین صفحه
                </button>
              )}
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-200 bg-white p-1 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span>
                صفحه {page.toLocaleString("fa-IR")} از {totalPages.toLocaleString("fa-IR")}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded border border-slate-200 bg-white p-1 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage(totalPages)}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-xs hover:bg-slate-50 disabled:opacity-40"
              >
                آخرین صفحه
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                {formIsPettyCashReport ? (
                  <Coins className="h-5 w-5 text-amber-600" />
                ) : formDocType === "income" ? (
                  <TrendingUp className="h-5 w-5 text-emerald-600" />
                ) : (
                  <TrendingDown className="h-5 w-5 text-rose-600" />
                )}
                <h3 className="text-sm font-bold text-slate-800">
                  {editingDoc ? "ویرایش " : "ثبت "}
                  {formIsPettyCashReport
                    ? "روکش تنخواه"
                    : formDocType === "income"
                    ? "سند درآمد"
                    : "سند هزینه"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  if (openAddParam === "petty_cash" && businessId != null) {
                    router.replace(`/business/${businessId}/expense-income`);
                  }
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-5">
              {formError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {formError}
                </div>
              )}

              {/* Header fields */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">تاریخ سند</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">ارز</label>
                  <select
                    value={formCurrencyId}
                    onChange={(e) => setFormCurrencyId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    <option value="">انتخاب ارز...</option>
                    {currencies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">شرح سند</label>
                  <input
                    type="text"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="مثلاً: روکش تنخواه آذر ماه"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Item lines */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-700">
                    {formDocType === "income" ? "ردیف‌های درآمد" : "ردیف‌های هزینه"}
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setItemLines((prev) => [
                        ...prev,
                        { key: newKey(), account_id: "", amount: "", description: "" },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-600 shadow-xs ring-1 ring-slate-200 hover:bg-indigo-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    افزودن ردیف
                  </button>
                </div>

                {itemLines.map((line) => (
                  <div key={line.key} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <select
                        value={line.account_id}
                        onChange={(e) =>
                          setItemLines((prev) =>
                            prev.map((x) => (x.key === line.key ? { ...x, account_id: e.target.value } : x))
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                      >
                        <option value="">انتخاب حساب...</option>
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.code} - {acc.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={line.amount}
                        onChange={(e) =>
                          setItemLines((prev) =>
                            prev.map((x) => (x.key === line.key ? { ...x, amount: e.target.value } : x))
                          )
                        }
                        placeholder="مبلغ"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div className="flex gap-1.5 sm:col-span-4">
                      <input
                        type="text"
                        value={line.description}
                        onChange={(e) =>
                          setItemLines((prev) =>
                            prev.map((x) => (x.key === line.key ? { ...x, description: e.target.value } : x))
                          )
                        }
                        placeholder="شرح ردیف (اختیاری)"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                      />
                      {itemLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItemLines((prev) => prev.filter((x) => x.key !== line.key))}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Counterparty lines */}
              <div className="space-y-2 rounded-xl border border-amber-200/70 bg-amber-50/40 p-3.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-700">
                    {formIsPettyCashReport ? "تنخواه‌گردان / محل پرداخت" : "طرف‌حساب‌ها / محل پرداخت یا دریافت"}
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setCounterpartyLines((prev) => [
                        ...prev,
                        {
                          key: newKey(),
                          transaction_type: formIsPettyCashReport ? "petty_cash" : "bank",
                          target_id: "",
                          amount: "",
                          transaction_date: formDate,
                          description: "",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-700 shadow-xs ring-1 ring-amber-200 hover:bg-amber-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    افزودن ردیف
                  </button>
                </div>

                {counterpartyLines.map((line) => (
                  <div key={line.key} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <select
                        value={line.transaction_type}
                        onChange={(e) =>
                          setCounterpartyLines((prev) =>
                            prev.map((x) =>
                              x.key === line.key
                                ? {
                                    ...x,
                                    transaction_type: e.target.value as ExpenseIncomeTransactionType,
                                    target_id: "",
                                  }
                                : x
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                      >
                        <option value="petty_cash">تنخواه‌گردان</option>
                        <option value="bank">بانک</option>
                        <option value="cash_register">صندوق</option>
                        <option value="person">شخص</option>
                        <option value="account">حساب</option>
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <select
                        value={line.target_id}
                        onChange={(e) =>
                          setCounterpartyLines((prev) =>
                            prev.map((x) => (x.key === line.key ? { ...x, target_id: e.target.value } : x))
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                      >
                        <option value="">انتخاب {getTransactionTypeLabel(line.transaction_type)}...</option>
                        {line.transaction_type === "petty_cash" &&
                          pettyCashList.map((pc) => (
                            <option key={pc.id} value={pc.id}>
                              {pc.name}
                            </option>
                          ))}
                        {line.transaction_type === "bank" &&
                          bankAccounts.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        {line.transaction_type === "cash_register" &&
                          cashRegisters.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        {line.transaction_type === "person" &&
                          persons.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        {line.transaction_type === "account" &&
                          accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.code} - {a.name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="flex gap-1.5 sm:col-span-5">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={line.amount}
                        onChange={(e) =>
                          setCounterpartyLines((prev) =>
                            prev.map((x) => (x.key === line.key ? { ...x, amount: e.target.value } : x))
                          )
                        }
                        placeholder="مبلغ"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (totalItemsAmount > 0) {
                            setCounterpartyLines((prev) =>
                              prev.map((x) =>
                                x.key === line.key ? { ...x, amount: String(totalItemsAmount) } : x
                              )
                            );
                          }
                        }}
                        title="تراز با جمع آیتم‌ها"
                        className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50"
                      >
                        تراز
                      </button>
                      {counterpartyLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCounterpartyLines((prev) => prev.filter((x) => x.key !== line.key))
                          }
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Balance summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div>
                  <span className="text-slate-500">جمع آیتم‌ها: </span>
                  <span className="font-bold text-slate-800">{formatAmount(totalItemsAmount)}</span>
                </div>
                <div>
                  <span className="text-slate-500">جمع طرف‌حساب‌ها: </span>
                  <span className="font-bold text-slate-800">{formatAmount(totalCounterpartyAmount)}</span>
                </div>
                <div>
                  <span className="text-slate-500">اختلاف: </span>
                  <span
                    className={`font-bold ${
                      Math.abs(balanceDiff) < 0.01 ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {formatAmount(Math.abs(balanceDiff))}
                    {Math.abs(balanceDiff) < 0.01 ? " (تراز)" : ""}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  if (openAddParam === "petty_cash" && businessId != null) {
                    router.replace(`/business/${businessId}/expense-income`);
                  }
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? "در حال ذخیره..." : editingDoc ? "ذخیره تغییرات" : "ثبت سند"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailsDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-800">
                جزئیات سند {detailsDoc.code || `#${detailsDoc.id}`}
              </h3>
              <button
                type="button"
                onClick={() => setDetailsDoc(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                <div>
                  <span className="text-slate-500">نوع: </span>
                  <span className="font-semibold text-slate-800">
                    {isPettyCashReportDoc(detailsDoc)
                      ? "روکش تنخواه"
                      : detailsDoc.document_type === "income"
                      ? "درآمد"
                      : "هزینه"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">تاریخ: </span>
                  <span className="font-semibold text-slate-800">
                    {formatDateFa(detailsDoc.document_date)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">مبلغ کل: </span>
                  <span className="font-bold text-indigo-700">
                    {formatAmount(detailsDoc.total_amount)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">شرح: </span>
                  <span className="font-medium text-slate-800">{detailsDoc.description || "—"}</span>
                </div>
              </div>

              <div>
                <h4 className="mb-2 font-bold text-slate-700">ردیف‌های هزینه / درآمد</h4>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {(detailsDoc.item_lines ?? []).map((l, idx) => (
                    <div key={idx} className="flex items-center justify-between px-3 py-2">
                      <span>{l.account_name || `حساب #${l.account_id}`}</span>
                      <span className="font-semibold">{formatAmount(l.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 font-bold text-slate-700">طرف‌حساب‌ها / تنخواه‌گردان</h4>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {(detailsDoc.counterparty_lines ?? []).map((l, idx) => (
                    <div key={idx} className="flex items-center justify-between px-3 py-2">
                      <span>
                        {getTransactionTypeLabel(l.transaction_type)} — {getCounterpartyDisplayName(l)}
                      </span>
                      <span className="font-semibold">{formatAmount(l.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  const target = detailsDoc;
                  setDetailsDoc(null);
                  openEditModal(target);
                }}
                className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                ویرایش
              </button>
              <button
                type="button"
                onClick={() => setDetailsDoc(null)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-800">حذف سند</h3>
            <p className="mt-2 text-xs text-slate-600">
              آیا از حذف سند «{deleteTarget.code || `#${deleteTarget.id}`}» مطمئن هستید؟
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? "در حال حذف..." : "حذف"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirm Modal */}
      {bulkDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-800">حذف گروهی</h3>
            <p className="mt-2 text-xs text-slate-600">
              آیا از حذف {selectedIds.length.toLocaleString("fa-IR")} سند انتخاب‌شده مطمئن هستید؟
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkDeleteOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleBulkDelete}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? "در حال حذف..." : "حذف همه"}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
