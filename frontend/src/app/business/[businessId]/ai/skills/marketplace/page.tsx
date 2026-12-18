"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  Download,
  Loader2,
  Package,
  RefreshCw,
  Search,
  ShoppingCart,
  Star,
  Store,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  aiApi,
  type AiSkillInstall,
  type AiSkillPackage,
  type AiSkillPackageDetail,
} from "@/lib/api/ai";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";

const PAGE_SIZE = 9;

export default function AiSkillsMarketplacePage() {
  const businessId = useRequiredBusinessId();

  const [packages, setPackages] = useState<AiSkillPackage[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [installed, setInstalled] = useState<AiSkillInstall[]>([]);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AiSkillPackageDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadInstalled = useCallback(async () => {
    if (businessId == null) return;
    try {
      const res = await aiApi.skills.listInstalled(businessId);
      setInstalled(res.items);
    } catch {
      setInstalled([]);
    }
  }, [businessId]);

  const loadPackages = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await aiApi.skills.listMarketplace({
        business_id: businessId,
        skip: page * PAGE_SIZE,
        take: PAGE_SIZE,
        search: search.trim() || undefined,
      });
      setPackages(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت مهارت‌های فروشگاه");
    } finally {
      setLoading(false);
    }
  }, [businessId, page, search]);

  const loadAll = useCallback(async () => {
    await Promise.all([loadPackages(), loadInstalled()]);
  }, [loadPackages, loadInstalled]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (selectedId == null) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    setDetail(null);
    setReviewRating(5);
    setReviewComment("");
    aiApi.skills
      .getMarketplacePackage(selectedId)
      .then(setDetail)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "خطا در دریافت جزئیات مهارت");
        setSelectedId(null);
      })
      .finally(() => setLoadingDetail(false));
  }, [selectedId]);

  const installedByPackage = useMemo(() => {
    const map = new Map<number, AiSkillInstall>();
    for (const inst of installed) {
      if (!map.has(inst.package_id)) map.set(inst.package_id, inst);
    }
    return map;
  }, [installed]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(0);
    setSearch(searchInput);
  }

  async function handleInstall(pkg: AiSkillPackage) {
    if (businessId == null) return;
    setBusyKey(`install-${pkg.id}`);
    setError(null);
    setNotice(null);
    try {
      await aiApi.skills.install(businessId, pkg.id);
      setNotice(`مهارت «${pkg.title}» با موفقیت نصب شد.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در نصب مهارت");
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePurchase(pkg: AiSkillPackage) {
    if (businessId == null) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `خرید مهارت «${pkg.title}» به مبلغ ${formatCurrency(pkg.price_amount ?? 0)} از کیف پول؟`
      )
    ) {
      return;
    }
    setBusyKey(`purchase-${pkg.id}`);
    setError(null);
    setNotice(null);
    try {
      await aiApi.skills.purchase(businessId, pkg.id);
      setNotice(`خرید مهارت «${pkg.title}» با موفقیت انجام شد.`);
      await loadAll();
      if (selectedId === pkg.id) {
        const fresh = await aiApi.skills.getMarketplacePackage(pkg.id).catch(() => null);
        if (fresh) setDetail(fresh);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در خرید مهارت");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleEnabled(inst: AiSkillInstall) {
    if (businessId == null) return;
    setBusyKey(`toggle-${inst.id}`);
    setError(null);
    try {
      await aiApi.skills.setEnabled(
        businessId,
        inst.is_enabled ? { disable_ids: [inst.id] } : { enable_ids: [inst.id] }
      );
      await loadInstalled();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تغییر وضعیت مهارت");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (selectedId == null) return;
    setSubmittingReview(true);
    setError(null);
    setNotice(null);
    try {
      await aiApi.skills.review(selectedId, {
        rating: reviewRating,
        comment: reviewComment.trim() || undefined,
      });
      setNotice("امتیاز شما ثبت شد.");
      setReviewComment("");
      const fresh = await aiApi.skills.getMarketplacePackage(selectedId);
      setDetail(fresh);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ثبت امتیاز");
    } finally {
      setSubmittingReview(false);
    }
  }

  if (businessId == null) return null;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <DashboardShell
      pageTitle="فروشگاه مهارت‌ها"
      onRefresh={() => void loadAll()}
      isLoading={loading && packages.length === 0}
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
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-white px-2.5 py-1 hover:bg-rose-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              تلاش مجدد
            </button>
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700">
            {notice}
          </div>
        )}

        {/* Search */}
        <Card>
          <CardContent className="p-4">
            <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="جستجو در مهارت‌ها..."
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                جستجو
              </button>
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    setPage(0);
                  }}
                  className="rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                >
                  پاک کردن
                </button>
              )}
              <span className="ms-auto text-[11px] text-muted-foreground">
                {formatNumber(total)} مهارت منتشرشده
              </span>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Packages */}
          <div className="space-y-4 lg:col-span-2">
            {loading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
              </div>
            ) : packages.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center gap-2 py-14 text-center">
                  <Store className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium">مهارتی یافت نشد</p>
                  <p className="text-xs text-muted-foreground">
                    {search ? "عبارت جستجو را تغییر دهید." : "هنوز مهارتی منتشر نشده است."}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {packages.map((pkg) => {
                  const inst = installedByPackage.get(pkg.id);
                  const price = pkg.price_amount ?? 0;
                  const purchased = pkg.is_purchased === true || price <= 0;
                  const isSelected = selectedId === pkg.id;
                  return (
                    <Card
                      key={pkg.id}
                      className={cn(
                        "flex flex-col transition",
                        isSelected && "border-primary/60 ring-1 ring-primary/30"
                      )}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <CardTitle className="truncate text-sm">{pkg.title}</CardTitle>
                            <p className="mt-1 text-[10px] text-muted-foreground" dir="ltr">
                              {pkg.skill_slug}
                            </p>
                          </div>
                          {pkg.is_official && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
                              <BadgeCheck className="h-3 w-3" />
                              رسمی
                            </span>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="flex flex-1 flex-col gap-3">
                        <p className="line-clamp-3 text-[11px] leading-5 text-muted-foreground">
                          {pkg.short_description || pkg.description || "بدون توضیح"}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="rounded-full bg-secondary px-2 py-0.5">
                            {price > 0 ? formatCurrency(price) : "رایگان"}
                          </span>
                          <span className="rounded-full bg-secondary px-2 py-0.5">
                            {formatNumber(pkg.install_count ?? 0)} نصب
                          </span>
                          {pkg.version_label && (
                            <span className="rounded-full bg-secondary px-2 py-0.5" dir="ltr">
                              v{pkg.version_label}
                            </span>
                          )}
                          {inst && (
                            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-700">
                              نصب‌شده
                            </span>
                          )}
                        </div>
                        <div className="mt-auto flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setSelectedId(isSelected ? null : pkg.id)}
                            className="flex-1 rounded-xl border px-3 py-1.5 text-[11px] hover:bg-secondary"
                          >
                            جزئیات
                          </button>
                          {price > 0 && !purchased && (
                            <button
                              type="button"
                              onClick={() => void handlePurchase(pkg)}
                              disabled={busyKey !== null}
                              className="inline-flex items-center gap-1 rounded-xl border border-primary/40 px-3 py-1.5 text-[11px] text-primary hover:bg-primary/5 disabled:opacity-50"
                            >
                              {busyKey === `purchase-${pkg.id}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ShoppingCart className="h-3.5 w-3.5" />
                              )}
                              خرید
                            </button>
                          )}
                          {!inst ? (
                            <button
                              type="button"
                              onClick={() => void handleInstall(pkg)}
                              disabled={busyKey !== null}
                              className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-[11px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                            >
                              {busyKey === `install-${pkg.id}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                              نصب
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-700">
                              <Check className="h-3.5 w-3.5" />
                              فعال
                            </span>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0 || loading}
                  className="rounded-lg border px-3 py-1.5 hover:bg-secondary disabled:opacity-40"
                >
                  قبلی
                </button>
                <span className="text-muted-foreground">
                  صفحه {formatNumber(page + 1)} از {formatNumber(totalPages)}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page + 1 >= totalPages || loading}
                  className="rounded-lg border px-3 py-1.5 hover:bg-secondary disabled:opacity-40"
                >
                  بعدی
                </button>
              </div>
            )}
          </div>

          {/* Detail + installed */}
          <div className="space-y-4">
            {selectedId != null && (
              <Card>
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Package className="h-4 w-4 text-primary" />
                    جزئیات مهارت
                  </CardTitle>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </CardHeader>
                <CardContent className="space-y-3">
                  {loadingDetail || !detail ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="text-sm font-semibold">{detail.title}</p>
                        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                          {detail.description || detail.short_description || "بدون توضیح"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[10px]">
                        <span className="rounded-full bg-secondary px-2 py-0.5">
                          {detail.source_type || "—"}
                        </span>
                        <span className="rounded-full bg-secondary px-2 py-0.5">
                          {(detail.price_amount ?? 0) > 0
                            ? formatCurrency(detail.price_amount ?? 0)
                            : "رایگان"}
                        </span>
                        {detail.visibility && (
                          <span className="rounded-full bg-secondary px-2 py-0.5">
                            {detail.visibility}
                          </span>
                        )}
                      </div>

                      {detail.tags && detail.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {detail.tags.map((t) => (
                            <span
                              key={t}
                              className="rounded-md border px-1.5 py-0.5 text-[10px] text-muted-foreground"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}

                      {detail.allowed_tool_names && detail.allowed_tool_names.length > 0 && (
                        <div>
                          <p className="mb-1 text-[11px] font-medium">ابزارهای مجاز</p>
                          <div className="flex flex-wrap gap-1">
                            {detail.allowed_tool_names.map((t) => (
                              <span
                                key={t}
                                className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px]"
                                dir="ltr"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {detail.skill_body && (
                        <div>
                          <p className="mb-1 text-[11px] font-medium">دستورالعمل مهارت</p>
                          <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border bg-background p-2.5 text-[10px] leading-5">
                            {detail.skill_body}
                          </pre>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        {!installedByPackage.get(detail.id) ? (
                          <button
                            type="button"
                            onClick={() => void handleInstall(detail)}
                            disabled={busyKey !== null}
                            className="flex-1 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                          >
                            نصب مهارت
                          </button>
                        ) : (
                          <span className="flex-1 rounded-xl bg-emerald-500/10 px-3 py-2 text-center text-xs text-emerald-700">
                            این مهارت نصب شده است
                          </span>
                        )}
                      </div>

                      <div className="border-t pt-3">
                        <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium">
                          <Star className="h-3.5 w-3.5 text-amber-500" />
                          امتیاز و نظرات (
                          {formatNumber(detail.reviews?.count ?? 0)} نظر — میانگین{" "}
                          {formatNumber(detail.reviews?.average_rating ?? 0)})
                        </p>
                        {detail.reviews?.items && detail.reviews.items.length > 0 && (
                          <div className="mb-3 max-h-36 space-y-1.5 overflow-y-auto">
                            {detail.reviews.items.map((r, idx) => (
                              <div
                                key={`${r.user_id}-${idx}`}
                                className="rounded-lg border bg-background px-2.5 py-1.5 text-[11px]"
                              >
                                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                  <span>کاربر #{formatNumber(r.user_id)}</span>
                                  <span className="text-amber-600">
                                    {"★".repeat(Math.max(0, Math.min(5, r.rating)))}
                                  </span>
                                </div>
                                {r.comment && <p className="mt-1">{r.comment}</p>}
                              </div>
                            ))}
                          </div>
                        )}
                        <form onSubmit={handleSubmitReview} className="space-y-2">
                          <div className="flex items-center gap-2">
                            <label className="text-[11px]">امتیاز شما:</label>
                            <select
                              value={reviewRating}
                              onChange={(e) => setReviewRating(Number(e.target.value))}
                              className="rounded-lg border bg-background px-2 py-1 text-[11px] outline-none focus:border-primary"
                            >
                              {[5, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>
                                  {n} ستاره
                                </option>
                              ))}
                            </select>
                          </div>
                          <textarea
                            rows={2}
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                            placeholder="نظر خود را بنویسید (اختیاری)"
                            className="w-full rounded-xl border bg-background px-2.5 py-2 text-[11px] outline-none focus:border-primary"
                          />
                          <button
                            type="submit"
                            disabled={submittingReview}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] hover:bg-secondary disabled:opacity-50"
                          >
                            {submittingReview && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            ثبت امتیاز
                          </button>
                        </form>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">مهارت‌های نصب‌شده</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {installed.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    هنوز مهارتی نصب نشده است.
                  </p>
                ) : (
                  installed.map((inst) => (
                    <div
                      key={inst.id}
                      className="flex items-center justify-between gap-2 rounded-xl border bg-background px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {inst.custom_title || inst.package?.title || `بسته #${inst.package_id}`}
                        </p>
                        <p className="text-[10px] text-muted-foreground" dir="ltr">
                          {inst.package?.skill_slug || "—"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleEnabled(inst)}
                        disabled={busyKey === `toggle-${inst.id}`}
                        className={cn(
                          "shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-medium disabled:opacity-50",
                          inst.is_enabled
                            ? "bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20"
                            : "bg-secondary text-muted-foreground hover:bg-secondary/70"
                        )}
                      >
                        {busyKey === `toggle-${inst.id}` ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : inst.is_enabled ? (
                          "فعال"
                        ) : (
                          "غیرفعال"
                        )}
                      </button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
