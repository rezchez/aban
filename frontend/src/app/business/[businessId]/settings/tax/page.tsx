"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  PlugZap,
  Save,
  Settings,
  ShieldAlert,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  fetchTaxDataQuality,
  fetchTaxSettings,
  generateTaxKeys,
  saveTaxSettings,
  testTaxConnection,
  type TaxConfigurationWarning,
} from "@/lib/api/tax-settings";
import { ApiError } from "@/lib/api/client";

export default function TaxSettingsPage() {
  const params = useParams<{ businessId: string }>();
  const businessId = Number(params?.businessId ?? 0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [checkingQuality, setCheckingQuality] = useState(false);
  const [generatingKeys, setGeneratingKeys] = useState(false);

  const [submissionProvider, setSubmissionProvider] = useState("moadian_direct");
  const [fanavaAvailable, setFanavaAvailable] = useState(false);
  const [motamedAsaAvailable, setMotamedAsaAvailable] = useState(false);

  const [taxMemoryId, setTaxMemoryId] = useState("");
  const [economicCode, setEconomicCode] = useState("");
  const [sandboxMode, setSandboxMode] = useState(false);
  const [privateKey, setPrivateKey] = useState("");
  const [publicKey, setPublicKey] = useState("");
  const [certificate, setCertificate] = useState("");
  const [hasPrivateKey, setHasPrivateKey] = useState(false);
  const [warnings, setWarnings] = useState<TaxConfigurationWarning[]>([]);

  const [showKeyModal, setShowKeyModal] = useState(false);
  const [personType, setPersonType] = useState("legal");
  const [nationalId, setNationalId] = useState("");
  const [nameFa, setNameFa] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [email, setEmail] = useState("");

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showToast = useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });
      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 4500);
    },
    []
  );

  const loadSettings = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const data = await fetchTaxSettings(businessId);
      setSubmissionProvider(data.submission_provider || "moadian_direct");
      setFanavaAvailable(Boolean(data.fanava_available));
      setMotamedAsaAvailable(Boolean(data.motamed_asa_available));
      setTaxMemoryId(data.tax_memory_id ?? "");
      setEconomicCode(data.economic_code ?? "");
      setSandboxMode(Boolean(data.sandbox_mode));
      setPrivateKey(data.private_key ?? "");
      setPublicKey(data.public_key ?? "");
      setCertificate(data.certificate ?? "");
      setHasPrivateKey(Boolean(data.has_private_key));
      setWarnings(data.configuration_warnings ?? []);
      if (data.suggested_person_type) {
        setPersonType(data.suggested_person_type);
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در بارگذاری تنظیمات مودیان"
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, showToast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const buildPayload = () => ({
    submission_provider: submissionProvider,
    tax_memory_id: taxMemoryId.trim() || undefined,
    economic_code: economicCode.trim() || undefined,
    sandbox_mode: sandboxMode,
    private_key: privateKey.trim() || undefined,
    public_key: publicKey.trim() || undefined,
    certificate: certificate.trim() || undefined,
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await saveTaxSettings(businessId, buildPayload());
      setHasPrivateKey(Boolean(updated.has_private_key ?? privateKey.trim()));
      setWarnings(updated.configuration_warnings ?? []);
      showToast("success", "تنظیمات سامانه مودیان با موفقیت ذخیره شد.");
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در ذخیره تنظیمات"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await testTaxConnection(businessId, buildPayload());
      showToast(
        res.success === false ? "error" : "success",
        res.message || "اتصال به سامانه مودیان با موفقیت برقرار شد."
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در تست اتصال"
      );
    } finally {
      setTesting(false);
    }
  };

  const handleDataQuality = async () => {
    setCheckingQuality(true);
    try {
      const res = await fetchTaxDataQuality(businessId);
      const issueCount = Array.isArray(res.issues) ? res.issues.length : 0;
      if (res.healthy || issueCount === 0) {
        showToast("success", "کیفیت داده‌های کسب‌وکار و طرف‌حساب‌ها تایید شد.");
      } else {
        showToast(
          "error",
          `${issueCount} مورد نقص اطلاعاتی در داده‌های مالیاتی یافت شد.`
        );
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در بررسی کیفیت داده‌ها"
      );
    } finally {
      setCheckingQuality(false);
    }
  };

  const handleGenerateKeys = async () => {
    if (!nationalId.trim()) {
      showToast("error", "شناسه/کد ملی الزامی است.");
      return;
    }
    setGeneratingKeys(true);
    try {
      const res = await generateTaxKeys(businessId, {
        person_type: personType,
        national_id: nationalId.trim(),
        name_fa: nameFa.trim() || undefined,
        name_en: nameEn.trim() || undefined,
        email: email.trim() || undefined,
      });
      if (res.private_key) {
        setPrivateKey(res.private_key);
        setHasPrivateKey(true);
      }
      if (res.public_key) setPublicKey(res.public_key);
      if (res.certificate) setCertificate(res.certificate);
      setShowKeyModal(false);
      showToast("success", res.message || "کلیدهای مالیاتی با موفقیت تولید شدند.");
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "خطا در تولید کلیدها"
      );
    } finally {
      setGeneratingKeys(false);
    }
  };

  return (
    <DashboardShell title="تنظیمات و شرکت‌های معتمد مودیان">
      <div className="space-y-4">
        {toast && (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                تنظیمات و شرکت‌های معتمد مودیان
              </h1>
              <p className="text-xs text-slate-500">
                پیکربندی شناسه یکتای حافظه مالیاتی، کلید خصوصی و شرکت معتمد
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/business/${businessId}/tax-workspace`}>
              <Button variant="outline" size="sm">
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                بازگشت به کارپوشه
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDataQuality}
              disabled={checkingQuality || loading}
            >
              <ShieldAlert className="ml-1.5 h-3.5 w-3.5" />
              بررسی کیفیت داده‌ها
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleTestConnection}
              disabled={testing || loading}
            >
              <PlugZap className="ml-1.5 h-3.5 w-3.5" />
              تست اتصال
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving || loading}>
              <Save className="ml-1.5 h-3.5 w-3.5" />
              {saving ? "در حال ذخیره..." : "ذخیره تنظیمات"}
            </Button>
          </div>
        </div>

        {/* Warnings */}
        {warnings.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            {warnings.map((w, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{w.message || w.code}</span>
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            در حال بارگذاری تنظیمات...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* General & Provider Settings */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-800">
                اطلاعات پایه و روش ارسال
              </h2>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  روش ارسال به سامانه مودیان
                </label>
                <select
                  value={submissionProvider}
                  onChange={(e) => setSubmissionProvider(e.target.value)}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
                >
                  <option value="moadian_direct">ارسال مستقیم به سامانه مودیان</option>
                  {fanavaAvailable && (
                    <option value="fanava">شرکت معتمد فن‌آوا</option>
                  )}
                  {motamedAsaAvailable && (
                    <option value="motamed_asa">شرکت معتمد آسا</option>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  شناسه یکتای حافظه مالیاتی
                </label>
                <Input
                  value={taxMemoryId}
                  onChange={(e) => setTaxMemoryId(e.target.value)}
                  placeholder="مثال: A11223"
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  شماره اقتصادی
                </label>
                <Input
                  value={economicCode}
                  onChange={(e) => setEconomicCode(e.target.value)}
                  placeholder="کد اقتصادی کسب‌وکار"
                  className="font-mono text-sm"
                />
              </div>

              <label className="flex items-center gap-2 pt-1 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={sandboxMode}
                  onChange={(e) => setSandboxMode(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>حالت آزمایشی (Sandbox)</span>
              </label>
            </div>

            {/* Keys & Certificate */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800">
                  کلیدها و گواهی امضا
                </h2>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowKeyModal(true)}
                >
                  <KeyRound className="ml-1.5 h-3.5 w-3.5" />
                  تولید کلید جدید
                </Button>
              </div>

              {hasPrivateKey && (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>کلید خصوصی در سیستم ثبت شده است.</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  کلید خصوصی (Private Key)
                </label>
                <Textarea
                  value={privateKey}
                  onChange={(e) => setPrivateKey(e.target.value)}
                  rows={4}
                  placeholder="-----BEGIN PRIVATE KEY-----"
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  گواهی دیجیتال (Certificate)
                </label>
                <Textarea
                  value={certificate}
                  onChange={(e) => setCertificate(e.target.value)}
                  rows={3}
                  placeholder="-----BEGIN CERTIFICATE-----"
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Generate Keys Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                تولید جفت کلید و CSR
              </h3>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  نوع شخص
                </label>
                <select
                  value={personType}
                  onChange={(e) => setPersonType(e.target.value)}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="legal">حقوقی</option>
                  <option value="natural">حقیقی</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  شناسه / کد ملی *
                </label>
                <Input
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value)}
                  placeholder="شناسه ملی یا کد ملی"
                  className="font-mono text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  نام فارسی
                </label>
                <Input
                  value={nameFa}
                  onChange={(e) => setNameFa(e.target.value)}
                  placeholder="نام کسب‌وکار یا شخص"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  نام انگلیسی
                </label>
                <Input
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="English Name"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  ایمیل
                </label>
                <Input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="info@example.com"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowKeyModal(false)}
              >
                انصراف
              </Button>
              <Button
                size="sm"
                onClick={handleGenerateKeys}
                disabled={generatingKeys}
              >
                {generatingKeys ? "در حال تولید..." : "تولید کلیدها"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
