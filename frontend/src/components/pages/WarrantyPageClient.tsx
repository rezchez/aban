"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UserSearch,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId } from "@/lib/business-route";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/utils";
import { productsApi } from "@/lib/api/products";
import { personsApi } from "@/lib/api/persons";
import type { ProductRecord } from "@/types/product";
import type { PersonRecord } from "@/types/person";
import {
  warrantyApi,
  type GenerateWarrantyPayload,
  type WarrantyBusinessInfo,
  type WarrantyCode,
  type WarrantyPublicCheck,
  type WarrantySettings,
  type WarrantyTrackResult,
} from "@/lib/api/warranty";

type TabKey = "codes" | "generate" | "person" | "settings" | "public";

const TABS: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "codes", label: "کدهای گارانتی", icon: ShieldCheck },
  { key: "generate", label: "تولید کد", icon: Plus },
  { key: "person", label: "کدهای اشخاص", icon: UserSearch },
  { key: "settings", label: "تنظیمات", icon: Settings2 },
  { key: "public", label: "بررسی عمومی", icon: Link2 },
];

const STATUS_LABELS: Record<string, string> = {
  generated: "تولیدشده",
  activated: "فعال‌شده",
  expired: "منقضی",
  used: "مصرف‌شده",
  revoked: "ابطال‌شده",
};

const STATUS_OPTIONS = ["generated", "activated", "expired", "used", "revoked"];

function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

function fmtDate(v?: string | null): string {
  return v ? v.slice(0, 16).replace("T", " ") : "—";
}

function personLabel(p: PersonRecord): string {
  return p.alias_name || p.name || p.company_name || p.nikename || `#${p.id}`;
}

export default function WarrantyPage() {
  const businessId = useRequiredBusinessId();
  const [tab, setTab] = useState<TabKey>("codes");
  const [banner, setBanner] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [origin, setOrigin] = useState("");

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [productMap, setProductMap] = useState<Record<number, string>>({});

  /* Settings */
  const [_settings, setSettings] = useState<WarrantySettings | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<Record<string, string | boolean>>({});
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);

  /* Codes list */
  const [codes, setCodes] = useState<WarrantyCode[]>([]);
  const [codesTotal, setCodesTotal] = useState(0);
  const [codesLoading, setCodesLoading] = useState(false);
  const [codesSkip, setCodesSkip] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [codesQuery, setCodesQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const CODE_LIMIT = 25;

  /* Generate */
  const [genProductId, setGenProductId] = useState("");
  const [genQuantity, setGenQuantity] = useState("1");
  const [genDays, setGenDays] = useState("365");
  const [genCodeFormat, setGenCodeFormat] = useState("random");
  const [genSerialFormat, setGenSerialFormat] = useState("random");
  const [genCustomCodes, setGenCustomCodes] = useState("");
  const [genCustomSerials, setGenCustomSerials] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<WarrantyCode[]>([]);

  /* Person codes */
  const [personId, setPersonId] = useState("");
  const [personStatus, setPersonStatus] = useState("");
  const [personCodes, setPersonCodes] = useState<WarrantyCode[]>([]);
  const [personCodesLoading, setPersonCodesLoading] = useState(false);
  const [personCodesLoaded, setPersonCodesLoaded] = useState(false);

  /* Public */
  const [businessInfo, setBusinessInfo] = useState<WarrantyBusinessInfo | null>(null);
  const [publicCode, setPublicCode] = useState("");
  const [publicCheckLoading, setPublicCheckLoading] = useState(false);
  const [publicCheckResult, setPublicCheckResult] = useState<WarrantyPublicCheck | null>(null);
  const [trackQuery, setTrackQuery] = useState("");
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackResult, setTrackResult] = useState<WarrantyTrackResult | null>(null);

  const notify = (type: "error" | "success", text: string) => setBanner({ type, text });

  useEffect(() => {
    if (typeof window !== "undefined") setOrigin(window.location.origin);
  }, []);

  /* Load settings */
  const loadSettings = useCallback(async () => {
    if (businessId == null) return;
    setSettingsLoading(true);
    try {
      const s = await warrantyApi.getSettings(businessId);
      setSettings(s);
      setSettingsDraft({
        code_format: s.code_format || "random",
        code_prefix: s.code_prefix || "WR",
        serial_format: s.serial_format || "random",
        serial_length: String(s.serial_length ?? 12),
        require_serial_verification: s.require_serial_verification,
        require_product_instance_match: s.require_product_instance_match,
        max_activation_attempts: s.max_activation_attempts != null ? String(s.max_activation_attempts) : "",
        activation_lockout_duration_minutes:
          s.activation_lockout_duration_minutes != null
            ? String(s.activation_lockout_duration_minutes)
            : "",
        require_customer_registration: s.require_customer_registration,
        auto_link_to_person: s.auto_link_to_person,
        enable_tracking_link: s.enable_tracking_link,
        tracking_link_expires_days:
          s.tracking_link_expires_days != null ? String(s.tracking_link_expires_days) : "",
        enable_sms_notification: s.enable_sms_notification,
        enable_email_notification: s.enable_email_notification,
      });
      setGenCodeFormat(s.code_format === "sequential" ? "sequential" : "random");
      setGenSerialFormat("random");
    } catch (e) {
      notify("error", errMsg(e, "خطا در دریافت تنظیمات گارانتی"));
    } finally {
      setSettingsLoading(false);
    }
  }, [businessId, notify]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  /* Load products & persons */
  useEffect(() => {
    if (businessId == null) return;
    productsApi
      .searchProducts(businessId, { limit: 200 })
      .then((items) => {
        setProducts(items ?? []);
        const map: Record<number, string> = {};
        for (const p of items ?? []) map[p.id] = p.name;
        setProductMap(map);
      })
      .catch(() => setProducts([]));
    personsApi
      .listPersons(businessId, { limit: 200 })
      .then((res) => setPersons(res.items ?? []))
      .catch(() => setPersons([]));
  }, [businessId]);

  /* Load codes */
  const loadCodes = useCallback(async () => {
    if (businessId == null) return;
    setCodesLoading(true);
    try {
      const res = await warrantyApi.listCodes(businessId, {
        status: statusFilter || undefined,
        product_id: productFilter ? Number(productFilter) : undefined,
        limit: CODE_LIMIT,
        skip: codesSkip,
      });
      setCodes(res.items ?? []);
      setCodesTotal(res.total ?? 0);
      setSelectedIds(new Set());
    } catch (e) {
      notify("error", errMsg(e, "خطا در دریافت کدهای گارانتی"));
    } finally {
      setCodesLoading(false);
    }
  }, [businessId, statusFilter, productFilter, codesSkip, notify]);

  useEffect(() => {
    if (tab === "codes") void loadCodes();
  }, [tab, loadCodes]);

  /* Public business info when tab opens */
  useEffect(() => {
    if (tab !== "public" || businessId == null || businessInfo) return;
    warrantyApi
      .publicBusinessInfo(businessId)
      .then((info) => setBusinessInfo(info))
      .catch(() => setBusinessInfo(null));
  }, [tab, businessId, businessInfo]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!genProductId) {
      notify("error", "کالا را انتخاب کنید");
      return;
    }
    const qty = Number(genQuantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      notify("error", "تعداد باید عددی صحیح و بزرگ‌تر از صفر باشد");
      return;
    }
    const payload: GenerateWarrantyPayload = {
      product_id: Number(genProductId),
      quantity: qty,
      warranty_duration_days: Number(genDays) || 0,
      code_format: genCodeFormat as GenerateWarrantyPayload["code_format"],
      serial_format: genSerialFormat as GenerateWarrantyPayload["serial_format"],
    };
    if (genCodeFormat === "custom") {
      const list = genCustomCodes
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (list.length !== qty) {
        notify("error", `تعداد کدهای دلخواه باید برابر ${qty} باشد`);
        return;
      }
      payload.custom_codes = list;
    }
    if (genSerialFormat === "custom") {
      const list = genCustomSerials
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (list.length !== qty) {
        notify("error", `تعداد سریال‌های دلخواه باید برابر ${qty} باشد`);
        return;
      }
      payload.custom_serials = list;
    }
    setGenerating(true);
    setBanner(null);
    try {
      const res = await warrantyApi.generateCodes(businessId, payload);
      setGenerated(res ?? []);
      notify("success", `${formatNumber((res ?? []).length)} کد گارانتی تولید شد`);
      setCodesSkip(0);
      await loadCodes();
    } catch (err) {
      notify("error", errMsg(err, "خطا در تولید کدهای گارانتی"));
    } finally {
      setGenerating(false);
    }
  }

  async function handleDeleteCode(code: WarrantyCode) {
    if (businessId == null) return;
    const active = code.status === "activated" || code.status === "used";
    const msg = active
      ? `کد ${code.code} فعال شده است. آیا از حذف اجباری آن مطمئن هستید؟`
      : `کد ${code.code} حذف شود؟`;
    if (!window.confirm(msg)) return;
    setDeleting(true);
    setBanner(null);
    try {
      await warrantyApi.deleteCode(businessId, code.id, active);
      notify("success", "کد گارانتی حذف شد");
      await loadCodes();
    } catch (err) {
      notify("error", errMsg(err, "خطا در حذف کد گارانتی"));
    } finally {
      setDeleting(false);
    }
  }

  async function handleBulkDelete() {
    if (businessId == null) return;
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    const hasActive = codes.some(
      (c) => selectedIds.has(c.id) && (c.status === "activated" || c.status === "used")
    );
    const msg = hasActive
      ? `برخی از ${formatNumber(ids.length)} کد انتخاب‌شده فعال هستند. حذف اجباری انجام شود؟`
      : `${formatNumber(ids.length)} کد انتخاب‌شده حذف شوند؟`;
    if (!window.confirm(msg)) return;
    setDeleting(true);
    setBanner(null);
    try {
      const res = await warrantyApi.bulkDelete(businessId, ids, hasActive);
      const s = res.summary;
      notify(
        "success",
        `حذف گروهی: ${formatNumber(s.deleted)} حذف‌شده، ${formatNumber(
          s.skipped
        )} ردشده، ${formatNumber(s.failed)} ناموفق`
      );
      await loadCodes();
    } catch (err) {
      notify("error", errMsg(err, "خطا در حذف گروهی کدها"));
    } finally {
      setDeleting(false);
    }
  }

  async function loadPersonCodes() {
    if (businessId == null) return;
    if (!personId) {
      notify("error", "شخص را انتخاب کنید");
      return;
    }
    setPersonCodesLoading(true);
    setBanner(null);
    try {
      const res = await warrantyApi.listPersonCodes(businessId, Number(personId), {
        status: personStatus || undefined,
        limit: 100,
      });
      setPersonCodes(res.items ?? []);
      setPersonCodesLoaded(true);
    } catch (e) {
      notify("error", errMsg(e, "خطا در دریافت کدهای گارانتی شخص"));
    } finally {
      setPersonCodesLoading(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    setSettingsSaving(true);
    setBanner(null);
    try {
      const num = (v: unknown): number | null => {
        const s = String(v ?? "").trim();
        if (!s) return null;
        const n = Number(s);
        return Number.isFinite(n) ? n : null;
      };
      const payload: Partial<WarrantySettings> = {
        code_format: String(settingsDraft.code_format ?? "random"),
        code_prefix: String(settingsDraft.code_prefix ?? "").trim() || null,
        serial_format: String(settingsDraft.serial_format ?? "random"),
        serial_length: num(settingsDraft.serial_length),
        require_serial_verification: Boolean(settingsDraft.require_serial_verification),
        require_product_instance_match: Boolean(settingsDraft.require_product_instance_match),
        max_activation_attempts: num(settingsDraft.max_activation_attempts),
        activation_lockout_duration_minutes: num(settingsDraft.activation_lockout_duration_minutes),
        require_customer_registration: Boolean(settingsDraft.require_customer_registration),
        auto_link_to_person: Boolean(settingsDraft.auto_link_to_person),
        enable_tracking_link: Boolean(settingsDraft.enable_tracking_link),
        tracking_link_expires_days: num(settingsDraft.tracking_link_expires_days),
        enable_sms_notification: Boolean(settingsDraft.enable_sms_notification),
        enable_email_notification: Boolean(settingsDraft.enable_email_notification),
      };
      const updated = await warrantyApi.updateSettings(businessId, payload);
      setSettings(updated);
      notify("success", "تنظیمات گارانتی ذخیره شد");
    } catch (err) {
      notify("error", errMsg(err, "خطا در ذخیره تنظیمات گارانتی"));
    } finally {
      setSettingsSaving(false);
    }
  }

  async function handlePublicCheck(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!publicCode.trim()) return;
    setPublicCheckLoading(true);
    setBanner(null);
    setPublicCheckResult(null);
    try {
      const res = await warrantyApi.publicCheck(businessId, publicCode.trim());
      setPublicCheckResult(res);
    } catch (err) {
      notify("error", errMsg(err, "گارانتی یافت نشد"));
    } finally {
      setPublicCheckLoading(false);
    }
  }

  async function handlePublicTrack(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!trackQuery.trim()) return;
    setTrackLoading(true);
    setBanner(null);
    setTrackResult(null);
    try {
      const res = await warrantyApi.publicTrack(trackQuery.trim(), businessId);
      setTrackResult(res);
    } catch (err) {
      notify("error", errMsg(err, "گارانتی یافت نشد"));
    } finally {
      setTrackLoading(false);
    }
  }

  function copyText(text: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard
        .writeText(text)
        .then(() => notify("success", "لینک کپی شد"))
        .catch(() => notify("error", "کپی لینک ناموفق بود"));
    }
  }

  const filteredCodes = useMemo(() => {
    const q = codesQuery.trim().toLowerCase();
    if (!q) return codes;
    return codes.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.warranty_serial.toLowerCase().includes(q) ||
        (productMap[c.product_id] || "").toLowerCase().includes(q)
    );
  }, [codes, codesQuery, productMap]);

  const allSelected =
    filteredCodes.length > 0 && filteredCodes.every((c) => selectedIds.has(c.id));

  const publicCheckUrl =
    businessId != null
      ? `${origin}/api/v1/warranty/public/check/${businessId}/{code}`
      : "";

  if (businessId == null) return null;

  const codesFrom = codesTotal === 0 ? 0 : codesSkip + 1;
  const codesTo = Math.min(codesSkip + CODE_LIMIT, codesTotal);

  return (
    <DashboardShell
      pageTitle="گارانتی محصولات"
      onRefresh={() => {
        void loadSettings();
        if (tab === "codes") void loadCodes();
      }}
      isLoading={settingsLoading}
    >
      <div className="space-y-4">
        {banner && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              banner.type === "error"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-700"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
            }`}
          >
            {banner.text}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  setBanner(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  tab === t.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-secondary"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* ------------------------------ Codes ---------------------------- */}
        {tab === "codes" && (
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-primary" />
                کدهای گارانتی ({formatNumber(codesTotal)})
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadCodes()}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  بروزرسانی
                </button>
                <button
                  type="button"
                  disabled={selectedIds.size === 0 || deleting}
                  onClick={() => void handleBulkDelete()}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-300 px-3 py-2 text-xs text-rose-600 hover:bg-rose-500/10 disabled:opacity-40"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  حذف انتخاب‌شده‌ها ({formatNumber(selectedIds.size)})
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={codesQuery}
                    onChange={(e) => setCodesQuery(e.target.value)}
                    placeholder="جستجوی کد، سریال یا کالا"
                    className="rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCodesSkip(0);
                  }}
                  className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="">همه وضعیت‌ها</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s] || s}
                    </option>
                  ))}
                </select>
                <select
                  value={productFilter}
                  onChange={(e) => {
                    setProductFilter(e.target.value);
                    setCodesSkip(0);
                  }}
                  className="max-w-56 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="">همه کالاها</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {codesLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : filteredCodes.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  کدی یافت نشد. از تب «تولید کد» کد جدید بسازید.
                </p>
              ) : (
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full text-right text-xs">
                    <thead className="border-b text-muted-foreground">
                      <tr>
                        <th className="px-2 py-2">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            onChange={(e) =>
                              setSelectedIds(
                                e.target.checked
                                  ? new Set(filteredCodes.map((c) => c.id))
                                  : new Set()
                              )
                            }
                          />
                        </th>
                        <th className="px-2 py-2 font-medium">کد</th>
                        <th className="px-2 py-2 font-medium">سریال</th>
                        <th className="px-2 py-2 font-medium">کالا</th>
                        <th className="px-2 py-2 font-medium">وضعیت</th>
                        <th className="px-2 py-2 font-medium">تاریخ تولید</th>
                        <th className="px-2 py-2 font-medium">انقضا</th>
                        <th className="px-2 py-2 font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filteredCodes.map((c) => (
                        <tr key={c.id} className="hover:bg-secondary/40">
                          <td className="px-2 py-2">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(c.id)}
                              onChange={(e) => {
                                setSelectedIds((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(c.id);
                                  else next.delete(c.id);
                                  return next;
                                });
                              }}
                            />
                          </td>
                          <td className="px-2 py-2 font-mono font-semibold">{c.code}</td>
                          <td className="px-2 py-2 font-mono">{c.warranty_serial}</td>
                          <td className="px-2 py-2">
                            {productMap[c.product_id] || `#${c.product_id}`}
                          </td>
                          <td className="px-2 py-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] ${
                                c.status === "activated"
                                  ? "bg-emerald-500/15 text-emerald-700"
                                  : c.status === "expired" || c.status === "revoked"
                                    ? "bg-rose-500/15 text-rose-700"
                                    : "bg-secondary text-muted-foreground"
                              }`}
                            >
                              {STATUS_LABELS[c.status] || c.status}
                            </span>
                          </td>
                          <td className="px-2 py-2 font-mono">{fmtDate(c.generated_at)}</td>
                          <td className="px-2 py-2 font-mono">{fmtDate(c.expires_at)}</td>
                          <td className="px-2 py-2">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => void handleDeleteCode(c)}
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10 disabled:opacity-40"
                              title="حذف"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  نمایش {formatNumber(codesFrom)} تا {formatNumber(codesTo)} از{" "}
                  {formatNumber(codesTotal)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={codesSkip === 0}
                    onClick={() => setCodesSkip(Math.max(0, codesSkip - CODE_LIMIT))}
                    className="rounded-lg border px-3 py-1 hover:bg-secondary disabled:opacity-40"
                  >
                    قبلی
                  </button>
                  <button
                    type="button"
                    disabled={codesSkip + CODE_LIMIT >= codesTotal}
                    onClick={() => setCodesSkip(codesSkip + CODE_LIMIT)}
                    className="rounded-lg border px-3 py-1 hover:bg-secondary disabled:opacity-40"
                  >
                    بعدی
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ----------------------------- Generate -------------------------- */}
        {tab === "generate" && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Plus className="h-4 w-4 text-primary" />
                  تولید کدهای گارانتی
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGenerate} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium">کالا *</label>
                    <select
                      value={genProductId}
                      onChange={(e) => setGenProductId(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      required
                    >
                      <option value="">انتخاب کالا...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">تعداد *</label>
                      <input
                        type="number"
                        min={1}
                        value={genQuantity}
                        onChange={(e) => setGenQuantity(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">مدت گارانتی (روز)</label>
                      <input
                        type="number"
                        min={0}
                        value={genDays}
                        onChange={(e) => setGenDays(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">فرمت کد</label>
                      <select
                        value={genCodeFormat}
                        onChange={(e) => setGenCodeFormat(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="random">تصادفی</option>
                        <option value="sequential">ترتیبی</option>
                        <option value="custom">دلخواه</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">فرمت سریال</label>
                      <select
                        value={genSerialFormat}
                        onChange={(e) => setGenSerialFormat(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="random">تصادفی</option>
                        <option value="custom">دلخواه</option>
                      </select>
                    </div>
                  </div>
                  {genCodeFormat === "custom" && (
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        کدهای دلخواه (هر خط یک کد)
                      </label>
                      <textarea
                        rows={3}
                        value={genCustomCodes}
                        onChange={(e) => setGenCustomCodes(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                  )}
                  {genSerialFormat === "custom" && (
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        سریال‌های دلخواه (هر خط یک سریال)
                      </label>
                      <textarea
                        rows={3}
                        value={genCustomSerials}
                        onChange={(e) => setGenCustomSerials(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={generating}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    تولید کدها
                  </button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  کدهای تولیدشده ({formatNumber(generated.length)})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {generated.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    هنوز کدی در این نوبت تولید نشده است.
                  </p>
                ) : (
                  <div className="max-h-96 overflow-auto rounded-xl border">
                    <table className="w-full text-right text-xs">
                      <thead className="sticky top-0 border-b bg-background text-muted-foreground">
                        <tr>
                          <th className="px-2 py-2 font-medium">کد</th>
                          <th className="px-2 py-2 font-medium">سریال</th>
                          <th className="px-2 py-2 font-medium">وضعیت</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {generated.map((c) => (
                          <tr key={c.id}>
                            <td className="px-2 py-2 font-mono font-semibold">{c.code}</td>
                            <td className="px-2 py-2 font-mono">{c.warranty_serial}</td>
                            <td className="px-2 py-2">
                              {STATUS_LABELS[c.status] || c.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* --------------------------- Person codes ------------------------ */}
        {tab === "person" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserSearch className="h-4 w-4 text-primary" />
                کدهای گارانتی یک شخص
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-56 flex-1">
                  <label className="mb-1 block text-xs font-medium">شخص *</label>
                  <select
                    value={personId}
                    onChange={(e) => {
                      setPersonId(e.target.value);
                      setPersonCodesLoaded(false);
                      setPersonCodes([]);
                    }}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">انتخاب شخص...</option>
                    {persons.map((p) => (
                      <option key={p.id} value={p.id}>
                        {personLabel(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">وضعیت</label>
                  <select
                    value={personStatus}
                    onChange={(e) => setPersonStatus(e.target.value)}
                    className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">همه</option>
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s] || s}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => void loadPersonCodes()}
                  disabled={personCodesLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {personCodesLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  دریافت کدها
                </button>
              </div>

              {personCodesLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : personCodesLoaded && personCodes.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  برای این شخص کد گارانتی ثبت نشده است.
                </p>
              ) : personCodes.length > 0 ? (
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full text-right text-xs">
                    <thead className="border-b text-muted-foreground">
                      <tr>
                        <th className="px-2 py-2 font-medium">کد</th>
                        <th className="px-2 py-2 font-medium">سریال</th>
                        <th className="px-2 py-2 font-medium">کالا</th>
                        <th className="px-2 py-2 font-medium">وضعیت</th>
                        <th className="px-2 py-2 font-medium">فعال‌سازی</th>
                        <th className="px-2 py-2 font-medium">انقضا</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {personCodes.map((c) => (
                        <tr key={c.id}>
                          <td className="px-2 py-2 font-mono font-semibold">{c.code}</td>
                          <td className="px-2 py-2 font-mono">{c.warranty_serial}</td>
                          <td className="px-2 py-2">
                            {productMap[c.product_id] || `#${c.product_id}`}
                          </td>
                          <td className="px-2 py-2">
                            {STATUS_LABELS[c.status] || c.status}
                          </td>
                          <td className="px-2 py-2 font-mono">{fmtDate(c.activated_at)}</td>
                          <td className="px-2 py-2 font-mono">{fmtDate(c.expires_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </CardContent>
          </Card>
        )}

        {/* ----------------------------- Settings -------------------------- */}
        {tab === "settings" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Settings2 className="h-4 w-4 text-primary" />
                تنظیمات گارانتی
              </CardTitle>
            </CardHeader>
            <CardContent>
              {settingsLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">فرمت کد</label>
                      <select
                        value={String(settingsDraft.code_format ?? "random")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, code_format: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="random">تصادفی</option>
                        <option value="sequential">ترتیبی</option>
                        <option value="custom">دلخواه</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">پیشوند کد</label>
                      <input
                        value={String(settingsDraft.code_prefix ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, code_prefix: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">فرمت سریال</label>
                      <select
                        value={String(settingsDraft.serial_format ?? "random")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, serial_format: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="random">تصادفی</option>
                        <option value="custom">دلخواه</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">طول سریال</label>
                      <input
                        type="number"
                        value={String(settingsDraft.serial_length ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, serial_length: e.target.value }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        حداکثر تلاش فعال‌سازی
                      </label>
                      <input
                        type="number"
                        value={String(settingsDraft.max_activation_attempts ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            max_activation_attempts: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        مدت قفل‌شدن (دقیقه)
                      </label>
                      <input
                        type="number"
                        value={String(settingsDraft.activation_lockout_duration_minutes ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            activation_lockout_duration_minutes: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">
                        اعتبار لینک رهگیری (روز)
                      </label>
                      <input
                        type="number"
                        value={String(settingsDraft.tracking_link_expires_days ?? "")}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            tracking_link_expires_days: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 border-t pt-4">
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.require_serial_verification)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            require_serial_verification: e.target.checked,
                          }))
                        }
                      />
                      نیاز به تأیید سریال کالا
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.require_product_instance_match)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            require_product_instance_match: e.target.checked,
                          }))
                        }
                      />
                      تطابق با نمونه کالا
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.require_customer_registration)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            require_customer_registration: e.target.checked,
                          }))
                        }
                      />
                      الزام ثبت مشتری
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.auto_link_to_person)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, auto_link_to_person: e.target.checked }))
                        }
                      />
                      اتصال خودکار به شخص
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.enable_tracking_link)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({ ...d, enable_tracking_link: e.target.checked }))
                        }
                      />
                      فعال‌سازی لینک رهگیری
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.enable_sms_notification)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            enable_sms_notification: e.target.checked,
                          }))
                        }
                      />
                      اطلاع‌رسانی پیامکی
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={Boolean(settingsDraft.enable_email_notification)}
                        onChange={(e) =>
                          setSettingsDraft((d) => ({
                            ...d,
                            enable_email_notification: e.target.checked,
                          }))
                        }
                      />
                      اطلاع‌رسانی ایمیلی
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={settingsSaving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {settingsSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    ذخیره تنظیمات
                  </button>
                </form>
              )}
            </CardContent>
          </Card>
        )}

        {/* ------------------------------ Public --------------------------- */}
        {tab === "public" && (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ExternalLink className="h-4 w-4 text-primary" />
                  لینک بررسی عمومی گارانتی
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {businessInfo && (
                  <p className="text-muted-foreground">
                    کسب‌وکار: <span className="text-foreground">{businessInfo.name}</span>
                    {businessInfo.phone ? ` — تلفن: ${businessInfo.phone}` : ""}
                  </p>
                )}
                <div className="rounded-xl border bg-secondary/30 p-3">
                  <p className="mb-1 text-muted-foreground">
                    آدرس عمومی بررسی کد گارانتی (بدون نیاز به ورود):
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code dir="ltr" className="break-all font-mono text-[11px]">
                      {publicCheckUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText(publicCheckUrl)}
                      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] hover:bg-secondary"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      کپی
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    جایگزین {"{code}"} را با کد گارانتی مشتری قرار دهید. پاسخ این آدرس شامل
                    وضعیت، کالا، کسب‌وکار و تاریخ انقضا است.
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    بررسی وضعیت کد گارانتی
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <form onSubmit={handlePublicCheck} className="flex flex-wrap items-end gap-2">
                    <div className="min-w-48 flex-1">
                      <label className="mb-1 block text-xs font-medium">کد گارانتی</label>
                      <input
                        value={publicCode}
                        onChange={(e) => setPublicCode(e.target.value)}
                        placeholder="مثال: WR-XXXXXXXX"
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={publicCheckLoading}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {publicCheckLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      بررسی
                    </button>
                  </form>
                  {publicCheckResult && (
                    <div className="space-y-1 rounded-xl border bg-secondary/30 p-3 text-xs">
                      <p>
                        کد: <span className="font-mono font-semibold">{publicCheckResult.code}</span>
                      </p>
                      <p>
                        وضعیت:{" "}
                        <span className="font-semibold">
                          {STATUS_LABELS[publicCheckResult.status] || publicCheckResult.status}
                        </span>
                      </p>
                      <p>کالا: {publicCheckResult.product?.name || "—"}</p>
                      <p>کسب‌وکار: {publicCheckResult.business?.name || "—"}</p>
                      <p className="font-mono">انقضا: {fmtDate(publicCheckResult.expires_at)}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Link2 className="h-4 w-4 text-primary" />
                    رهگیری گارانتی (کد یا سریال)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <form onSubmit={handlePublicTrack} className="flex flex-wrap items-end gap-2">
                    <div className="min-w-48 flex-1">
                      <label className="mb-1 block text-xs font-medium">کد یا سریال گارانتی</label>
                      <input
                        value={trackQuery}
                        onChange={(e) => setTrackQuery(e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={trackLoading}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {trackLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      رهگیری
                    </button>
                  </form>
                  {trackResult && (
                    <div className="space-y-1 rounded-xl border bg-secondary/30 p-3 text-xs">
                      <p>
                        کد: <span className="font-mono font-semibold">{trackResult.code}</span> —
                        سریال: <span className="font-mono">{trackResult.warranty_serial}</span>
                      </p>
                      <p>
                        وضعیت:{" "}
                        <span className="font-semibold">
                          {STATUS_LABELS[trackResult.status] || trackResult.status}
                        </span>
                      </p>
                      <p>کالا: {trackResult.product?.name || "—"}</p>
                      <p className="font-mono">انقضا: {fmtDate(trackResult.expires_at)}</p>
                      {(trackResult.tracking_events ?? []).length > 0 && (
                        <ul className="mt-2 space-y-1 border-t pt-2 text-[11px] text-muted-foreground">
                          {(trackResult.tracking_events ?? []).map((ev) => (
                            <li key={ev.id}>
                              {fmtDate(ev.created_at)} — {ev.description || ev.event_type || "رویداد"}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
