"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Sun,
  Moon,
  Monitor,
  Check,
  Type,
  Layout,
  Menu as MenuIcon,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Save,
  Loader2,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authApi, type UserBusinessItem } from "@/lib/api/auth";
import { profileSettingsApi } from "@/lib/api/profile-settings";

type ThemeMode = "light" | "dark" | "system";
type NavMode = "single" | "tabs";
type TabBehavior = "reuseAcrossTabsOnTap" | "alwaysOpenNewTab";

const MENU_LABELS: Record<string, string> = {
  persons: "اشخاص",
  "group:products": "کالا و خدمات",
  "group:accounts": "حساب‌ها و بانک",
  "quick-sales": "فروش سریع",
  invoice: "فاکتور",
  "group:warehouses": "انبارداری",
  "receipts-payments": "دریافت و پرداخت",
  checks: "چک‌ها",
  transfers: "انتقال وجه",
  "loan-facilities": "تسهیلات و وام",
  "expense-income": "هزینه و درآمد",
  "petty-cash-report": "گزارش تنخواه",
  documents: "اسناد حسابداری",
  "group:chart-of-accounts": "کدینگ حسابداری",
  reports: "گزارش‌ها",
  "reports/kardex": "کاردکس کالا",
  "group:moadian": "سامانه مودیان",
  hscript: "گزارش‌ساز پیشرفته",
  payroll: "حقوق و دستمزد",
  "group:crm": "مدیریت مشتریان (CRM)",
  "group:ai": "هوش مصنوعی",
  workflows: "گردش کار",
  distribution: "پخش مویرگی",
  "customer-club": "باشگاه مشتریان",
  warranty: "گارانتی",
  "repair-shop": "تعمیرگاه",
  telephony: "تلفن ابری",
  basalam: "باسلام",
  woocommerce: "ووکامرس",
  "storage-files": "فایل‌ها",
  "zohal/inquiries": "استعلامات",
  "plugin-marketplace": "مارکت‌پلیس افزونه‌ها",
  settings: "تنظیمات کسب‌وکار",
  "report-templates": "قالب‌های گزارش",
};

const DEFAULT_SECTIONS = {
  practical: ["persons", "group:products", "group:accounts"],
  accounting: [
    "quick-sales",
    "invoice",
    "group:warehouses",
    "receipts-payments",
    "checks",
    "transfers",
    "loan-facilities",
    "expense-income",
    "petty-cash-report",
    "documents",
    "group:chart-of-accounts",
    "reports",
    "reports/kardex",
    "group:moadian",
    "hscript",
  ],
  programs: [
    "payroll",
    "group:crm",
    "group:ai",
    "workflows",
    "distribution",
    "customer-club",
    "warranty",
    "repair-shop",
    "telephony",
    "basalam",
    "woocommerce",
    "storage-files",
    "zohal/inquiries",
    "plugin-marketplace",
  ],
  other: ["settings", "report-templates"],
};

export default function AppearanceSettingsPage() {
  const [theme, setTheme] = useState<ThemeMode>("system");
  const [fontScale, setFontScale] = useState<number>(1.0);
  const [navMode, setNavMode] = useState<NavMode>("single");
  const [tabBehavior, setTabBehavior] = useState<TabBehavior>("reuseAcrossTabsOnTap");

  const [businesses, setBusinesses] = useState<UserBusinessItem[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState<number | null>(null);
  const [menuLoading, setMenuLoading] = useState(false);
  const [savingMenu, setSavingMenu] = useState(false);

  const [orderPractical, setOrderPractical] = useState<string[]>(DEFAULT_SECTIONS.practical);
  const [orderAccounting, setOrderAccounting] = useState<string[]>(DEFAULT_SECTIONS.accounting);
  const [orderPrograms, setOrderPrograms] = useState<string[]>(DEFAULT_SECTIONS.programs);
  const [orderOther, setOrderOther] = useState<string[]>(DEFAULT_SECTIONS.other);
  const [hiddenKeys, setHiddenKeys] = useState<Set<string>>(new Set());

  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme_mode") as ThemeMode | null;
    const savedScale = localStorage.getItem("font_scale");
    const savedNav = localStorage.getItem("business_nav_mode") as NavMode | null;
    const savedTab = localStorage.getItem("business_tab_behavior") as TabBehavior | null;

    if (savedTheme) setTheme(savedTheme);
    if (savedScale) setFontScale(Number(savedScale) || 1.0);
    if (savedNav) setNavMode(savedNav);
    if (savedTab) setTabBehavior(savedTab);

    authApi
      .getUserBusinesses()
      .then((list) => {
        setBusinesses(list);
        if (list.length > 0) {
          setSelectedBusinessId(list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const loadMenuPrefs = useCallback(async (businessId: number) => {
    setMenuLoading(true);
    try {
      const prefs = await profileSettingsApi.getMenuPreferences(businessId);
      setHiddenKeys(new Set(prefs?.hiddenKeys ?? []));
      if (prefs?.rootOrder && prefs.rootOrder.length > 0) {
        const root = prefs.rootOrder;
        setOrderPractical(
          DEFAULT_SECTIONS.practical.filter((k) => root.includes(k)).concat(
            DEFAULT_SECTIONS.practical.filter((k) => !root.includes(k))
          )
        );
      }
    } catch {
      setHiddenKeys(new Set());
    } finally {
      setMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedBusinessId) {
      loadMenuPrefs(selectedBusinessId);
    }
  }, [selectedBusinessId, loadMenuPrefs]);

  function applyTheme(next: ThemeMode) {
    setTheme(next);
    localStorage.setItem("theme_mode", next);
    const root = document.documentElement;
    if (next === "dark") {
      root.classList.add("dark");
    } else if (next === "light") {
      root.classList.remove("dark");
    } else {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.classList.toggle("dark", prefersDark);
    }
    showToast("پوسته ذخیره شد.");
  }

  function applyFontScale(next: number) {
    setFontScale(next);
    localStorage.setItem("font_scale", String(next));
    document.documentElement.style.fontSize = `${Math.round(next * 16)}px`;
    showToast("اندازه فونت اعمال شد.");
  }

  function applyNavMode(next: NavMode) {
    setNavMode(next);
    localStorage.setItem("business_nav_mode", next);
    showToast("حالت ناوبری ذخیره شد.");
  }

  function applyTabBehavior(next: TabBehavior) {
    setTabBehavior(next);
    localStorage.setItem("business_tab_behavior", next);
    showToast("رفتار تب‌ها ذخیره شد.");
  }

  function toggleHidden(key: string) {
    setHiddenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function moveItem(
    list: string[],
    setter: (v: string[]) => void,
    index: number,
    dir: -1 | 1
  ) {
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setter(next);
  }

  async function handleSaveMenu() {
    if (!selectedBusinessId) return;
    setSavingMenu(true);
    try {
      const rootOrder = [
        "dashboard",
        "sep_practical_tools",
        ...orderPractical,
        "sep_accounting",
        ...orderAccounting,
        "sep_services_plugins",
        ...orderPrograms,
        "sep_others",
        ...orderOther,
      ];
      await profileSettingsApi.updateMenuPreferences(selectedBusinessId, {
        rootOrder,
        hiddenKeys: Array.from(hiddenKeys),
      });
      showToast("تنظیمات منوی کسب‌وکار در سرور ذخیره شد.");
    } catch {
      showToast("خطا در ذخیره تنظیمات منو");
    } finally {
      setSavingMenu(false);
    }
  }

  const sections = [
    { title: "ابزارهای کاربردی", list: orderPractical, setter: setOrderPractical },
    { title: "حسابداری", list: orderAccounting, setter: setOrderAccounting },
    { title: "برنامه‌ها و افزونه‌ها", list: orderPrograms, setter: setOrderPrograms },
    { title: "سایر", list: orderOther, setter: setOrderOther },
  ];

  return (
    <ProfileShell title="تنظیمات ظاهر">
      <div className="mx-auto max-w-4xl space-y-5">
        {toast && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-600">
            <Check className="h-4 w-4" />
            {toast}
          </div>
        )}

        <Card>
          <CardHeader className="border-b px-5 py-4">
            <CardTitle className="text-sm font-semibold">پوسته (تم)</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-3">
            {[
              { id: "light" as ThemeMode, label: "روشن", icon: Sun },
              { id: "dark" as ThemeMode, label: "تاریک", icon: Moon },
              { id: "system" as ThemeMode, label: "هماهنگ با سیستم", icon: Monitor },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyTheme(opt.id)}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-sm font-medium transition-colors ${
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "hover:bg-muted"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
            <Type className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              اندازه فونت ({Math.round(fontScale * 100)}٪)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <input
              type="range"
              min={0.85}
              max={1.25}
              step={0.05}
              value={fontScale}
              onChange={(e) => applyFontScale(Number(e.target.value))}
              className="w-full accent-primary"
            />
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>کوچک (۸۵٪)</span>
              <span>عادی (۱۰۰٪)</span>
              <span>بزرگ (۱۲۵٪)</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
            <Layout className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              حالت ناوبری پنل کسب‌وکار
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { id: "single" as NavMode, label: "حالت تک‌صفحه‌ای" },
                { id: "tabs" as NavMode, label: "حالت چندتب (Tab)" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyNavMode(opt.id)}
                  className={`rounded-xl border p-3.5 text-sm font-medium transition-colors ${
                    navMode === opt.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "hover:bg-muted"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {navMode === "tabs" && (
              <div className="grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-2">
                {[
                  {
                    id: "reuseAcrossTabsOnTap" as TabBehavior,
                    label: "استفاده مجدد از تب باز هنگام کلیک",
                  },
                  {
                    id: "alwaysOpenNewTab" as TabBehavior,
                    label: "همیشه در تب جدید باز شود",
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => applyTabBehavior(opt.id)}
                    className={`rounded-xl border p-3 text-xs font-medium transition-colors ${
                      tabBehavior === opt.id
                        ? "border-primary bg-primary/10 text-primary"
                        : "hover:bg-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b px-5 py-4">
            <div className="flex items-center gap-2">
              <MenuIcon className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                سفارشی‌سازی منوی کسب‌وکار
              </CardTitle>
            </div>
            {selectedBusinessId && (
              <button
                type="button"
                onClick={handleSaveMenu}
                disabled={savingMenu}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {savingMenu ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                ذخیره منو
              </button>
            )}
          </CardHeader>
          <CardContent className="space-y-5 p-5">
            {businesses.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                کسب‌وکاری برای سفارشی‌سازی منو یافت نشد.
              </p>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">انتخاب کسب‌وکار</label>
                  <select
                    value={selectedBusinessId ?? ""}
                    onChange={(e) => setSelectedBusinessId(Number(e.target.value))}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  >
                    {businesses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                {menuLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {sections.map((sec) => (
                      <div key={sec.title} className="rounded-xl border p-3.5">
                        <p className="mb-2.5 text-xs font-semibold text-primary">
                          {sec.title}
                        </p>
                        <div className="space-y-1.5">
                          {sec.list.map((key, idx) => {
                            const hidden = hiddenKeys.has(key);
                            return (
                              <div
                                key={key}
                                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                                  hidden ? "opacity-50" : ""
                                }`}
                              >
                                <span>{MENU_LABELS[key] || key}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => moveItem(sec.list, sec.setter, idx, -1)}
                                    disabled={idx === 0}
                                    className="rounded p-1 hover:bg-muted disabled:opacity-30"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveItem(sec.list, sec.setter, idx, 1)}
                                    disabled={idx === sec.list.length - 1}
                                    className="rounded p-1 hover:bg-muted disabled:opacity-30"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => toggleHidden(key)}
                                    className="rounded p-1 hover:bg-muted"
                                  >
                                    {hidden ? (
                                      <EyeOff className="h-3.5 w-3.5 text-rose-500" />
                                    ) : (
                                      <Eye className="h-3.5 w-3.5 text-emerald-600" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
