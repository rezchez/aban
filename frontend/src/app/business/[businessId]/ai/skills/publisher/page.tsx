"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  DollarSign,
  FileUp,
  GitBranch,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  Upload,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  aiApi,
  type AiPublisherRevenue,
  type AiSkillPackage,
} from "@/lib/api/ai";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function parseTags(raw: string): string[] | null {
  const parts = raw
    .split(/[،,]/)
    .map((t) => t.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : null;
}

function parseToolNames(raw: string): string[] | null {
  const parts = raw
    .split(/[،,\n]/)
    .map((t) => t.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : null;
}

function visibilityLabel(v?: string | null): string {
  switch (v) {
    case "published":
      return "منتشرشده";
    case "pending_review":
      return "در انتظار بررسی";
    case "draft":
      return "پیش‌نویس";
    case "business_only":
      return "اختصاصی کسب‌وکار";
    default:
      return v || "—";
  }
}

export default function AiSkillsPublisherPage() {
  const businessId = useRequiredBusinessId();

  const [owned, setOwned] = useState<AiSkillPackage[]>([]);
  const [revenue, setRevenue] = useState<AiPublisherRevenue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [publishTargetId, setPublishTargetId] = useState<number | null>(null);
  const [pubShort, setPubShort] = useState("");
  const [pubLong, setPubLong] = useState("");
  const [pubVersion, setPubVersion] = useState("1.0.0");
  const [pubTags, setPubTags] = useState("");
  const [pubChangelog, setPubChangelog] = useState("");
  const [pubPrice, setPubPrice] = useState("0");

  const [newSlug, setNewSlug] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newTags, setNewTags] = useState("");
  const [newTools, setNewTools] = useState("");

  const [gitUrl, setGitUrl] = useState("");
  const [gitTitle, setGitTitle] = useState("");
  const [zipTitle, setZipTitle] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadAll = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const [ownedRes, rev] = await Promise.all([
        aiApi.skills.listOwned(businessId),
        aiApi.skills.getPublisherRevenue(businessId).catch(() => null),
      ]);
      setOwned(ownedRes.items);
      setRevenue(rev);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت مهارت‌های کسب‌وکار");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function openPublishForm(pkg: AiSkillPackage) {
    setPublishTargetId(pkg.id);
    setPubShort(pkg.short_description || "");
    setPubLong("");
    setPubVersion(pkg.version_label || "1.0.0");
    setPubTags((pkg.tags || []).join("، "));
    setPubChangelog("");
    setPubPrice(String(pkg.price_amount ?? 0));
    setNotice(null);
    setError(null);
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null || publishTargetId == null) return;
    setBusy("publish");
    setError(null);
    setNotice(null);
    try {
      const priceNum = Number(pubPrice);
      const pkg = await aiApi.skills.publish(businessId, publishTargetId, {
        short_description: pubShort.trim() || null,
        long_description: pubLong.trim() || null,
        version_label: pubVersion.trim() || "1.0.0",
        tags: parseTags(pubTags),
        changelog: pubChangelog.trim() || null,
        price_amount: Number.isFinite(priceNum) ? priceNum : 0,
      });
      setNotice(
        `مهارت «${pkg.title || "بدون عنوان"}» به فروشگاه ارسال شد (وضعیت: ${visibilityLabel(
          pkg.visibility
        )}).`
      );
      setPublishTargetId(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارسال مهارت به فروشگاه");
    } finally {
      setBusy(null);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!newSlug.trim() || !newTitle.trim() || !newDescription.trim() || !newBody.trim()) {
      setError("نامک، عنوان، توضیح و متن دستورالعمل مهارت الزامی است.");
      return;
    }
    setBusy("create");
    setError(null);
    setNotice(null);
    try {
      const pkg = await aiApi.skills.create(businessId, {
        skill_slug: newSlug.trim(),
        title: newTitle.trim(),
        description: newDescription.trim(),
        skill_body: newBody.trim(),
        tags: parseTags(newTags),
        allowed_tool_names: parseToolNames(newTools),
      });
      setNotice(`مهارت بومی «${pkg.title}» ایجاد شد.`);
      setNewSlug("");
      setNewTitle("");
      setNewDescription("");
      setNewBody("");
      setNewTags("");
      setNewTools("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ایجاد مهارت");
    } finally {
      setBusy(null);
    }
  }

  async function handleImportGit(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!gitUrl.trim()) {
      setError("آدرس مخزن GitHub الزامی است.");
      return;
    }
    setBusy("git");
    setError(null);
    setNotice(null);
    try {
      const pkg = await aiApi.skills.importGit(businessId, {
        git_url: gitUrl.trim(),
        title: gitTitle.trim() || undefined,
      });
      setNotice(`مهارت «${pkg.title}» از مخزن Git وارد شد.`);
      setGitUrl("");
      setGitTitle("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ورود مهارت از Git");
    } finally {
      setBusy(null);
    }
  }

  async function handleImportZip(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("فایل ZIP مهارت را انتخاب کنید.");
      return;
    }
    setBusy("zip");
    setError(null);
    setNotice(null);
    try {
      const pkg = await aiApi.skills.importZip(businessId, file, zipTitle.trim() || undefined);
      setNotice(`مهارت «${pkg.title}» از فایل ZIP وارد شد.`);
      setZipTitle("");
      if (fileRef.current) fileRef.current.value = "";
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ورود مهارت از ZIP");
    } finally {
      setBusy(null);
    }
  }

  if (businessId == null) return null;

  const publishTarget = owned.find((p) => p.id === publishTargetId) || null;
  const stats = [
    {
      label: "درآمد ناشر",
      value: formatCurrency(revenue?.publisher_earnings ?? 0),
      hint: `سهم ناشر: ${formatNumber(revenue?.publisher_share_percent ?? 0)}٪`,
      icon: DollarSign,
      color: "text-emerald-600",
    },
    {
      label: "فروش کل",
      value: formatCurrency(revenue?.gross_sales ?? 0),
      hint: `${formatNumber(revenue?.sales_count ?? 0)} فروش`,
      icon: Rocket,
      color: "text-indigo-600",
    },
    {
      label: "کارمزد پلتفرم",
      value: formatCurrency(revenue?.platform_fees ?? 0),
      hint: "سهم پلتفرم از فروش‌ها",
      icon: BadgeCheck,
      color: "text-amber-600",
    },
    {
      label: "مهارت‌های منتشرشده",
      value: formatNumber(revenue?.published_packages_count ?? 0),
      hint: `کل مهارت‌های مالکیتی: ${formatNumber(owned.length)}`,
      icon: Upload,
      color: "text-sky-600",
    },
  ];

  return (
    <DashboardShell
      pageTitle="درآمد مهارت‌ها"
      onRefresh={() => void loadAll()}
      isLoading={loading}
    >
      <div className="space-y-5">
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="rounded-lg border border-rose-500/30 bg-white px-2.5 py-1 hover:bg-rose-50"
            >
              بستن
            </button>
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700">
            {notice}
          </div>
        )}

        {/* Revenue stats */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <Card key={s.label}>
                <CardContent className="flex items-start justify-between p-5">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                    <p className="text-lg font-bold">{s.value}</p>
                    <p className="text-[11px] text-muted-foreground">{s.hint}</p>
                  </div>
                  <div className={cn("rounded-xl bg-secondary p-2", s.color)}>
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Owned skills + publish form */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">مهارت‌های کسب‌وکار من</CardTitle>
              <span className="text-[11px] text-muted-foreground">
                {formatNumber(owned.length)} مهارت
              </span>
            </CardHeader>
            <CardContent className="space-y-2">
              {loading && owned.length === 0 ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : owned.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  هنوز مهارتی در مالکیت این کسب‌وکار نیست. از فرم‌های کنار صفحه مهارت ایجاد یا
                  وارد کنید.
                </p>
              ) : (
                owned.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{pkg.title}</span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px]",
                            pkg.visibility === "published"
                              ? "bg-emerald-500/10 text-emerald-700"
                              : pkg.visibility === "pending_review"
                                ? "bg-amber-500/10 text-amber-700"
                                : "bg-secondary text-muted-foreground"
                          )}
                        >
                          {visibilityLabel(pkg.visibility)}
                        </span>
                        {pkg.is_official && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
                            رسمی
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[10px] text-muted-foreground" dir="ltr">
                        {pkg.skill_slug}
                        {pkg.version_label ? ` · v${pkg.version_label}` : ""}
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {(pkg.price_amount ?? 0) > 0
                          ? formatCurrency(pkg.price_amount ?? 0)
                          : "رایگان"}
                        {" · "}
                        {formatNumber(pkg.install_count ?? 0)} نصب
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPublishForm(pkg)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium",
                        publishTargetId === pkg.id
                          ? "bg-primary text-primary-foreground"
                          : "border hover:bg-secondary"
                      )}
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      {pkg.visibility === "published"
                        ? "به‌روزرسانی انتشار"
                        : pkg.visibility === "pending_review"
                          ? "ویرایش انتشار"
                          : "ارسال به فروشگاه"}
                    </button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Publish form */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Rocket className="h-4 w-4 text-primary" />
                {publishTarget ? `انتشار: ${publishTarget.title}` : "انتشار در فروشگاه"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {publishTargetId == null ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  برای انتشار، یکی از مهارت‌های خود را انتخاب کنید.
                </p>
              ) : (
                <form onSubmit={handlePublish} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">توضیح کوتاه</label>
                    <input
                      type="text"
                      value={pubShort}
                      onChange={(e) => setPubShort(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      placeholder="توضیح یک‌خطی برای فروشگاه"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">توضیح کامل</label>
                    <textarea
                      rows={4}
                      value={pubLong}
                      onChange={(e) => setPubLong(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      placeholder="شرح کامل قابلیت‌های مهارت"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium">نسخه</label>
                      <input
                        type="text"
                        value={pubVersion}
                        onChange={(e) => setPubVersion(e.target.value)}
                        dir="ltr"
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                        placeholder="1.0.0"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium">قیمت (ریال)</label>
                      <input
                        type="number"
                        min={0}
                        value={pubPrice}
                        onChange={(e) => setPubPrice(e.target.value)}
                        dir="ltr"
                        className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">برچسب‌ها</label>
                    <input
                      type="text"
                      value={pubTags}
                      onChange={(e) => setPubTags(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      placeholder="با ویرگول جدا کنید"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">تغییرات نسخه</label>
                    <textarea
                      rows={2}
                      value={pubChangelog}
                      onChange={(e) => setPubChangelog(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      placeholder="تغییرات این نسخه"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={busy !== null}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {busy === "publish" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Rocket className="h-4 w-4" />
                      )}
                      ارسال به فروشگاه
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublishTargetId(null)}
                      className="rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                    >
                      انصراف
                    </button>
                  </div>
                  <p className="text-[10px] leading-4 text-muted-foreground">
                    پس از ارسال، وضعیت مهارت «در انتظار بررسی» می‌شود و پس از تأیید در فروشگاه
                    نمایش داده خواهد شد.
                  </p>
                </form>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Create native skill + imports */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4 text-primary" />
                ایجاد مهارت بومی
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">نامک (slug) *</label>
                    <input
                      type="text"
                      value={newSlug}
                      onChange={(e) => setNewSlug(e.target.value)}
                      dir="ltr"
                      placeholder="invoice-helper"
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">عنوان *</label>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">توضیح *</label>
                  <input
                    type="text"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">
                    متن دستورالعمل مهارت (SKILL.md) *
                  </label>
                  <textarea
                    rows={5}
                    value={newBody}
                    onChange={(e) => setNewBody(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    placeholder="دستورالعمل‌هایی که دستیار در زمان استفاده از این مهارت دنبال می‌کند"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">برچسب‌ها</label>
                    <input
                      type="text"
                      value={newTags}
                      onChange={(e) => setNewTags(e.target.value)}
                      placeholder="با ویرگول جدا کنید"
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">ابزارهای مجاز</label>
                    <input
                      type="text"
                      value={newTools}
                      onChange={(e) => setNewTools(e.target.value)}
                      dir="ltr"
                      placeholder="tool_a, tool_b"
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy !== null}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {busy === "create" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  ایجاد مهارت
                </button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <GitBranch className="h-4 w-4 text-primary" />
                  ورود مهارت از مخزن GitHub
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleImportGit} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">آدرس مخزن *</label>
                    <input
                      type="url"
                      value={gitUrl}
                      onChange={(e) => setGitUrl(e.target.value)}
                      dir="ltr"
                      placeholder="https://github.com/org/skill-repo"
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">عنوان (اختیاری)</label>
                    <input
                      type="text"
                      value={gitTitle}
                      onChange={(e) => setGitTitle(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy !== null}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-secondary disabled:opacity-50"
                  >
                    {busy === "git" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <GitBranch className="h-4 w-4" />
                    )}
                    ورود از GitHub
                  </button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileUp className="h-4 w-4 text-primary" />
                  ورود مهارت از فایل ZIP
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleImportZip} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">فایل ZIP *</label>
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".zip,application/zip"
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none file:me-3 file:rounded-lg file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-[11px]"
                    />
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      فایل باید شامل SKILL.md باشد (حداکثر ۱۰ مگابایت).
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium">عنوان (اختیاری)</label>
                    <input
                      type="text"
                      value={zipTitle}
                      onChange={(e) => setZipTitle(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy !== null}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-secondary disabled:opacity-50"
                  >
                    {busy === "zip" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileUp className="h-4 w-4" />
                    )}
                    ورود از ZIP
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Recent sales + top packages */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">فروش‌های اخیر</CardTitle>
            </CardHeader>
            <CardContent>
              {!revenue || revenue.recent_sales.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  هنوز فروشی ثبت نشده است.
                </p>
              ) : (
                <div className="overflow-x-auto overscroll-x-contain rounded-xl border">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-secondary/60 text-[11px] text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">مهارت</th>
                        <th className="px-3 py-2 font-medium">خریدار</th>
                        <th className="px-3 py-2 font-medium">مبلغ</th>
                        <th className="px-3 py-2 font-medium">سهم ناشر</th>
                        <th className="px-3 py-2 font-medium">تاریخ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {revenue.recent_sales.map((s) => (
                        <tr key={s.purchase_id} className="border-t">
                          <td className="px-3 py-2">{s.skill_title}</td>
                          <td className="px-3 py-2">
                            کسب‌وکار #{formatNumber(s.buyer_business_id)}
                          </td>
                          <td className="px-3 py-2">{formatCurrency(s.amount)}</td>
                          <td className="px-3 py-2">
                            {formatCurrency(s.publisher_amount ?? 0)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            {formatDateTime(s.created_at)}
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
              <CardTitle className="text-base">محبوب‌ترین مهارت‌ها</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {!revenue || revenue.top_packages.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  مهارت منتشرشده‌ای وجود ندارد.
                </p>
              ) : (
                revenue.top_packages.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border bg-background px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {formatNumber(idx + 1)}. {p.title}
                      </p>
                      <p className="text-[10px] text-muted-foreground" dir="ltr">
                        {p.skill_slug}
                      </p>
                    </div>
                    <div className="shrink-0 text-left text-[10px] text-muted-foreground">
                      <p>{formatNumber(p.install_count)} نصب</p>
                      <p>{(p.price_amount ?? 0) > 0 ? formatCurrency(p.price_amount ?? 0) : "رایگان"}</p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
