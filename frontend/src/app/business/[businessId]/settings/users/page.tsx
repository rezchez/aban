"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildBusinessPath } from "@/lib/business-route";
import { formatNumber } from "@/lib/utils";
import {
  addBusinessUser,
  getBusinessUserDetail,
  listBusinessUsers,
  removeBusinessUser,
  updateUserPermissions,
  type BusinessUser,
} from "@/lib/api/business-settings";

type Permissions = Record<string, Record<string, boolean> | boolean>;

interface PermGroup {
  key: string;
  label: string;
  actions: Array<[string, string]>;
}

const ACTIONS_CRUD: Array<[string, string]> = [
  ["view", "مشاهده"],
  ["add", "افزودن"],
  ["edit", "ویرایش"],
  ["delete", "حذف"],
];

const PERM_GROUPS: PermGroup[] = [
  { key: "people", label: "اشخاص", actions: ACTIONS_CRUD },
  { key: "people_transactions", label: "دریافت و پرداخت اشخاص", actions: [...ACTIONS_CRUD, ["draft", "پیش‌نویس"]] },
  { key: "products", label: "کالاها", actions: [...ACTIONS_CRUD, ["export", "خروجی"]] },
  { key: "price_lists", label: "لیست قیمت‌ها", actions: ACTIONS_CRUD },
  { key: "categories", label: "دسته‌بندی‌ها", actions: ACTIONS_CRUD },
  { key: "product_attributes", label: "ویژگی‌های کالا", actions: ACTIONS_CRUD },
  { key: "bank_accounts", label: "حساب‌های بانکی", actions: ACTIONS_CRUD },
  { key: "cash", label: "صندوق‌ها", actions: ACTIONS_CRUD },
  { key: "petty_cash", label: "تنخواه‌ها", actions: ACTIONS_CRUD },
  { key: "checks", label: "چک‌ها", actions: [...ACTIONS_CRUD, ["collect", "وصول"], ["transfer", "انتقال"], ["return", "برگشت"]] },
  { key: "wallet", label: "کیف پول", actions: [["view", "مشاهده"], ["charge", "شارژ"]] },
  { key: "transfers", label: "انتقال‌ها", actions: [...ACTIONS_CRUD, ["draft", "پیش‌نویس"]] },
  { key: "invoices", label: "فاکتورها", actions: [...ACTIONS_CRUD, ["draft", "پیش‌نویس"], ["export", "خروجی"], ["change_unit_price", "تغییر قیمت واحد"]] },
  { key: "invoice_types", label: "انواع فاکتور", actions: [["sales", "فروش"], ["sales_return", "برگشت از فروش"], ["purchase", "خرید"], ["purchase_return", "برگشت از خرید"], ["waste", "ضایعات"], ["direct_consumption", "مصرف مستقیم"], ["production", "تولید"]] },
  { key: "pricing", label: "مشاهده قیمت‌ها", actions: [["sales_price_view", "قیمت فروش"], ["purchase_price_view", "قیمت خرید"]] },
  { key: "expenses_income", label: "هزینه و درآمد", actions: [...ACTIONS_CRUD, ["draft", "پیش‌نویس"]] },
  { key: "goods_expense_income", label: "کالای هزینه/درآمد شده", actions: [["view", "مشاهده"], ["add", "ایجاد"], ["edit", "ویرایش"], ["delete", "حذف"], ["submit", "ارسال به حسابداری"], ["allocate", "تخصیص حساب"], ["post", "قطعی‌سازی"], ["cancel", "ابطال"], ["change_unit_cost", "تغییر بهای واحد"]] },
  { key: "accounting_documents", label: "اسناد حسابداری", actions: [...ACTIONS_CRUD, ["draft", "پیش‌نویس"]] },
  { key: "chart_of_accounts", label: "درخت حساب‌ها", actions: ACTIONS_CRUD },
  { key: "currency_revaluation", label: "تسعیر ارز", actions: ACTIONS_CRUD },
  { key: "opening_balance", label: "تراز افتتاحیه", actions: [["view", "مشاهده"], ["edit", "ویرایش"]] },
  { key: "warehouses", label: "انبارها", actions: ACTIONS_CRUD },
  { key: "warehouse_transfers", label: "حواله‌های انبار", actions: [...ACTIONS_CRUD, ["draft", "پیش‌نویس"]] },
  { key: "settings", label: "تنظیمات", actions: [["business", "اطلاعات کسب‌وکار"], ["print", "تنظیمات چاپ"], ["history", "تاریخچه رویدادها"], ["users", "کاربران و دسترسی‌ها"], ["manage_ftp", "مدیریت FTP"], ["manage_ai_provider", "مدیریت هوش مصنوعی"]] },
  { key: "storage", label: "فضای ذخیره‌سازی", actions: [["view", "مشاهده"], ["delete", "حذف فایل‌ها"]] },
  { key: "sms", label: "پیامک", actions: [["history", "تاریخچه پیامک"], ["templates", "مدیریت قالب‌ها"]] },
  { key: "marketplace", label: "بازار افزونه‌ها", actions: [["view", "مشاهده"], ["buy", "خرید افزونه"], ["invoices", "مشاهده فاکتورها"]] },
  { key: "reports", label: "گزارش‌ها", actions: [["view", "مشاهده"], ["export", "خروجی"]] },
  { key: "hscript", label: "گزارش‌ساز اسکریپتی", actions: [["view", "مشاهده"], ["write", "ویرایش و ساخت"], ["publish", "انتشار"], ["export", "خروجی"], ["schedule", "زمان‌بندی"]] },
  { key: "fiscal_years", label: "سال‌های مالی", actions: [["view", "مشاهده"], ["edit", "ویرایش سال جاری"], ["close", "بستن سال"], ["rollback", "بازگشت سال (خطرناک)"]] },
  { key: "warranty", label: "گارانتی و خدمات", actions: [["read", "مشاهده"], ["write", "افزودن/ویرایش"], ["delete", "حذف"], ["manage", "مدیریت"]] },
  { key: "barcode_labels", label: "برچسب بارکد", actions: [["view", "مشاهده"], ["design", "طراحی"], ["print", "چاپ"]] },
  { key: "customer_club", label: "باشگاه مشتریان", actions: [["view", "مشاهده"], ["manage", "مدیریت تنظیمات"], ["adjust", "تعدیل دستی"], ["redeem", "استفاده در فاکتور"]] },
  { key: "crm", label: "CRM", actions: [["view", "مشاهده"], ["write", "افزودن/ویرایش"], ["reports", "گزارش‌ها"], ["reports_team", "گزارش عملکرد تیم"]] },
  { key: "crm_web_chat", label: "چت وب CRM", actions: [["view", "مشاهده"], ["reply", "پاسخ"], ["manage_widgets", "مدیریت ویجت‌ها"], ["edit_conversations", "ویرایش گفتگوها"], ["delete_messages", "حذف پیام‌ها"]] },
  { key: "distribution", label: "توزیع", actions: [["view", "مشاهده"], ["manage", "مدیریت"], ["operate", "عملیات"], ["reports_team", "گزارش تیم"], ["settle", "تسویه"], ["approve_returns", "تأیید مرجوعی"]] },
  { key: "payroll", label: "حقوق و دستمزد", actions: [["view", "مشاهده"], ["manage", "مدیریت"], ["operate", "عملیات"], ["post", "ثبت سند"], ["approve", "تأیید"]] },
  { key: "telephony", label: "مرکز تماس", actions: [["view", "مشاهده"], ["manage", "مدیریت اتصال"], ["click_to_call", "تماس کلیکی"], ["softphone", "سافت‌فون"], ["softphone_manage", "مدیریت سافت‌فون"], ["softphone_quality", "کیفیت تماس"], ["listen_recordings", "شنیدن ضبط‌ها"], ["live_monitor", "مانیتورینگ زنده"], ["reports", "گزارش‌ها"], ["control_calls", "کنترل تماس"]] },
  { key: "basalam", label: "باسلام", actions: [["view", "مشاهده"], ["manage", "مدیریت"], ["sync", "همگام‌سازی"]] },
  { key: "woocommerce", label: "ووکامرس", actions: [["view", "مشاهده"], ["manage", "مدیریت"]] },
  { key: "moadian", label: "مودیان", actions: [["view", "مشاهده"], ["operate", "عملیات"], ["manage_settings", "مدیریت تنظیمات"], ["export_reports", "خروجی گزارش‌ها"]] },
];

function fmtDate(raw?: string | null): string {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("fa-IR");
}

function normalizePermissions(raw: Permissions | undefined): Permissions {
  return JSON.parse(JSON.stringify(raw ?? {})) as Permissions;
}

export default function BusinessUsersSettingsPage() {
  const { businessId } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [users, setUsers] = useState<BusinessUser[]>([]);
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [addUnlimited, setAddUnlimited] = useState(true);
  const [addExpiry, setAddExpiry] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const [editingUser, setEditingUser] = useState<BusinessUser | null>(null);
  const [loadingPerm, setLoadingPerm] = useState<number | null>(null);
  const [permissions, setPermissions] = useState<Permissions>({});
  const [permSearch, setPermSearch] = useState("");
  const [membershipUnlimited, setMembershipUnlimited] = useState(true);
  const [membershipExpiry, setMembershipExpiry] = useState("");
  const [membershipTouched, setMembershipTouched] = useState(false);
  const [savingPerm, setSavingPerm] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listBusinessUsers(businessId);
      setUsers(res.users ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت کاربران");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredGroups = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    if (!q) return PERM_GROUPS;
    return PERM_GROUPS.filter(
      (g) => g.label.toLowerCase().includes(q) || g.key.toLowerCase().includes(q)
    );
  }, [permSearch]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!emailOrPhone.trim()) {
      setError("ایمیل یا شماره موبایل کاربر الزامی است");
      return;
    }
    if (!addUnlimited && !addExpiry) {
      setError("تاریخ پایان عضویت را انتخاب کنید یا عضویت نامحدود را فعال کنید");
      return;
    }
    setAdding(true);
    setError(null);
    try {
      const payload: { email_or_phone: string; membership_expires_at?: string | null } = {
        email_or_phone: emailOrPhone.trim(),
      };
      if (!addUnlimited) {
        payload.membership_expires_at = new Date(`${addExpiry}T23:59:59`).toISOString();
      }
      await addBusinessUser(businessId, payload);
      setEmailOrPhone("");
      setAddExpiry("");
      setAddUnlimited(true);
      showToast("کاربر با موفقیت به کسب‌وکار اضافه شد");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در افزودن کاربر");
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(user: BusinessUser) {
    if (!window.confirm(`کاربر «${user.user_name || user.user_email}» از کسب‌وکار حذف شود؟`)) return;
    setRemovingId(user.user_id);
    setError(null);
    try {
      await removeBusinessUser(businessId, user.user_id);
      showToast("کاربر از کسب‌وکار حذف شد");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف کاربر");
    } finally {
      setRemovingId(null);
    }
  }

  async function openPermissions(user: BusinessUser) {
    setLoadingPerm(user.user_id);
    setError(null);
    try {
      const detail = await getBusinessUserDetail(businessId, user.user_id);
      setEditingUser(detail);
      setPermissions(normalizePermissions(detail.permissions));
      const unlimited = detail.membership_unlimited ?? !detail.membership_expires_at;
      setMembershipUnlimited(unlimited);
      const rawExpiry = detail.membership_expires_at_raw ?? detail.membership_expires_at;
      if (rawExpiry) {
        const d = new Date(rawExpiry);
        if (!Number.isNaN(d.getTime())) {
          const pad = (n: number) => String(n).padStart(2, "0");
          setMembershipExpiry(
            `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
          );
        } else {
          setMembershipExpiry("");
        }
      } else {
        setMembershipExpiry("");
      }
      setMembershipTouched(false);
      setPermSearch("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت دسترسی‌های کاربر");
    } finally {
      setLoadingPerm(null);
    }
  }

  function getPerm(section: string, action: string): boolean {
    const sec = permissions[section];
    if (typeof sec === "boolean") return sec;
    return Boolean(sec?.[action]);
  }

  function togglePerm(section: string, action: string, value: boolean) {
    setPermissions((prev) => {
      const sec = prev[section];
      const nextSec: Record<string, boolean> = typeof sec === "boolean" ? {} : { ...(sec ?? {}) };
      nextSec[action] = value;
      if (action !== "view" && value) nextSec.view = true;
      if (action === "view" && !value) {
        for (const key of Object.keys(nextSec)) {
          if (key !== "view") nextSec[key] = false;
        }
      }
      return { ...prev, [section]: nextSec };
    });
  }

  async function handleSavePermissions() {
    if (!editingUser) return;
    if (!membershipUnlimited && membershipTouched && !membershipExpiry) {
      setError("تاریخ پایان عضویت را وارد کنید یا نامحدود را انتخاب کنید");
      return;
    }
    setSavingPerm(true);
    setError(null);
    try {
      await updateUserPermissions(businessId, editingUser.user_id, {
        permissions,
        apply_membership_expiry: membershipTouched,
        membership_expires_at: membershipUnlimited
          ? null
          : membershipExpiry
          ? new Date(`${membershipExpiry}T23:59:59`).toISOString()
          : null,
      });
      showToast("دسترسی‌های کاربر ذخیره شد");
      setEditingUser(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ذخیره دسترسی‌ها");
    } finally {
      setSavingPerm(false);
    }
  }

  return (
    <DashboardShell pageTitle="کاربران و دسترسی‌ها">
      <div dir="rtl" className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">کاربران و دسترسی‌ها</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                افزودن همکار، تعیین سطح دسترسی به بخش‌ها و مدیریت مدت عضویت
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4" />
              افزودن کاربر جدید
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[240px] flex-1">
                  <Label className="mb-1 block">ایمیل یا شماره موبایل کاربر *</Label>
                  <Input
                    value={emailOrPhone}
                    onChange={(e) => setEmailOrPhone(e.target.value)}
                    placeholder="user@example.com یا 09123456789"
                    dir="ltr"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adding}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                >
                  {adding ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  افزودن کاربر
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={addUnlimited}
                    onChange={(e) => {
                      setAddUnlimited(e.target.checked);
                      if (e.target.checked) setAddExpiry("");
                    }}
                  />
                  عضویت نامحدود
                </label>
                {!addUnlimited && (
                  <div className="flex items-center gap-2">
                    <Label>پایان عضویت</Label>
                    <Input
                      type="date"
                      value={addExpiry}
                      onChange={(e) => setAddExpiry(e.target.value)}
                      className="w-40"
                    />
                  </div>
                )}
                <span className="text-[11px] text-slate-400">
                  کاربر باید قبلاً در سامانه ثبت‌نام کرده باشد.
                </span>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              اعضای کسب‌وکار ({formatNumber(users.length)})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
              </div>
            ) : users.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                هیچ کاربری ثبت نشده است.
              </p>
            ) : (
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full text-right text-xs">
                  <thead className="border-b text-slate-500">
                    <tr>
                      <th className="py-2 pr-2 font-medium">کاربر</th>
                      <th className="py-2 font-medium">نقش</th>
                      <th className="py-2 font-medium">عضویت</th>
                      <th className="py-2 font-medium">تاریخ افزودن</th>
                      <th className="py-2 pl-2 font-medium">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={`${u.user_id}-${u.role}`}>
                        <td className="py-3 pr-2">
                          <p className="font-medium text-slate-800">
                            {u.user_name || "—"}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500" dir="ltr">
                            {u.user_email || u.user_phone || "—"}
                            {u.user_phone && u.user_email ? ` · ${u.user_phone}` : ""}
                          </p>
                        </td>
                        <td className="py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              u.role === "owner"
                                ? "bg-indigo-500/10 text-indigo-700"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {u.role === "owner" ? "مالک" : "عضو"}
                          </span>
                        </td>
                        <td className="py-3">
                          {u.role === "owner" ? (
                            <span className="text-slate-500">نامحدود</span>
                          ) : u.status === "expired" ? (
                            <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-700">
                              منقضی
                            </span>
                          ) : u.membership_expires_at ? (
                            <span className="text-slate-600">
                              تا {fmtDate(u.membership_expires_at_raw ?? u.membership_expires_at)}
                            </span>
                          ) : (
                            <span className="text-emerald-700">فعال / نامحدود</span>
                          )}
                        </td>
                        <td className="py-3 text-slate-500">{fmtDate(u.added_at)}</td>
                        <td className="py-3 pl-2">
                          {u.role === "owner" ? (
                            <span className="text-[11px] text-slate-400">دسترسی کامل</span>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={loadingPerm === u.user_id}
                                onClick={() => void openPermissions(u)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium hover:bg-slate-50 disabled:opacity-50"
                              >
                                {loadingPerm === u.user_id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                )}
                                دسترسی‌ها
                              </button>
                              <button
                                type="button"
                                disabled={removingId === u.user_id}
                                onClick={() => void handleRemove(u)}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
                              >
                                {removingId === u.user_id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                                حذف
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {editingUser && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    دسترسی‌های {editingUser.user_name || editingUser.user_email}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    با فعال کردن هر دسترسی به جز «مشاهده»، دسترسی مشاهده نیز خودکار فعال می‌شود.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <div className="min-w-[200px] flex-1">
                    <Label className="mb-1 block">جستجو در بخش‌ها</Label>
                    <Input
                      value={permSearch}
                      onChange={(e) => setPermSearch(e.target.value)}
                      placeholder="مثال: فاکتور، انبار، گزارش"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={membershipUnlimited}
                      onChange={(e) => {
                        setMembershipUnlimited(e.target.checked);
                        setMembershipTouched(true);
                      }}
                    />
                    عضویت نامحدود
                  </label>
                  {!membershipUnlimited && (
                    <div className="flex items-center gap-2">
                      <Label>پایان عضویت</Label>
                      <Input
                        type="date"
                        value={membershipExpiry}
                        onChange={(e) => {
                          setMembershipExpiry(e.target.value);
                          setMembershipTouched(true);
                        }}
                        className="w-40"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredGroups.map((g) => (
                    <div
                      key={g.key}
                      className="rounded-xl border border-slate-200 p-3"
                    >
                      <p className="mb-2 text-xs font-semibold text-slate-800">{g.label}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                        {g.actions.map(([actionKey, actionLabel]) => (
                          <label
                            key={actionKey}
                            className="flex items-center gap-1.5 text-[11px] text-slate-600"
                          >
                            <input
                              type="checkbox"
                              checked={getPerm(g.key, actionKey)}
                              onChange={(e) =>
                                togglePerm(g.key, actionKey, e.target.checked)
                              }
                            />
                            {actionLabel}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  disabled={savingPerm}
                  onClick={() => void handleSavePermissions()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                >
                  {savingPerm ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  ذخیره دسترسی‌ها
                </button>
              </div>
            </div>
          </div>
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
