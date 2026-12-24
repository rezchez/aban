"use client";

import { useEffect, useState } from "react";
import {
  BadgePercent,
  Briefcase,
  Landmark,
  Loader2,
  Phone,
  Save,
  Settings2,
  Share2,
  User,
  X,
} from "lucide-react";
import { personsApi } from "@/lib/api/persons";
import type { PersonGroupRecord } from "@/types/person";
import { apiRequest } from "@/lib/api/client";
import dynamic from "next/dynamic";

const PersonGroupsModal = dynamic(
  () => import("@/components/persons/PersonGroupsModal").then((m) => m.PersonGroupsModal),
  { ssr: false },
);

interface QuickPersonModalProps {
  businessId: number;
  open: boolean;
  personId?: number | null;
  onClose: () => void;
  onCreated?: () => void;
}

type TabKey = "basic" | "economic" | "contact" | "bank" | "social" | "credit";

const NAME_PREFIXES = ["", "آقای", "خانم", "شرکت", "دکتر", "مهندس"];

const normalizePersonType = (val: string): string => {
  const map: Record<string, string> = {
    customer: "مشتری",
    "مشتری / طرف حساب": "مشتری",
    supplier: "تامین‌کننده",
    "تأمین‌کننده": "تامین‌کننده",
    "تامین کننده": "تامین‌کننده",
    employee: "کارمند",
    marketer: "بازاریاب",
    "بازاریاب / ویزیتور": "بازاریاب",
    shareholder: "سهامدار",
    partner: "همکار",
    seller: "فروشنده",
    other: "مشتری",
  };
  const mapped = map[val.trim()] ?? val.trim();
  return ["مشتری", "بازاریاب", "کارمند", "تامین‌کننده", "همکار", "فروشنده", "سهامدار"].includes(mapped)
    ? mapped
    : "مشتری";
};

const PERSON_TYPES = [
  { id: "مشتری", label: "مشتری" },
  { id: "تامین‌کننده", label: "تأمین‌کننده" },
  { id: "کارمند", label: "کارمند" },
  { id: "بازاریاب", label: "بازاریاب / ویزیتور" },
  { id: "سهامدار", label: "سهامدار" },
  { id: "همکار", label: "همکار" },
  { id: "فروشنده", label: "فروشنده" },
];

export function QuickPersonModal({
  businessId,
  open,
  personId,
  onClose,
  onCreated,
}: QuickPersonModalProps) {
  const isEdit = Boolean(personId);
  const [activeTab, setActiveTab] = useState<TabKey>("basic");
  const [groups, setGroups] = useState<PersonGroupRecord[]>([]);
  const [groupsModalOpen, setGroupsModalOpen] = useState(false);
  const [loadingPerson, setLoadingPerson] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Basic
  const [autoGenerateCode, setAutoGenerateCode] = useState(true);
  const [code, setCode] = useState("");
  const [namePrefix, setNamePrefix] = useState("");
  const [aliasName, setAliasName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<string[]>(["مشتری"]);
  const [personGroupId, setPersonGroupId] = useState<string>("");
  const [paymentId, setPaymentId] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Economic
  const [nationalId, setNationalId] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [economicId, setEconomicId] = useState("");
  const [shareCount, setShareCount] = useState("");

  // Contact
  const [mobile, setMobile] = useState("");
  const [mobile2, setMobile2] = useState("");
  const [mobile3, setMobile3] = useState("");
  const [phone, setPhone] = useState("");
  const [fax, setFax] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [country, setCountry] = useState("");
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [address, setAddress] = useState("");

  // Bank accounts
  const [bankAccounts, setBankAccounts] = useState<
    { bank_name: string; account_number: string; card_number: string; sheba: string }[]
  >([]);

  // Social contacts
  const [socialContacts, setSocialContacts] = useState<
    { platform: string; handle: string }[]
  >([]);

  // Credit & Commission
  const [creditCheckMode, setCreditCheckMode] = useState("inherit");
  const [creditLimit, setCreditLimit] = useState("");
  const [commissionSalePercent, setCommissionSalePercent] = useState("");
  const [commissionReturnPercent, setCommissionReturnPercent] = useState("");
  const [commissionSaleAmount, setCommissionSaleAmount] = useState("");
  const [commissionReturnAmount, setCommissionReturnAmount] = useState("");

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    personsApi
      .listPersonGroups(businessId)
      .then((res) => setGroups(Array.isArray(res) ? res : []))
      .catch(() => setGroups([]));

    if (personId) {
      setLoadingPerson(true);
      apiRequest<Record<string, unknown>>(
        `/api/v1/persons/persons/${personId}`,
        { method: "GET" }
      )
        .then((d) => {
          setCode(String(d.person_code ?? d.code ?? ""));
          setAutoGenerateCode(false);
          setNamePrefix(String(d.name_prefix ?? ""));
          setAliasName(String(d.alias_name ?? d.nikename ?? d.name ?? ""));
          setFirstName(String(d.first_name ?? ""));
          setLastName(String(d.last_name ?? ""));
          setCompanyName(String(d.company_name ?? ""));
          if (Array.isArray(d.person_types) && d.person_types.length > 0) {
            const normalized = d.person_types.map((t) => normalizePersonType(String(t)));
            setSelectedTypes(normalized);
          } else if (d.person_type) {
            setSelectedTypes([normalizePersonType(String(d.person_type))]);
          }
          setPersonGroupId(d.person_group_id != null ? String(d.person_group_id) : "");
          setPaymentId(String(d.payment_id ?? ""));
          setIsActive(d.is_active !== false);
          setNationalId(String(d.national_id ?? d.national_code ?? ""));
          setRegistrationNumber(String(d.registration_number ?? ""));
          setEconomicId(String(d.economic_id ?? d.economic_code ?? ""));
          setShareCount(d.share_count != null ? String(d.share_count) : "");
          setMobile(String(d.mobile ?? ""));
          setMobile2(String(d.mobile2 ?? ""));
          setMobile3(String(d.mobile3 ?? ""));
          setPhone(String(d.phone ?? d.tel ?? ""));
          setFax(String(d.fax ?? ""));
          setEmail(String(d.email ?? ""));
          setWebsite(String(d.website ?? ""));
          setCountry(String(d.country ?? ""));
          setProvince(String(d.province ?? ""));
          setCity(String(d.city ?? ""));
          setPostalCode(String(d.postal_code ?? ""));
          setAddress(String(d.address ?? ""));
          setCreditCheckMode(String(d.credit_check_mode ?? "inherit"));
          setCreditLimit(d.credit_limit != null ? String(d.credit_limit) : "");
          setCommissionSalePercent(d.commission_sale_percent != null ? String(d.commission_sale_percent) : "");
          setCommissionReturnPercent(d.commission_sales_return_percent != null ? String(d.commission_sales_return_percent) : "");
          setCommissionSaleAmount(d.commission_sales_amount != null ? String(d.commission_sales_amount) : "");
          setCommissionReturnAmount(d.commission_sales_return_amount != null ? String(d.commission_sales_return_amount) : "");
          setBankAccounts(Array.isArray(d.bank_accounts) ? d.bank_accounts : []);
          setSocialContacts(Array.isArray(d.social_contacts) ? d.social_contacts : []);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : "خطا در بارگذاری اطلاعات شخص");
        })
        .finally(() => setLoadingPerson(false));
    }

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, businessId, personId]);

  if (!open) return null;

  const resetForm = () => {
    setActiveTab("basic");
    setAutoGenerateCode(true);
    setCode("");
    setNamePrefix("");
    setAliasName("");
    setFirstName("");
    setLastName("");
    setCompanyName("");
    setSelectedTypes(["مشتری"]);
    setPersonGroupId("");
    setPaymentId("");
    setIsActive(true);
    setNationalId("");
    setRegistrationNumber("");
    setEconomicId("");
    setShareCount("");
    setMobile("");
    setMobile2("");
    setMobile3("");
    setPhone("");
    setFax("");
    setEmail("");
    setWebsite("");
    setCountry("");
    setProvince("");
    setCity("");
    setPostalCode("");
    setAddress("");
    setCreditCheckMode("inherit");
    setCreditLimit("");
    setCommissionSalePercent("");
    setCommissionReturnPercent("");
    setCommissionSaleAmount("");
    setCommissionReturnAmount("");
    setBankAccounts([]);
    setSocialContacts([]);
    setError(null);
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose();
  };

  const toggleType = (id: string) => {
    setSelectedTypes((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((t) => t !== id) : prev) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aliasName.trim()) {
      setActiveTab("basic");
      setError("نام مستعار / عنوان شخص الزامی است");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const parsedCode = Number(code.trim());
      const payload: Record<string, unknown> = {
        alias_name: aliasName.trim(),
        ...(!autoGenerateCode && code.trim() && !Number.isNaN(parsedCode) && parsedCode >= 1
          ? { code: parsedCode }
          : {}),
        ...(namePrefix ? { name_prefix: namePrefix } : isEdit ? { name_prefix: "" } : {}),
        ...(firstName.trim() ? { first_name: firstName.trim() } : isEdit ? { first_name: "" } : {}),
        ...(lastName.trim() ? { last_name: lastName.trim() } : isEdit ? { last_name: "" } : {}),
        ...(companyName.trim() ? { company_name: companyName.trim() } : isEdit ? { company_name: "" } : {}),
        person_type: selectedTypes[0] ?? "مشتری",
        person_types: selectedTypes,
        ...(personGroupId ? { person_group_id: Number(personGroupId) } : isEdit ? { person_group_id: null } : {}),
        ...(paymentId.trim() ? { payment_id: paymentId.trim() } : isEdit ? { payment_id: "" } : {}),
        is_active: isActive,
        ...(nationalId.trim() ? { national_id: nationalId.trim() } : isEdit ? { national_id: "" } : {}),
        ...(registrationNumber.trim() ? { registration_number: registrationNumber.trim() } : isEdit ? { registration_number: "" } : {}),
        ...(economicId.trim() ? { economic_id: economicId.trim() } : isEdit ? { economic_id: "" } : {}),
        ...(shareCount.trim() ? { share_count: Number(shareCount) } : isEdit ? { share_count: null } : {}),
        ...(mobile.trim() ? { mobile: mobile.trim() } : isEdit ? { mobile: "" } : {}),
        ...(mobile2.trim() ? { mobile_2: mobile2.trim() } : isEdit ? { mobile_2: "" } : {}),
        ...(mobile3.trim() ? { mobile_3: mobile3.trim() } : isEdit ? { mobile_3: "" } : {}),
        ...(phone.trim() ? { phone: phone.trim() } : isEdit ? { phone: "" } : {}),
        ...(fax.trim() ? { fax: fax.trim() } : isEdit ? { fax: "" } : {}),
        ...(email.trim() ? { email: email.trim() } : isEdit ? { email: "" } : {}),
        ...(website.trim() ? { website: website.trim() } : isEdit ? { website: "" } : {}),
        ...(country.trim() ? { country: country.trim() } : isEdit ? { country: "" } : {}),
        ...(province.trim() ? { province: province.trim() } : isEdit ? { province: "" } : {}),
        ...(city.trim() ? { city: city.trim() } : isEdit ? { city: "" } : {}),
        ...(postalCode.trim() ? { postal_code: postalCode.trim() } : isEdit ? { postal_code: "" } : {}),
        ...(address.trim() ? { address: address.trim() } : isEdit ? { address: "" } : {}),
        credit_check_mode: creditCheckMode,
        ...(creditLimit.trim() ? { credit_limit: Number(creditLimit) } : {}),
        ...(commissionSalePercent.trim() ? { commission_sale_percent: Number(commissionSalePercent) } : {}),
        ...(commissionReturnPercent.trim() ? { commission_sales_return_percent: Number(commissionReturnPercent) } : {}),
        ...(commissionSaleAmount.trim() ? { commission_sales_amount: Number(commissionSaleAmount) } : {}),
        ...(commissionReturnAmount.trim() ? { commission_sales_return_amount: Number(commissionReturnAmount) } : {}),
        ...(bankAccounts.length > 0
          ? {
              bank_accounts: bankAccounts.map((a) => ({
                bank_name: a.bank_name,
                account_number: a.account_number,
                card_number: a.card_number,
                sheba: a.sheba,
              })),
            }
          : {}),
        ...(socialContacts.length > 0
          ? {
              social_contacts: socialContacts.map((s) => ({
                platform: s.platform,
                handle: s.handle,
              })),
            }
          : {}),
      };
      if (isEdit && personId) {
        await apiRequest(`/api/v1/persons/persons/${personId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await personsApi.createPerson(businessId, {
          nikename: aliasName.trim(),
          ...payload,
        });
      }
      resetForm();
      onCreated?.();
      onClose();
    } catch (err) {
      console.warn("Person save error:", String(err));
      const msg = err instanceof Error ? err.message : "خطا در ثبت شخص";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { key: "basic", label: "اطلاعات پایه", icon: User },
    { key: "economic", label: "اطلاعات اقتصادی", icon: Briefcase },
    { key: "contact", label: "اطلاعات تماس", icon: Phone },
    { key: "bank", label: "حساب‌های بانکی", icon: Landmark, count: bankAccounts.length },
    { key: "social", label: "شبکه‌های اجتماعی", icon: Share2, count: socialContacts.length },
    { key: "credit", label: "اعتبار و پورسانت", icon: BadgePercent },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={handleClose}
    >
      <div
        className="flex h-[92dvh] max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-2xl border-t border-border bg-card shadow-xl sm:h-[620px] sm:max-h-[90vh] sm:rounded-2xl sm:border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 justify-center pt-2 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-muted-foreground/30" />
        </div>
        <div className="flex shrink-0 items-center justify-between border-b border-border/60 px-4 py-3 sm:px-5 sm:py-3.5">
          <h3 className="text-base font-semibold text-foreground">
            {isEdit ? "ویرایش شخص" : "ثبت شخص جدید"}
          </h3>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground sm:p-1"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-border/60 bg-muted/20 px-3 pt-1.5 sm:px-5 sm:pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-t-lg border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:py-2 ${
                  isActive
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.label}</span>
                {t.count && t.count > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                      isActive
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {t.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
            {error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600">
                {error}
              </div>
            )}

            {activeTab === "basic" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">پیشوند</label>
                    <select
                      value={namePrefix}
                      onChange={(e) => setNamePrefix(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    >
                      {NAME_PREFIXES.map((p) => (
                        <option key={p} value={p}>
                          {p || "بدون پیشوند"}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-medium">
                      نام مستعار / عنوان <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={aliasName}
                      onChange={(e) => setAliasName(e.target.value)}
                      placeholder="مثلاً: شرکت آبان یا علی رضایی"
                      autoFocus
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">نام</label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">نام خانوادگی</label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">نام شرکت</label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">نوع شخص</label>
                  <div className="flex flex-wrap gap-2">
                    {PERSON_TYPES.map((pt) => {
                      const active = selectedTypes.includes(pt.id);
                      return (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() => toggleType(pt.id)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-background text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {pt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium">گروه شخص</label>
                      <button
                        type="button"
                        onClick={() => setGroupsModalOpen(true)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        <Settings2 className="h-3 w-3" />
                        مدیریت گروه‌ها
                      </button>
                    </div>
                    <select
                      value={personGroupId}
                      onChange={(e) => setPersonGroupId(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    >
                      <option value="">بدون گروه</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">شناسه پرداخت</label>
                    <input
                      type="text"
                      value={paymentId}
                      onChange={(e) => setPaymentId(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium">کد حسابداری</label>
                      <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={autoGenerateCode}
                          onChange={(e) => setAutoGenerateCode(e.target.checked)}
                        />
                        خودکار
                      </label>
                    </div>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      disabled={autoGenerateCode}
                      placeholder={autoGenerateCode ? "تولید خودکار" : "کد دلخواه"}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm disabled:opacity-50 focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  شخص فعال باشد
                </label>
              </div>
            )}

            {activeTab === "economic" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">کد ملی / شناسه ملی</label>
                  <input
                    type="text"
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">شماره ثبت</label>
                  <input
                    type="text"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">کد اقتصادی</label>
                  <input
                    type="text"
                    value={economicId}
                    onChange={(e) => setEconomicId(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">تعداد سهام</label>
                  <input
                    type="number"
                    value={shareCount}
                    onChange={(e) => setShareCount(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            )}

            {activeTab === "contact" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">موبایل ۱</label>
                    <input
                      type="tel"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">موبایل ۲</label>
                    <input
                      type="tel"
                      value={mobile2}
                      onChange={(e) => setMobile2(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">موبایل ۳</label>
                    <input
                      type="tel"
                      value={mobile3}
                      onChange={(e) => setMobile3(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">تلفن ثابت</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">فکس</label>
                    <input
                      type="tel"
                      value={fax}
                      onChange={(e) => setFax(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">ایمیل</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">وب‌سایت</label>
                    <input
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">کشور</label>
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">استان</label>
                    <input
                      type="text"
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">شهر</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">کد پستی</label>
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium">آدرس</label>
                  <textarea
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    rows={2}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            )}

            {activeTab === "bank" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    حساب‌های بانکی و شماره کارت/شبا شخص
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setBankAccounts((prev) => [
                        ...prev,
                        { bank_name: "", account_number: "", card_number: "", sheba: "" },
                      ])
                    }
                    className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20"
                  >
                    + افزودن حساب بانکی
                  </button>
                </div>
                {bankAccounts.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    حساب بانکی ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {bankAccounts.map((acc, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 gap-2 rounded-xl border border-border/60 bg-background/60 p-3 sm:grid-cols-2"
                      >
                        <input
                          type="text"
                          value={acc.bank_name}
                          onChange={(e) =>
                            setBankAccounts((prev) =>
                              prev.map((a, i) =>
                                i === idx ? { ...a, bank_name: e.target.value } : a
                              )
                            )
                          }
                          placeholder="نام بانک"
                          className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                        />
                        <input
                          type="text"
                          value={acc.account_number}
                          onChange={(e) =>
                            setBankAccounts((prev) =>
                              prev.map((a, i) =>
                                i === idx ? { ...a, account_number: e.target.value } : a
                              )
                            )
                          }
                          placeholder="شماره حساب"
                          dir="ltr"
                          className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                        />
                        <input
                          type="text"
                          value={acc.card_number}
                          onChange={(e) =>
                            setBankAccounts((prev) =>
                              prev.map((a, i) =>
                                i === idx ? { ...a, card_number: e.target.value } : a
                              )
                            )
                          }
                          placeholder="شماره کارت"
                          dir="ltr"
                          className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={acc.sheba}
                            onChange={(e) =>
                              setBankAccounts((prev) =>
                                prev.map((a, i) =>
                                  i === idx ? { ...a, sheba: e.target.value } : a
                                )
                              )
                            }
                            placeholder="شبا (IR...)"
                            dir="ltr"
                            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setBankAccounts((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="rounded-lg px-2 text-xs text-rose-600 hover:bg-rose-500/10"
                          >
                            حذف
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "social" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    پیام‌رسان‌ها و شبکه‌های اجتماعی
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSocialContacts((prev) => [
                        ...prev,
                        { platform: "telegram", handle: "" },
                      ])
                    }
                    className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20"
                  >
                    + افزودن شبکه اجتماعی
                  </button>
                </div>
                {socialContacts.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    موردی ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {socialContacts.map((sc, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/60 p-2.5"
                      >
                        <select
                          value={sc.platform}
                          onChange={(e) =>
                            setSocialContacts((prev) =>
                              prev.map((s, i) =>
                                i === idx ? { ...s, platform: e.target.value } : s
                              )
                            )
                          }
                          className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                        >
                          <option value="telegram">تلگرام</option>
                          <option value="whatsapp">واتساپ</option>
                          <option value="instagram">اینستاگرام</option>
                          <option value="eitaa">ایتا</option>
                          <option value="bale">بله</option>
                          <option value="rubika">روبیکا</option>
                          <option value="linkedin">لینکدین</option>
                          <option value="other">سایر</option>
                        </select>
                        <input
                          type="text"
                          value={sc.handle}
                          onChange={(e) =>
                            setSocialContacts((prev) =>
                              prev.map((s, i) =>
                                i === idx ? { ...s, handle: e.target.value } : s
                              )
                            )
                          }
                          placeholder="آیدی یا شماره"
                          dir="ltr"
                          className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSocialContacts((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-500/10"
                        >
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "credit" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">وضعیت کنترل اعتبار</label>
                    <select
                      value={creditCheckMode}
                      onChange={(e) => setCreditCheckMode(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    >
                      <option value="inherit">ارث‌بری از تنظیمات کسب‌وکار</option>
                      <option value="enabled">فعال</option>
                      <option value="disabled">غیرفعال</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">سقف اعتبار</label>
                    <input
                      type="number"
                      value={creditLimit}
                      onChange={(e) => setCreditLimit(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">درصد پورسانت فروش</label>
                    <input
                      type="number"
                      value={commissionSalePercent}
                      onChange={(e) => setCommissionSalePercent(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">درصد پورسانت برگشت از فروش</label>
                    <input
                      type="number"
                      value={commissionReturnPercent}
                      onChange={(e) => setCommissionReturnPercent(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">مبلغ ثابت پورسانت فروش</label>
                    <input
                      type="number"
                      value={commissionSaleAmount}
                      onChange={(e) => setCommissionSaleAmount(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">مبلغ ثابت پورسانت برگشت از فروش</label>
                    <input
                      type="number"
                      value={commissionReturnAmount}
                      onChange={(e) => setCommissionReturnAmount(e.target.value)}
                      dir="ltr"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:pb-3">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 rounded-xl border border-border px-4 py-2.5 text-xs font-medium text-foreground hover:bg-muted sm:flex-none sm:py-2"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={submitting || loadingPerson}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 sm:flex-none sm:py-2"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {isEdit ? "ذخیره تغییرات" : "ثبت شخص"}
            </button>
          </div>
        </form>
      </div>

      <PersonGroupsModal
        open={groupsModalOpen}
        businessId={businessId}
        groups={groups}
        onClose={() => setGroupsModalOpen(false)}
        onUpdated={async () => {
          try {
            const res = await personsApi.listPersonGroups(businessId);
            setGroups(Array.isArray(res) ? res : []);
          } catch {
            // ignore
          }
        }}
      />
    </div>
  );
}
