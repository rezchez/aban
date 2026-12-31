"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  ChevronLeft,
  Search,
  X,
  ArrowUpDown,
  Plus,
  CloudOff,
  RefreshCw,
  SearchX,
  MoreVertical,
  Settings,
  Check,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { authApi, type UserBusinessItem } from "@/lib/api/auth";
import { buildBusinessPath } from "@/lib/business-route";
import {
  hasClientSession,
  getSelectedBusinessId,
  setSelectedBusiness,
} from "@/lib/auth";

type SortMode = "recent" | "name" | "created";

const PAGE_SIZE = 24;
const SEARCH_THRESHOLD = 2;
const SORT_STORAGE_KEY = "business_switcher_sort_mode";
const LAST_USED_STORAGE_KEY = "business_switcher_last_used_ids";

const AVATAR_COLORS = [
  "bg-blue-600",
  "bg-emerald-600",
  "bg-violet-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-cyan-600",
  "bg-indigo-600",
  "bg-teal-600",
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getAvatarInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "ک";
}

function loadSortMode(): SortMode {
  if (typeof window === "undefined") return "recent";
  const saved = localStorage.getItem(SORT_STORAGE_KEY);
  if (saved === "name" || saved === "created" || saved === "recent") {
    return saved;
  }
  return "recent";
}

function saveSortMode(mode: SortMode) {
  if (typeof window === "undefined") return;
  localStorage.setItem(SORT_STORAGE_KEY, mode);
}

function loadLastUsedIds(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LAST_USED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "number") : [];
  } catch {
    return [];
  }
}

function recordLastUsedId(id: number): number[] {
  const current = loadLastUsedIds().filter((x) => x !== id);
  const next = [id, ...current].slice(0, 20);
  if (typeof window !== "undefined") {
    localStorage.setItem(LAST_USED_STORAGE_KEY, JSON.stringify(next));
  }
  return next;
}

function translateBusinessType(type?: string): string {
  if (!type) return "کسب‌وکار";
  const map: Record<string, string> = {
    company: "شرکت",
    store: "فروشگاه",
    personal: "شخصی",
    service: "خدماتی",
    industrial: "تولیدی / صنعتی",
    trading: "بازرگانی",
  };
  return map[type.toLowerCase()] ?? type;
}

function translateBusinessField(field?: string): string | null {
  if (!field) return null;
  const map: Record<string, string> = {
    retail: "خرده‌فروشی",
    wholesale: "عمده‌فروشی",
    services: "خدمات",
    manufacturing: "تولید",
    tech: "فناوری",
    food: "مواد غذایی",
    construction: "ساختمان",
  };
  return map[field.toLowerCase()] ?? field;
}

function formatMetaLine(b: UserBusinessItem): string {
  const role =
    b.is_owner === true
      ? "مالک"
      : b.is_owner === false
      ? "عضو"
      : b.role || "عضو";
  const type = translateBusinessType(b.business_type);
  const field = translateBusinessField(b.business_field);
  return field ? `${role} · ${type} · ${field}` : `${role} · ${type}`;
}

function formatRemainingDeletion(autoDeleteAt?: string | null): string {
  if (!autoDeleteAt) return "در صف حذف";
  const target = new Date(autoDeleteAt).getTime();
  if (Number.isNaN(target)) return "در صف حذف";
  const diffMs = target - Date.now();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays > 0) return `${diffDays} روز تا حذف دائمی`;
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours > 0) return `${diffHours} ساعت تا حذف دائمی`;
  return "مهلت بازیابی به پایان رسیده";
}

export default function BusinessesPage() {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);
  const skipRef = useRef(0);
  const businessesLengthRef = useRef(0);

  const [businesses, setBusinesses] = useState<UserBusinessItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [softRefreshing, setSoftRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState<number | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("recent");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState<number | null>(null);
  const [_lastUsedIds, setLastUsedIds] = useState<number[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<number | null>(null);

  useEffect(() => {
    setSortMode(loadSortMode());
    setLastUsedIds(loadLastUsedIds());
    setActiveBusinessId(getSelectedBusinessId());
  }, []);

  const _apiSort = useMemo(() => {
    if (sortMode === "name") return { sort_by: "name", sort_desc: false };
    return { sort_by: "created_at", sort_desc: true };
  }, [sortMode]);

  const orderForDisplay = useCallback(
    (items: UserBusinessItem[], mode: SortMode, usedIds: number[], activeId: number | null) => {
      if (mode !== "recent" || items.length < 2) return items;
      const rank = new Map<number, number>();
      usedIds.forEach((id, idx) => {
        rank.set(id, idx);
      });

      const score = (b: UserBusinessItem) => {
        if (activeId !== null && b.id === activeId) return -2;
        const r = rank.get(b.id);
        if (r !== undefined) return r;
        return 100000 + b.id;
      };

      return [...items].sort((a, b) => score(a) - score(b));
    },
    []
  );

  const fetchBusinesses = useCallback(
    async (opts: { reset?: boolean; soft?: boolean; query?: string; mode?: SortMode } = {}) => {
      const reset = opts.reset ?? true;
      const soft = opts.soft ?? false;
      const query = opts.query ?? searchQuery;
      const mode = opts.mode ?? sortMode;
      const reqId = ++requestIdRef.current;

      if (reset) {
        skipRef.current = 0;
        setSkip(0);
        setHasMore(false);
        if (soft && (businessesLengthRef.current > 0 || query.length > 0)) {
          setSoftRefreshing(true);
          setLoading(false);
        } else {
          setLoading(true);
          setSoftRefreshing(false);
        }
      } else {
        setLoadingMore(true);
      }
      setError(null);

      try {
        const currentSkip = reset ? 0 : skipRef.current;
        const sortParams =
          mode === "name"
            ? { sort_by: "name", sort_desc: false }
            : { sort_by: "created_at", sort_desc: true };

        const res = await authApi.getUserBusinessesPaginated({
          take: PAGE_SIZE,
          skip: currentSkip,
          sort_by: sortParams.sort_by,
          sort_desc: sortParams.sort_desc,
          search: query.trim() ? query.trim() : null,
        });

        if (reqId !== requestIdRef.current) return;

        const filtered = res.items.filter(
          (b) => !b.is_deleted || b.is_deletion_pending
        );

        const used = loadLastUsedIds();
        const activeId = getSelectedBusinessId();

        if (reset) {
          const ordered = orderForDisplay(filtered, mode, used, activeId);
          businessesLengthRef.current = ordered.length;
          skipRef.current = filtered.length;
          setBusinesses(ordered);
          setSkip(filtered.length);
        } else {
          skipRef.current += filtered.length;
          setBusinesses((prev) => {
            const ordered = orderForDisplay([...prev, ...filtered], mode, used, activeId);
            businessesLengthRef.current = ordered.length;
            return ordered;
          });
          setSkip((prev) => prev + filtered.length);
        }

        if (res.pagination) {
          setHasMore(Boolean(res.pagination.has_next));
          if (typeof res.pagination.total === "number") {
            setTotalCount(res.pagination.total);
          }
        } else {
          setHasMore(filtered.length >= PAGE_SIZE);
          if (reset) setTotalCount(filtered.length);
        }
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : "خطا در دریافت کسب‌وکارها");
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setSoftRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [searchQuery, sortMode, orderForDisplay]
  );

  useEffect(() => {
    if (!hasClientSession()) {
      router.replace("/login");
      return;
    }
    fetchBusinesses({ reset: true, soft: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  // Debounced search (320ms, matching Flutter)
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      if (next === searchQuery) return;
      setSearchQuery(next);
      fetchBusinesses({
        reset: true,
        soft: businessesLengthRef.current > 0 || next.length > 0,
        query: next,
      });
    }, 320);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, searchQuery]);

  // Keyboard shortcut: "/" focuses search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close menus on outside click
  useEffect(() => {
    function onClickOutside() {
      setSortMenuOpen(false);
      setOpenRowMenuId(null);
    }
    if (sortMenuOpen || openRowMenuId !== null) {
      window.addEventListener("click", onClickOutside);
      return () => window.removeEventListener("click", onClickOutside);
    }
  }, [sortMenuOpen, openRowMenuId]);

  function handleClearSearch() {
    setSearchInput("");
    if (searchQuery === "") return;
    setSearchQuery("");
    fetchBusinesses({ reset: true, soft: true, query: "" });
  }

  function handleChangeSort(next: SortMode) {
    setSortMenuOpen(false);
    if (next === sortMode) return;
    setSortMode(next);
    saveSortMode(next);
    fetchBusinesses({ reset: true, soft: businesses.length > 0, mode: next });
  }

  function handleSelectBusiness(b: UserBusinessItem) {
    if (b.is_deleted || b.is_deletion_pending) return;
    const updatedUsed = recordLastUsedId(b.id);
    setLastUsedIds(updatedUsed);
    setActiveBusinessId(b.id);
    setSelectedBusiness(b.id, b.name);
    router.push(buildBusinessPath(b.id, "dashboard"));
  }

  const isSearching = searchQuery.length > 0;
  const effectiveCount = totalCount ?? businesses.length;
  const showSearch =
    isSearching || (!(loading && businesses.length === 0) && effectiveCount >= SEARCH_THRESHOLD);
  const showSort =
    !(loading && businesses.length === 0) &&
    !error &&
    (effectiveCount >= SEARCH_THRESHOLD || isSearching);
  const showToolsChrome = !loading && !error && (showSearch || showSort);
  const showInitialSkeleton = loading && businesses.length === 0;
  const noBusinessesAtAll = !loading && !error && !isSearching && businesses.length === 0;
  const noSearchResults = !loading && !error && isSearching && businesses.length === 0;
  const canAdd = !loading && !error && (businesses.length > 0 || isSearching);

  return (
    <ProfileShell
      title="کسب‌وکارها"
      onRefresh={() => fetchBusinesses({ reset: true, soft: businesses.length > 0 })}
      isLoading={loading || softRefreshing}
    >
      {/* Main Centered Content (max-w-[560px] like Flutter _contentMaxWidth) */}
      <div className="mx-auto max-w-[560px] px-4 pb-12 pt-4 sm:px-6 sm:pt-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              کسب‌وکارها
            </h1>
            {!loading && !error && (businesses.length > 0 || isSearching) && (
              <p className="mt-1.5 text-sm text-muted-foreground">
                {effectiveCount > 1 || isSearching
                  ? `${effectiveCount} کسب‌وکار`
                  : "کسب‌وکار مورد نظر خود را برای ورود به داشبورد انتخاب کنید"}
              </p>
            )}
          </div>

          {canAdd && (
            <button
              type="button"
              onClick={() => router.push("/user/profile/new-business")}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
            >
              <Plus className="h-4 w-4" />
              کسب‌وکار جدید
            </button>
          )}
        </div>

        {/* Tools Row: Search + Sort */}
        {showToolsChrome && (
          <div className="mt-4 flex items-start gap-2">
            {showSearch ? (
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="جست‌وجوی کسب‌وکار..."
                  className="w-full rounded-xl bg-muted/60 py-2.5 pl-9 pr-9 text-sm outline-none ring-1 ring-transparent transition focus:bg-background focus:ring-primary/40"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    title="پاک کردن جست‌وجو"
                    className="absolute left-2.5 top-2.5 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <p className="mt-1 hidden text-[11px] text-muted-foreground sm:block">
                  برای جست‌وجوی سریع کلید / را بزنید
                </p>
              </div>
            ) : (
              <div className="flex-1" />
            )}

            {showSort && (
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSortMenuOpen((v) => !v);
                  }}
                  title="مرتب‌سازی"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ArrowUpDown className="h-4 w-4" />
                </button>

                {sortMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-0 top-11 z-30 w-44 rounded-xl border border-border bg-card p-1 shadow-lg"
                  >
                    {(
                      [
                        { id: "recent", label: "آخرین استفاده" },
                        { id: "name", label: "نام (الفبایی)" },
                        { id: "created", label: "جدیدترین" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleChangeSort(opt.id)}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-right text-xs font-medium transition-colors hover:bg-muted"
                      >
                        <span>{opt.label}</span>
                        {sortMode === opt.id && (
                          <Check className="h-3.5 w-3.5 text-primary" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Soft Refreshing Progress Bar */}
        {showToolsChrome && softRefreshing && (
          <div className="mt-2 h-0.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
          </div>
        )}

        {/* Content States */}
        <div className="mt-4">
          {showInitialSkeleton ? (
            <div className="space-y-3 py-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="flex items-center gap-3.5 rounded-xl px-2.5 py-3"
                >
                  <div className="h-11 w-11 shrink-0 animate-pulse rounded-xl bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/5 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border/60 bg-card px-6 py-12 text-center">
              <CloudOff className="h-12 w-12 text-rose-500" />
              <p className="mt-4 text-sm text-muted-foreground">{error}</p>
              <button
                type="button"
                onClick={() => fetchBusinesses({ reset: true })}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <RefreshCw className="h-4 w-4" />
                تلاش مجدد
              </button>
            </div>
          ) : noBusinessesAtAll ? (
            <div className="rounded-2xl border border-border/60 bg-card p-8 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Building2 className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold">هنوز کسب‌وکاری ندارید</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                برای شروع کار، اولین کسب‌وکار خود را ایجاد کنید.
              </p>
              <button
                type="button"
                onClick={() => router.push("/user/profile/new-business")}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                ایجاد کسب‌وکار جدید
              </button>
            </div>
          ) : noSearchResults ? (
            <div className="rounded-2xl border border-border/60 bg-card p-8 text-center">
              <SearchX className="mx-auto h-10 w-10 text-muted-foreground" />
              <h2 className="mt-4 text-base font-semibold">نتیجه‌ای یافت نشد</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                برای «{searchQuery}» کسب‌وکاری پیدا نشد
              </p>
              <button
                type="button"
                onClick={handleClearSearch}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10"
              >
                <X className="h-4 w-4" />
                پاک کردن جست‌وجو
              </button>
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {businesses.map((b) => {
                const isActive = activeBusinessId === b.id;
                const isPendingDeletion = Boolean(b.is_deletion_pending);
                const blocked = Boolean(b.is_deleted || b.is_deletion_pending);

                if (isPendingDeletion && b.is_owner) {
                  return (
                    <div
                      key={b.id}
                      className="flex items-center gap-3.5 px-2.5 py-3"
                    >
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white opacity-55 ${getAvatarColor(
                          b.name
                        )}`}
                      >
                        {getAvatarInitial(b.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-muted-foreground line-through">
                          {b.name}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-amber-600">
                          {formatRemainingDeletion(b.auto_delete_at)}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-xl bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">
                        <RotateCcw className="h-3.5 w-3.5" />
                        در صف حذف
                      </span>
                    </div>
                  );
                }

                return (
                  <div key={b.id} className="py-0.5">
                    <div
                      onClick={() => !blocked && handleSelectBusiness(b)}
                      className={`group relative flex items-center gap-3.5 rounded-xl px-2.5 py-3 transition-colors ${
                        blocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                      } ${
                        isActive
                          ? "bg-primary/10"
                          : "hover:bg-muted/60"
                      }`}
                    >
                      {/* Avatar */}
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white ${getAvatarColor(
                          b.name
                        )}`}
                      >
                        {getAvatarInitial(b.name)}
                      </div>

                      {/* Name + Meta */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`truncate text-[15px] font-semibold ${
                              isPendingDeletion
                                ? "text-muted-foreground line-through"
                                : ""
                            }`}
                          >
                            {b.name}
                          </span>
                          {isActive && (
                            <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">
                              فعال
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {formatMetaLine(b)}
                        </p>
                      </div>

                      {/* Secondary Actions Menu */}
                      {!blocked && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenRowMenuId((prev) =>
                                prev === b.id ? null : b.id
                              );
                            }}
                            className="rounded-lg p-1.5 text-muted-foreground opacity-100 transition-opacity hover:bg-muted hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100"
                            title="گزینه‌ها"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>

                          {openRowMenuId === b.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute left-0 top-9 z-30 w-40 rounded-xl border border-border bg-card p-1 shadow-lg"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  setSelectedBusiness(b.id, b.name);
                                  router.push(buildBusinessPath(b.id, "settings"));
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-medium hover:bg-muted"
                              >
                                <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                                تنظیمات
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Chevron */}
                      {!blocked && (
                        <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:-translate-x-0.5 group-hover:text-foreground" />
                      )}
                    </div>
                  </div>
                );
              })}

              {hasMore && (
                <div className="pt-4 text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => fetchBusinesses({ reset: false })}
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold transition-colors hover:bg-muted disabled:opacity-50"
                  >
                    {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    بارگذاری بیشتر
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </ProfileShell>
  );
}
