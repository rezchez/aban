"use client";

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Moon, Plus, Search, Sun, X } from "lucide-react";
import { AbanLogo } from "@/components/ui/AbanLogo";
import { buildBusinessPath } from "@/lib/business-route";

export interface NavSimpleItem {
  type: "simple";
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tail: string;
  section?: string;
  quickAction?: {
    tail: string;
    label: string;
  };
}

export interface NavSeparatorItem {
  type: "separator";
  key: string;
  label: string;
}

export interface NavGroupItem {
  type: "group";
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section?: string;
  children: Array<NavSimpleItem | NavGroupItem>;
}

export type BusinessNavEntry = NavSimpleItem | NavSeparatorItem | NavGroupItem;

export interface DashboardSidebarProps {
  businessId?: number | null;
  businessName: string;
  sidebarOpen: boolean;
  onCloseMobileSidebar: () => void;
  desktopSidebarOpen: boolean;
  menuSearch: string;
  onMenuSearchChange: (value: string) => void;
  visibleEntries: BusinessNavEntry[];
  expandedGroups: Record<string, boolean>;
  onToggleGroup: (key: string) => void;
  isTailActive: (tail: string) => boolean;
  onQuickAction?: (key: string) => void;
}

export const DashboardSidebar = memo(function DashboardSidebar({
  businessId,
  businessName,
  sidebarOpen,
  onCloseMobileSidebar,
  desktopSidebarOpen,
  menuSearch,
  onMenuSearchChange,
  visibleEntries,
  expandedGroups,
  onToggleGroup,
  isTailActive,
  onQuickAction,
}: DashboardSidebarProps) {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const isHorizontalSwipeRef = useRef<boolean | null>(null);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("theme_mode");
      const root = document.documentElement;
      const dark =
        savedTheme === "dark"
          ? true
          : savedTheme === "light"
          ? false
          : root.classList.contains("dark") ||
            window.matchMedia("(prefers-color-scheme: dark)").matches;
      setIsDark(dark);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    try {
      localStorage.setItem("theme_mode", next ? "dark" : "light");
    } catch {
      // ignore
    }
    document.documentElement.classList.toggle("dark", next);
  };

  useEffect(() => {
    if (!sidebarOpen) {
      setDragOffset(0);
      setIsDragging(false);
      return;
    }
    if (typeof window === "undefined") return;

    const mediaQuery = window.matchMedia("(max-width: 1023px)");
    if (!mediaQuery.matches) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [sidebarOpen]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (!sidebarOpen || e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    isHorizontalSwipeRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (
      !sidebarOpen ||
      touchStartXRef.current === null ||
      touchStartYRef.current === null ||
      e.touches.length !== 1
    ) {
      return;
    }

    const deltaX = e.touches[0].clientX - touchStartXRef.current;
    const deltaY = e.touches[0].clientY - touchStartYRef.current;

    if (isHorizontalSwipeRef.current === null) {
      if (Math.abs(deltaX) < 6 && Math.abs(deltaY) < 6) return;
      isHorizontalSwipeRef.current =
        Math.abs(deltaX) > Math.abs(deltaY) && deltaX > 0;
    }

    if (!isHorizontalSwipeRef.current) return;

    const nextOffset = Math.max(0, deltaX);
    setIsDragging(true);
    setDragOffset(nextOffset);
  };

  const handleTouchEnd = () => {
    if (isHorizontalSwipeRef.current && dragOffset > 70) {
      onCloseMobileSidebar();
    }
    setIsDragging(false);
    setDragOffset(0);
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    isHorizontalSwipeRef.current = null;
  };

  return (
    <>
      {sidebarOpen && (
        <div
          className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden ${
            isDragging ? "transition-none" : "transition-opacity duration-300 ease-out"
          }`}
          style={
            isDragging
              ? { opacity: Math.max(0, 1 - dragOffset / 256) }
              : undefined
          }
          onClick={onCloseMobileSidebar}
        />
      )}

      <aside
        id="dashboard-sidebar"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={
          isDragging
            ? { transform: `translateX(${dragOffset}px)` }
            : undefined
        }
        className={`fixed inset-y-0 start-0 z-50 flex w-64 flex-col border-e border-border/60 bg-card lg:sticky lg:top-0 lg:h-screen lg:self-start lg:shrink-0 lg:overflow-hidden lg:translate-x-0 ${
          isDragging
            ? "transition-none"
            : "transition-[width,transform,opacity] duration-300 ease-out"
        } ${
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        } ${
          desktopSidebarOpen
            ? "lg:w-64 lg:border-e lg:opacity-100 lg:visible"
            : "lg:w-0 lg:border-e-0 lg:opacity-0 lg:pointer-events-none lg:invisible"
        }`}
      >
        <div className="flex h-full min-h-0 w-64 shrink-0 flex-col">
          <div className="flex h-16 items-center justify-between border-b border-border/60 px-4">
            <div className="flex items-center gap-3">
              <AbanLogo className="h-11 w-11 shrink-0 p-1 shadow-xs ring-1 ring-border/40" />
              <div>
                <p className="text-sm font-medium text-foreground">آبان</p>
                <p
                  className="max-w-[132px] truncate text-xs text-muted-foreground"
                  suppressHydrationWarning
                >
                  {businessName}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary lg:hidden"
              onClick={onCloseMobileSidebar}
              aria-label="بستن نوار کناری"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="border-b border-border/60 px-3 py-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={menuSearch}
                onChange={(e) => onMenuSearchChange(e.target.value)}
                placeholder="جستجو"
                className="w-full rounded-lg border border-border/60 bg-background py-1.5 ps-8 pe-7 text-xs outline-none transition-colors focus:border-primary"
              />
              {menuSearch && (
                <button
                  type="button"
                  onClick={() => onMenuSearchChange("")}
                  className="absolute end-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                  aria-label="پاک کردن جستجو"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* prefetch={false} on nav links: ~97 sidebar links would otherwise
              flood the auth proxy/backend with RSC prefetches when the menu
              opens, queueing the actual tap navigation behind them. */}
          <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain p-3 [-webkit-overflow-scrolling:touch]">
            {visibleEntries.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                موردی یافت نشد
              </p>
            ) : (
              visibleEntries.map((entry) => {
                if (entry.type === "separator") {
                  return (
                    <div
                      key={entry.key}
                      className="px-3 pt-5 pb-1.5 text-xs font-medium text-muted-foreground"
                    >
                      {entry.label}
                    </div>
                  );
                }

                if (entry.type === "group") {
                  const isSearching = menuSearch.trim().length > 0;
                  const hasActiveDescendant = (
                    item: NavSimpleItem | NavGroupItem
                  ): boolean =>
                    item.type === "simple"
                      ? isTailActive(item.tail)
                      : item.children.some(hasActiveDescendant);

                  const renderGroup = (group: NavGroupItem, depth: number) => {
                    const Icon = group.icon;
                    const isExpanded =
                      isSearching || Boolean(expandedGroups[group.key]);
                    const hasActiveChild = hasActiveDescendant(group);
                    const isTopLevel = depth === 0;

                    return (
                      <div key={group.key} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => onToggleGroup(group.key)}
                          className={`flex w-full items-center justify-between rounded-lg font-medium transition-colors ${
                            isTopLevel
                              ? "px-3 py-2 text-sm"
                              : "min-h-[40px] px-2.5 py-2 text-xs sm:min-h-0 sm:py-1.5"
                          } ${
                            hasActiveChild
                              ? "bg-primary/10 text-primary"
                              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{group.label}</span>
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </button>

                        {isExpanded && (
                          <div className="ms-3 space-y-0.5 border-s border-border/60 ps-2.5">
                            {group.children.map((child) => {
                              if (child.type === "group") {
                                return renderGroup(child, depth + 1);
                              }
                              const ChildIcon = child.icon;
                              const href =
                                businessId != null
                                  ? buildBusinessPath(businessId, child.tail)
                                  : "/businesses";
                              const isActive = isTailActive(child.tail);
                              if (child.quickAction && businessId != null) {
                                return (
                                  <div
                                    key={child.key}
                                    className="flex items-center gap-1"
                                  >
                                    <Link
                                      href={href}
                                      prefetch={false}
                                      onClick={onCloseMobileSidebar}
                                      className={`flex min-h-[40px] min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:py-1.5 ${
                                        isActive
                                          ? "bg-primary text-primary-foreground"
                                          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                                      }`}
                                    >
                                      <ChildIcon className="h-4 w-4 shrink-0" />
                                      <span className="truncate">{child.label}</span>
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onCloseMobileSidebar();
                                        onQuickAction?.(child.key);
                                      }}
                                      title={child.quickAction.label}
                                      aria-label={child.quickAction.label}
                                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border/60 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                                    >
                                      <Plus className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                );
                              }
                              return (
                                <Link
                                  key={child.key}
                                  href={href}
                                  prefetch={false}
                                  onClick={onCloseMobileSidebar}
                                  className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:py-1.5 ${
                                    isActive
                                      ? "bg-primary text-primary-foreground"
                                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                                  }`}
                                >
                                  <ChildIcon className="h-4 w-4 shrink-0" />
                                  <span className="truncate">{child.label}</span>
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  };

                  return renderGroup(entry, 0);
                }

                const Icon = entry.icon;
                const href =
                  businessId != null
                    ? buildBusinessPath(businessId, entry.tail)
                    : "/businesses";
                const isActive = isTailActive(entry.tail);
                if (entry.quickAction && businessId != null) {
                  return (
                    <div key={entry.key} className="flex items-center gap-1">
                      <Link
                        href={href}
                        prefetch={false}
                        onClick={onCloseMobileSidebar}
                        className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{entry.label}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          onCloseMobileSidebar();
                          onQuickAction?.(entry.key);
                        }}
                        title={entry.quickAction.label}
                        aria-label={entry.quickAction.label}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/60 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  );
                }
                return (
                  <Link
                    key={entry.key}
                    href={href}
                    prefetch={false}
                    onClick={onCloseMobileSidebar}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{entry.label}</span>
                  </Link>
                );
              })
            )}
          </nav>

          <div className="border-t border-border/60 p-3 lg:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "تغییر به حالت روز" : "تغییر به حالت شب"}
              className="flex w-full items-center justify-between rounded-lg border border-border/60 bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
            >
              <span className="flex items-center gap-2.5">
                {isDark ? (
                  <Sun className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Moon className="h-4 w-4 text-muted-foreground" />
                )}
                <span>{isDark ? "حالت روز" : "حالت شب"}</span>
              </span>
              <span className="text-xs text-muted-foreground">
                {isDark ? "روشن" : "تیره"}
              </span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
});
