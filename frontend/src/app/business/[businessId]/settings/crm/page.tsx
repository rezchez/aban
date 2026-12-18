"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Settings,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath } from "@/lib/business-route";
import {
  businessSettingsBApi,
  type CrmCloseReason,
  type CrmCustomField,
  type CrmNoteType,
  type CrmTag,
} from "@/lib/api/business-settings-b";

type TabKey = "automation" | "close-reasons" | "custom-fields" | "note-types" | "tags";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "automation", label: "اتوماسیون" },
  { key: "close-reasons", label: "دلایل بستن معامله" },
  { key: "custom-fields", label: "فیلدهای سفارشی" },
  { key: "note-types", label: "انواع یادداشت" },
  { key: "tags", label: "برچسب‌ها" },
];

export default function CrmSettingsPage() {
  const { businessId } = useBusiness();
  const [tab, setTab] = useState<TabKey>("automation");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Automation settings
  const [leadSlaHours, setLeadSlaHours] = useState("0");
  const [autoAssign, setAutoAssign] = useState(false);
  const [followUpNotify, setFollowUpNotify] = useState(true);
  const [staleDealDays, setStaleDealDays] = useState("0");
  const [savingAutomation, setSavingAutomation] = useState(false);

  // Catalogs
  const [closeReasons, setCloseReasons] = useState<CrmCloseReason[]>([]);
  const [customFields, setCustomFields] = useState<CrmCustomField[]>([]);
  const [noteTypes, setNoteTypes] = useState<CrmNoteType[]>([]);
  const [tags, setTags] = useState<CrmTag[]>([]);

  // Add forms
  const [crType, setCrType] = useState("lost");
  const [crCode, setCrCode] = useState("");
  const [crName, setCrName] = useState("");
  const [cfEntity, setCfEntity] = useState("lead");
  const [cfKey, setCfKey] = useState("");
  const [cfLabel, setCfLabel] = useState("");
  const [cfType, setCfType] = useState("text");
  const [ntCode, setNtCode] = useState("");
  const [ntTitle, setNtTitle] = useState("");
  const [ntMode, setNtMode] = useState("day_only");
  const [tagName, setTagName] = useState("");
  const [tagColor, setTagColor] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [auto, cr, cf, nt, tg] = await Promise.all([
        businessSettingsBApi.getCrmAutomation(businessId).catch(() => null),
        businessSettingsBApi.listCloseReasons(businessId).catch(() => []),
        businessSettingsBApi.listCustomFields(businessId).catch(() => []),
        businessSettingsBApi.listNoteTypes(businessId).catch(() => []),
        businessSettingsBApi.listTags(businessId).catch(() => []),
      ]);
      if (auto) {
        setLeadSlaHours(String(auto.lead_sla_hours ?? 0));
        setAutoAssign(Boolean(auto.auto_assign_enabled));
        setFollowUpNotify(auto.follow_up_notify_enabled !== false);
        setStaleDealDays(String(auto.stale_deal_days ?? 0));
      }
      setCloseReasons(cr);
      setCustomFields(cf);
      setNoteTypes(nt);
      setTags(tg);
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در دریافت تنظیمات CRM");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const flash = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(null), 3000);
  };

  const saveAutomation = async () => {
    setSavingAutomation(true);
    setError(null);
    try {
      await businessSettingsBApi.updateCrmAutomation(businessId, {
        lead_sla_hours: Number(leadSlaHours) || 0,
        auto_assign_enabled: autoAssign,
        follow_up_notify_enabled: followUpNotify,
        stale_deal_days: Number(staleDealDays) || 0,
      });
      flash("تنظیمات اتوماسیون CRM ذخیره شد.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در ذخیره تنظیمات اتوماسیون");
    } finally {
      setSavingAutomation(false);
    }
  };

  const addCloseReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crCode.trim() || !crName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await businessSettingsBApi.createCloseReason(businessId, {
        reason_type: crType,
        code: crCode.trim(),
        name: crName.trim(),
      });
      setCrCode("");
      setCrName("");
      flash("دلیل بستن اضافه شد.");
      setCloseReasons(await businessSettingsBApi.listCloseReasons(businessId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در افزودن دلیل بستن");
    } finally {
      setBusy(false);
    }
  };

  const addCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfKey.trim() || !cfLabel.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await businessSettingsBApi.createCustomField(businessId, {
        entity_type: cfEntity,
        field_key: cfKey.trim(),
        label: cfLabel.trim(),
        field_type: cfType,
      });
      setCfKey("");
      setCfLabel("");
      flash("فیلد سفارشی اضافه شد.");
      setCustomFields(await businessSettingsBApi.listCustomFields(businessId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در افزودن فیلد سفارشی");
    } finally {
      setBusy(false);
    }
  };

  const addNoteType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ntCode.trim() || !ntTitle.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await businessSettingsBApi.createNoteType(businessId, {
        code: ntCode.trim(),
        title_i18n: { fa: ntTitle.trim(), en: ntTitle.trim() },
        scheduling_mode: ntMode,
      });
      setNtCode("");
      setNtTitle("");
      flash("نوع یادداشت اضافه شد.");
      setNoteTypes(await businessSettingsBApi.listNoteTypes(businessId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در افزودن نوع یادداشت");
    } finally {
      setBusy(false);
    }
  };

  const addTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await businessSettingsBApi.createTag(businessId, {
        name: tagName.trim(),
        color: tagColor.trim() || undefined,
      });
      setTagName("");
      setTagColor("");
      flash("برچسب اضافه شد.");
      setTags(await businessSettingsBApi.listTags(businessId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در افزودن برچسب");
    } finally {
      setBusy(false);
    }
  };

  const removeItem = async (fn: () => Promise<unknown>, after: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await after();
      flash("حذف شد.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "خطا در حذف");
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500";

  return (
    <DashboardShell pageTitle="تنظیمات CRM">
      <div className="mx-auto max-w-4xl space-y-4" dir="rtl">
        <div className="flex items-center justify-between">
          <Link
            href={buildBusinessPath(businessId, "settings")}
            className="text-xs font-medium text-slate-500 hover:text-indigo-600"
          >
            بازگشت به تنظیمات کسب‌وکار
          </Link>
          <Link
            href={buildBusinessPath(businessId, "crm/dashboard")}
            className="text-xs font-medium text-indigo-600 hover:underline"
          >
            داشبورد CRM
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

        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                tab === t.key
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
            <Loader2 className="ml-2 h-5 w-5 animate-spin text-indigo-600" />
            در حال بارگذاری...
          </div>
        ) : tab === "automation" ? (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-800">تنظیمات اتوماسیون CRM</h2>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  مهلت پاسخ‌گویی به سرنخ (ساعت)
                </label>
                <input
                  type="number"
                  min={0}
                  value={leadSlaHours}
                  onChange={(e) => setLeadSlaHours(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  تعداد روزهای بی‌تحرکی معامله (Stale)
                </label>
                <input
                  type="number"
                  min={0}
                  value={staleDealDays}
                  onChange={(e) => setStaleDealDays(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={autoAssign}
                  onChange={(e) => setAutoAssign(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                تخصیص خودکار سرنخ‌ها
              </label>
              <label className="flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={followUpNotify}
                  onChange={(e) => setFollowUpNotify(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                اعلان پیگیری‌های سرنخ
              </label>
            </div>
            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => void saveAutomation()}
                disabled={savingAutomation}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingAutomation ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                ذخیره تنظیمات
              </button>
            </div>
          </div>
        ) : tab === "close-reasons" ? (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-800">دلایل بستن معامله</h2>
            <form onSubmit={addCloseReason} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <select value={crType} onChange={(e) => setCrType(e.target.value)} className={inputCls}>
                <option value="won">موفق (Won)</option>
                <option value="lost">ناموفق (Lost)</option>
              </select>
              <input
                type="text"
                value={crCode}
                onChange={(e) => setCrCode(e.target.value)}
                placeholder="کد (مثلاً price)"
                dir="ltr"
                className={inputCls}
              />
              <input
                type="text"
                value={crName}
                onChange={(e) => setCrName(e.target.value)}
                placeholder="عنوان (مثلاً گران بود)"
                className={inputCls}
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                افزودن
              </button>
            </form>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {closeReasons.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-slate-400">
                  دلیلی ثبت نشده است.
                </div>
              ) : (
                closeReasons.map((r) => (
                  <div key={r.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">{r.name}</span>
                      <span className="mr-2 font-mono text-[10px] text-slate-400">{r.code}</span>
                      <span
                        className={`mr-2 rounded-full px-2 py-0.5 text-[10px] ${
                          r.reason_type === "won"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {r.reason_type === "won" ? "موفق" : "ناموفق"}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void removeItem(
                          () => businessSettingsBApi.deleteCloseReason(businessId, r.id),
                          async () =>
                            setCloseReasons(
                              await businessSettingsBApi.listCloseReasons(businessId)
                            )
                        )
                      }
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : tab === "custom-fields" ? (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-800">فیلدهای سفارشی CRM</h2>
            <form onSubmit={addCustomField} className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              <select
                value={cfEntity}
                onChange={(e) => setCfEntity(e.target.value)}
                className={inputCls}
              >
                <option value="lead">سرنخ</option>
                <option value="deal">معامله</option>
                <option value="activity">فعالیت</option>
              </select>
              <input
                type="text"
                value={cfKey}
                onChange={(e) => setCfKey(e.target.value)}
                placeholder="کلید فیلد"
                dir="ltr"
                className={inputCls}
              />
              <input
                type="text"
                value={cfLabel}
                onChange={(e) => setCfLabel(e.target.value)}
                placeholder="عنوان"
                className={inputCls}
              />
              <select
                value={cfType}
                onChange={(e) => setCfType(e.target.value)}
                className={inputCls}
              >
                <option value="text">متنی</option>
                <option value="number">عددی</option>
                <option value="date">تاریخ</option>
                <option value="select">انتخابی</option>
                <option value="boolean">بله/خیر</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                افزودن
              </button>
            </form>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {customFields.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-slate-400">
                  فیلد سفارشی ثبت نشده است.
                </div>
              ) : (
                customFields.map((f) => (
                  <div key={f.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">{f.label}</span>
                      <span className="mr-2 font-mono text-[10px] text-slate-400">
                        {f.entity_type}.{f.field_key}
                      </span>
                      <span className="mr-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                        {f.field_type}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void removeItem(
                          () => businessSettingsBApi.deleteCustomField(businessId, f.id),
                          async () =>
                            setCustomFields(
                              await businessSettingsBApi.listCustomFields(businessId)
                            )
                        )
                      }
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : tab === "note-types" ? (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-800">انواع یادداشت و جلسه</h2>
            <form onSubmit={addNoteType} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <input
                type="text"
                value={ntCode}
                onChange={(e) => setNtCode(e.target.value)}
                placeholder="کد (مثلاً call)"
                dir="ltr"
                className={inputCls}
              />
              <input
                type="text"
                value={ntTitle}
                onChange={(e) => setNtTitle(e.target.value)}
                placeholder="عنوان (مثلاً تماس تلفنی)"
                className={inputCls}
              />
              <select
                value={ntMode}
                onChange={(e) => setNtMode(e.target.value)}
                className={inputCls}
              >
                <option value="day_only">روزانه (بدون ساعت)</option>
                <option value="meeting">جلسه (با بازه ساعت)</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                افزودن
              </button>
            </form>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {noteTypes.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-slate-400">
                  نوع یادداشتی ثبت نشده است.
                </div>
              ) : (
                noteTypes.map((n) => (
                  <div key={n.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">
                        {n.title_i18n?.fa || n.title_i18n?.en || n.code}
                      </span>
                      <span className="mr-2 font-mono text-[10px] text-slate-400">{n.code}</span>
                      <span className="mr-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
                        {n.scheduling_mode === "meeting" ? "جلسه" : "روزانه"}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void removeItem(
                          () => businessSettingsBApi.deleteNoteType(businessId, n.id),
                          async () =>
                            setNoteTypes(await businessSettingsBApi.listNoteTypes(businessId))
                        )
                      }
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-800">برچسب‌های CRM</h2>
            <form onSubmit={addTag} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={tagName}
                onChange={(e) => setTagName(e.target.value)}
                placeholder="نام برچسب"
                className={inputCls}
              />
              <input
                type="text"
                value={tagColor}
                onChange={(e) => setTagColor(e.target.value)}
                placeholder="رنگ (اختیاری، مثلاً #ef4444)"
                dir="ltr"
                className={inputCls}
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                افزودن
              </button>
            </form>
            <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 p-3">
              {tags.length === 0 ? (
                <div className="w-full py-3 text-center text-xs text-slate-400">
                  برچسبی ثبت نشده است.
                </div>
              ) : (
                tags.map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
                  >
                    {t.color ? (
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: t.color }}
                      />
                    ) : null}
                    {t.name}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void removeItem(
                          () => businessSettingsBApi.deleteTag(businessId, t.id),
                          async () => setTags(await businessSettingsBApi.listTags(businessId))
                        )
                      }
                      className="text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
