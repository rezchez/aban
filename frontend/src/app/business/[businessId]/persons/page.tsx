"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Layers,
  Loader2,
  MoreVertical,
  X,
  Network,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Square,
  CheckSquare,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
const PersonGroupsModal = dynamic(
  () =>
    import("@/components/persons/PersonGroupsModal").then(
      (mod) => mod.PersonGroupsModal
    ),
  { ssr: false }
);
const QuickPersonModal = dynamic(
  () =>
    import("@/components/persons/QuickPersonModal").then(
      (mod) => mod.QuickPersonModal
    ),
  { ssr: false }
);
import { personsApi } from "@/lib/api/persons";
import { apiDownloadFile, apiRequest } from "@/lib/api/client";
import { buildBusinessPath } from "@/lib/business-route";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type {
  PersonGroupRecord,
  PersonRecord,
  PersonsPagination,
} from "@/types/person";

interface ColumnDef {
  key: string;
  label: string;
  sortField?: string;
  render: (person: PersonRecord) => React.ReactNode;
}

function getPersonTypeLabel(type?: string): string {
  if (!type) return "-";
  switch (type.toLowerCase()) {
    case "customer":
      return "مشتری";
    case "supplier":
      return "تامین‌کننده";
    case "both":
      return "مشتری و تامین‌کننده";
    default:
      return type;
  }
}

function getLegalTypeLabel(type?: string): string {
  if (!type) return "حقیقی";
  switch (type.toLowerCase()) {
    case "natural":
    case "individual":
    case "real":
      return "حقیقی";
    case "legal":
    case "company":
      return "حقوقی";
    default:
      return type;
  }
}

function getGroupLabel(person: PersonRecord): string {
  if (person.group_name) return person.group_name;
  if (typeof person.group === "string" && person.group) return person.group;
  if (person.group && typeof person.group === "object") {
    return person.group.name ?? person.group.title ?? "-";
  }
  if (person.groups && person.groups.length > 0) {
    return person.groups.map((g) => g.name ?? g.title).filter(Boolean).join("، ");
  }
  return "-";
}

function getBalanceStatus(balance?: number): {
  label: string;
  className: string;
} {
  const val = Number(balance ?? 0);
  if (val > 0) {
    return {
      label: "بستانکار",
      className:
        "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    };
  }
  if (val < 0) {
    return {
      label: "بدهکار",
      className:
        "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/20",
    };
  }
  return {
    label: "بدون تراکنش",
    className: "bg-muted text-muted-foreground border-border",
  };
}

export default function BusinessPersonsPage() {
  const router = useRouter();
  const { businessId, canAddSection } = useBusiness();


  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [groups, setGroups] = useState<PersonGroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [pagination, setPagination] = useState<PersonsPagination>({
    total: 0,
    page: 1,
    per_page: 20,
    total_pages: 1,
    has_next: false,
    has_prev: false,
  });

  const [sortBy, setSortBy] = useState<string | undefined>(undefined);
  const [sortDesc, setSortDesc] = useState(false);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [openRowMenuId, setOpenRowMenuId] = useState<number | null>(null);
  const [showOverflowMenu, setShowOverflowMenu] = useState(false);
  const [showGroupsModal, setShowGroupsModal] = useState(false);
  const [compactMode, setCompactMode] = useState(false);
  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const [draftHiddenColumns, setDraftHiddenColumns] = useState<string[]>([]);
  const [savingColumns, setSavingColumns] = useState(false);
  const [topBarSticky, setTopBarSticky] = useState(true);
  const [editingPersonId, setEditingPersonId] = useState<number | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("aban_topbar_sticky");
      if (saved === "false") setTopBarSticky(false);
    } catch {
      // ignore
    }
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      if (typeof detail === "boolean") setTopBarSticky(detail);
    };
    window.addEventListener("aban-topbar-sticky-change", handler);
    return () => window.removeEventListener("aban-topbar-sticky-change", handler);
  }, []);

  useEffect(() => {
    apiRequest<Record<string, unknown>>("/api/v1/profile/ui-preferences", {
      method: "GET",
    })
      .then((prefs) => {
        const saved = prefs?.persons_hidden_columns;
        if (Array.isArray(saved)) {
          setHiddenColumns(saved.map(String));
        }
      })
      .catch(() => {});
  }, []);

  const saveColumnSettings = async (nextHidden: string[]) => {
    setSavingColumns(true);
    try {
      await apiRequest("/api/v1/profile/ui-preferences", {
        method: "PUT",
        body: JSON.stringify({ persons_hidden_columns: nextHidden }),
      });
      setHiddenColumns(nextHidden);
      setShowColumnsModal(false);
    } catch {
      setError("خطا در ذخیره تنظیمات ستون‌ها");
    } finally {
      setSavingColumns(false);
    }
  };

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    void personsApi.listPersonGroups(businessId).then(setGroups);
  }, [businessId]);

  const loadPersons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await personsApi.listPersons(businessId, {
        search: debouncedSearch,
        page,
        limit: perPage,
        groupId: selectedGroupId,
        sortBy,
        sortDesc,
      });
      setPersons(res.items);
      setPagination(res.pagination);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت لیست اشخاص");
    } finally {
      setLoading(false);
    }
  }, [businessId, debouncedSearch, page, perPage, selectedGroupId, sortBy, sortDesc]);

  const headerTableRef = useRef<HTMLTableElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);

  const handleBodyScroll = () => {
    const body = bodyScrollRef.current;
    const headerTable = headerTableRef.current;
    if (!body || !headerTable) return;
    headerTable.style.transform = `translate3d(${-body.scrollLeft}px, 0, 0)`;
  };

  useEffect(() => {
    void loadPersons();
  }, [loadPersons]);

  async function handleDelete(id: number) {
    setDeletingId(id);
    setError(null);
    setOpenRowMenuId(null);
    try {
      await personsApi.deletePerson(id);
      await loadPersons();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف شخص");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleExport(format: "excel" | "pdf", selectedOnly: boolean) {
    if (selectedOnly && selectedIds.length === 0) return;
    setShowOverflowMenu(false);
    setError(null);
    try {
      await apiDownloadFile(
        `/api/v1/persons/businesses/${businessId}/persons/export/${format}`,
        {
          method: "POST",
          body: JSON.stringify({
            take: 10000,
            skip: 0,
            sort_by: sortBy,
            sort_desc: sortDesc,
            search: debouncedSearch || undefined,
            filters:
              selectedGroupId != null ? { group_id: selectedGroupId } : undefined,
            selected_only: selectedOnly,
            selected_ids: selectedOnly ? selectedIds : undefined,
          }),
        },
        format === "excel" ? "persons.xlsx" : "persons.pdf"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت خروجی");
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setLoading(true);
    setError(null);
    setShowOverflowMenu(false);
    try {
      await personsApi.bulkDeletePersons(businessId, selectedIds);
      await loadPersons();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف گروهی اشخاص");
      setLoading(false);
    }
  }

  function handleSort(field?: string) {
    if (!field) return;
    if (sortBy === field) {
      setSortDesc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortDesc(false);
    }
    setPage(1);
  }

  const allSelected =
    persons.length > 0 && selectedIds.length === persons.length;

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(persons.map((p) => p.id));
    }
  }

  function toggleSelectRow(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const columns: ColumnDef[] = useMemo(
    () => [
      {
        key: "code",
        label: "کد شخص",
        sortField: "code",
        render: (p) => {
          const code = p.person_code ?? p.code ?? p.id;
          return (
            <span className="font-medium text-primary underline underline-offset-4 cursor-pointer">
              {String(code ?? "-")}
            </span>
          );
        },
      },
      {
        key: "nikename",
        label: "نام مستعار",
        sortField: "nikename",
        render: (p) => p.alias_name || p.nikename || p.name || "-",
      },
      {
        key: "first_name",
        label: "نام",
        sortField: "first_name",
        render: (p) => p.first_name || "-",
      },
      {
        key: "last_name",
        label: "نام خانوادگی",
        sortField: "last_name",
        render: (p) => p.last_name || "-",
      },
      {
        key: "group",
        label: "گروه",
        render: (p) => getGroupLabel(p),
      },
      {
        key: "person_type",
        label: "نوع شخص",
        sortField: "person_type",
        render: (p) => getPersonTypeLabel(p.person_type),
      },
      {
        key: "company_name",
        label: "نام شرکت",
        sortField: "company_name",
        render: (p) => p.company_name || p.company || "-",
      },
      {
        key: "prefix",
        label: "پیشوند",
        render: (p) => p.prefix || "-",
      },
      {
        key: "legal_type",
        label: "نوع حقوقی",
        render: (p) => getLegalTypeLabel(p.legal_type),
      },
      {
        key: "mobile",
        label: "موبایل",
        sortField: "mobile",
        render: (p) => (
          <span dir="ltr" className="inline-block">
            {p.mobile || "-"}
          </span>
        ),
      },
      {
        key: "mobile2",
        label: "موبایل ۲",
        render: (p) => (
          <span dir="ltr" className="inline-block">
            {p.mobile2 || "-"}
          </span>
        ),
      },
      {
        key: "mobile3",
        label: "موبایل ۳",
        render: (p) => (
          <span dir="ltr" className="inline-block">
            {p.mobile3 || "-"}
          </span>
        ),
      },
      {
        key: "email",
        label: "پست الکترونیکی",
        render: (p) => p.email || "-",
      },
      {
        key: "national_id",
        label: "شناسه ملی",
        render: (p) => p.national_id || p.national_code || "-",
      },
      {
        key: "shares_count",
        label: "تعداد سهام",
        render: (p) =>
          p.shares_count != null ? formatNumber(Number(p.shares_count)) : "-",
      },
      {
        key: "sales_commission_percent",
        label: "درصد پورسانت فروش",
        render: (p) =>
          p.sales_commission_percent != null
            ? `${formatNumber(p.sales_commission_percent)}٪`
            : "-",
      },
      {
        key: "sales_return_commission_percent",
        label: "درصد پورسانت برگشت از فروش",
        render: (p) =>
          p.sales_return_commission_percent != null
            ? `${formatNumber(p.sales_return_commission_percent)}٪`
            : "-",
      },
      {
        key: "sales_commission_amount",
        label: "مبلغ پورسانت فروش",
        render: (p) =>
          p.sales_commission_amount != null
            ? formatCurrency(p.sales_commission_amount)
            : "-",
      },
      {
        key: "sales_return_commission_amount",
        label: "مبلغ پورسانت برگشت از فروش",
        render: (p) =>
          p.sales_return_commission_amount != null
            ? formatCurrency(p.sales_return_commission_amount)
            : "-",
      },
      {
        key: "payment_id",
        label: "شناسه پرداخت",
        render: (p) => p.payment_id || "-",
      },
      {
        key: "registration_number",
        label: "شماره ثبت",
        render: (p) => p.registration_number || "-",
      },
      {
        key: "economic_code",
        label: "شناسه اقتصادی",
        render: (p) => p.economic_code || "-",
      },
      {
        key: "country",
        label: "کشور",
        render: (p) => p.country || "-",
      },
      {
        key: "province",
        label: "استان",
        render: (p) => p.province || "-",
      },
      {
        key: "city",
        label: "شهرستان",
        render: (p) => p.city || "-",
      },
      {
        key: "address",
        label: "آدرس",
        render: (p) => (
          <span className="max-w-[200px] truncate inline-block" title={p.address}>
            {p.address || "-"}
          </span>
        ),
      },
      {
        key: "postal_code",
        label: "کد پستی",
        render: (p) => p.postal_code || "-",
      },
      {
        key: "phone",
        label: "تلفن",
        render: (p) => (
          <span dir="ltr" className="inline-block">
            {p.phone || p.tel || "-"}
          </span>
        ),
      },
      {
        key: "fax",
        label: "فکس",
        render: (p) => p.fax || "-",
      },
      {
        key: "website",
        label: "وب‌سایت",
        render: (p) => p.website || "-",
      },
      {
        key: "balance",
        label: "تراز",
        sortField: "balance",
        render: (p) => {
          const val = Number(p.balance ?? 0);
          return (
            <span
              className={
                val > 0
                  ? "font-semibold text-emerald-600 dark:text-emerald-400"
                  : val < 0
                    ? "font-semibold text-rose-600 dark:text-rose-400"
                    : "text-muted-foreground"
              }
            >
              {formatCurrency(val)}
            </span>
          );
        },
      },
      {
        key: "status",
        label: "وضعیت",
        render: (p) => {
          const status = getBalanceStatus(p.balance);
          return (
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${status.className}`}
            >
              {status.label}
            </span>
          );
        },
      },
    ],
    []
  );

  const startIndex =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.per_page + 1;
  const endIndex = Math.min(
    pagination.page * pagination.per_page,
    pagination.total
  );

  const pageNumbers = useMemo(() => {
    const total = Math.max(1, pagination.total_pages);
    const current = pagination.page;
    const pages: (number | "ellipsis")[] = [];

    if (total <= 6) {
      for (let i = 1; i <= total; i++) pages.push(i);
    } else {
      pages.push(1);
      if (current > 3) pages.push("ellipsis");
      const start = Math.max(2, current - 1);
      const end = Math.min(total - 1, current + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (current < total - 2) pages.push("ellipsis");
      pages.push(total);
    }
    return pages;
  }, [pagination.page, pagination.total_pages]);

  return (
    <DashboardShell
      pageTitle="لیست اشخاص"
      onRefresh={() => void loadPersons()}
      isLoading={loading}
    >
      <div className="space-y-4">
        {/* Group Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card px-4 py-2.5 shadow-sm">
          <span className="text-xs font-medium text-muted-foreground ml-2">
            گروه اشخاص
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedGroupId(null);
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
              selectedGroupId === null
                ? "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30"
                : "border bg-background text-muted-foreground hover:bg-muted/60"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            همه
          </button>
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setSelectedGroupId(g.id);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                selectedGroupId === g.id
                  ? "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30"
                  : "border bg-background text-muted-foreground hover:bg-muted/60"
              }`}
            >
              {g.name || g.title || `گروه ${g.id}`}
            </button>
          ))}
        </div>

        {/* Alerts */}
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-400">
            {error}
          </div>
        )}

        {/* Main Card */}
        <div className="rounded-2xl border bg-card shadow-sm overflow-x-clip">
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => router.back()}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                title="بازگشت"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
              <h2 className="text-sm font-semibold text-foreground">لیست اشخاص</h2>
            </div>

            {/* Action Toolbar */}
            <div className="flex items-center gap-1.5">
              {canAddSection("people") && (
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="ثبت شخص جدید"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGroupsModal(true)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                title="گروه‌های اشخاص"
              >
                <Network className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                title="فیلتر و ستون‌ها"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                title="ورود از اکسل"
              >
                <FilePlus2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                title="خروجی"
              >
                <Download className="h-4 w-4" />
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowOverflowMenu((prev) => !prev)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="سایر عملیات"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
                {showOverflowMenu && (
                  <div className="absolute left-0 top-9 z-30 w-56 rounded-xl border bg-card p-1.5 shadow-lg">
                    <button
                      type="button"
                      onClick={() => void handleExport("excel", false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>خروجی اکسل (خروجی همه)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport("pdf", false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted"
                    >
                      <FileText className="h-4 w-4 text-rose-600 shrink-0" />
                      <span>خروجی PDF (خروجی همه)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowOverflowMenu(false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted text-right"
                    >
                      <Settings className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="flex flex-col">
                        <span>خروجی</span>
                        <span className="text-[10px] text-muted-foreground">
                          گزینه‌های بیشتر
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowOverflowMenu(false);
                        setDraftHiddenColumns(hiddenColumns);
                        setShowColumnsModal(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted"
                    >
                      <Columns3 className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span>تنظیمات ستون‌ها</span>
                    </button>
                    <div className="my-1 border-t" />
                    <button
                      type="button"
                      onClick={() => setCompactMode((prev) => !prev)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted"
                    >
                      {compactMode ? (
                        <CheckSquare className="h-4 w-4 text-primary shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                      <span>حالت فشرده</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowOverflowMenu(false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted"
                    >
                      <HelpCircle className="h-4 w-4 text-sky-600 shrink-0" />
                      <span>راهنما</span>
                    </button>
                    {selectedIds.length > 0 && (
                      <>
                        <div className="my-1 border-t" />
                        <button
                          type="button"
                          onClick={() => void handleExport("excel", true)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted"
                        >
                          <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>
                            خروجی اکسل انتخاب‌شده‌ها ({formatNumber(selectedIds.length)})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleExport("pdf", true)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted"
                        >
                          <FileText className="h-4 w-4 text-rose-600 shrink-0" />
                          <span>
                            خروجی PDF انتخاب‌شده‌ها ({formatNumber(selectedIds.length)})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleBulkDelete()}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-rose-600 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-4 w-4 shrink-0" />
                          <span>
                            حذف انتخاب‌شده‌ها ({formatNumber(selectedIds.length)})
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Search Input */}
          <div className="p-4 pb-3">
            <div className="relative w-full">
              <Search className="absolute right-3.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="جستجو"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border bg-background py-2 pr-10 pl-4 text-xs outline-none transition-colors focus:border-primary"
              />
            </div>
          </div>

          {/* Data Table */}
          <div className="border-t">
            {/* Sticky Header synced with horizontal body scroll via GPU transform */}
            <div
              className={`sticky z-10 overflow-hidden border-b bg-card/95 backdrop-blur ${
                topBarSticky ? "top-14 sm:top-16" : "top-0"
              }`}
            >
              <table
                ref={headerTableRef}
                className="w-full min-w-max sm:min-w-full table-fixed text-right text-xs will-change-transform"
              >
                <colgroup>
                  <col style={{ width: "40px", minWidth: "40px" }} />
                  <col style={{ width: "48px", minWidth: "48px" }} />
                  <col style={{ width: "64px", minWidth: "64px" }} />
                  {columns.filter((col) => !hiddenColumns.includes(col.key)).map((col) => (
                    <col key={col.key} style={{ width: "140px", minWidth: "140px" }} />
                  ))}
                </colgroup>
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="w-10 px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-3.5 w-3.5 rounded border-muted-foreground/40 accent-primary"
                        aria-label="انتخاب همه"
                      />
                    </th>
                    <th className="w-12 px-3 py-3 font-medium whitespace-nowrap">#</th>
                    <th className="w-16 px-3 py-3 font-medium whitespace-nowrap text-center">
                      عملیات
                    </th>
                    {columns.filter((col) => !hiddenColumns.includes(col.key)).map((col) => (
                      <th
                        key={col.key}
                        onClick={() => handleSort(col.sortField)}
                        className={`px-3 py-3 font-medium whitespace-nowrap ${
                          col.sortField ? "cursor-pointer select-none hover:text-foreground" : ""
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          {col.label}
                          <ArrowUpDown className="h-3 w-3 opacity-50" />
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
              </table>
            </div>

            {/* Scrollable Body */}
            <div
              ref={bodyScrollRef}
              onScroll={handleBodyScroll}
              className="overflow-x-auto overscroll-x-contain"
            >
              <table className="w-full min-w-max sm:min-w-full table-fixed text-right text-xs">
                <colgroup>
                  <col style={{ width: "40px", minWidth: "40px" }} />
                  <col style={{ width: "48px", minWidth: "48px" }} />
                  <col style={{ width: "64px", minWidth: "64px" }} />
                  {columns.filter((col) => !hiddenColumns.includes(col.key)).map((col) => (
                    <col key={col.key} style={{ width: "140px", minWidth: "140px" }} />
                  ))}
                </colgroup>
                <tbody className="divide-y">
                {loading && persons.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length + 3}
                      className="py-12 text-center text-muted-foreground"
                    >
                      <div className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        در حال دریافت لیست اشخاص...
                      </div>
                    </td>
                  </tr>
                ) : persons.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length + 3}
                      className="py-12 text-center text-muted-foreground"
                    >
                      شخصی یافت نشد.
                    </td>
                  </tr>
                ) : (
                  persons.map((person, index) => {
                    const rowNumber =
                      (pagination.page - 1) * pagination.per_page + index + 1;
                    const isSelected = selectedIds.includes(person.id);

                    return (
                      <tr
                        key={person.id}
                        className={`transition-colors hover:bg-muted/30 ${
                          isSelected ? "bg-primary/5" : ""
                        }`}
                      >
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(person.id)}
                            className="h-3.5 w-3.5 rounded border-muted-foreground/40 accent-primary"
                            aria-label={`انتخاب ${person.alias_name || person.nikename || person.id}`}
                          />
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">
                          {formatNumber(rowNumber)}
                        </td>
                        <td className="relative px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenRowMenuId((prev) =>
                                prev === person.id ? null : person.id
                              )
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="عملیات"
                          >
                            {deletingId === person.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <MoreVertical className="h-3.5 w-3.5" />
                            )}
                          </button>
                          {openRowMenuId === person.id && (
                            <div className="absolute right-8 top-8 z-20 w-40 rounded-xl border bg-card p-1 shadow-lg text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  setEditingPersonId(person.id);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-muted"
                              >
                                ویرایش
                              </button>
                              <Link
                                href={buildBusinessPath(
                                  businessId,
                                  `reports/kardex?person_ids=${person.id}`
                                )}
                                onClick={() => setOpenRowMenuId(null)}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-muted"
                              >
                                کاردکس و گردش حساب
                              </Link>
                              <div className="my-1 border-t" />
                              <button
                                type="button"
                                onClick={() => void handleDelete(person.id)}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                حذف
                              </button>
                            </div>
                          )}
                        </td>
                        {columns.filter((col) => !hiddenColumns.includes(col.key)).map((col) => (
                          <td
                            key={col.key}
                            className={`px-3 whitespace-nowrap text-foreground ${
                              compactMode ? "py-1.5" : "py-2.5"
                            }`}
                          >
                            {col.render(person)}
                          </td>
                        ))}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
            <div>
              نمایش {formatNumber(startIndex)} تا {formatNumber(endIndex)} از{" "}
              {formatNumber(pagination.total)} نتیجه
            </div>

            <div className="flex items-center gap-2">
              <span>سطر در هر صفحه</span>
              <select
                value={perPage}
                onChange={(e) => {
                  setPerPage(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border bg-background px-2 py-1 text-xs text-foreground outline-none focus:border-primary"
              >
                {[10, 20, 25, 50, 75, 100, 500, 1000].map((size) => (
                  <option key={size} value={size}>
                    {formatNumber(size)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {pagination.page > 1 && (
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border bg-background hover:bg-muted"
                  title="صفحه اول"
                >
                  <ChevronsRight className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                disabled={!pagination.has_prev && pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border bg-background hover:bg-muted disabled:opacity-40"
                title="صفحه قبل"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>

              {pageNumbers.map((num, idx) =>
                num === "ellipsis" ? (
                  <span key={`e-${idx}`} className="px-1.5">
                    ...
                  </span>
                ) : (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={`inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors ${
                      num === pagination.page
                        ? "bg-primary text-primary-foreground"
                        : "border bg-background hover:bg-muted text-foreground"
                    }`}
                  >
                    {formatNumber(num)}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={!pagination.has_next && pagination.page >= pagination.total_pages}
                onClick={() =>
                  setPage((p) => Math.min(pagination.total_pages, p + 1))
                }
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border bg-background hover:bg-muted disabled:opacity-40"
                title="صفحه بعد"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.total_pages}
                onClick={() => setPage(pagination.total_pages)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border bg-background hover:bg-muted disabled:opacity-40"
                title="صفحه آخر"
              >
                <ChevronsLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <PersonGroupsModal
        open={showGroupsModal}
        businessId={businessId}
        groups={groups}
        onClose={() => setShowGroupsModal(false)}
        onUpdated={async () => {
          const updated = await personsApi.listPersonGroups(businessId);
          setGroups(updated);
          if (
            selectedGroupId != null &&
            !updated.some((g) => g.id === selectedGroupId)
          ) {
            setSelectedGroupId(null);
          }
        }}
      />

      {showColumnsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => !savingColumns && setShowColumnsModal(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-2xl border border-border bg-card shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-foreground">
                تنظیمات ستون‌های جدول اشخاص
              </h3>
              <button
                type="button"
                onClick={() => !savingColumns && setShowColumnsModal(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {columns.map((col) => {
                  const visible = !draftHiddenColumns.includes(col.key);
                  const hasData = persons.some((p) => {
                    const rec = p as unknown as Record<string, unknown>;
                    let val = rec[col.key];
                    if (col.key === "nikename" || col.key === "alias_name" || col.key === "display_name") {
                      val = rec.alias_name ?? rec.nikename ?? rec.name ?? val;
                    } else if (col.key === "code") {
                      val = rec.person_code ?? rec.code ?? rec.id;
                    } else if (col.key === "phone" || col.key === "tel") {
                      val = rec.phone ?? rec.tel;
                    } else if (col.key === "national_id" || col.key === "national_code") {
                      val = rec.national_id ?? rec.national_code;
                    }
                    if (val == null || val === "" || val === "-") return false;
                    if (typeof val === "number") return val !== 0;
                    if (Array.isArray(val)) return val.length > 0;
                    return true;
                  });
                  return (
                    <label
                      key={col.key}
                      className={`flex cursor-pointer flex-col justify-between gap-1.5 rounded-xl border p-2.5 text-xs transition-colors ${
                        visible
                          ? "border-primary/40 bg-primary/5 text-foreground"
                          : "border-border/60 bg-background/60 text-muted-foreground hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-medium leading-tight">{col.label}</span>
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={() => {
                            setDraftHiddenColumns((prev) =>
                              prev.includes(col.key)
                                ? prev.filter((k) => k !== col.key)
                                : [...prev, col.key]
                            );
                          }}
                          className="mt-0.5 shrink-0"
                        />
                      </div>
                      {hasData && (
                        <span className="w-fit rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600">
                          دارای دیتا
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-border/60 px-5 py-3">
              <button
                type="button"
                onClick={() => setDraftHiddenColumns([])}
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                بازنشانی پیش‌فرض
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowColumnsModal(false)}
                  disabled={savingColumns}
                  className="rounded-xl border border-border px-3.5 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() => void saveColumnSettings(draftHiddenColumns)}
                  disabled={savingColumns}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {savingColumns && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  ذخیره
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <QuickPersonModal
        businessId={businessId}
        open={showCreateModal || editingPersonId !== null}
        personId={editingPersonId}
        onClose={() => {
          setShowCreateModal(false);
          setEditingPersonId(null);
        }}
        onCreated={() => {
          void loadPersons();
        }}
      />
    </DashboardShell>
  );
}
