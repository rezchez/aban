"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Edit3,
  FileText,
  ListPlus,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import {
  crmApi,
  type CrmCloseReason,
  type CrmDeal,
  type CrmProcessDefinition,
  type CrmProcessStage,
  type CrmTag,
} from "@/lib/api/crm";
import { personsApi } from "@/lib/api/persons";
import { productsApi } from "@/lib/api/products";
import type { PersonRecord } from "@/types/person";
import type { ProductRecord } from "@/types/product";
import { formatCurrency, formatNumber } from "@/lib/utils";

const PAGE_SIZE = 20;

function toDateTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromDateTimeInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19);
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function personLabel(p: PersonRecord): string {
  return (
    p.alias_name ||
    p.name ||
    [p.first_name, p.last_name].filter(Boolean).join(" ") ||
    p.company_name ||
    `شخص #${p.id}`
  );
}

interface LineDraft {
  product_id: string;
  description: string;
  quantity: string;
  unit_price: string;
  discount_percent: string;
}

export default function CrmDealsPage() {
  const businessId = useRequiredBusinessId();
  const { canAddSection, canDeleteSection } = useBusiness();

  const [deals, setDeals] = useState<CrmDeal[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [processes, setProcesses] = useState<CrmProcessDefinition[]>([]);
  const [stagesByDef, setStagesByDef] = useState<Record<number, CrmProcessStage[]>>({});
  const [tags, setTags] = useState<CrmTag[]>([]);
  const [wonReasons, setWonReasons] = useState<CrmCloseReason[]>([]);
  const [lostReasons, setLostReasons] = useState<CrmCloseReason[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filterProcessId, setFilterProcessId] = useState("");
  const [filterStageId, setFilterStageId] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // create/edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmDeal | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [personSearch, setPersonSearch] = useState("");
  const [personResults, setPersonResults] = useState<PersonRecord[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<PersonRecord | null>(null);
  const [formProcessId, setFormProcessId] = useState("");
  const [formStageId, setFormStageId] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formAmount, setFormAmount] = useState("");
  const [formProbability, setFormProbability] = useState("");
  const [formExpectedClose, setFormExpectedClose] = useState("");
  const [formFollowUp, setFormFollowUp] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formTagIds, setFormTagIds] = useState<number[]>([]);
  const [formWonReason, setFormWonReason] = useState("");
  const [formLostReason, setFormLostReason] = useState("");

  // lines modal
  const [linesDeal, setLinesDeal] = useState<CrmDeal | null>(null);
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [linesLoading, setLinesLoading] = useState(false);
  const [linesSaving, setLinesSaving] = useState(false);
  const [linesError, setLinesError] = useState<string | null>(null);

  // invoice modal
  const [invoiceDeal, setInvoiceDeal] = useState<CrmDeal | null>(null);
  const [invoiceProforma, setInvoiceProforma] = useState(true);
  const [invoiceCloseWon, setInvoiceCloseWon] = useState(false);
  const [invoiceWonReason, setInvoiceWonReason] = useState("");
  const [invoiceWarehouseId, setInvoiceWarehouseId] = useState("");
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  const loadMeta = useCallback(async () => {
    if (businessId == null) return;
    try {
      const [procs, tagList, won, lost, prods] = await Promise.all([
        crmApi.listProcessDefinitions(businessId, { process_type: "sales_pipeline" }),
        crmApi.listTags(businessId),
        crmApi.listCloseReasons(businessId, "won"),
        crmApi.listCloseReasons(businessId, "lost"),
        productsApi.searchProducts(businessId, { limit: 100 }).catch(() => []),
      ]);
      setProcesses(procs);
      setTags(tagList);
      setWonReasons(won);
      setLostReasons(lost);
      setProducts(prods);
      const entries = await Promise.all(
        procs.map(async (p) => {
          try {
            const st = await crmApi.listStages(businessId, p.id);
            return [p.id, st] as const;
          } catch {
            return [p.id, p.stages ?? []] as const;
          }
        })
      );
      setStagesByDef(Object.fromEntries(entries));
    } catch {
      // ignore
    }
  }, [businessId]);

  const loadDeals = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await crmApi.listDeals(businessId, {
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        process_definition_id: filterProcessId ? Number(filterProcessId) : undefined,
        stage_id: filterStageId ? Number(filterStageId) : undefined,
        open_only: openOnly || undefined,
      });
      setDeals(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت فرصت‌های فروش");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, search, filterProcessId, filterStageId, openOnly]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    void loadDeals();
  }, [loadDeals]);

  useEffect(() => {
    setFilterStageId("");
  }, []);

  const filterStages = useMemo(() => {
    if (!filterProcessId) return [];
    return stagesByDef[Number(filterProcessId)] ?? [];
  }, [filterProcessId, stagesByDef]);

  const formStages = useMemo(() => {
    if (!formProcessId) return [];
    return stagesByDef[Number(formProcessId)] ?? [];
  }, [formProcessId, stagesByDef]);

  const selectedStage = useMemo(
    () => formStages.find((s) => String(s.id) === formStageId) || null,
    [formStages, formStageId]
  );

  // person search in modal
  useEffect(() => {
    if (!modalOpen || businessId == null || editing) return;
    const term = personSearch.trim();
    const timer = setTimeout(() => {
      personsApi
        .listPersons(businessId, { search: term || undefined, limit: 20 })
        .then((res) => setPersonResults(res.items ?? []))
        .catch(() => setPersonResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [personSearch, modalOpen, businessId, editing]);

  function openCreate() {
    setEditing(null);
    setFormError(null);
    const firstProc = processes[0];
    setFormProcessId(firstProc ? String(firstProc.id) : "");
    const firstStage = firstProc ? stagesByDef[firstProc.id]?.[0] : undefined;
    setFormStageId(firstStage ? String(firstStage.id) : "");
    setSelectedPerson(null);
    setPersonSearch("");
    setPersonResults([]);
    setFormTitle("");
    setFormAmount("");
    setFormProbability("");
    setFormExpectedClose("");
    setFormFollowUp("");
    setFormDescription("");
    setFormTagIds([]);
    setFormWonReason("");
    setFormLostReason("");
    setModalOpen(true);
  }

  function openEdit(deal: CrmDeal) {
    setEditing(deal);
    setFormError(null);
    setSelectedPerson(null);
    setFormProcessId(String(deal.process_definition_id));
    setFormStageId(String(deal.stage_id));
    setFormTitle(deal.title || "");
    setFormAmount(String(deal.amount ?? 0));
    setFormProbability(
      deal.probability_percent != null ? String(deal.probability_percent) : ""
    );
    setFormExpectedClose(deal.expected_close_date || "");
    setFormFollowUp(toDateTimeInput(deal.next_follow_up_at_raw || deal.next_follow_up_at));
    setFormDescription("");
    setFormTagIds((deal.tags ?? []).map((t) => t.id));
    setFormWonReason(deal.won_reason_code || "");
    setFormLostReason(deal.lost_reason_code || "");
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!editing && !selectedPerson) {
      setFormError("انتخاب مشتری الزامی است.");
      return;
    }
    if (!editing && !formProcessId) {
      setFormError("انتخاب پایپلاین فروش الزامی است.");
      return;
    }
    if (!formStageId) {
      setFormError("انتخاب مرحله الزامی است.");
      return;
    }
    if (!formTitle.trim()) {
      setFormError("عنوان فرصت الزامی است.");
      return;
    }
    const amount = Number(formAmount || 0);
    if (Number.isNaN(amount) || amount < 0) {
      setFormError("مبلغ نامعتبر است.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const probability = formProbability !== "" ? Number(formProbability) : null;
      if (editing) {
        const payload: Parameters<typeof crmApi.updateDeal>[2] = {
          stage_id: Number(formStageId),
          title: formTitle.trim(),
          amount,
          probability_percent: probability,
          expected_close_date: formExpectedClose || null,
          next_follow_up_at: fromDateTimeInput(formFollowUp),
          description: formDescription.trim() || null,
          tag_ids: formTagIds,
        };
        if (selectedStage?.is_win) payload.won_reason_code = formWonReason || null;
        if (selectedStage?.is_lost) payload.lost_reason_code = formLostReason || null;
        await crmApi.updateDeal(businessId, editing.id, payload);
        setInfo("فرصت فروش بروزرسانی شد.");
      } else {
        if (!selectedPerson) {
          setFormError("انتخاب مشتری الزامی است.");
          return;
        }
        await crmApi.createDeal(businessId, {
          person_id: selectedPerson.id,
          process_definition_id: Number(formProcessId),
          stage_id: Number(formStageId),
          title: formTitle.trim(),
          amount,
          probability_percent: probability,
          expected_close_date: formExpectedClose || null,
          next_follow_up_at: fromDateTimeInput(formFollowUp),
          description: formDescription.trim() || null,
          tag_ids: formTagIds,
        });
        setInfo("فرصت فروش جدید ثبت شد.");
      }
      setModalOpen(false);
      await loadDeals();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "خطا در ذخیره فرصت فروش");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(deal: CrmDeal) {
    if (businessId == null) return;
    if (!window.confirm(`حذف فرصت فروش «${deal.title}»؟`)) return;
    setBusyId(deal.id);
    setError(null);
    try {
      await crmApi.deleteDeal(businessId, deal.id);
      await loadDeals();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف فرصت فروش");
    } finally {
      setBusyId(null);
    }
  }

  /* ------------------------------- Deal lines ----------------------------- */

  async function openLines(deal: CrmDeal) {
    if (businessId == null) return;
    setLinesDeal(deal);
    setLinesError(null);
    setLines([]);
    setLinesLoading(true);
    try {
      const existing = await crmApi.listDealLines(businessId, deal.id);
      setLines(
        existing.map((ln) => ({
          product_id: ln.product_id ? String(ln.product_id) : "",
          description: ln.description || "",
          quantity: String(ln.quantity ?? 1),
          unit_price: String(ln.unit_price ?? 0),
          discount_percent: String(ln.discount_percent ?? 0),
        }))
      );
    } catch (err) {
      setLinesError(err instanceof Error ? err.message : "خطا در دریافت خطوط");
    } finally {
      setLinesLoading(false);
    }
  }

  function addLine() {
    setLines((prev) => [
      ...prev,
      {
        product_id: "",
        description: "",
        quantity: "1",
        unit_price: "0",
        discount_percent: "0",
      },
    ]);
  }

  function updateLine(idx: number, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  async function saveLines() {
    if (businessId == null || linesDeal == null) return;
    for (const ln of lines) {
      if (!ln.product_id && !ln.description.trim()) {
        setLinesError("هر خط باید کالا یا شرح داشته باشد.");
        return;
      }
      const qty = Number(ln.quantity);
      if (Number.isNaN(qty) || qty <= 0) {
        setLinesError("تعداد هر خط باید بزرگ‌تر از صفر باشد.");
        return;
      }
    }
    setLinesSaving(true);
    setLinesError(null);
    try {
      await crmApi.replaceDealLines(businessId, linesDeal.id, {
        lines: lines.map((ln, idx) => ({
          product_id: ln.product_id ? Number(ln.product_id) : null,
          description: ln.description.trim() || null,
          quantity: Number(ln.quantity),
          unit_price: Number(ln.unit_price || 0),
          discount_percent: Number(ln.discount_percent || 0),
          sort_order: idx,
        })),
      });
      setLinesDeal(null);
      setInfo("خطوط فرصت فروش ذخیره و مبلغ بروزرسانی شد.");
      await loadDeals();
    } catch (err) {
      setLinesError(err instanceof Error ? err.message : "خطا در ذخیره خطوط");
    } finally {
      setLinesSaving(false);
    }
  }

  /* ---------------------------- Convert to invoice ------------------------ */

  function openInvoice(deal: CrmDeal) {
    setInvoiceDeal(deal);
    setInvoiceProforma(true);
    setInvoiceCloseWon(false);
    setInvoiceWonReason(deal.won_reason_code || "");
    setInvoiceWarehouseId("");
    setInvoiceError(null);
  }

  async function submitInvoice() {
    if (businessId == null || invoiceDeal == null) return;
    setInvoiceBusy(true);
    setInvoiceError(null);
    try {
      await crmApi.convertDealToInvoice(businessId, invoiceDeal.id, {
        is_proforma: invoiceProforma,
        close_as_won: invoiceCloseWon,
        won_reason_code: invoiceCloseWon ? invoiceWonReason || null : null,
        warehouse_id: invoiceWarehouseId ? Number(invoiceWarehouseId) : null,
      });
      setInvoiceDeal(null);
      setInfo(
        invoiceProforma
          ? "پیش‌فاکتور از فرصت فروش صادر شد."
          : "فاکتور فروش از فرصت فروش صادر شد."
      );
      await loadDeals();
    } catch (err) {
      setInvoiceError(err instanceof Error ? err.message : "خطا در صدور فاکتور");
    } finally {
      setInvoiceBusy(false);
    }
  }

  if (businessId == null) return null;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <DashboardShell
      pageTitle="فرصت‌های فروش"
      onRefresh={() => void loadDeals()}
      isLoading={loading}
    >
      <div className="space-y-5">
        {processes.length === 0 && !loading && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800">
            <span>
              هیچ پایپلاین فروش (sales_pipeline) تعریف نشده است. برای ثبت فرصت ابتدا
              پایپلاین و مراحل آن را ایجاد کنید.
            </span>
            <Link
              href={buildBusinessPath(businessId, "crm/process-definitions")}
              className="rounded-lg border border-amber-500/40 bg-white px-2.5 py-1 font-medium text-amber-800"
            >
              مدیریت فرایندها
            </Link>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700">
            {info}
          </div>
        )}

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Briefcase className="h-4 w-4 text-primary" />
                فرصت‌های فروش ({formatNumber(total)})
              </CardTitle>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadDeals()}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  به‌روزرسانی
                </button>
                {canAddSection("crm") && (
                  <button
                    type="button"
                    onClick={openCreate}
                    disabled={processes.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    فرصت جدید
                  </button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setSearch(searchInput.trim());
              }}
              className="mb-4 flex flex-wrap items-center gap-2"
            >
              <div className="relative min-w-48 flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="جستجو در عنوان یا نام مشتری..."
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                />
              </div>
              <select
                value={filterProcessId}
                onChange={(e) => {
                  setFilterProcessId(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              >
                <option value="">همه پایپلاین‌ها</option>
                {processes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={filterStageId}
                onChange={(e) => {
                  setFilterStageId(e.target.value);
                  setPage(1);
                }}
                disabled={!filterProcessId}
                className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary disabled:opacity-50"
              >
                <option value="">همه مراحل</option>
                {filterStages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={openOnly}
                  onChange={(e) => {
                    setOpenOnly(e.target.checked);
                    setPage(1);
                  }}
                />
                فقط بازها
              </label>
              <button
                type="submit"
                className="rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
              >
                جستجو
              </button>
            </form>

            {loading ? (
              <div className="flex items-center justify-center py-14">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : deals.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-14 text-center">
                <TrendingUp className="h-10 w-10 text-muted-foreground/40" />
                <p className="text-xs text-muted-foreground">
                  فرصت فروشی یافت نشد. در صورت نیاز فرصت جدید ثبت کنید.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[960px] text-right text-xs">
                  <thead className="border-b bg-secondary/50 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">عنوان / کد</th>
                      <th className="px-3 py-2.5 font-medium">مشتری</th>
                      <th className="px-3 py-2.5 font-medium">مرحله</th>
                      <th className="px-3 py-2.5 font-medium">مبلغ</th>
                      <th className="px-3 py-2.5 font-medium">احتمال</th>
                      <th className="px-3 py-2.5 font-medium">بستن مورد انتظار</th>
                      <th className="px-3 py-2.5 font-medium">پیگیری بعدی</th>
                      <th className="px-3 py-2.5 font-medium">وضعیت</th>
                      <th className="px-3 py-2.5 font-medium">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {deals.map((deal) => (
                      <tr key={deal.id} className="hover:bg-secondary/30">
                        <td className="px-3 py-2.5">
                          <p className="font-medium">{deal.title}</p>
                          {deal.code && (
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {deal.code}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap gap-1">
                            {(deal.tags ?? []).map((tag) => (
                              <span
                                key={tag.id}
                                className="rounded-full px-1.5 py-0.5 text-[9px] text-white"
                                style={{ backgroundColor: tag.color || "#64748b" }}
                              >
                                {tag.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">{deal.person_name || "—"}</td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-full border bg-secondary px-2 py-0.5 text-[10px]">
                            {deal.stage_name || "—"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold">
                          {formatCurrency(deal.amount ?? 0)}
                        </td>
                        <td className="px-3 py-2.5">
                          {deal.probability_percent != null
                            ? `${formatNumber(deal.probability_percent)}٪`
                            : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px]">
                          {formatDate(deal.expected_close_date)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px]">
                          {formatDate(deal.next_follow_up_at)}
                        </td>
                        <td className="px-3 py-2.5">
                          {deal.closed_at ? (
                            <span className="rounded-full border border-slate-500/30 bg-slate-500/10 px-2 py-0.5 text-[10px] text-slate-600">
                              بسته‌شده
                            </span>
                          ) : (
                            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] text-sky-700">
                              باز
                            </span>
                          )}
                          {deal.document_id && (
                            <p className="mt-1 text-[10px] text-emerald-700">
                              فاکتور #{deal.document_id}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1">
                            {busyId === deal.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            ) : (
                              <>
                                {canAddSection("crm") && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEdit(deal)}
                                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                      title="ویرایش"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void openLines(deal)}
                                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                                      title="خطوط فرصت"
                                    >
                                      <ListPlus className="h-3.5 w-3.5" />
                                    </button>
                                    {!deal.document_id && (
                                      <button
                                        type="button"
                                        onClick={() => openInvoice(deal)}
                                        className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-500/10"
                                        title="تبدیل به فاکتور"
                                      >
                                        <FileText className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </>
                                )}
                                {canDeleteSection("crm") && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(deal)}
                                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                                    title="حذف"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!loading && total > 0 && (
              <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                <span>
                  نمایش {formatNumber((page - 1) * PAGE_SIZE + 1)} تا{" "}
                  {formatNumber(Math.min(page * PAGE_SIZE, total))} از{" "}
                  {formatNumber(total)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
                  >
                    قبلی
                  </button>
                  <span>
                    {formatNumber(page)} / {formatNumber(totalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
                  >
                    بعدی
                  </button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                {editing ? "ویرایش فرصت فروش" : "فرصت فروش جدید"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!editing ? (
                <div>
                  <label className="mb-1 block text-xs font-medium">مشتری *</label>
                  {selectedPerson ? (
                    <div className="flex items-center justify-between rounded-xl border bg-secondary/40 px-3 py-2 text-xs">
                      <span>{personLabel(selectedPerson)}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPerson(null)}
                        className="text-muted-foreground hover:text-rose-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <input
                        type="text"
                        value={personSearch}
                        onChange={(e) => setPersonSearch(e.target.value)}
                        placeholder="جستجوی نام مشتری..."
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      />
                      {personResults.length > 0 && (
                        <div className="mt-1 max-h-40 overflow-y-auto rounded-xl border bg-white shadow-sm">
                          {personResults.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setSelectedPerson(p);
                                setPersonSearch("");
                                setPersonResults([]);
                              }}
                              className="block w-full px-3 py-2 text-right text-xs hover:bg-secondary"
                            >
                              {personLabel(p)}
                              {p.mobile ? (
                                <span className="mr-2 font-mono text-[10px] text-muted-foreground">
                                  {p.mobile}
                                </span>
                              ) : null}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-secondary/40 px-3 py-2 text-xs">
                  مشتری: <strong>{editing.person_name || "—"}</strong>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    پایپلاین فروش *
                  </label>
                  <select
                    value={formProcessId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormProcessId(val);
                      const first = val ? stagesByDef[Number(val)]?.[0] : undefined;
                      setFormStageId(first ? String(first.id) : "");
                    }}
                    disabled={Boolean(editing)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary disabled:opacity-60"
                  >
                    <option value="">انتخاب پایپلاین...</option>
                    {processes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">مرحله *</label>
                  <select
                    value={formStageId}
                    onChange={(e) => setFormStageId(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">انتخاب مرحله...</option>
                    {formStages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.is_win ? " (برد)" : s.is_lost ? " (باخت)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {editing && selectedStage?.is_win && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">دلیل برد *</label>
                    <select
                      value={formWonReason}
                      onChange={(e) => setFormWonReason(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    >
                      <option value="">انتخاب دلیل برد...</option>
                      {wonReasons.map((r) => (
                        <option key={r.id} value={r.code}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {editing && selectedStage?.is_lost && (
                  <div>
                    <label className="mb-1 block text-xs font-medium">دلیل باخت *</label>
                    <select
                      value={formLostReason}
                      onChange={(e) => setFormLostReason(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    >
                      <option value="">انتخاب دلیل باخت...</option>
                      {lostReasons.map((r) => (
                        <option key={r.id} value={r.code}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">عنوان *</label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">مبلغ *</label>
                  <input
                    type="number"
                    min={0}
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    احتمال موفقیت (٪)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formProbability}
                    onChange={(e) => setFormProbability(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    تاریخ بستن مورد انتظار
                  </label>
                  <input
                    type="date"
                    value={formExpectedClose}
                    onChange={(e) => setFormExpectedClose(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    پیگیری بعدی
                  </label>
                  <input
                    type="datetime-local"
                    value={formFollowUp}
                    onChange={(e) => setFormFollowUp(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">توضیحات</label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder={
                      editing
                        ? "برای تغییر توضیحات مقدار جدید وارد کنید"
                        : undefined
                    }
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">برچسب‌ها</label>
                  {tags.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">
                      برچسبی تعریف نشده است.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag) => {
                        const checked = formTagIds.includes(tag.id);
                        return (
                          <label
                            key={tag.id}
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                              checked
                                ? "border-primary bg-primary/10 text-primary"
                                : "text-muted-foreground"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="hidden"
                              checked={checked}
                              onChange={(e) =>
                                setFormTagIds((prev) =>
                                  e.target.checked
                                    ? [...prev, tag.id]
                                    : prev.filter((id) => id !== tag.id)
                                )
                              }
                            />
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: tag.color || "#64748b" }}
                            />
                            {tag.name}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? "بروزرسانی" : "ثبت فرصت"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deal lines modal */}
      {linesDeal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setLinesDeal(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                خطوط فرصت: {linesDeal.title}
              </h3>
              <button
                type="button"
                onClick={() => setLinesDeal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {linesError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {linesError}
              </div>
            )}

            {linesLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : (
              <div className="space-y-3">
                {lines.length === 0 && (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    خطی ثبت نشده است. برای صدور فاکتور حداقل یک خط دارای کالا لازم است.
                  </p>
                )}
                {lines.map((ln, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border p-3 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[10px] text-muted-foreground">
                        کالا (اختیاری)
                      </label>
                      <select
                        value={ln.product_id}
                        onChange={(e) => {
                          const pid = e.target.value;
                          const prod = products.find((p) => String(p.id) === pid);
                          updateLine(idx, {
                            product_id: pid,
                            description:
                              ln.description ||
                              (prod ? prod.name : ""),
                            unit_price:
                              prod && (!ln.unit_price || ln.unit_price === "0")
                                ? String(prod.price_sell ?? 0)
                                : ln.unit_price,
                          });
                        }}
                        className="w-full rounded-lg border bg-background px-2 py-1.5 text-[11px] outline-none focus:border-primary"
                      >
                        <option value="">بدون کالا</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[10px] text-muted-foreground">
                        شرح
                      </label>
                      <input
                        type="text"
                        value={ln.description}
                        onChange={(e) => updateLine(idx, { description: e.target.value })}
                        className="w-full rounded-lg border bg-background px-2 py-1.5 text-[11px] outline-none focus:border-primary"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="mb-1 block text-[10px] text-muted-foreground">
                        تعداد
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={ln.quantity}
                        onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                        className="w-full rounded-lg border bg-background px-2 py-1.5 font-mono text-[11px] outline-none focus:border-primary"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[10px] text-muted-foreground">
                        فی
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={ln.unit_price}
                        onChange={(e) => updateLine(idx, { unit_price: e.target.value })}
                        className="w-full rounded-lg border bg-background px-2 py-1.5 font-mono text-[11px] outline-none focus:border-primary"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="mb-1 block text-[10px] text-muted-foreground">
                        تخفیف٪
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={ln.discount_percent}
                        onChange={(e) =>
                          updateLine(idx, { discount_percent: e.target.value })
                        }
                        className="w-full rounded-lg border bg-background px-2 py-1.5 font-mono text-[11px] outline-none focus:border-primary"
                      />
                    </div>
                    <div className="flex items-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="w-full rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                        title="حذف خط"
                      >
                        <Trash2 className="h-3.5 w-3.5 mx-auto" />
                      </button>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addLine}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                >
                  <Plus className="h-3.5 w-3.5" />
                  افزودن خط
                </button>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setLinesDeal(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={linesSaving || linesLoading}
                onClick={() => void saveLines()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {linesSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                ذخیره خطوط
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Convert to invoice modal */}
      {invoiceDeal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setInvoiceDeal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                تبدیل به فاکتور: {invoiceDeal.title}
              </h3>
              <button
                type="button"
                onClick={() => setInvoiceDeal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {invoiceError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {invoiceError}
              </div>
            )}

            <div className="space-y-4 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={invoiceProforma}
                  onChange={(e) => setInvoiceProforma(e.target.checked)}
                />
                صدور پیش‌فاکتور (در صورت عدم انتخاب، فاکتور قطعی صادر می‌شود)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={invoiceCloseWon}
                  onChange={(e) => setInvoiceCloseWon(e.target.checked)}
                />
                بستن فرصت به‌عنوان برد
              </label>
              {invoiceCloseWon && (
                <div>
                  <label className="mb-1 block font-medium">دلیل برد</label>
                  <select
                    value={invoiceWonReason}
                    onChange={(e) => setInvoiceWonReason(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">انتخاب دلیل برد...</option>
                    {wonReasons.map((r) => (
                      <option key={r.id} value={r.code}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block font-medium">
                  شناسه انبار (اختیاری)
                </label>
                <input
                  type="number"
                  min={0}
                  value={invoiceWarehouseId}
                  onChange={(e) => setInvoiceWarehouseId(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                />
              </div>
              <p className="rounded-lg bg-secondary/60 px-3 py-2 text-[11px] text-muted-foreground">
                برای صدور فاکتور، فرصت باید حداقل یک خط دارای کالا داشته باشد. مبلغ و خطوط
                از خطوط فرصت فروش ساخته می‌شوند.
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setInvoiceDeal(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={invoiceBusy}
                onClick={() => void submitInvoice()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {invoiceBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                صدور فاکتور
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
