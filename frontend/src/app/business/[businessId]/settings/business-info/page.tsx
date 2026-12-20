"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Printer,
  Save,
  Upload,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { buildBusinessPath } from "@/lib/business-route";
import {
  fetchBusinessAsset,
  getBusiness,
  getPrintSettings,
  updateBusiness,
  updatePrintSettings,
  uploadBusinessLogo,
  uploadBusinessStamp,
  type BusinessPrintSettings,
  type BusinessRecord,
  type PrintSettingsConfig,
} from "@/lib/api/business-settings";

const BUSINESS_TYPES = ["شرکت", "مغازه", "فروشگاه", "اتحادیه", "باشگاه", "موسسه", "شخصی"];
const BUSINESS_FIELDS = ["تولیدی", "بازرگانی", "خدماتی", "سایر"];

interface ProfileForm {
  name: string;
  business_type: string;
  business_field: string;
  address: string;
  phone: string;
  mobile: string;
  national_id: string;
  registration_number: string;
  economic_id: string;
  country: string;
  province: string;
  city: string;
  postal_code: string;
  display_timezone: string;
}

const EMPTY_FORM: ProfileForm = {
  name: "",
  business_type: "شرکت",
  business_field: "بازرگانی",
  address: "",
  phone: "",
  mobile: "",
  national_id: "",
  registration_number: "",
  economic_id: "",
  country: "",
  province: "",
  city: "",
  postal_code: "",
  display_timezone: "",
};

const PRINT_TOGGLES: Array<{ key: keyof PrintSettingsConfig; label: string }> = [
  { key: "show_logo", label: "نمایش لوگو" },
  { key: "show_stamp", label: "نمایش مهر / امضا" },
  { key: "show_payments", label: "نمایش پرداخت‌ها" },
  { key: "show_installment_plan", label: "نمایش طرح اقساط" },
  { key: "show_share_qr", label: "نمایش QR لینک اشتراک" },
  { key: "show_customer_balance", label: "نمایش مانده مشتری" },
  { key: "show_footer_print_time", label: "نمایش زمان چاپ در پاورقی" },
  { key: "show_footer_preparer", label: "نمایش نام تهیه‌کننده" },
  { key: "show_seller_signature_area", label: "امضای فروشنده" },
  { key: "show_buyer_signature_area", label: "امضای خریدار" },
];

export default function BusinessInfoSettingsPage() {
  const { businessId, reload } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [record, setRecord] = useState<BusinessRecord | null>(null);
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [stampUrl, setStampUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingStamp, setUploadingStamp] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const stampInputRef = useRef<HTMLInputElement>(null);

  const [printSettings, setPrintSettings] = useState<BusinessPrintSettings | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);
  const [savingPrint, setSavingPrint] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const loadAssets = useCallback(
    async (biz: BusinessRecord) => {
      if (biz.logo_file_id) {
        const blob = await fetchBusinessAsset(businessId, "logo");
        if (blob) setLogoUrl(URL.createObjectURL(blob));
      }
      if (biz.stamp_file_id) {
        const blob = await fetchBusinessAsset(businessId, "stamp");
        if (blob) setStampUrl(URL.createObjectURL(blob));
      }
    },
    [businessId]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setPrintError(null);
    try {
      const [biz, print] = await Promise.all([
        getBusiness(businessId),
        getPrintSettings(businessId).catch((e) => {
          setPrintError(e instanceof Error ? e.message : "خطا در دریافت تنظیمات چاپ");
          return null;
        }),
      ]);
      setRecord(biz);
      setForm({
        name: biz.name ?? "",
        business_type: biz.business_type ?? "شرکت",
        business_field: biz.business_field ?? "بازرگانی",
        address: biz.address ?? "",
        phone: biz.phone ?? "",
        mobile: biz.mobile ?? "",
        national_id: biz.national_id ?? "",
        registration_number: biz.registration_number ?? "",
        economic_id: biz.economic_id ?? "",
        country: biz.country ?? "",
        province: biz.province ?? "",
        city: biz.city ?? "",
        postal_code: biz.postal_code ?? "",
        display_timezone: biz.display_timezone ?? "",
      });
      if (print) setPrintSettings(print);
      void loadAssets(biz);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات کسب‌وکار");
    } finally {
      setLoading(false);
    }
  }, [businessId, loadAssets]);

  useEffect(() => {
    void load();
  }, [load]);

  function updateField<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError("نام کسب‌وکار الزامی است");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const nullable = (v: string) => (v.trim() ? v.trim() : null);
      const updated = await updateBusiness(businessId, {
        name: form.name.trim(),
        business_type: form.business_type,
        business_field: form.business_field,
        address: nullable(form.address),
        phone: nullable(form.phone),
        mobile: nullable(form.mobile),
        national_id: nullable(form.national_id),
        registration_number: nullable(form.registration_number),
        economic_id: nullable(form.economic_id),
        country: nullable(form.country),
        province: nullable(form.province),
        city: nullable(form.city),
        postal_code: nullable(form.postal_code),
        display_timezone: nullable(form.display_timezone),
      });
      setRecord((prev) => ({ ...(prev ?? updated), ...updated }));
      await reload();
      showToast("اطلاعات کسب‌وکار با موفقیت ذخیره شد");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره اطلاعات کسب‌وکار");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpload(kind: "logo" | "stamp", file: File | undefined) {
    if (!file) return;
    if (kind === "logo") setUploadingLogo(true);
    else setUploadingStamp(true);
    setError(null);
    try {
      if (kind === "logo") {
        const res = await uploadBusinessLogo(businessId, file);
        setRecord((prev) => (prev ? { ...prev, logo_file_id: res?.logo_file_id ?? "uploaded" } : prev));
        setLogoUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(file);
        });
        showToast("لوگوی کسب‌وکار ذخیره شد");
      } else {
        const res = await uploadBusinessStamp(businessId, file);
        setRecord((prev) => (prev ? { ...prev, stamp_file_id: res?.stamp_file_id ?? "uploaded" } : prev));
        setStampUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(file);
        });
        showToast("مهر / امضای کسب‌وکار ذخیره شد");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در آپلود تصویر");
    } finally {
      if (kind === "logo") setUploadingLogo(false);
      else setUploadingStamp(false);
    }
  }

  function patchPrintDefault(key: keyof PrintSettingsConfig, value: unknown) {
    setPrintSettings((prev) =>
      prev ? { ...prev, default: { ...prev.default, [key]: value } } : prev
    );
  }

  async function handleSavePrint() {
    if (!printSettings) return;
    setSavingPrint(true);
    setPrintError(null);
    try {
      const saved = await updatePrintSettings(businessId, {
        default: { ...printSettings.default, document_type: "all" },
        per_type: printSettings.per_type ?? {},
      });
      setPrintSettings(saved);
      showToast("تنظیمات چاپ ذخیره شد");
    } catch (err) {
      setPrintError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات چاپ");
    } finally {
      setSavingPrint(false);
    }
  }

  return (
    <DashboardShell pageTitle="اطلاعات کسب‌وکار">
      <div dir="rtl" className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">اطلاعات کسب‌وکار</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                نام، شناسه‌های قانونی، آدرس، اطلاعات تماس، لوگو، مهر و تنظیمات چاپ فاکتور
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
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">مشخصات کسب‌وکار</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label className="mb-1 block">نام کسب‌وکار *</Label>
                    <Input
                      value={form.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      placeholder="مثال: شرکت نمونه"
                      required
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">نوع کسب‌وکار</Label>
                    <select
                      value={form.business_type}
                      onChange={(e) => updateField("business_type", e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#365985]"
                    >
                      {BUSINESS_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label className="mb-1 block">زمینه فعالیت</Label>
                    <select
                      value={form.business_field}
                      onChange={(e) => updateField("business_field", e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#365985]"
                    >
                      {BUSINESS_FIELDS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label className="mb-1 block">تلفن ثابت</Label>
                    <Input
                      value={form.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      dir="ltr"
                      placeholder="02112345678"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">موبایل</Label>
                    <Input
                      value={form.mobile}
                      onChange={(e) => updateField("mobile", e.target.value)}
                      dir="ltr"
                      placeholder="09123456789"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">کد ملی</Label>
                    <Input
                      value={form.national_id}
                      onChange={(e) => updateField("national_id", e.target.value)}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">شماره ثبت</Label>
                    <Input
                      value={form.registration_number}
                      onChange={(e) => updateField("registration_number", e.target.value)}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">شناسه اقتصادی</Label>
                    <Input
                      value={form.economic_id}
                      onChange={(e) => updateField("economic_id", e.target.value)}
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">منطقه زمانی نمایش</Label>
                    <Input
                      value={form.display_timezone}
                      onChange={(e) => updateField("display_timezone", e.target.value)}
                      dir="ltr"
                      placeholder="Asia/Tehran"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block">کشور</Label>
                    <Input value={form.country} onChange={(e) => updateField("country", e.target.value)} />
                  </div>
                  <div>
                    <Label className="mb-1 block">استان</Label>
                    <Input value={form.province} onChange={(e) => updateField("province", e.target.value)} />
                  </div>
                  <div>
                    <Label className="mb-1 block">شهر</Label>
                    <Input value={form.city} onChange={(e) => updateField("city", e.target.value)} />
                  </div>
                  <div>
                    <Label className="mb-1 block">کد پستی</Label>
                    <Input
                      value={form.postal_code}
                      onChange={(e) => updateField("postal_code", e.target.value)}
                      dir="ltr"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="mb-1 block">آدرس</Label>
                    <textarea
                      rows={2}
                      value={form.address}
                      onChange={(e) => updateField("address", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#365985]"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      ذخیره اطلاعات
                    </button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ImageIcon className="h-4 w-4" />
                    لوگو و مهر
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <Label className="mb-2 block">لوگوی کسب‌وکار</Label>
                    <div className="flex h-28 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">
                      {logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={logoUrl}
                          alt="لوگو"
                          loading="lazy"
                          decoding="async"
                          className="max-h-24 max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">تصویری انتخاب نشده است</span>
                      )}
                    </div>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleUpload("logo", e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingLogo}
                      onClick={() => logoInputRef.current?.click()}
                      className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                    >
                      {uploadingLogo ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      آپلود لوگو
                    </button>
                  </div>
                  <div>
                    <Label className="mb-2 block">مهر / امضای رسمی</Label>
                    <div className="flex h-28 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">
                      {stampUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={stampUrl}
                          alt="مهر"
                          loading="lazy"
                          decoding="async"
                          className="max-h-24 max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">تصویری انتخاب نشده است</span>
                      )}
                    </div>
                    <input
                      ref={stampInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleUpload("stamp", e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingStamp}
                      onClick={() => stampInputRef.current?.click()}
                      className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"
                    >
                      {uploadingStamp ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      آپلود مهر / امضا
                    </button>
                  </div>
                  {record?.logo_file_id === null && record?.stamp_file_id === null && (
                    <p className="text-[11px] text-slate-400">
                      برای مشاهده و ویرایش این بخش به مجوز «تنظیمات چاپ» نیاز است.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Printer className="h-4 w-4" />
                  تنظیمات پیش‌فرض چاپ فاکتور
                </CardTitle>
              </CardHeader>
              <CardContent>
                {printError && !printSettings ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700">
                    {printError}
                  </div>
                ) : !printSettings ? (
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    در حال بارگذاری تنظیمات چاپ...
                  </div>
                ) : (
                  <div className="space-y-4">
                    {printError && (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700">
                        {printError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {PRINT_TOGGLES.map((t) => (
                        <div
                          key={String(t.key)}
                          className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
                        >
                          <span className="text-xs text-slate-700">{t.label}</span>
                          <Switch
                            checked={Boolean(printSettings.default[t.key])}
                            onCheckedChange={(v) => patchPrintDefault(t.key, v)}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <Label className="mb-1 block">متن پاورقی فاکتور</Label>
                        <Input
                          value={printSettings.default.footer_note ?? ""}
                          onChange={(e) =>
                            patchPrintDefault("footer_note", e.target.value.trim() ? e.target.value : null)
                          }
                          placeholder="متن اختیاری پایین فاکتور"
                        />
                      </div>
                      <div>
                        <Label className="mb-1 block">مقیاس مهر / امضا (٪)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={300}
                          value={printSettings.default.stamp_scale_percent ?? 100}
                          onChange={(e) =>
                            patchPrintDefault("stamp_scale_percent", Number(e.target.value) || 100)
                          }
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingPrint}
                        onClick={() => void handleSavePrint()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#365985] px-4 py-2 text-xs font-medium text-white hover:bg-[#2b486d] disabled:opacity-50"
                      >
                        {savingPrint ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        ذخیره تنظیمات چاپ
                      </button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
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
