"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Loader2,
  PlugZap,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath } from "@/lib/business-route";
import {
  businessSettingsBApi,
  type AiProviderConfig,
} from "@/lib/api/business-settings-b";

interface ModelRow {
  code: string;
  display_name: string;
}

export default function AiProviderSettingsPage() {
  const { businessId } = useBusiness();
  const [config, setConfig] = useState<AiProviderConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [provider, setProvider] = useState("openai");
  const [displayName, setDisplayName] = useState("");
  const [apiBaseUrl, setApiBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<ModelRow[]>([{ code: "", display_name: "" }]);
  const [defaultModel, setDefaultModel] = useState("");
  const [functionCalling, setFunctionCalling] = useState(true);
  const [isActive, setIsActive] = useState(true);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await businessSettingsBApi.getAiProvider(businessId);
      setConfig(data);
      setProvider(data.provider || "openai");
      setDisplayName(data.display_name || "");
      setApiBaseUrl(data.api_base_url || "");
      setApiKey("");
      const list = (data.models ?? []).map((m) => ({
        code: String(m.code ?? ""),
        display_name: String(
          (m as { display_name?: string; name?: string }).display_name ??
            (m as { name?: string }).name ??
            m.code ??
            ""
        ),
      }));
      setModels(list.length > 0 ? list : [{ code: "", display_name: "" }]);
      setDefaultModel(data.default_model || "");
      setFunctionCalling(data.function_calling_enabled !== false);
      setIsActive(data.is_active !== false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت تنظیمات ارائه‌دهنده AI");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const cleanModels = models
      .map((m) => ({ code: m.code.trim(), display_name: m.display_name.trim() || m.code.trim() }))
      .filter((m) => m.code);
    if (cleanModels.length === 0) {
      setError("حداقل یک مدل تعریف کنید.");
      return;
    }
    if (!apiKey.trim() && !config?.has_api_key) {
      setError("API Key الزامی است.");
      return;
    }
    setSaving(true);
    try {
      const saved = await businessSettingsBApi.saveAiProvider(businessId, {
        provider,
        display_name: displayName.trim() || undefined,
        api_base_url: apiBaseUrl.trim() || undefined,
        api_key: apiKey.trim() || undefined,
        models: cleanModels,
        default_model: defaultModel || cleanModels[0].code,
        function_calling_enabled: functionCalling,
        is_active: isActive,
      });
      setConfig((prev) => ({ ...(prev ?? {}), ...saved }));
      setApiKey("");
      setSuccess("تنظیمات ارائه‌دهنده AI ذخیره شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setError(null);
    setSuccess(null);
    try {
      await businessSettingsBApi.testAiProvider(
        businessId,
        defaultModel || models[0]?.code || undefined
      );
      setSuccess("تست اتصال موفق بود.");
      await loadConfig();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تست اتصال ناموفق بود");
    } finally {
      setTesting(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    setSuccess(null);
    try {
      await businessSettingsBApi.deleteAiProvider(businessId);
      setSuccess("تنظیمات ارائه‌دهنده اختصاصی حذف شد.");
      await loadConfig();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف تنظیمات");
    } finally {
      setDeleting(false);
    }
  };

  const providers =
    config?.allowed_providers && config.allowed_providers.length > 0
      ? Array.from(new Set([...config.allowed_providers, "openai", "anthropic", "local"]))
      : ["openai", "anthropic", "local"];

  return (
    <DashboardShell pageTitle="تنظیمات هوش مصنوعی (ارائه‌دهنده اختصاصی)">
      <div className="mx-auto max-w-4xl space-y-4" dir="rtl">
        <div className="flex items-center justify-between">
          <Link
            href={buildBusinessPath(businessId, "settings")}
            className="text-xs font-medium text-slate-500 hover:text-indigo-600"
          >
            بازگشت به تنظیمات کسب‌وکار
          </Link>
          <Link
            href={buildBusinessPath(businessId, "ai/subscription")}
            className="text-xs font-medium text-indigo-600 hover:underline"
          >
            اشتراک و پلن‌های هوش مصنوعی
          </Link>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
            <Loader2 className="ml-2 h-5 w-5 animate-spin text-indigo-600" />
            در حال بارگذاری...
          </div>
        ) : (
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-indigo-600" />
              <div>
                <h1 className="text-base font-bold text-slate-900">
                  ارائه‌دهنده هوش مصنوعی اختصاصی (BYOK)
                </h1>
                <p className="text-xs text-slate-500">
                  اتصال دستیار هوشمند این کسب‌وکار به مدل و کلید API اختصاصی شما
                </p>
              </div>
            </div>

            {config && config.has_byok_subscription === false && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
                پلن فعال ارائه‌دهنده اختصاصی (BYOK) برای این حساب وجود ندارد. ذخیره تنظیمات نیاز
                به فعال‌سازی پلن دارد؛ از بخش «اشتراک AI» پلن مربوط را فعال کنید.
              </div>
            )}

            {config?.configured && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-xs">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
                    config.is_ready
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {config.is_ready ? "آماده استفاده" : "نیازمند تکمیل/تست"}
                </span>
                {config.last_test_ok === true && (
                  <span className="text-emerald-700">آخرین تست اتصال: موفق</span>
                )}
                {config.last_test_ok === false && (
                  <span className="text-rose-700">
                    آخرین تست: ناموفق {config.last_test_error ? `— ${config.last_test_error}` : ""}
                  </span>
                )}
                {config.last_tested_at && (
                  <span className="text-slate-500">زمان تست: {config.last_tested_at}</span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  ارائه‌دهنده <span className="text-rose-500">*</span>
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                >
                  {providers.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  نام نمایشی
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="مثلاً OpenAI سازمانی"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  آدرس Base URL (اختیاری)
                </label>
                <input
                  type="text"
                  value={apiBaseUrl}
                  onChange={(e) => setApiBaseUrl(e.target.value)}
                  placeholder="https://api.openai.com/v1"
                  dir="ltr"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  API Key {config?.has_api_key ? "(ذخیره شده؛ خالی = بدون تغییر)" : "*"}
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={config?.has_api_key ? "•••••••• (بدون تغییر)" : "sk-..."}
                  dir="ltr"
                  autoComplete="off"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">
                  مدل‌ها <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setModels((prev) => [...prev, { code: "", display_name: "" }])}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3 w-3" />
                  افزودن مدل
                </button>
              </div>
              <div className="space-y-2">
                {models.map((m, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={m.code}
                      onChange={(e) =>
                        setModels((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, code: e.target.value } : row
                          )
                        )
                      }
                      placeholder="کد مدل (مثلاً gpt-4o-mini)"
                      dir="ltr"
                      className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      value={m.display_name}
                      onChange={(e) =>
                        setModels((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, display_name: e.target.value } : row
                          )
                        )
                      }
                      placeholder="نام نمایشی"
                      className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
                    />
                    {models.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setModels((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  مدل پیش‌فرض
                </label>
                <select
                  value={defaultModel}
                  onChange={(e) => setDefaultModel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                >
                  <option value="">اولین مدل لیست</option>
                  {models
                    .filter((m) => m.code.trim())
                    .map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.display_name || m.code}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex items-end gap-4 pb-1 text-xs">
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={functionCalling}
                    onChange={(e) => setFunctionCalling(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  فعال‌سازی Function Calling
                </label>
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  فعال
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleTest()}
                  disabled={testing || !config?.configured}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {testing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <PlugZap className="h-3.5 w-3.5" />
                  )}
                  تست اتصال
                </button>
                {config?.configured && (
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    disabled={deleting}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    {deleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    حذف تنظیمات
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                ذخیره تنظیمات
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardShell>
  );
}
