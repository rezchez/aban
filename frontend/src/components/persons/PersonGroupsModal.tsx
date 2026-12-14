"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Network,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { personsApi } from "@/lib/api/persons";
import type { PersonGroupRecord } from "@/types/person";

interface PersonGroupsModalProps {
  open: boolean;
  businessId: number;
  groups: PersonGroupRecord[];
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

const PREFIX_CHOICES = [
  "",
  "آقای",
  "خانم",
  "شرکت",
  "دکتر",
  "مهندس",
  "موسسه",
  "اداره",
  "سازمان",
  "بنیاد",
  "انجمن",
];

export function PersonGroupsModal({
  open,
  businessId,
  groups,
  onClose,
  onUpdated,
}: PersonGroupsModalProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [showDefaults, setShowDefaults] = useState(false);
  const [legalEntityType, setLegalEntityType] = useState<"natural" | "legal">("natural");
  const [namePrefix, setNamePrefix] = useState("");
  const [commissionSalePercent, setCommissionSalePercent] = useState("");
  const [commissionReturnPercent, setCommissionReturnPercent] = useState("");
  const [creditLimit, setCreditLimit] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function resetForm() {
    setName("");
    setCode("");
    setSortOrder("0");
    setDescription("");
    setIsActive(true);
    setLegalEntityType("natural");
    setNamePrefix("");
    setCommissionSalePercent("");
    setCommissionReturnPercent("");
    setCreditLimit("");
    setShowDefaults(false);
    setEditingId(null);
    setError(null);
  }

  function startEdit(group: PersonGroupRecord) {
    setEditingId(group.id);
    setName(group.name ?? group.title ?? "");
    setCode(group.code != null ? String(group.code) : "");
    setSortOrder(group.sort_order != null ? String(group.sort_order) : "0");
    setDescription(group.description ?? "");
    setIsActive(group.is_active ?? true);

    const defaults = group.profile_defaults ?? {};
    setLegalEntityType(
      defaults.legal_entity_type === "legal" ? "legal" : "natural"
    );
    setNamePrefix(
      typeof defaults.name_prefix === "string" ? defaults.name_prefix : ""
    );
    setCommissionSalePercent(
      defaults.commission_sale_percent != null
        ? String(defaults.commission_sale_percent)
        : ""
    );
    setCommissionReturnPercent(
      defaults.commission_sales_return_percent != null
        ? String(defaults.commission_sales_return_percent)
        : ""
    );
    setCreditLimit(
      defaults.credit_limit != null ? String(defaults.credit_limit) : ""
    );
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("نام گروه الزامی است");
      return;
    }

    const profileDefaults: Record<string, unknown> = {
      legal_entity_type: legalEntityType,
    };
    if (namePrefix) profileDefaults.name_prefix = namePrefix;
    if (commissionSalePercent.trim()) {
      profileDefaults.commission_sale_percent = Number(commissionSalePercent);
    }
    if (commissionReturnPercent.trim()) {
      profileDefaults.commission_sales_return_percent = Number(
        commissionReturnPercent
      );
    }
    if (creditLimit.trim()) {
      profileDefaults.credit_limit = Number(creditLimit);
    }

    const payload = {
      name: trimmed,
      code: code.trim() || undefined,
      description: description.trim() || undefined,
      sort_order: Number(sortOrder) || 0,
      is_active: isActive,
      profile_defaults: profileDefaults,
    };

    setSaving(true);
    setError(null);
    try {
      if (editingId != null) {
        await personsApi.updatePersonGroup(businessId, editingId, payload);
      } else {
        await personsApi.createPersonGroup(businessId, payload);
      }
      resetForm();
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره گروه");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(group: PersonGroupRecord) {
    const label = group.name ?? group.title ?? `گروه ${group.id}`;
    if (!window.confirm(`حذف گروه «${label}»؟`)) return;

    setDeletingId(group.id);
    setError(null);
    try {
      await personsApi.deletePersonGroup(businessId, group.id);
      if (editingId === group.id) {
        resetForm();
      }
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف گروه");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border bg-card shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">
              مدیریت گروه‌های اشخاص
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-400">
              {error}
            </div>
          )}

          {/* Create / Edit Form */}
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-xl border bg-muted/20 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
                {editingId != null ? "ویرایش گروه" : "افزودن گروه جدید"}
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-primary"
                />
                فعال
              </label>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                placeholder="نام گروه *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary sm:col-span-2"
              />
              <input
                type="text"
                placeholder="کد گروه"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                placeholder="توضیحات (اختیاری)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary sm:col-span-2"
              />
              <input
                type="number"
                placeholder="ترتیب نمایش"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
              />
            </div>

            {/* Collapsible Profile Defaults */}
            <div className="rounded-xl border bg-background/60 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowDefaults((prev) => !prev)}
                className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <span>مقادیر پیش‌فرض اشخاص این گروه</span>
                {showDefaults ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
              {showDefaults && (
                <div className="grid gap-2.5 border-t p-3 sm:grid-cols-2">
                  <select
                    value={legalEntityType}
                    onChange={(e) =>
                      setLegalEntityType(
                        e.target.value === "legal" ? "legal" : "natural"
                      )
                    }
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="natural">نوع حقوقی: حقیقی</option>
                    <option value="legal">نوع حقوقی: حقوقی</option>
                  </select>
                  <select
                    value={namePrefix}
                    onChange={(e) => setNamePrefix(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">پیشوند: بدون پیشوند</option>
                    {PREFIX_CHOICES.filter(Boolean).map((p) => (
                      <option key={p} value={p}>
                        پیشوند: {p}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    placeholder="درصد پورسانت فروش"
                    value={commissionSalePercent}
                    onChange={(e) => setCommissionSalePercent(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                  <input
                    type="number"
                    placeholder="درصد پورسانت برگشت از فروش"
                    value={commissionReturnPercent}
                    onChange={(e) => setCommissionReturnPercent(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                  <input
                    type="number"
                    placeholder="سقف اعتبار (ریال)"
                    value={creditLimit}
                    onChange={(e) => setCreditLimit(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary sm:col-span-2"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {editingId != null && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border bg-background px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted"
                >
                  انصراف
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {editingId != null ? "ذخیره تغییرات" : "افزودن گروه"}
              </button>
            </div>
          </form>

          {/* Groups List */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-muted-foreground">
              لیست گروه‌ها ({groups.length})
            </div>
            {groups.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground rounded-xl border border-dashed">
                هنوز گروهی ثبت نشده است.
              </div>
            ) : (
              groups.map((group) => (
                <div
                  key={group.id}
                  className="flex items-center justify-between gap-3 rounded-xl border bg-background px-3.5 py-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-foreground truncate">
                        {group.name ?? group.title ?? `گروه ${group.id}`}
                      </span>
                      {group.code != null && String(group.code) !== "" && (
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          کد: {group.code}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          group.is_active === false
                            ? "bg-muted text-muted-foreground"
                            : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                        }`}
                      >
                        {group.is_active === false ? "غیرفعال" : "فعال"}
                      </span>
                    </div>
                    {group.description && (
                      <div className="text-[11px] text-muted-foreground truncate">
                        {group.description}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(group)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="ویرایش"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === group.id}
                      onClick={() => void handleDelete(group)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-500/10 disabled:opacity-40"
                      title="حذف"
                    >
                      {deletingId === group.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
