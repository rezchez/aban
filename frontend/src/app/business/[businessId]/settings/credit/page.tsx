"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  UserSearch,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { buildBusinessPath } from "@/lib/business-route";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { personsApi } from "@/lib/api/persons";
import type { PersonRecord } from "@/types/person";
import {
  createInstallmentPlan,
  deleteInstallmentPlan,
  getCreditSettings,
  getPersonCredit,
  listInstallmentPlans,
  updateCreditSettings,
  updateInstallmentPlan,
  updatePersonCredit,
  type CreditSettings,
  type InstallmentPlan,
  type PersonCredit,
} from "@/lib/api/business-settings";

function numOrNull(v: string): number | null {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function personLabel(p: PersonRecord): string {
  return (
    p.alias_name ||
    p.nikename ||
    p.name ||
    `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() ||
    p.company_name ||
    p.company ||
    `شخص #${p.id}`
  );
}

interface PlanFormState {
  name: string;
  method: string;
  num_installments: string;
  period_days: string;
  down_payment_percent: string;
  interest_rate: string;
  late_fee_rate: string;
  issue_fee: string;
  description: string;
  is_active: boolean;
}

const EMPTY_PLAN_FORM: PlanFormState = {
  name: "",
  method: "flat",
  num_installments: "4",
  period_days: "30",
  down_payment_percent: "",
  interest_rate: "",
  late_fee_rate: "",
  issue_fee: "",
  description: "",
  is_active: true,
};

export default function CreditSettingsPage() {
  const { businessId } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [settings, setSettings] = useState<CreditSettings | null>(null);
  const [isEnabled, setIsEnabled] = useState(false);
  const [defaultLimit, setDefaultLimit] = useState("");
  const [graceDays, setGraceDays] = useState("");
  const [lateFeeRate, setLateFeeRate] = useState("");
  const [autoBlockDays, setAutoBlockDays] = useState("");
  const [strategy, setStrategy] = useState("single-default");
  const [savingSettings, setSavingSettings] = useState(false);

  const [plans, setPlans] = useState<InstallmentPlan[]>([]);
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
  const [planForm, setPlanForm] = useState<PlanFormState>(EMPTY_PLAN_FORM);
  const [savingPlan, setSavingPlan] = useState(false);

  const [personQuery, setPersonQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<PersonRecord[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<PersonRecord | null>(null);
  const [personCredit, setPersonCredit] = useState<PersonCredit | null>(null);
  const [loadingPersonCredit, setLoadingPersonCredit] = useState(false);
  const [personLimit, setPersonLimit] = useState("");
  const [checkMode, setCheckMode] = useState<"inherit" | "true" | "false">("inherit");
  const [savingPerson, setSavingPerson] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, planList] = await Promise.all([
        getCreditSettings(businessId),
        listInstallmentPlans(businessId),
      ]);
      setSettings(s);
      setIsEnabled(Boolean(s.is_enabled));
      setDefaultLimit(s.default_limit != null ? String(s.default_limit) : "");
      setGraceDays(s.grace_days != null ? String(s.grace_days) : "");
      setLateFeeRate(s.late_fee_rate != null ? String(s.late_fee_rate) : "");
      setAutoBlockDays(
        s.auto_block_after_days != null ? String(s.auto_block_after_days) : ""
      );
      setStrategy(s.strategy || "single-default");
      setPlans(planList);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت تنظیمات اعتبار");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    try {
      const saved = await updateCreditSettings(businessId, {
        is_enabled: isEnabled,
        default_limit: numOrNull(defaultLimit),
        grace_days: numOrNull(graceDays),
        late_fee_rate: numOrNull(lateFeeRate),
        auto_block_after_days: numOrNull(autoBlockDays),
        strategy,
      });
      setSettings(saved);
      showToast("تنظیمات اعتبار ذخیره شد");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات اعتبار");
    } finally {
      setSavingSettings(false);
    }
  }

  function resetPlanForm() {
    setEditingPlanId(null);
    setPlanForm(EMPTY_PLAN_FORM);
  }

  function startEditPlan(p: InstallmentPlan) {
    setEditingPlanId(p.id);
    setPlanForm({
      name: p.name,
      method: p.method || "flat",
      num_installments: String(p.num_installments ?? 1),
      period_days: String(p.period_days ?? 30),
      down_payment_percent: p.down_payment_percent != null ? String(p.down_payment_percent) : "",
      interest_rate: p.interest_rate != null ? String(p.interest_rate) : "",
      late_fee_rate: p.late_fee_rate != null ? String(p.late_fee_rate) : "",
      issue_fee: p.issue_fee != null ? String(p.issue_fee) : "",
      description: p.description ?? "",
      is_active: Boolean(p.is_active),
    });
  }

  async function handleSavePlan(e: FormEvent) {
    e.preventDefault();
    if (!planForm.name.trim()) {
      setError("نام پلن اقساطی الزامی است");
      return;
    }
    const installments = numOrNull(planForm.num_installments);
    if (installments == null || installments <= 0) {
      setError("تعداد اقساط باید بزرگ‌تر از صفر باشد");
      return;
    }
    setSavingPlan(true);
    setError(null);
    try {
      const payload = {
        name: planForm.name.trim(),
        method: planForm.method,
        num_installments: Math.round(installments),
        period_days: Math.max(1, Math.round(numOrNull(planForm.period_days) ?? 30)),
        down_payment_percent: numOrNull(planForm.down_payment_percent),
        interest_rate: numOrNull(planForm.interest_rate),
        late_fee_rate: numOrNull(planForm.late_fee_rate),
        issue_fee: numOrNull(planForm.issue_fee),
        description: planForm.description.trim() || null,
        is_active: planForm.is_active,
      };
      if (editingPlanId != null) {
        await updateInstallmentPlan(businessId, editingPlanId, payload);
        showToast("پلن اقساطی ویرایش شد");
      } else {
        await createInstallmentPlan(businessId, payload);
        showToast("پلن اقساطی ایجاد شد");
      }
      resetPlanForm();
      const list = await listInstallmentPlans(businessId);
      setPlans(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره پلن اقساطی");
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleDeletePlan(p: InstallmentPlan) {
    if (!window.confirm(`پلن «${p.name}» حذف شود؟`)) return;
    setError(null);
    try {
      await deleteInstallmentPlan(businessId, p.id);
      showToast("پلن اقساطی حذف شد");
      if (editingPlanId === p.id) resetPlanForm();
      setPlans(await listInstallmentPlans(businessId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف پلن اقساطی");
    }
  }

  async function handleSearchPersons(e?: FormEvent) {
    e?.preventDefault();
    if (!personQuery.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await personsApi.listPersons(businessId, {
        search: personQuery.trim(),
        limit: 10,
      });
      setSearchResults(res.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در جستجوی اشخاص");
    } finally {
      setSearching(false);
    }
  }

  async function handleSelectPerson(p: PersonRecord) {
    setSelectedPerson(p);
    setPersonCredit(null);
    setLoadingPersonCredit(true);
    setError(null);
    try {
      const credit = await getPersonCredit(businessId, p.id);
      setPersonCredit(credit);
      setPersonLimit(credit.credit_limit != null ? String(credit.credit_limit) : "");
      setCheckMode(
        credit.credit_check_enabled === null || credit.credit_check_enabled === undefined
          ? "inherit"
          : credit.credit_check_enabled
          ? "true"
          : "false"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت اعتبار شخص");
    } finally {
      setLoadingPersonCredit(false);
    }
  }

  async function handleSavePersonCredit(e: FormEvent) {
    e.preventDefault();
    if (!selectedPerson) return;
    setSavingPerson(true);
    setError(null);
    try {
      const updated = await updatePersonCredit(businessId, selectedPerson.id, {
        credit_limit: numOrNull(personLimit),
        credit_check_enabled:
          checkMode === "inherit" ? null : checkMode === "true",
      });
      setPersonCredit(updated);
      showToast("اعتبار شخص ذخیره شد");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره اعتبار شخص");
    } finally {
      setSavingPerson(false);
    }
  }

  return (
    <DashboardShell pageTitle="تنظیمات اعتبار مشتریان">
      <div dir="rtl" className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <CreditCard className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">تنظیمات اعتبار مشتریان</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                سقف اعتبار پیش‌فرض، مهلت و جریمه دیرکرد، پلن‌های اقساطی و اعتبار اختصاصی اشخاص
              </p>
            </div>
          </div>
          <Link
            href={buildBusinessPath(businessId, "settings")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowRight className="h-4 w-4" />
            بازگشت به تنظیمات
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-slate-500" />
          </div>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">تنظیمات کلی اعتبار</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-800">فعال بودن کنترل اعتبار</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        در صورت فعال بودن، هنگام فروش اقساطی/نسیه سقف اعتبار مشتری بررسی می‌شود.
                      </p>
                    </div>
                    <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <Label className="mb-1 block">سقف اعتبار پیش‌فرض</Label>
                      <Input
                        value={defaultLimit}
                        onChange={(e) => setDefaultLimit(e.target.value)}
                        dir="ltr"
                        placeholder="مثال: 50000000"
                      />
                    </div>
                    <div>
                      <Label className="mb-1 block">مهلت پرداخت (روز)</Label>
                      <Input
                        value={graceDays}
                        onChange={(e) => setGraceDays(e.target.value)}
                        dir="ltr"
                      />
                    </div>
                    <div>
                      <Label className="mb-1 block">نرخ جریمه دیرکرد (٪)</Label>
                      <Input
                        value={lateFeeRate}
                        onChange={(e) => setLateFeeRate(e.target.value)}
                        dir="ltr"
                      />
                    </div>
                    <div>
                      <Label className="mb-1 block">مسدودسازی خودکار پس از (روز)</Label>
                      <Input
                        value={autoBlockDays}
                        onChange={(e) => setAutoBlockDays(e.target.value)}
                        dir="ltr"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="mb-1 block">استراتژی اعتبار</Label>
                      <select
                        value={strategy}
                        onChange={(e) => setStrategy(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                      >
                        <option value="single-default">سقف پیش‌فرض یکنواخت</option>
                        <option value="by-group">بر اساس گروه / نقش</option>
                        <option value="per-user">سقف اختصاصی برای هر شخص</option>
                      </select>
                    </div>
                    {settings?.business_id != null && (
                      <div className="flex items-end justify-end">
                        <button
                          type="submit"
                          disabled={savingSettings}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                        >
                          {savingSettings ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          ذخیره تنظیمات
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">پلن‌های اقساطی</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <form
                  onSubmit={handleSavePlan}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-4"
                >
                  <div>
                    <Label className="mb-1 block">نام پلن *</Label>
                    <Input
                      value={planForm.name}
                      onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                      placeholder="مثال: ۴ قسط ماهانه"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">روش</Label>
                    <select
                      value={planForm.method}
                      onChange={(e) => setPlanForm({ ...planForm, method: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="flat">یکنواخت (flat)</option>
                      <option value="amortized">کاهشی (amortized)</option>
                    </select>
                  </div>
                  <div>
                    <Label className="mb-1 block">تعداد اقساط *</Label>
                    <Input
                      value={planForm.num_installments}
                      onChange={(e) =>
                        setPlanForm({ ...planForm, num_installments: e.target.value })
                      }
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">فاصله اقساط (روز)</Label>
                    <Input
                      value={planForm.period_days}
                      onChange={(e) => setPlanForm({ ...planForm, period_days: e.target.value })}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">پیش‌پرداخت (٪)</Label>
                    <Input
                      value={planForm.down_payment_percent}
                      onChange={(e) =>
                        setPlanForm({ ...planForm, down_payment_percent: e.target.value })
                      }
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">نرخ سود (٪)</Label>
                    <Input
                      value={planForm.interest_rate}
                      onChange={(e) => setPlanForm({ ...planForm, interest_rate: e.target.value })}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">نرخ جریمه دیرکرد (٪)</Label>
                    <Input
                      value={planForm.late_fee_rate}
                      onChange={(e) => setPlanForm({ ...planForm, late_fee_rate: e.target.value })}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">کارمزد صدور</Label>
                    <Input
                      value={planForm.issue_fee}
                      onChange={(e) => setPlanForm({ ...planForm, issue_fee: e.target.value })}
                      dir="ltr"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="mb-1 block">توضیحات</Label>
                    <Input
                      value={planForm.description}
                      onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                    />
                  </div>
                  <div className="flex items-end gap-2 sm:col-span-2">
                    <label className="flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={planForm.is_active}
                        onChange={(e) =>
                          setPlanForm({ ...planForm, is_active: e.target.checked })
                        }
                      />
                      فعال
                    </label>
                    <div className="mr-auto flex items-center gap-2">
                      {editingPlanId != null && (
                        <button
                          type="button"
                          onClick={resetPlanForm}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs hover:bg-white"
                        >
                          انصراف
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={savingPlan}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                      >
                        {savingPlan ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                        {editingPlanId != null ? "ذخیره پلن" : "ایجاد پلن"}
                      </button>
                    </div>
                  </div>
                </form>

                {plans.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    هیچ پلن اقساطی ثبت نشده است.
                  </p>
                ) : (
                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full text-right text-xs">
                      <thead className="border-b text-slate-500">
                        <tr>
                          <th className="py-2 pr-2 font-medium">نام</th>
                          <th className="py-2 font-medium">روش</th>
                          <th className="py-2 font-medium">اقساط</th>
                          <th className="py-2 font-medium">فاصله</th>
                          <th className="py-2 font-medium">پیش‌پرداخت</th>
                          <th className="py-2 font-medium">سود</th>
                          <th className="py-2 font-medium">وضعیت</th>
                          <th className="py-2 pl-2 font-medium">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {plans.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2.5 pr-2 font-medium text-slate-800">{p.name}</td>
                            <td className="py-2.5 text-slate-600">
                              {p.method === "amortized" ? "کاهشی" : "یکنواخت"}
                            </td>
                            <td className="py-2.5 text-slate-600">{formatNumber(p.num_installments)}</td>
                            <td className="py-2.5 text-slate-600">{formatNumber(p.period_days)} روز</td>
                            <td className="py-2.5 text-slate-600">
                              {p.down_payment_percent != null
                                ? `${formatNumber(p.down_payment_percent)}٪`
                                : "—"}
                            </td>
                            <td className="py-2.5 text-slate-600">
                              {p.interest_rate != null ? `${formatNumber(p.interest_rate)}٪` : "—"}
                            </td>
                            <td className="py-2.5">
                              {p.is_active ? (
                                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700">
                                  فعال
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                                  غیرفعال
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pl-2">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEditPlan(p)}
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                                  title="ویرایش"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeletePlan(p)}
                                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                                  title="حذف"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserSearch className="h-4 w-4" />
                  اعتبار اختصاصی شخص
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleSearchPersons} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[220px] flex-1">
                    <Label className="mb-1 block">جستجوی شخص</Label>
                    <Input
                      value={personQuery}
                      onChange={(e) => setPersonQuery(e.target.value)}
                      placeholder="نام، کد یا موبایل شخص"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    {searching ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    جستجو
                  </button>
                </form>

                {searchResults.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {searchResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => void handleSelectPerson(p)}
                        className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                          selectedPerson?.id === p.id
                            ? "border-[#365985] bg-[#365985]/10 font-medium text-[#365985]"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {personLabel(p)}
                      </button>
                    ))}
                  </div>
                )}

                {selectedPerson && (
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="mb-3 text-sm font-bold text-slate-900">
                      {personLabel(selectedPerson)}
                    </p>
                    {loadingPersonCredit ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        در حال دریافت اعتبار شخص...
                      </div>
                    ) : personCredit ? (
                      <form onSubmit={handleSavePersonCredit} className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <Label className="mb-1 block">سقف اعتبار اختصاصی</Label>
                            <Input
                              value={personLimit}
                              onChange={(e) => setPersonLimit(e.target.value)}
                              dir="ltr"
                              placeholder="خالی = استفاده از پیش‌فرض"
                            />
                          </div>
                          <div>
                            <Label className="mb-1 block">بررسی اعتبار</Label>
                            <select
                              value={checkMode}
                              onChange={(e) =>
                                setCheckMode(e.target.value as "inherit" | "true" | "false")
                              }
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                            >
                              <option value="inherit">پیروی از تنظیمات کسب‌وکار</option>
                              <option value="true">فعال</option>
                              <option value="false">غیرفعال</option>
                            </select>
                          </div>
                          <div>
                            <Label className="mb-1 block">سقف مؤثر فعلی</Label>
                            <div className="flex h-9 items-center rounded-lg border border-slate-100 bg-slate-50 px-3 text-xs text-slate-700">
                              {personCredit.effective_credit_limit != null
                                ? formatCurrency(Number(personCredit.effective_credit_limit))
                                : "تعیین نشده"}
                            </div>
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={savingPerson}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                          >
                            {savingPerson ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4" />
                            )}
                            ذخیره اعتبار شخص
                          </button>
                        </div>
                      </form>
                    ) : null}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {toast && (
          <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 shadow-lg">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
