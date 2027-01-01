"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useSyncedTableScroll } from "@/lib/use-synced-table-scroll";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns3,
  Eye,
  FileText,
  Filter,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { JalaliDatePicker } from "@/components/common/JalaliDatePicker";
import { AccountTreePicker } from "@/components/common/AccountTreePicker";
const DocumentOrganizationModal = dynamic(
  () =>
    import("@/components/documents/DocumentOrganizationModal").then(
      (mod) => mod.DocumentOrganizationModal
    ),
  { ssr: false }
);

const DocumentDetailModal = dynamic(
  () =>
    import("./documents/DocumentDetailModal").then(
      (mod) => mod.DocumentDetailModal
    ),
  { ssr: false }
);

const DocumentDeleteModals = dynamic(
  () =>
    import("./documents/DocumentDeleteModals").then(
      (mod) => mod.DocumentDeleteModals
    ),
  { ssr: false }
);
import { useBusiness } from "@/components/business/BusinessContext";
import { apiRequest } from "@/lib/api/client";
import { isoToJalali, toApiDate } from "@/lib/jalali";

import {
  formatMoney,
  lineTafsirLabel,
  makeEmptyRow,
  type AccountOption,
  type AccountingDocument,
  type DocumentLine,
  type DocumentsResponse,
  type JournalRowForm,
} from "./documents/helpers";

export default function DocumentsPage() {
  const {
    headerTableRef: detailHeaderRef,
    bodyScrollRef: detailBodyRef,
    handleBodyScroll: handleDetailBodyScroll,
  } = useSyncedTableScroll();
  const { businessId, fiscalYears, selectedFiscalYearId, setSelectedFiscalYearId } = useBusiness();
  const searchParams = useSearchParams();
  const docIdParam = searchParams.get("docId");
  const editParam = searchParams.get("edit") === "1";
  const autoOpenedDocIdRef = useRef<string | null>(null);

  const [items, setItems] = useState<AccountingDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [docTypeFilter, setDocTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "final" | "proforma">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [compactMode, setCompactMode] = useState(false);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [openRowMenuId, setOpenRowMenuId] = useState<number | null>(null);
  const [rowMenuPos, setRowMenuPos] = useState<{ top: number; right: number } | null>(null);

  // Detail modal
  const [detailDoc, setDetailDoc] = useState<AccountingDocument | null>(null);
  const [detailLines, setDetailLines] = useState<DocumentLine[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Create / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingDocId, setEditingDocId] = useState<number | null>(null);
  const [formCode, setFormCode] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formIsProforma, setFormIsProforma] = useState(false);
  const [formRows, setFormRows] = useState<JournalRowForm[]>([makeEmptyRow(1), makeEmptyRow(2)]);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [rowSearch, setRowSearch] = useState("");
  const [expandedTafsilKeys, setExpandedTafsilKeys] = useState<Set<string>>(() => new Set());

  // Accounts list for journal rows
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  // Tafsil options for journal rows
  const [tafsilPersons, setTafsilPersons] = useState<Array<{ id: number; name: string }>>([]);
  const [tafsilProducts, setTafsilProducts] = useState<Array<{ id: number; name: string }>>([]);
  const [tafsilBankAccounts, setTafsilBankAccounts] = useState<Array<{ id: number; name: string }>>([]);
  const [tafsilCashRegisters, setTafsilCashRegisters] = useState<Array<{ id: number; name: string }>>([]);
  const [tafsilPettyCashes, setTafsilPettyCashes] = useState<Array<{ id: number; name: string }>>([]);
  const [tafsilChecks, setTafsilChecks] = useState<Array<{ id: number; name: string }>>([]);
  const [tafsil2Options, setTafsil2Options] = useState<Array<{ id: number; code?: string; name: string }>>([]);
  const [tafsil3Options, setTafsil3Options] = useState<Array<{ id: number; code?: string; name: string }>>([]);
  // ارز پایه کسب‌وکار (برای ایجاد سند دستی لازم است)
  const [baseCurrencyId, setBaseCurrencyId] = useState<number | null>(null);

  // Delete modals
  const [deleteTarget, setDeleteTarget] = useState<AccountingDocument | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [orgModalTab, setOrgModalTab] = useState<"renumber" | "standardize" | "merge">("renumber");
  const [columnSettingsOpen, setColumnSettingsOpen] = useState(false);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const [autoFitKey, setAutoFitKey] = useState(0);

  useEffect(() => {
    if (!businessId) return;
    try {
      const raw = localStorage.getItem(`aban_documents_hidden_columns_${businessId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHiddenColumns(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, [businessId]);

  const toggleColumnVisibility = (key: string) => {
    setHiddenColumns((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      if (businessId) {
        try {
          localStorage.setItem(`aban_documents_hidden_columns_${businessId}`, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
  };

  const resetColumnVisibility = () => {
    setHiddenColumns([]);
    if (businessId) {
      try {
        localStorage.removeItem(`aban_documents_hidden_columns_${businessId}`);
      } catch {
        // ignore storage errors
      }
    }
  };
  const [deleting, setDeleting] = useState(false);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Load accounts tree/list once
  useEffect(() => {
    if (businessId == null) return;
    apiRequest<Array<{ id: number; code?: string; code_display?: string; name?: string; title?: string }>>(
      `/api/v1/currencies/business/${businessId}`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res) ? res : [];
        const def = list.find((c) => (c as { is_default?: boolean }).is_default) ?? list[0];
        if (def?.id) setBaseCurrencyId(def.id);
      })
      .catch(() => setBaseCurrencyId(null));
    apiRequest<{ items?: Array<{ id: number; code?: string; name?: string; children?: unknown[] }> }>(
      `/api/v1/accounts/business/${businessId}/tree`,
      { method: "GET" }
    )
      .then((res) => {
        const flat: AccountOption[] = [];
        const walk = (
          nodes: Array<{ id: number; code?: string; name?: string; children?: unknown[] }>,
          parentId: number | null,
          depth: number,
          parentPath: string
        ) => {
          for (const n of nodes) {
            const kids = Array.isArray(n.children)
              ? (n.children as Array<{ id: number; code?: string; name?: string; children?: unknown[] }>)
              : [];
            const code = n.code || "";
            const path = code ? `${parentPath}/${code}` : parentPath;
            if (n.id && n.name) {
              flat.push({
                id: n.id,
                code,
                name: n.name,
                parentId,
                depth,
                path: path ? `${path}/` : undefined,
                hasChildren: kids.length > 0,
              });
            }
            if (kids.length > 0) {
              walk(kids, n.id, depth + 1, path);
            }
          }
        };
        if (Array.isArray(res?.items)) walk(res.items, null, 0, "");
        setAccounts(flat);
      })
      .catch(() => {
        setAccounts([]);
      });

    apiRequest<{ items?: Array<{ id: number; alias_name?: string; name?: string; first_name?: string; last_name?: string }> }>(
      `/api/v1/persons/businesses/${businessId}/persons?page=1&limit=500`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : [];
        setTafsilPersons(
          list
            .filter((p) => p?.id)
            .map((p) => ({
              id: p.id,
              name:
                p.alias_name ||
                p.name ||
                [p.first_name, p.last_name].filter(Boolean).join(" ") ||
                `شخص #${p.id}`,
            }))
        );
      })
      .catch(() => setTafsilPersons([]));

    apiRequest<{ items?: Array<{ id: number; name?: string; bank_name?: string; account_number?: string }> }>(
      `/api/v1/bank-accounts/businesses/${businessId}/bank-accounts?page=1&limit=200`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : [];
        setTafsilBankAccounts(
          list
            .filter((b) => b?.id)
            .map((b) => ({
              id: b.id,
              name:
                b.name ||
                [b.bank_name, b.account_number].filter(Boolean).join(" - ") ||
                `بانک #${b.id}`,
            }))
        );
      })
      .catch(() => setTafsilBankAccounts([]));

    apiRequest<{ items?: Array<{ id: number; name?: string; title?: string; code?: string }> } | Array<{ id: number; name?: string; title?: string; code?: string }>>(
      `/api/v1/products/business/${businessId}/search?limit=500`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
        setTafsilProducts(
          list
            .filter((p) => p?.id)
            .map((p) => ({
              id: p.id,
              name:
                (p.code ? `${p.code} – ` : "") + (p.name || p.title || `کالا #${p.id}`),
            }))
        );
      })
      .catch(() => setTafsilProducts([]));

    apiRequest<{ items?: Array<{ id: number; name?: string; title?: string }> }>(
      `/api/v1/cash-registers/businesses/${businessId}/cash-registers?page=1&limit=200`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : [];
        setTafsilCashRegisters(
          list
            .filter((c) => c?.id)
            .map((c) => ({ id: c.id, name: c.name || c.title || `صندوق #${c.id}` }))
        );
      })
      .catch(() => setTafsilCashRegisters([]));

    apiRequest<{ items?: Array<{ id: number; name?: string; title?: string }> }>(
      `/api/v1/petty-cash/businesses/${businessId}/petty-cash?page=1&limit=200`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : [];
        setTafsilPettyCashes(
          list
            .filter((p) => p?.id)
            .map((p) => ({ id: p.id, name: p.name || p.title || `تنخواه #${p.id}` }))
        );
      })
      .catch(() => setTafsilPettyCashes([]));

    apiRequest<{ items?: Array<{ id: number; check_number?: string; serial_number?: string }> }>(
      `/api/v1/checks/businesses/${businessId}/checks?page=1&limit=200`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res?.items) ? res.items : [];
        setTafsilChecks(
          list
            .filter((ch) => ch?.id)
            .map((ch) => ({
              id: ch.id,
              name: ch.check_number
                ? `چک ${ch.check_number}`
                : ch.serial_number
                ? `چک ${ch.serial_number}`
                : `چک #${ch.id}`,
            }))
        );
      })
      .catch(() => setTafsilChecks([]));

    apiRequest<{ data?: { items?: Array<{ id: number; code?: string; name?: string }> }; items?: Array<{ id: number; code?: string; name?: string }> }>(
      `/api/v1/businesses/${businessId}/floating-tafsils?level=2&take=500`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res?.data?.items)
          ? res.data.items
          : Array.isArray(res?.items)
          ? res.items
          : [];
        setTafsil2Options(
          list
            .filter((t) => t?.id && t.name)
            .map((t) => ({ id: t.id, code: t.code, name: t.name as string }))
        );
      })
      .catch(() => setTafsil2Options([]));

    apiRequest<{ data?: { items?: Array<{ id: number; code?: string; name?: string }> }; items?: Array<{ id: number; code?: string; name?: string }> }>(
      `/api/v1/businesses/${businessId}/floating-tafsils?level=3&take=500`,
      { method: "GET" }
    )
      .then((res) => {
        const list = Array.isArray(res?.data?.items)
          ? res.data.items
          : Array.isArray(res?.items)
          ? res.items
          : [];
        setTafsil3Options(
          list
            .filter((t) => t?.id && t.name)
            .map((t) => ({ id: t.id, code: t.code, name: t.name as string }))
        );
      })
      .catch(() => setTafsil3Options([]));
  }, [businessId]);

  const loadDocuments = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DocumentsResponse>(
        `/api/v1/businesses/${businessId}/documents`,
        {
          method: "POST",
          body: JSON.stringify({
            page,
            page_size: pageSize,
            take: pageSize,
            skip: (page - 1) * pageSize,
            ...(searchQuery ? { search: searchQuery } : {}),
            ...(docTypeFilter ? { document_type: docTypeFilter } : {}),
            ...(statusFilter === "proforma" ? { is_proforma: true } : {}),
            ...(statusFilter === "final" ? { is_proforma: false } : {}),
            ...(fromDate ? { from_date: fromDate } : {}),
            ...(toDate ? { to_date: toDate } : {}),
            ...(selectedFiscalYearId ? { fiscal_year_id: selectedFiscalYearId } : {}),
          }),
        }
      );
      const list = res.items ?? [];
      setItems(list);
      setTotal(res.pagination?.total ?? res.total ?? list.length);
      setSelectedIds([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت اسناد حسابداری");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, pageSize, searchQuery, docTypeFilter, statusFilter, fromDate, toDate, selectedFiscalYearId]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const openCreateModal = () => {
    setFormMode("create");
    setEditingDocId(null);
    setFormCode("");
    setFormDate("");
    setFormDescription("");
    setFormIsProforma(false);
    setFormRows([makeEmptyRow(1), makeEmptyRow(2)]);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = useCallback(
    async (doc: AccountingDocument): Promise<boolean> => {
      if (doc.document_type && doc.document_type.trim().toLowerCase() !== "manual") {
        setError(
          "فقط اسناد حسابداری دستی قابل ویرایش هستند؛ اسناد خودکار را باید از منبع اصلی (فاکتور، خزانه‌داری یا انبار) ویرایش کنید."
        );
        return false;
      }
      setFormMode("edit");
      setEditingDocId(doc.id);
      setFormCode(doc.code != null ? String(doc.code) : "");
      // نمایش تاریخ شمسی در فرم؛ مقدار میلادی خام (document_date_raw) برای ارسال به API نگه داشته می‌شود
      setFormDate(isoToJalali(doc.document_date_raw || doc.document_date || ""));
      setFormDescription(doc.description || "");
      setFormIsProforma(Boolean(doc.is_proforma) || doc.status === "proforma" || doc.status === "پیش‌نویس");
      setFormError(null);
      setDetailDoc(null);
      setFormOpen(true);

      try {
        const res = await apiRequest<AccountingDocument & { lines?: DocumentLine[]; items?: DocumentLine[] }>(
          `/api/v1/documents/${doc.id}`,
          { method: "GET" }
        );
        // بازبینی نوع سند از پاسخ جزئیات (ممکن است در ردیف لیست موجود نباشد)
        if (res.document_type && res.document_type.trim().toLowerCase() !== "manual") {
          setFormOpen(false);
          setDetailDoc({ ...doc, ...res });
          setDetailLines(res.lines ?? res.items ?? []);
          setError(
            "فقط اسناد حسابداری دستی قابل ویرایش هستند؛ اسناد خودکار را باید از منبع اصلی (فاکتور، خزانه‌داری یا انبار) ویرایش کنید."
          );
          return false;
        }
        const lines = res.lines ?? res.items ?? [];
        if (lines.length > 0) {
          setFormRows(
            lines.map((ln, idx) => ({
              key: `edit_${ln.id ?? idx}_${Date.now()}`,
              id: ln.id,
              account_id: ln.account_id ? String(ln.account_id) : "",
              debit: ln.debit ? String(ln.debit) : "",
              credit: ln.credit ? String(ln.credit) : "",
              description: ln.description || "",
              // حفظ کامل تفضیل‌ها برای جلوگیری از پاک‌شدن شخص/بانک/صندوق/... هنگام ذخیره
              person_id: ln.person_id ? String(ln.person_id) : "",
              product_id: ln.product_id ? String(ln.product_id) : "",
              bank_account_id: ln.bank_account_id ? String(ln.bank_account_id) : "",
              cash_register_id: ln.cash_register_id ? String(ln.cash_register_id) : "",
              petty_cash_id: ln.petty_cash_id ? String(ln.petty_cash_id) : "",
              check_id: ln.check_id ? String(ln.check_id) : "",
              tafsil2_id: ln.tafsil2_id ? String(ln.tafsil2_id) : "",
              tafsil3_id: ln.tafsil3_id ? String(ln.tafsil3_id) : "",
              quantity: ln.quantity != null ? String(ln.quantity) : "",
              extra_info: ln.extra_info ?? null,
              tafsir_label: lineTafsirLabel(ln),
            }))
          );
        } else {
          setFormRows([makeEmptyRow(1), makeEmptyRow(2)]);
        }
        return true;
      } catch (err) {
        setFormOpen(false);
        setFormRows([makeEmptyRow(1), makeEmptyRow(2)]);
        setError(
          err instanceof Error && err.message
            ? `خطا در بارگذاری ردیف‌های سند برای ویرایش: ${err.message}`
            : "خطا در بارگذاری ردیف‌های سند برای ویرایش. لطفاً دوباره تلاش کنید."
        );
        return false;
      }
    },
    []
  );

  // Handle ?docId=123&edit=1
  useEffect(() => {
    const autoKey = `${docIdParam || ""}:${editParam ? "1" : "0"}`;
    if (businessId == null || !docIdParam || autoOpenedDocIdRef.current === autoKey) {
      return;
    }
    const parsedId = Number(docIdParam);
    if (!Number.isFinite(parsedId) || parsedId <= 0) return;
    autoOpenedDocIdRef.current = autoKey;

    apiRequest<AccountingDocument & { lines?: DocumentLine[]; items?: DocumentLine[] }>(
      `/api/v1/documents/${parsedId}`,
      { method: "GET" }
    )
      .then(async (res) => {
        const merged = { ...res, id: res.id ?? parsedId };
        setDetailLines(res.lines ?? res.items ?? []);
        if (editParam) {
          const opened = await openEditModal(merged);
          if (!opened) {
            // سند قابل ویرایش نیست: نمایش جزئیات
            setDetailDoc(merged);
          }
        } else {
          setDetailDoc(merged);
        }
      })
      .catch(() => {
        if (editParam) {
          void openEditModal({ id: parsedId });
        }
      });
  }, [businessId, docIdParam, editParam, openEditModal]);

  const openDocumentDetails = async (doc: AccountingDocument) => {
    setDetailDoc(doc);
    setDetailLines([]);
    setDetailLoading(true);
    try {
      const res = await apiRequest<{ lines?: DocumentLine[]; items?: DocumentLine[] }>(
        `/api/v1/documents/${doc.id}`,
        { method: "GET" }
      );
      setDetailLines(res.lines ?? res.items ?? []);
    } catch (err) {
      setDetailLines([]);
      setError(
        err instanceof Error && err.message
          ? `خطا در بارگذاری جزئیات سند: ${err.message}`
          : "خطا در بارگذاری جزئیات سند."
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const sanitizeNumericInput = (val: string): string => {
    const cleaned = val
      .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
      .replace(/[^\d.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length <= 1) return cleaned;
    return `${parts[0]}.${parts.slice(1).join("")}`;
  };

  const formatNumericDisplay = (val: string): string => {
    const cleaned = sanitizeNumericInput(val);
    if (!cleaned) return "";
    const [intPart, decPart] = cleaned.split(".");
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
  };

  const formTotals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    for (const r of formRows) {
      debit += Number(r.debit.replace(/,/g, "")) || 0;
      credit += Number(r.credit.replace(/,/g, "")) || 0;
    }
    const diff = Math.abs(debit - credit);
    return { debit, credit, diff, balanced: diff === 0 && debit > 0 };
  }, [formRows]);

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null) return;
    setFormSaving(true);
    setFormError(null);

    const apiDate = toApiDate(formDate);
    if (formDate.trim() && !apiDate) {
      setFormError("فرمت تاریخ سند نامعتبر است. از قالب ۱۴۰۵/۰۱/۰۱ (شمسی) یا 2026-04-06 (میلادی) استفاده کنید.");
      setFormSaving(false);
      return;
    }
    if (!apiDate) {
      setFormError("تاریخ سند الزامی است.");
      setFormSaving(false);
      return;
    }

    const optId = (v: string) => (v && Number(v) > 0 ? Number(v) : null);
    const parsedLines = formRows
      .filter((r) => r.account_id || Number(r.debit) > 0 || Number(r.credit) > 0)
      .map((r) => ({
        ...(r.id ? { id: r.id } : {}),
        account_id: r.account_id ? Number(r.account_id) : undefined,
        person_id: optId(r.person_id),
        product_id: optId(r.product_id),
        bank_account_id: optId(r.bank_account_id),
        cash_register_id: optId(r.cash_register_id),
        petty_cash_id: optId(r.petty_cash_id),
        check_id: optId(r.check_id),
        tafsil2_id: optId(r.tafsil2_id),
        tafsil3_id: optId(r.tafsil3_id),
        quantity: r.quantity && Number(r.quantity) !== 0 ? Number(r.quantity) : null,
        debit: Number(String(r.debit).replace(/,/g, "")) || 0,
        credit: Number(String(r.credit).replace(/,/g, "")) || 0,
        description: r.description.trim() || undefined,
        ...(r.extra_info ? { extra_info: r.extra_info } : {}),
      }));

    if (parsedLines.length < 2) {
      setFormError("سند باید حداقل دو سطر داشته باشد.");
      setFormSaving(false);
      return;
    }
    if (parsedLines.some((l) => !l.account_id)) {
      setFormError("برای همه سطرها حساب انتخاب کنید.");
      setFormSaving(false);
      return;
    }

    try {
      if (formMode === "create") {
        if (baseCurrencyId == null) {
          setFormError("ارز پایه کسب‌وکار دریافت نشد؛ صفحه را دوباره بارگذاری کنید.");
          setFormSaving(false);
          return;
        }
        await apiRequest(`/api/v1/businesses/${businessId}/documents/manual`, {
          method: "POST",
          body: JSON.stringify({
            code: formCode.trim() || undefined,
            document_date: apiDate,
            currency_id: baseCurrencyId,
            existing_currency_id: baseCurrencyId,
            description: formDescription.trim() || undefined,
            is_proforma: formIsProforma,
            lines: parsedLines,
          }),
        });
      } else if (editingDocId != null) {
        await apiRequest(`/api/v1/documents/${editingDocId}`, {
          method: "PUT",
          body: JSON.stringify({
            code: formCode.trim() || undefined,
            document_date: apiDate,
            description: formDescription.trim(),
            is_proforma: formIsProforma,
            lines: parsedLines,
          }),
        });
      }
      setFormOpen(false);
      setDetailDoc(null);
      void loadDocuments();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره سند");
    } finally {
      setFormSaving(false);
    }
  };

  const handleDeleteSingle = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/v1/documents/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      void loadDocuments();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف سند");
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (businessId == null || selectedIds.length === 0) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/v1/documents/bulk-delete`, {
        method: "POST",
        body: JSON.stringify({ document_ids: selectedIds }),
      });
      setBulkDeleteOpen(false);
      void loadDocuments();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف گروهی اسناد");
    } finally {
      setDeleting(false);
    }
  };

  const _totalPages = Math.max(1, Math.ceil(total / pageSize));
  const activeFiscalYear = fiscalYears.find((fy) => fy.id === selectedFiscalYearId);

  return (
    <DashboardShell
      pageTitle="اسناد حسابداری"
      onRefresh={() => void loadDocuments()}
    >
      <div className="space-y-4">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">اسناد حسابداری</h1>
            <p className="mt-0.5 text-xs text-slate-500">اسناد / لیست</p>
          </div>
          <div className="flex items-center gap-2">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setBulkDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                حذف انتخاب‌شده‌ها ({selectedIds.length.toLocaleString("fa-IR")})
              </button>
            )}
            {selectedIds.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setOrgModalTab("merge");
                  setOrgModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                ادغام {selectedIds.length.toLocaleString("fa-IR")} سند انتخاب‌شده
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOrgModalTab("renumber");
                setOrgModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              <Wand2 className="h-3.5 w-3.5" />
              مرتب‌سازی اسناد
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              افزودن
            </button>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Filter className="h-3.5 w-3.5" />
                {filtersOpen ? "بستن فیلترها" : "فیلترها"}
                {filtersOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as "" | "final" | "proforma");
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none"
              >
                <option value="">همه وضعیت‌ها</option>
                <option value="final">قطعی</option>
                <option value="proforma">پیش‌نویس</option>
              </select>

              {activeFiscalYear && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700">
                  <Calendar className="h-3.5 w-3.5" />
                  {activeFiscalYear.title || activeFiscalYear.name || `سال مالی ${activeFiscalYear.id}`}
                </span>
              )}

              <button
                type="button"
                onClick={() => setColumnSettingsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Columns3 className="h-3.5 w-3.5 text-slate-500" />
                تنظیمات ستون‌ها
              </button>

              <button
                type="button"
                onClick={() => setAutoFitKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                متعادل‌سازی ستون‌ها
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompactMode((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  compactMode
                    ? "border-blue-300 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                حالت فشرده
              </button>
              <button
                type="button"
                onClick={() => void loadDocuments()}
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                title="به‌روزرسانی"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {filtersOpen && (
            <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">نوع سند</label>
                <select
                  value={docTypeFilter}
                  onChange={(e) => {
                    setDocTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none"
                >
                  <option value="">همه</option>
                  <option value="manual">سند دستی</option>
                  <option value="invoice">فاکتور</option>
                  <option value="treasury">خزانه‌داری</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">سال مالی</label>
                <select
                  value={selectedFiscalYearId ?? ""}
                  onChange={(e) => {
                    if (e.target.value) setSelectedFiscalYearId(Number(e.target.value));
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none"
                >
                  {fiscalYears.map((fy) => (
                    <option key={fy.id} value={fy.id}>
                      {fy.title || fy.name || `سال مالی ${fy.id}`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">از تاریخ</label>
                <input
                  type="text"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setPage(1);
                  }}
                  placeholder="1405/01/01"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">تا تاریخ</label>
                <input
                  type="text"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPage(1);
                  }}
                  placeholder="1405/12/29"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setDocTypeFilter("");
                    setStatusFilter("");
                    setFromDate("");
                    setToDate("");
                    setSearchInput("");
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" />
                  پاک کردن فیلترها
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Table Card */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <FileText className="h-4 w-4 text-blue-600" />
              اسناد حسابداری
            </div>
            <div className="relative w-64 sm:w-80">
              <Search className="pointer-events-none absolute right-2.5 top-2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="جستجو در شماره یا توضیحات..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-8 pl-3 text-xs outline-none focus:border-blue-400 focus:bg-white"
              />
            </div>
          </div>

          {error && (
            <div className="m-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <DataTable<AccountingDocument>
            columns={([
              {
                key: "select",
                width: 72,
                minWidth: 64,
                sortable: false,
                header: (
                  <input
                    type="checkbox"
                    checked={items.length > 0 && selectedIds.length === items.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? items.map((d) => d.id) : [])
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300"
                  />
                ),
                className: compactMode ? "py-1.5" : "py-2.5",
                render: (doc) => {
                  const isSelected = selectedIds.includes(doc.id);
                  return (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, doc.id]
                              : prev.filter((id) => id !== doc.id)
                          )
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300"
                      />
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            if (openRowMenuId === doc.id) {
                              setOpenRowMenuId(null);
                              setRowMenuPos(null);
                            } else {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setRowMenuPos({
                                top: rect.bottom + 4,
                                right: window.innerWidth - rect.right,
                              });
                              setOpenRowMenuId(doc.id);
                            }
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200"
                        >
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>
                        {openRowMenuId === doc.id && rowMenuPos && (
                          <>
                            <div
                              className="fixed inset-0 z-40"
                              onClick={() => {
                                setOpenRowMenuId(null);
                                setRowMenuPos(null);
                              }}
                            />
                            <div
                              style={{ top: rowMenuPos.top, right: rowMenuPos.right }}
                              className="fixed z-50 w-32 rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  setRowMenuPos(null);
                                  void openDocumentDetails(doc);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-right text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                مشاهده
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  setRowMenuPos(null);
                                  void openEditModal(doc);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-right text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                ویرایش
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  setRowMenuPos(null);
                                  setDeleteTarget(doc);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-1.5 text-right text-xs text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                حذف
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                },
              },
              {
                key: "code",
                header: "شماره سند",
                sortValue: (doc) => Number(doc.code ?? doc.document_code ?? doc.id),
                className: `font-semibold text-slate-800 ${compactMode ? "py-1.5" : "py-2.5"}`,
                render: (doc) => (
                  <button
                    type="button"
                    onClick={() => void openDocumentDetails(doc)}
                    className="hover:text-blue-600 hover:underline"
                  >
                    {doc.code ?? doc.document_code ?? doc.id}
                  </button>
                ),
              },
              {
                key: "document_type",
                header: "نوع",
                sortValue: (doc) => {
                  const raw = (doc.document_type || "").trim().toLowerCase();
                  if (!raw || raw === "manual" || raw === "manual_document") return "دستی";
                  return doc.document_type_name || doc.document_type || "دستی";
                },
                className: compactMode ? "py-1.5" : "py-2.5",
                render: (doc) => {
                  const raw = (doc.document_type || "").trim().toLowerCase();
                  const label =
                    !raw || raw === "manual" || raw === "manual_document"
                      ? "دستی"
                      : doc.document_type_name || doc.document_type || "دستی";
                  return (
                    <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {label}
                    </span>
                  );
                },
              },
              {
                key: "document_date",
                header: "تاریخ",
                sortValue: (doc) => doc.document_date_raw || doc.document_date || "",
                className: `text-slate-600 ${compactMode ? "py-1.5" : "py-2.5"}`,
                render: (doc) => doc.document_date || doc.document_date_raw || "—",
              },
              {
                key: "fiscal_year",
                header: "سال مالی",
                sortValue: (doc) => doc.fiscal_year_title || doc.fiscal_year_name || "",
                className: `text-slate-600 ${compactMode ? "py-1.5" : "py-2.5"}`,
                render: (doc) => doc.fiscal_year_title || doc.fiscal_year_name || "—",
              },
              {
                key: "total_debit",
                header: "بدهکار",
                sortValue: (doc) => Number(doc.total_debit ?? 0),
                className: `font-medium text-slate-800 ${compactMode ? "py-1.5" : "py-2.5"}`,
                render: (doc) => formatMoney(doc.total_debit),
              },
              {
                key: "total_credit",
                header: "بستانکار",
                sortValue: (doc) => Number(doc.total_credit ?? 0),
                className: `font-medium text-slate-800 ${compactMode ? "py-1.5" : "py-2.5"}`,
                render: (doc) => formatMoney(doc.total_credit),
              },
              {
                key: "status",
                header: "وضعیت",
                sortValue: (doc) => {
                  const isProforma = Boolean(doc.is_proforma) || doc.status === "proforma";
                  return doc.status_name || (isProforma ? "پیش‌نویس" : "قطعی");
                },
                className: compactMode ? "py-1.5" : "py-2.5",
                render: (doc) => {
                  const isProforma = Boolean(doc.is_proforma) || doc.status === "proforma";
                  return (
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        isProforma
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {doc.status_name || (isProforma ? "پیش‌نویس" : "قطعی")}
                    </span>
                  );
                },
              },
              {
                key: "description",
                header: "توضیحات",
                sortValue: (doc) => doc.description || "",
                className: `max-w-xs truncate text-slate-600 ${compactMode ? "py-1.5" : "py-2.5"}`,
                render: (doc) => doc.description || "—",
              },
            ] satisfies DataTableColumn<AccountingDocument>[]).filter((col) => !hiddenColumns.includes(col.key))}
            data={items}
            rowKey={(doc) => doc.id}
            loading={loading}
            autoFitKey={autoFitKey}
            emptyMessage="سندی یافت نشد."
            page={page}
            pageSize={pageSize}
            pageSizeOptions={[10, 25, 50, 75, 100, 500, 1000]}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Detail Modal */}
      {detailDoc && (
        <DocumentDetailModal
          detailDoc={detailDoc}
          detailLoading={detailLoading}
          detailLines={detailLines}
          detailHeaderRef={detailHeaderRef}
          detailBodyRef={detailBodyRef}
          handleDetailBodyScroll={handleDetailBodyScroll}
          onClose={() => setDetailDoc(null)}
          onEdit={(doc) => void openEditModal(doc)}
        />
      )}

      {/* Create / Edit Document Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 backdrop-blur-xs sm:p-4">
          <div className="flex max-h-[calc(100dvh-1rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-h-[90dvh]">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
              <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                {formMode === "create"
                  ? "ایجاد سند حسابداری جدید"
                  : `ویرایش سند حسابداری ${formCode || editingDocId}`}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-3 sm:p-6">
                {formError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {formError}
                  </div>
                )}

                {/* Section 1: Header */}
                <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-bold text-slate-800">اطلاعات سند</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        شماره سند
                      </label>
                      <input
                        type="text"
                        value={formCode}
                        onChange={(e) => setFormCode(e.target.value)}
                        placeholder={formMode === "create" ? "خودکار" : ""}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        تاریخ سند <span className="text-[10px] font-normal text-slate-400">(شمسی؛ مثال ۱۴۰۵/۰۱/۱۷)</span>
                      </label>
                      <JalaliDatePicker
                        value={formDate}
                        onChange={setFormDate}
                        placeholder="1405/01/01"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={formIsProforma}
                          onChange={(e) => setFormIsProforma(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        پیش‌نویس
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      توضیحات سند
                    </label>
                    <textarea
                      rows={2}
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Section 2: Journal Entry Rows */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-800">سطرهای سند</h4>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={rowSearch}
                          onChange={(e) => setRowSearch(e.target.value)}
                          placeholder="جستجو در سطرها..."
                          className="w-48 rounded-lg border border-slate-300 bg-white py-1.5 pl-7 pr-8 text-xs outline-none focus:border-blue-500"
                        />
                        {rowSearch && (
                          <button
                            type="button"
                            onClick={() => setRowSearch("")}
                            className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            title="پاک کردن جستجو"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setFormRows((prev) => [...prev, makeEmptyRow(prev.length + 1)])
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        افزودن سطر
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {formRows
                      .map((row, idx) => ({ row, idx }))
                      .filter(({ row }) => {
                        const q = rowSearch.trim().toLowerCase();
                        if (!q) return true;
                        const acc = accounts.find((a) => String(a.id) === row.account_id);
                        const person = tafsilPersons.find((p) => String(p.id) === row.person_id);
                        const product = tafsilProducts.find((p) => String(p.id) === row.product_id);
                        const bank = tafsilBankAccounts.find((b) => String(b.id) === row.bank_account_id);
                        const cash = tafsilCashRegisters.find((c) => String(c.id) === row.cash_register_id);
                        const petty = tafsilPettyCashes.find((p) => String(p.id) === row.petty_cash_id);
                        const check = tafsilChecks.find((c) => String(c.id) === row.check_id);
                        const t2 = tafsil2Options.find((t) => String(t.id) === row.tafsil2_id);
                        const t3 = tafsil3Options.find((t) => String(t.id) === row.tafsil3_id);
                        const haystack = [
                          acc?.code,
                          acc?.name,
                          row.description,
                          row.debit,
                          row.credit,
                          person?.name,
                          product?.name,
                          bank?.name,
                          cash?.name,
                          petty?.name,
                          check?.name,
                          t2?.code,
                          t2?.name,
                          t3?.code,
                          t3?.name,
                          row.tafsir_label,
                        ]
                          .filter(Boolean)
                          .join(" ")
                          .toLowerCase();
                        return haystack.includes(q);
                      })
                      .map(({ row, idx }) => (
                      <div
                        key={row.key}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">
                            سطر {(idx + 1).toLocaleString("fa-IR")}
                          </span>
                          {formRows.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setFormRows((prev) => prev.filter((r) => r.key !== row.key))
                              }
                              className="rounded p-1 text-red-500 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                          <div className="sm:col-span-4">
                            <label className="mb-1 block text-[11px] text-slate-500">حساب</label>
                            <AccountTreePicker
                              accounts={accounts}
                              value={row.account_id}
                              onChange={(nextAccountId) =>
                                setFormRows((prev) =>
                                  prev.map((r) =>
                                    r.key === row.key
                                      ? { ...r, account_id: nextAccountId }
                                      : r
                                  )
                                )
                              }
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px] text-slate-500">بدهکار</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              dir="ltr"
                              value={formatNumericDisplay(row.debit)}
                              onChange={(e) => {
                                const cleaned = sanitizeNumericInput(e.target.value);
                                setFormRows((prev) =>
                                  prev.map((r) =>
                                    r.key === row.key ? { ...r, debit: cleaned } : r
                                  )
                                );
                              }}
                              placeholder="0"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs tabular-nums outline-none focus:border-blue-500"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-[11px] text-slate-500">بستانکار</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              dir="ltr"
                              value={formatNumericDisplay(row.credit)}
                              onChange={(e) => {
                                const cleaned = sanitizeNumericInput(e.target.value);
                                setFormRows((prev) =>
                                  prev.map((r) =>
                                    r.key === row.key ? { ...r, credit: cleaned } : r
                                  )
                                );
                              }}
                              placeholder="0"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs tabular-nums outline-none focus:border-blue-500"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className="mb-1 block text-[11px] text-slate-500">توضیحات</label>
                            <input
                              type="text"
                              value={row.description}
                              onChange={(e) =>
                                setFormRows((prev) =>
                                  prev.map((r) =>
                                    r.key === row.key ? { ...r, description: e.target.value } : r
                                  )
                                )
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none"
                            />
                          </div>
                        </div>
                        {(() => {
                          const tafsil1Type = row.person_id
                            ? "person"
                            : row.product_id
                            ? "product"
                            : row.bank_account_id
                            ? "bank_account"
                            : row.cash_register_id
                            ? "cash_register"
                            : row.petty_cash_id
                            ? "petty_cash"
                            : row.check_id
                            ? "check"
                            : "";
                          const tafsil1Value =
                            tafsil1Type === "person"
                              ? row.person_id
                              : tafsil1Type === "product"
                              ? row.product_id
                              : tafsil1Type === "bank_account"
                              ? row.bank_account_id
                              : tafsil1Type === "cash_register"
                              ? row.cash_register_id
                              : tafsil1Type === "petty_cash"
                              ? row.petty_cash_id
                              : tafsil1Type === "check"
                              ? row.check_id
                              : "";
                          const tafsil1Options =
                            tafsil1Type === "person"
                              ? tafsilPersons
                              : tafsil1Type === "product"
                              ? tafsilProducts
                              : tafsil1Type === "bank_account"
                              ? tafsilBankAccounts
                              : tafsil1Type === "cash_register"
                              ? tafsilCashRegisters
                              : tafsil1Type === "petty_cash"
                              ? tafsilPettyCashes
                              : tafsil1Type === "check"
                              ? tafsilChecks
                              : [];
                          const clearTafsil1 = {
                            person_id: "",
                            product_id: "",
                            bank_account_id: "",
                            cash_register_id: "",
                            petty_cash_id: "",
                            check_id: "",
                          };
                          const showFloatingTafsil =
                            Boolean(row.tafsil2_id) ||
                            Boolean(row.tafsil3_id) ||
                            expandedTafsilKeys.has(row.key);
                          return (
                            <div className="mt-2.5 space-y-2.5">
                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                                <div className="sm:col-span-4">
                                  <label className="mb-1 block text-[11px] text-slate-500">نوع تفصیل ۱</label>
                                  <select
                                    value={tafsil1Type}
                                    onChange={(e) => {
                                      const nextType = e.target.value;
                                      setFormRows((prev) =>
                                        prev.map((r) =>
                                          r.key === row.key
                                            ? {
                                                ...r,
                                                ...clearTafsil1,
                                                ...(nextType === "person" ? { person_id: "" } : {}),
                                              }
                                            : r
                                        )
                                      );
                                    }}
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                                  >
                                    <option value="">بدون تفصیل ۱</option>
                                    <option value="person">شخص</option>
                                    <option value="product">کالا</option>
                                    <option value="bank_account">حساب بانکی</option>
                                    <option value="cash_register">صندوق</option>
                                    <option value="petty_cash">تنخواه</option>
                                    <option value="check">چک</option>
                                  </select>
                                </div>
                                <div className="sm:col-span-8">
                                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                                    <label className="block text-[11px] text-slate-500">انتخاب تفصیل ۱</label>
                                    {row.tafsir_label && !tafsil1Value && (
                                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                                        تفصیل قبلی: {row.tafsir_label}
                                      </span>
                                    )}
                                  </div>
                                  <select
                                    disabled={!tafsil1Type}
                                    value={tafsil1Value}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setFormRows((prev) =>
                                        prev.map((r) => {
                                          if (r.key !== row.key) return r;
                                          if (tafsil1Type === "person") return { ...r, ...clearTafsil1, person_id: val };
                                          if (tafsil1Type === "product") return { ...r, ...clearTafsil1, product_id: val };
                                          if (tafsil1Type === "bank_account") return { ...r, ...clearTafsil1, bank_account_id: val };
                                          if (tafsil1Type === "cash_register") return { ...r, ...clearTafsil1, cash_register_id: val };
                                          if (tafsil1Type === "petty_cash") return { ...r, ...clearTafsil1, petty_cash_id: val };
                                          if (tafsil1Type === "check") return { ...r, ...clearTafsil1, check_id: val };
                                          return { ...r, ...clearTafsil1 };
                                        })
                                      );
                                    }}
                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500 disabled:bg-slate-100 disabled:text-slate-400"
                                  >
                                    <option value="">
                                      {tafsil1Type
                                        ? "انتخاب کنید..."
                                        : "ابتدا نوع تفصیل ۱ را انتخاب کنید"}
                                    </option>
                                    {tafsil1Options.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              {showFloatingTafsil ? (
                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                                  <div className="sm:col-span-6">
                                    <label className="mb-1 block text-[11px] text-slate-500">تفصیل شناور ۲</label>
                                    <select
                                      value={row.tafsil2_id}
                                      onChange={(e) =>
                                        setFormRows((prev) =>
                                          prev.map((r) =>
                                            r.key === row.key ? { ...r, tafsil2_id: e.target.value } : r
                                          )
                                        )
                                      }
                                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                                    >
                                      <option value="">بدون تفصیل ۲</option>
                                      {tafsil2Options.map((t) => (
                                        <option key={t.id} value={t.id}>
                                          {t.code ? `${t.code} – ` : ""}
                                          {t.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="sm:col-span-6">
                                    <label className="mb-1 block text-[11px] text-slate-500">تفصیل شناور ۳</label>
                                    <select
                                      value={row.tafsil3_id}
                                      onChange={(e) =>
                                        setFormRows((prev) =>
                                          prev.map((r) =>
                                            r.key === row.key ? { ...r, tafsil3_id: e.target.value } : r
                                          )
                                        )
                                      }
                                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                                    >
                                      <option value="">بدون تفصیل ۳</option>
                                      {tafsil3Options.map((t) => (
                                        <option key={t.id} value={t.id}>
                                          {t.code ? `${t.code} – ` : ""}
                                          {t.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedTafsilKeys((prev) => {
                                      const next = new Set(prev);
                                      next.add(row.key);
                                      return next;
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
                                >
                                  <Plus className="h-3 w-3" />
                                  افزودن تفصیل شناور (۲ و ۳)
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Totals & Balance Summary */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="flex flex-wrap items-center gap-6">
                    <div>
                      <span className="text-slate-500">جمع بدهکار: </span>
                      <span className="font-bold text-red-600">{formatMoney(formTotals.debit)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">جمع بستانکار: </span>
                      <span className="font-bold text-emerald-600">
                        {formatMoney(formTotals.credit)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">مانده: </span>
                      <span className="font-bold text-slate-800">{formatMoney(formTotals.diff)}</span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                      formTotals.balanced
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {formTotals.balanced ? "سند متوازن است" : "سند نامتوازن است"}
                  </span>
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 sm:px-6 sm:py-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {formSaving ? "در حال ذخیره..." : "ذخیره سند"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single & Bulk Delete Modals */}
      {(deleteTarget || bulkDeleteOpen) && (
        <DocumentDeleteModals
          deleteTarget={deleteTarget}
          bulkDeleteOpen={bulkDeleteOpen}
          selectedCount={selectedIds.length}
          deleting={deleting}
          onCancelSingle={() => setDeleteTarget(null)}
          onConfirmSingle={handleDeleteSingle}
          onCancelBulk={() => setBulkDeleteOpen(false)}
          onConfirmBulk={handleBulkDelete}
        />
      )}
      <DocumentOrganizationModal
        open={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
        businessId={businessId}
        fiscalYearId={activeFiscalYear?.id}
        fiscalYearTitle={activeFiscalYear?.title}
        selectedDocumentIds={selectedIds}
        initialTab={orgModalTab}
        onCompleted={() => {
          setSelectedIds([]);
          void loadDocuments();
        }}
      />

      {columnSettingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          onClick={() => setColumnSettingsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Columns3 className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">تنظیمات ستون‌های جدول اسناد</h3>
              </div>
              <button
                type="button"
                onClick={() => setColumnSettingsOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {[
                {
                  key: "code",
                  label: "شماره سند",
                  hasData: items.some((d) => {
                    const v = d.code ?? d.document_code ?? d.id;
                    return v !== null && v !== undefined && String(v).trim() !== "";
                  }),
                },
                {
                  key: "document_type",
                  label: "نوع سند",
                  hasData: items.some((d) => {
                    const v = d.document_type_name ?? d.document_type;
                    return v !== null && v !== undefined && String(v).trim() !== "";
                  }),
                },
                {
                  key: "document_date",
                  label: "تاریخ",
                  hasData: items.some((d) => {
                    const v = d.document_date;
                    return v !== null && v !== undefined && String(v).trim() !== "";
                  }),
                },
                {
                  key: "fiscal_year",
                  label: "سال مالی",
                  hasData: items.some((d) => {
                    const v = d.fiscal_year_title ?? d.fiscal_year_id;
                    return v !== null && v !== undefined && String(v).trim() !== "";
                  }),
                },
                {
                  key: "total_debit",
                  label: "بدهکار",
                  hasData: items.some((d) => d.total_debit !== null && d.total_debit !== undefined && String(d.total_debit).trim() !== ""),
                },
                {
                  key: "total_credit",
                  label: "بستانکار",
                  hasData: items.some((d) => d.total_credit !== null && d.total_credit !== undefined && String(d.total_credit).trim() !== ""),
                },
                {
                  key: "status",
                  label: "وضعیت",
                  hasData: items.some((d) => {
                    const v = d.status_name ?? d.status ?? d.is_proforma;
                    return v !== null && v !== undefined && String(v).trim() !== "";
                  }),
                },
                {
                  key: "description",
                  label: "توضیحات",
                  hasData: items.some(
                    (d) => d.description !== null && d.description !== undefined && String(d.description).trim() !== ""
                  ),
                },
              ].map((col) => {
                const visible = !hiddenColumns.includes(col.key);
                return (
                  <label
                    key={col.key}
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={visible}
                        onChange={() => toggleColumnVisibility(col.key)}
                        className="h-3.5 w-3.5 rounded border-slate-300"
                      />
                      <span className="font-medium text-slate-700">{col.label}</span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        col.hasData
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {col.hasData ? "دارای داده" : "بدون داده"}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={resetColumnVisibility}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                نمایش همه
              </button>
              <button
                type="button"
                onClick={() => setColumnSettingsOpen(false)}
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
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
