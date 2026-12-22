"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudDownload,
  Coins,
  Factory,
  FileArchive,
  Handshake,
  Landmark,
  Layers,
  Loader2,
  PlusSquare,
  ShieldAlert,
  Store,
  StoreIcon,
  Trophy,
  Truck,
  User,
  Users,
  GraduationCap,
  X,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent } from "@/components/ui/card";
import {
  createBusiness,
  getCurrencies,
  getJobStatus,
  getLegacyImportPublicConfig,
  importBusinessFromBackup,
  importBusinessFromLegacyApi,
  previewLegacyImport,
  type CurrencyItem,
  type LegacyImportPublicConfig,
} from "@/lib/api/businesses";
import { ApiError } from "@/lib/api/client";

type Phase = "intent" | "wizard";

const BUSINESS_TYPES = [
  { value: "فروشگاه", label: "فروشگاه", icon: Store },
  { value: "شرکت", label: "شرکت", icon: Building2 },
  { value: "مغازه", label: "مغازه", icon: StoreIcon },
  { value: "موسسه", label: "موسسه", icon: GraduationCap },
  { value: "اتحادیه", label: "اتحادیه", icon: Users },
  { value: "باشگاه", label: "باشگاه", icon: Trophy },
  { value: "شخص", label: "شخص", icon: User },
] as const;

const BUSINESS_FIELDS = [
  { value: "بازرگانی", label: "بازرگانی", icon: Truck },
  { value: "تولیدی", label: "تولیدی", icon: Factory },
  { value: "خدماتی", label: "خدماتی", icon: Handshake },
  { value: "سایر", label: "سایر", icon: Layers },
] as const;

const WIZARD_STEPS = [
  { id: 0, title: "هویت کسب‌وکار" },
  { id: 1, title: "تنظیمات مالی" },
  { id: 2, title: "بازبینی و ثبت" },
];

function getDefaultFiscalDates() {
  const now = new Date();
  const year = now.getFullYear();
  // Default 1-year fiscal period starting today
  const start = `${year}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
  const endDate = new Date(year + 1, now.getMonth(), now.getDate() - 1);
  const end = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(endDate.getDate()).padStart(2, "0")}`;
  return {
    title: `سال مالی ${year}`,
    start,
    end,
  };
}

function NewBusinessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [phase, setPhase] = useState<Phase>("intent");
  const [currentStep, setCurrentStep] = useState(0);

  // Form state
  const [name, setName] = useState("");
  const [showNameError, setShowNameError] = useState(false);
  const [businessType, setBusinessType] = useState<string>("فروشگاه");
  const [businessField, setBusinessField] = useState<string>("بازرگانی");

  const defaults = getDefaultFiscalDates();
  const [fiscalTitle, setFiscalTitle] = useState(defaults.title);
  const [fiscalStart, setFiscalStart] = useState(defaults.start);
  const [fiscalEnd, setFiscalEnd] = useState(defaults.end);
  const [includeSampleData, setIncludeSampleData] = useState(false);

  // Currencies
  const [currencies, setCurrencies] = useState<CurrencyItem[]>([]);
  const [defaultCurrencyId, setDefaultCurrencyId] = useState<number | null>(null);
  const [selectedCurrencyIds, setSelectedCurrencyIds] = useState<number[]>([]);

  // Legacy import config & modal
  const [legacyConfig, setLegacyConfig] = useState<LegacyImportPublicConfig>({
    enabled: true,
    allow_users: true,
  });
  const [legacyModalOpen, setLegacyModalOpen] = useState(false);
  const [legacyServerUrl, setLegacyServerUrl] = useState("");
  const [legacyApiKey, setLegacyApiKey] = useState("");
  const [legacyPreview, setLegacyPreview] = useState<Record<string, unknown> | null>(
    null
  );
  const [legacyOptions, setLegacyOptions] = useState({
    import_persons: true,
    import_products: true,
    import_banks: true,
    import_warehouses: true,
    import_documents: true,
    import_files: true,
  });
  const [legacyBusy, setLegacyBusy] = useState(false);

  // Status / Loading / Errors
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Import job overlay
  const [importJobId, setImportJobId] = useState<string | null>(null);
  const [importProgress, setImportProgress] = useState(0);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCurrencies()
      .then((list) => {
        if (!active) return;
        setCurrencies(list);
        const irr = list.find((c) => c.code === "IRR") ?? list[0];
        if (irr) {
          setDefaultCurrencyId(irr.id);
          setSelectedCurrencyIds([irr.id]);
        }
      })
      .catch(() => {});

    getLegacyImportPublicConfig().then((cfg) => {
      if (!active) return;
      setLegacyConfig(cfg);
      if (cfg.default_server_url) {
        setLegacyServerUrl(cfg.default_server_url);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const flow = searchParams.get("flow")?.trim().toLowerCase();
    if (flow === "create") {
      setPhase("wizard");
      setCurrentStep(0);
    } else if (flow === "backup") {
      fileInputRef.current?.click();
    } else if (flow === "legacy" && legacyConfig.enabled && legacyConfig.allow_users) {
      setLegacyModalOpen(true);
    }
  }, [searchParams, legacyConfig.enabled, legacyConfig.allow_users]);

  const pollJob = async (jobId: string) => {
    setImportJobId(jobId);
    setImportProgress(5);
    setImportMessage("در حال پردازش...");

    const timer = setInterval(async () => {
      try {
        const res = await getJobStatus(jobId);
        const pct = typeof res.progress === "number" ? res.progress : 0;
        setImportProgress(pct);
        if (res.message) setImportMessage(res.message);

        if (res.status === "completed" || res.status === "success") {
          clearInterval(timer);
          setImportJobId(null);
          setSuccessMsg("کسب‌وکار با موفقیت ایجاد و بازیابی شد.");
          setTimeout(() => router.push("/businesses"), 1200);
        } else if (res.status === "failed" || res.status === "error") {
          clearInterval(timer);
          setImportJobId(null);
          setErrorMsg(res.error || res.message || "خطا در پردازش فایل یا انتقال اطلاعات");
        }
      } catch (err) {
        clearInterval(timer);
        setImportJobId(null);
        setErrorMsg(
          err instanceof Error ? err.message : "خطا در پیگیری وضعیت عملیات"
        );
      }
    }, 1500);
  };

  const handleBackupFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const ext = file.name.toLowerCase().split(".").pop();
    if (ext === "hs60") {
      setErrorMsg("فرمت hs60 پشتیبانی نمی‌شود. لطفاً از فایل پشتیبان .abn استفاده کنید.");
      return;
    }

    setErrorMsg(null);
    setVerificationError(null);
    setIsSubmitting(true);
    try {
      const res = await importBusinessFromBackup(file, true);
      if (res.job_id) {
        await pollJob(res.job_id);
      } else {
        setSuccessMsg("کسب‌وکار از فایل پشتیبان بازیابی شد.");
        setTimeout(() => router.push("/businesses"), 1200);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "خطا در بازیابی فایل پشتیبان"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePreviewLegacy = async () => {
    if (!legacyServerUrl.trim() || !legacyApiKey.trim()) {
      setErrorMsg("آدرس سرور و کلید API الزامی است.");
      return;
    }
    setErrorMsg(null);
    setLegacyBusy(true);
    try {
      const data = await previewLegacyImport(legacyServerUrl, legacyApiKey);
      setLegacyPreview(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "خطا در دریافت پیش‌نمایش از سرور قدیم"
      );
    } finally {
      setLegacyBusy(false);
    }
  };

  const handleStartLegacyImport = async () => {
    setErrorMsg(null);
    setLegacyBusy(true);
    try {
      const res = await importBusinessFromLegacyApi({
        server_url: legacyServerUrl.trim(),
        api_key: legacyApiKey.trim(),
        ...legacyOptions,
      });
      setLegacyModalOpen(false);
      if (res.job_id) {
        await pollJob(res.job_id);
      } else {
        setSuccessMsg("انتقال کسب‌وکار از نسخه قدیم با موفقیت انجام شد.");
        setTimeout(() => router.push("/businesses"), 1200);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "خطا در انتقال از نسخه قدیم"
      );
    } finally {
      setLegacyBusy(false);
    }
  };

  const toggleCurrency = (id: number) => {
    setSelectedCurrencyIds((prev) => {
      if (prev.includes(id)) {
        if (id === defaultCurrencyId) return prev; // Keep default currency selected
        return prev.filter((c) => c !== id);
      }
      return [...prev, id];
    });
  };

  const handleDefaultCurrencyChange = (id: number) => {
    setDefaultCurrencyId(id);
    setSelectedCurrencyIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleNextStep = () => {
    setErrorMsg(null);
    if (currentStep === 0) {
      if (!name.trim()) {
        setShowNameError(true);
        setErrorMsg("لطفاً نام کسب‌وکار را وارد کنید.");
        return;
      }
      setShowNameError(false);
      setCurrentStep(1);
    } else if (currentStep === 1) {
      if (!fiscalTitle.trim() || !fiscalStart || !fiscalEnd) {
        setErrorMsg("لطفاً عنوان و بازه تاریخ سال مالی را کامل کنید.");
        return;
      }
      if (fiscalEnd <= fiscalStart) {
        setErrorMsg("تاریخ پایان سال مالی باید بعد از تاریخ شروع باشد.");
        return;
      }
      setCurrentStep(2);
    }
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setVerificationError(null);
    if (!name.trim()) {
      setCurrentStep(0);
      setShowNameError(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const currencyIdsSet = new Set(selectedCurrencyIds);
      if (defaultCurrencyId != null) currencyIdsSet.add(defaultCurrencyId);

      const created = await createBusiness({
        name: name.trim(),
        business_type: businessType,
        business_field: businessField,
        fiscal_years: [
          {
            title: fiscalTitle.trim(),
            start_date: fiscalStart,
            end_date: fiscalEnd,
            is_last: true,
          },
        ],
        default_currency_id: defaultCurrencyId,
        currency_ids: currencyIdsSet.size > 0 ? Array.from(currencyIdsSet) : null,
        include_sample_data: includeSampleData,
      });

      if (
        includeSampleData &&
        created.sample_data_seeded === false &&
        created.sample_data_error
      ) {
        setSuccessMsg(
          `کسب‌وکار ایجاد شد، اما در ثبت داده‌های نمونه خطایی رخ داد: ${created.sample_data_error}`
        );
      } else {
        setSuccessMsg("کسب‌وکار جدید با موفقیت ایجاد شد.");
      }
      setTimeout(() => router.push("/businesses"), 1200);
    } catch (err) {
      if (err instanceof ApiError) {
        const detailObj =
          err.detail && typeof err.detail === "object"
            ? (err.detail as Record<string, unknown>)
            : null;
        if (detailObj?.code === "BUSINESS_CREATION_NOT_ALLOWED") {
          setVerificationError(
            err.message || "برای ایجاد کسب‌وکار جدید ابتدا احراز هویت را تکمیل کنید."
          );
          return;
        }
      }
      setErrorMsg(
        err instanceof Error ? err.message : "خطا در ایجاد کسب‌وکار جدید"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const showLegacy = true;
  const defaultCurrencyObj = currencies.find((c) => c.id === defaultCurrencyId);

  return (
    <ProfileShell title="کسب‌وکار جدید">
      <input
        ref={fileInputRef}
        type="file"
        accept=".abn,.hbx,.zip,.json"
        className="hidden"
        onChange={handleBackupFileChange}
      />

      <div className="mx-auto max-w-4xl space-y-5">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {verificationError && (
          <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              <span>{verificationError}</span>
            </div>
            <button
              type="button"
              onClick={() => router.push("/user/profile/verification")}
              className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
            >
              تکمیل احراز هویت
            </button>
          </div>
        )}

        {phase === "intent" ? (
          <div className="mx-auto max-w-3xl space-y-8 py-4">
            <div className="space-y-2 text-center">
              <h2 className="text-2xl font-bold tracking-tight">
                چطور می‌خواهید شروع کنید؟
              </h2>
              <p className="text-sm text-muted-foreground">
                کسب‌وکار جدید را در چند مرحله بسازید، یا داده‌ها را از پشتیبان یا آبان قبلی بیاورید.
              </p>
            </div>

            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
              {/* Right column in RTL: Primary featured card + Legacy import below it */}
              <div className="space-y-3">
                <Card
                  onClick={() => {
                    setErrorMsg(null);
                    setPhase("wizard");
                    setCurrentStep(0);
                  }}
                  className="cursor-pointer border-2 border-primary/50 bg-primary/5 transition-all hover:border-primary hover:bg-primary/10"
                >
                  <CardContent className="flex items-center justify-between gap-4 p-5">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                        <PlusSquare className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-sm font-bold">ایجاد کسب‌وکار جدید</h3>
                        <p className="text-xs leading-5 text-muted-foreground">
                          نام، نوع، ارز و سال مالی را تنظیم کنید — بقیه را بعداً کامل می‌کنید.
                        </p>
                      </div>
                    </div>
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3.5 w-3.5" />
                    </div>
                  </CardContent>
                </Card>

                {showLegacy && (
                  <Card
                    onClick={() => {
                      setErrorMsg(null);
                      setLegacyModalOpen(true);
                    }}
                    className="cursor-pointer border transition-all hover:border-primary/40 hover:bg-muted/40"
                  >
                    <CardContent className="flex items-center justify-between gap-3 p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground/70">
                          <CloudDownload className="h-5 w-5" />
                        </div>
                        <div className="space-y-0.5">
                          <h3 className="text-sm font-semibold">
                            انتقال از آبان قبلی
                          </h3>
                          <p className="text-xs leading-5 text-muted-foreground">
                            به نسخه قبلی وصل شوید و با پیشرفت زنده مهاجرت کنید.
                          </p>
                        </div>
                      </div>
                      <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Left column in RTL: Backup restore */}
              <div className="space-y-3">
                <Card
                  onClick={() => {
                    setErrorMsg(null);
                    fileInputRef.current?.click();
                  }}
                  className="cursor-pointer border transition-all hover:border-primary/40 hover:bg-muted/40"
                >
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground/70">
                        <FileArchive className="h-5 w-5" />
                      </div>
                      <div className="space-y-0.5">
                        <h3 className="text-sm font-semibold">
                          بازیابی از فایل پشتیبان
                        </h3>
                        <p className="text-xs leading-5 text-muted-foreground">
                          فایل abn. را آپلود کنید تا کسب‌وکار از پشتیبان ساخته شود.
                        </p>
                      </div>
                    </div>
                    <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Stepper Header */}
            <Card>
              <CardContent className="p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setPhase("intent")}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <ArrowRight className="h-4 w-4" />
                    بازگشت به انتخاب روش
                  </button>
                  <span className="text-xs text-muted-foreground">
                    مرحله {currentStep + 1} از {WIZARD_STEPS.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {WIZARD_STEPS.map((step) => {
                    const isActive = step.id === currentStep;
                    const isDone = step.id < currentStep;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => {
                          if (step.id < currentStep) setCurrentStep(step.id);
                        }}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-right text-xs font-medium transition-colors ${
                          isActive
                            ? "border-primary bg-primary/10 text-primary"
                            : isDone
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "border-border bg-muted/30 text-muted-foreground"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                            isActive
                              ? "bg-primary text-primary-foreground"
                              : isDone
                              ? "bg-emerald-600 text-white"
                              : "bg-muted-foreground/20 text-muted-foreground"
                          }`}
                        >
                          {isDone ? <Check className="h-3 w-3" /> : step.id + 1}
                        </span>
                        <span className="truncate">{step.title}</span>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Step 0: Identity */}
            {currentStep === 0 && (
              <Card>
                <CardContent className="space-y-6 p-5 sm:p-6">
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">
                      نام کسب‌وکار <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (showNameError && e.target.value.trim()) {
                          setShowNameError(false);
                        }
                      }}
                      placeholder="مثلاً: فروشگاه زنجیره‌ای آبان"
                      className={`w-full rounded-lg border bg-background px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-primary ${
                        showNameError ? "border-destructive" : "border-input"
                      }`}
                    />
                    {showNameError && (
                      <p className="text-xs text-destructive">
                        وارد کردن نام کسب‌وکار الزامی است.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <label className="block text-sm font-medium">نوع کسب‌وکار</label>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {BUSINESS_TYPES.map((item) => {
                        const Icon = item.icon;
                        const selected = businessType === item.value;
                        return (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() => setBusinessType(item.value)}
                            className={`flex items-center gap-2.5 rounded-xl border p-3 text-right text-sm transition-all ${
                              selected
                                ? "border-primary bg-primary/10 font-semibold text-primary"
                                : "border-border hover:bg-muted/50"
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label className="block text-sm font-medium">زمینه فعالیت</label>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {BUSINESS_FIELDS.map((item) => {
                        const Icon = item.icon;
                        const selected = businessField === item.value;
                        return (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() => setBusinessField(item.value)}
                            className={`flex items-center gap-2.5 rounded-xl border p-3 text-right text-sm transition-all ${
                              selected
                                ? "border-primary bg-primary/10 font-semibold text-primary"
                                : "border-border hover:bg-muted/50"
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 1: Financial */}
            {currentStep === 1 && (
              <Card>
                <CardContent className="space-y-6 p-5 sm:p-6">
                  <div className="space-y-2.5">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <Coins className="h-4 w-4 text-primary" />
                      ارز پایه کسب‌وکار
                    </label>
                    <select
                      value={defaultCurrencyId ?? ""}
                      onChange={(e) => handleDefaultCurrencyChange(Number(e.target.value))}
                      className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                    >
                      {currencies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title || c.name || c.code} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {currencies.length > 1 && (
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">
                        ارزهای فعال
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {currencies.map((c) => {
                          const active = selectedCurrencyIds.includes(c.id);
                          const isDefault = c.id === defaultCurrencyId;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => toggleCurrency(c.id)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                active
                                  ? "border-primary bg-primary/10 text-primary"
                                  : "border-border text-muted-foreground hover:bg-muted/50"
                              }`}
                            >
                              {c.title || c.name || c.code} ({c.code})
                              {isDefault ? " • پایه" : ""}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5 sm:col-span-3">
                      <label className="block text-sm font-medium">
                        عنوان سال مالی
                      </label>
                      <input
                        type="text"
                        value={fiscalTitle}
                        onChange={(e) => setFiscalTitle(e.target.value)}
                        className="w-full rounded-lg border border-input bg-background px-3.5 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-muted-foreground">
                        تاریخ شروع (میلادی)
                      </label>
                      <input
                        type="date"
                        value={fiscalStart}
                        onChange={(e) => setFiscalStart(e.target.value)}
                        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-muted-foreground">
                        تاریخ پایان (میلادی)
                      </label>
                      <input
                        type="date"
                        value={fiscalEnd}
                        onChange={(e) => setFiscalEnd(e.target.value)}
                        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-3.5 hover:bg-muted/40">
                    <input
                      type="checkbox"
                      checked={includeSampleData}
                      onChange={(e) => setIncludeSampleData(e.target.checked)}
                      className="h-4 w-4 rounded border-input accent-primary"
                    />
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium">
                        افزودن داده‌های نمونه
                      </div>
                      <div className="text-xs text-muted-foreground">
                        ایجاد چند کالا، شخص و فاکتور نمونه برای آشنایی سریع‌تر با سیستم
                      </div>
                    </div>
                  </label>
                </CardContent>
              </Card>
            )}

            {/* Step 2: Review */}
            {currentStep === 2 && (
              <Card>
                <CardContent className="space-y-5 p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Landmark className="h-4 w-4 text-primary" />
                    خلاصه اطلاعات کسب‌وکار
                  </div>

                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/20 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <span className="text-xs text-muted-foreground">نام کسب‌وکار:</span>
                      <p className="font-medium">{name}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">نوع و زمینه:</span>
                      <p className="font-medium">
                        {businessType} • {businessField}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">ارز پایه:</span>
                      <p className="font-medium">
                        {defaultCurrencyObj
                          ? `${defaultCurrencyObj.title || defaultCurrencyObj.name || defaultCurrencyObj.code} (${defaultCurrencyObj.code})`
                          : "تنظیم نشده"}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">سال مالی:</span>
                      <p className="font-medium">
                        {fiscalTitle} ({fiscalStart} تا {fiscalEnd})
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">داده‌های نمونه:</span>
                      <p className="font-medium">
                        {includeSampleData ? "بله، ایجاد شود" : "خیر"}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Wizard Navigation Footer */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (currentStep === 0) setPhase("intent");
                  else setCurrentStep((s) => s - 1);
                }}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
              >
                <ChevronRight className="h-4 w-4" />
                مرحله قبل
              </button>

              {currentStep < 2 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  مرحله بعد
                  <ChevronLeft className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  ثبت و ایجاد کسب‌وکار
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Legacy Import Modal */}
      {legacyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold">انتقال از نسخه قدیم (API)</h3>
              <button
                type="button"
                onClick={() => setLegacyModalOpen(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium">آدرس سرور قدیم</label>
                <input
                  type="url"
                  value={legacyServerUrl}
                  onChange={(e) => setLegacyServerUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium">کلید API</label>
                <input
                  type="text"
                  value={legacyApiKey}
                  onChange={(e) => setLegacyApiKey(e.target.value)}
                  placeholder="API Key"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>

              {legacyPreview && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                  پیش‌نمایش دریافت شد:{" "}
                  {String(legacyPreview.business_name || legacyPreview.name || "کسب‌وکار")}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                {(
                  [
                    ["import_persons", "اشخاص"],
                    ["import_products", "کالاها و خدمات"],
                    ["import_banks", "بانک‌ها و صندوق‌ها"],
                    ["import_warehouses", "انبارها"],
                    ["import_documents", "اسناد حسابداری"],
                    ["import_files", "فایل‌ها و پیوست‌ها"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={legacyOptions[key]}
                      onChange={(e) =>
                        setLegacyOptions((prev) => ({
                          ...prev,
                          [key]: e.target.checked,
                        }))
                      }
                      className="accent-primary"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handlePreviewLegacy}
                  disabled={legacyBusy}
                  className="rounded-lg border border-border px-4 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
                >
                  پیش‌نمایش
                </button>
                <button
                  type="button"
                  onClick={handleStartLegacyImport}
                  disabled={legacyBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {legacyBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  شروع انتقال
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Import Progress Overlay */}
      {importJobId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-6 text-center shadow-xl">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">در حال بازیابی کسب‌وکار...</p>
              <p className="text-xs text-muted-foreground">{importMessage}</p>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(5, importProgress))}%` }}
              />
            </div>
            <p className="text-xs font-medium text-muted-foreground">
              {importProgress}%
            </p>
          </div>
        </div>
      )}
    </ProfileShell>
  );
}

export default function NewBusinessPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">در حال بارگذاری...</div>}>
      <NewBusinessContent />
    </Suspense>
  );
}
