"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Layers, ListOrdered, Sparkles, X } from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import { JalaliDatePicker } from "@/components/common/JalaliDatePicker";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toApiDate } from "@/lib/jalali";

type OrganizationTab = "renumber" | "standardize" | "merge";

interface DocumentOrganizationModalProps {
  open: boolean;
  onClose: () => void;
  businessId: number | string;
  fiscalYearId: number | null | undefined;
  fiscalYearTitle?: string;
  selectedDocumentIds: number[];
  initialTab?: OrganizationTab;
  onCompleted: () => void;
}

const DOC_TYPE_OPTIONS = [
  { value: "all", label: "همه انواع سند" },
  { value: "manual", label: "سند دستی" },
  { value: "receipt", label: "دریافت" },
  { value: "payment", label: "پرداخت" },
  { value: "sell", label: "فروش" },
  { value: "buy", label: "خرید" },
];

const MERGE_DOC_TYPE_OPTIONS = DOC_TYPE_OPTIONS.filter((o) => o.value !== "all");

export function DocumentOrganizationModal({
  open,
  onClose,
  businessId,
  fiscalYearId,
  fiscalYearTitle,
  selectedDocumentIds,
  initialTab = "renumber",
  onCompleted,
}: DocumentOrganizationModalProps) {
  const [tab, setTab] = useState<OrganizationTab>(initialTab);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Renumber state
  const [renumberStart, setRenumberStart] = useState("1");
  const [renumberDocType, setRenumberDocType] = useState("all");
  const [renumberFromDate, setRenumberFromDate] = useState("");
  const [renumberToDate, setRenumberToDate] = useState("");

  // Standardize state
  const [stdFromDate, setStdFromDate] = useState("");
  const [stdToDate, setStdToDate] = useState("");

  // Merge state
  const [mergeMode, setMergeMode] = useState<string>(
    selectedDocumentIds.length >= 2 ? "selected" : "by_date_and_type"
  );
  const [mergeDocType, setMergeDocType] = useState("receipt");
  const [mergeFromDate, setMergeFromDate] = useState("");
  const [mergeToDate, setMergeToDate] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    setSuccessMsg(null);
    setMergeMode(selectedDocumentIds.length >= 2 ? "selected" : "by_date_and_type");
  }, [open, initialTab, selectedDocumentIds.length]);

  if (!open) return null;

  const fyLabel = fiscalYearTitle || (fiscalYearId ? `#${fiscalYearId}` : "جاری");

  const handleRenumber = async () => {
    if (!fiscalYearId) {
      setError("سال مالی فعالی انتخاب نشده است.");
      return;
    }
    const startNumber = Math.max(1, Number.parseInt(renumberStart.trim(), 10) || 1);
    setConfirmState({
      title: "تأیید شماره‌گذاری مجدد اسناد",
      description: `آیا از اجرای شماره‌گذاری مجدد اسناد سال مالی «${fyLabel}» از شماره ${startNumber} اطمینان دارید؟\nاین عملیات شماره اسناد را بر اساس تاریخ وقوع مجدداً مرتب و صعودی خواهد کرد.`,
      onConfirm: () => executeRenumber(startNumber),
    });
  };

  const executeRenumber = async (startNumber: number) => {

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/v1/businesses/${businessId}/documents/renumber`, {
        method: "POST",
        body: JSON.stringify({
          fiscal_year_id: fiscalYearId,
          start_number: startNumber,
          ...(renumberFromDate ? { from_date: toApiDate(renumberFromDate) } : {}),
          ...(renumberToDate ? { to_date: toApiDate(renumberToDate) } : {}),
          ...(renumberDocType !== "all" ? { document_types: [renumberDocType] } : {}),
        }),
      });
      setSuccessMsg("شماره‌گذاری مجدد اسناد با موفقیت انجام شد.");
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در شماره‌گذاری مجدد اسناد");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStandardize = async () => {
    if (!fiscalYearId) {
      setError("سال مالی فعالی انتخاب نشده است.");
      return;
    }
    setConfirmState({
      title: "تأیید استانداردسازی چینش اسناد",
      description: `آیا از استانداردسازی چینش اسناد سال مالی «${fyLabel}» اطمینان دارید؟\nاسناد به ترتیب تاریخ وقوع مرتب شده و توالی شماره‌ها بازتنظیم خواهد شد.`,
      onConfirm: executeStandardize,
    });
  };

  const executeStandardize = async () => {

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/v1/businesses/${businessId}/documents/standardize-order`, {
        method: "POST",
        body: JSON.stringify({
          fiscal_year_id: fiscalYearId,
          ...(stdFromDate ? { from_date: toApiDate(stdFromDate) } : {}),
          ...(stdToDate ? { to_date: toApiDate(stdToDate) } : {}),
        }),
      });
      setSuccessMsg("استانداردسازی چینش اسناد با موفقیت انجام شد.");
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در استانداردسازی چینش اسناد");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMerge = async () => {
    if (!fiscalYearId) {
      setError("سال مالی فعالی انتخاب نشده است.");
      return;
    }
    if (mergeMode === "selected" && selectedDocumentIds.length < 2) {
      setError("برای ادغام دستی، حداقل ۲ سند را از جدول انتخاب کنید.");
      return;
    }
    const confirmText =
      mergeMode === "selected"
        ? `آیا از ادغام ${selectedDocumentIds.length} سند انتخاب‌شده در یک سند اطمینان دارید؟`
        : mergeMode === "by_date"
          ? "آیا از ادغام اسناد هم‌تاریخ در یک سند تجمیعی اطمینان دارید؟"
          : mergeMode === "by_type"
            ? `آیا از ادغام اسناد هم‌نوع (${mergeDocType}) در یک سند تجمیعی اطمینان دارید؟`
            : "آیا از ادغام اسناد بر اساس تاریخ و نوع سند اطمینان دارید؟";

    setConfirmState({
      title: "تأیید ادغام اسناد",
      description: confirmText,
      onConfirm: executeMerge,
    });
  };

  const executeMerge = async () => {

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/v1/businesses/${businessId}/documents/merge`, {
        method: "POST",
        body: JSON.stringify({
          fiscal_year_id: fiscalYearId,
          merge_mode: mergeMode,
          ...(mergeMode === "selected" ? { document_ids: selectedDocumentIds } : {}),
          ...(mergeMode === "by_type" || mergeMode === "by_date_and_type"
            ? { document_type: mergeDocType }
            : {}),
          ...(mergeFromDate ? { from_date: toApiDate(mergeFromDate) } : {}),
          ...(mergeToDate ? { to_date: toApiDate(mergeToDate) } : {}),
        }),
      });
      setSuccessMsg("ادغام اسناد با موفقیت انجام شد.");
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ادغام اسناد");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">مرتب‌سازی و مدیریت اسناد حسابداری</h2>
            <p className="mt-0.5 text-xs text-slate-500">سال مالی: {fyLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-100 px-5 pt-2">
          <button
            type="button"
            onClick={() => {
              setTab("renumber");
              setError(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
              tab === "renumber"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" />
            شماره‌گذاری مجدد
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("standardize");
              setError(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
              tab === "standardize"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            استانداردسازی چینش
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("merge");
              setError(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
              tab === "merge"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            ادغام اسناد
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {tab === "renumber" && (
            <div className="space-y-3">
              <p className="rounded-lg bg-slate-50 p-3 leading-relaxed text-slate-600">
                این عملیات اسناد را به ترتیب تاریخ وقوع مرتب کرده و کدهای اسناد را از شماره شروع
                انتخابی به ترتیب و بدون فاصله بازنویسی می‌کند.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">شماره شروع</label>
                  <input
                    type="number"
                    min={1}
                    value={renumberStart}
                    onChange={(e) => setRenumberStart(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">نوع سند</label>
                  <select
                    value={renumberDocType}
                    onChange={(e) => setRenumberDocType(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
                  >
                    {DOC_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">از تاریخ (اختیاری)</label>
                  <JalaliDatePicker
                    value={renumberFromDate}
                    onChange={setRenumberFromDate}
                    placeholder="از تاریخ (مثال: 1405/01/01)"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">تا تاریخ (اختیاری)</label>
                  <JalaliDatePicker
                    value={renumberToDate}
                    onChange={setRenumberToDate}
                    placeholder="تا تاریخ (مثال: 1405/12/29)"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRenumber()}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? "در حال اجرا..." : "اجرای شماره‌گذاری مجدد"}
                </button>
              </div>
            </div>
          )}

          {tab === "standardize" && (
            <div className="space-y-3">
              <p className="rounded-lg bg-slate-50 p-3 leading-relaxed text-slate-600">
                استانداردسازی چینش، اسناد را بر اساس تاریخ وقوع مرتب کرده و توالی شماره‌های اسناد را
                در سال مالی انتخاب‌شده بازتنظیم می‌کند.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">از تاریخ (اختیاری)</label>
                  <JalaliDatePicker
                    value={stdFromDate}
                    onChange={setStdFromDate}
                    placeholder="از تاریخ (مثال: 1405/01/01)"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">تا تاریخ (اختیاری)</label>
                  <JalaliDatePicker
                    value={stdToDate}
                    onChange={setStdToDate}
                    placeholder="تا تاریخ (مثال: 1405/12/29)"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleStandardize()}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? "در حال اجرا..." : "اجرای استانداردسازی چینش"}
                </button>
              </div>
            </div>
          )}

          {tab === "merge" && (
            <div className="space-y-3">
              <p className="rounded-lg bg-slate-50 p-3 leading-relaxed text-slate-600">
                اسناد انتخاب‌شده یا اسناد هم‌تاریخ / هم‌نوع را در یک سند تجمیعی ادغام کنید.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-medium text-slate-700">روش ادغام</label>
                  <select
                    value={mergeMode}
                    onChange={(e) => setMergeMode(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
                  >
                    <option value="selected">
                      ادغام اسناد انتخاب‌شده ({selectedDocumentIds.length.toLocaleString("fa-IR")} سند)
                    </option>
                    <option value="by_date_and_type">بر اساس تاریخ و نوع سند</option>
                    <option value="by_date">بر اساس تاریخ</option>
                    <option value="by_type">بر اساس نوع سند</option>
                  </select>
                </div>

                {(mergeMode === "by_type" || mergeMode === "by_date_and_type") && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-slate-700">نوع سند</label>
                    <select
                      value={mergeDocType}
                      onChange={(e) => setMergeDocType(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-blue-400"
                    >
                      {MERGE_DOC_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {mergeMode !== "selected" && (
                  <>
                    <div>
                      <label className="mb-1 block font-medium text-slate-700">از تاریخ (اختیاری)</label>
                      <JalaliDatePicker
                        value={mergeFromDate}
                        onChange={setMergeFromDate}
                        placeholder="از تاریخ (مثال: 1405/01/01)"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-slate-700">تا تاریخ (اختیاری)</label>
                      <JalaliDatePicker
                        value={mergeToDate}
                        onChange={setMergeToDate}
                        placeholder="تا تاریخ (مثال: 1405/12/29)"
                      />
                    </div>
                  </>
                )}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleMerge()}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? "در حال ادغام..." : "اجرای ادغام اسناد"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <AlertDialog
        open={Boolean(confirmState)}
        onOpenChange={(isOpen) => {
          if (!isOpen && !submitting) setConfirmState(null);
        }}
      >
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmState?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirmState?.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction
              disabled={submitting}
              onClick={() => {
                if (!confirmState) return;
                const action = confirmState.onConfirm;
                setConfirmState(null);
                void action();
              }}
            >
              تأیید و اجرا
            </AlertDialogAction>
            <AlertDialogCancel
              disabled={submitting}
              onClick={() => setConfirmState(null)}
            >
              انصراف
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
