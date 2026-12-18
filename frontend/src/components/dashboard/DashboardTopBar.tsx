"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Calendar,
  Check,
  ChevronDown,
  LogIn,
  Menu,
  Pin,
  PinOff,
  RefreshCw,
  User,
  X,
} from "lucide-react";

export interface DashboardTopBarFiscalYear {
  id: number;
  title?: string;
  name?: string;
}

export interface DashboardTopBarProps {
  pageTitle: string;
  sidebarOpen: boolean;
  onOpenMobileSidebar: () => void;
  desktopSidebarOpen: boolean;
  onToggleDesktopSidebar: () => void;
  fiscalYears: DashboardTopBarFiscalYear[];
  selectedFiscalYearId?: number | null;
  onSelectFiscalYear: (id: number) => void;
  userDisplayName?: string | null;
  isUserLoading?: boolean;
  onRefresh: () => void;
  isLoading?: boolean;
}

export function DashboardTopBar({
  pageTitle,
  sidebarOpen,
  onOpenMobileSidebar,
  desktopSidebarOpen,
  onToggleDesktopSidebar,
  fiscalYears,
  selectedFiscalYearId,
  onSelectFiscalYear,
  userDisplayName,
  isUserLoading = false,
  onRefresh,
  isLoading = false,
}: DashboardTopBarProps) {
  const [fyMenuOpen, setFyMenuOpen] = useState(false);
  const [isSticky, setIsSticky] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("aban_topbar_sticky");
      if (saved === "false") {
        setIsSticky(false);
        document.documentElement.dataset.topbarSticky = "false";
      } else {
        document.documentElement.dataset.topbarSticky = "true";
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleSticky = () => {
    const next = !isSticky;
    setIsSticky(next);
    try {
      localStorage.setItem("aban_topbar_sticky", String(next));
    } catch {
      // ignore
    }
    document.documentElement.dataset.topbarSticky = String(next);
    window.dispatchEvent(new CustomEvent("aban-topbar-sticky-change", { detail: next }));
  };
  const fyDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!fyMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        fyDropdownRef.current &&
        !fyDropdownRef.current.contains(event.target as Node)
      ) {
        setFyMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFyMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [fyMenuOpen]);

  const selectedFiscalYear =
    fiscalYears.find((fy) => fy.id === selectedFiscalYearId) ?? fiscalYears[0];
  const selectedFiscalYearLabel = selectedFiscalYear
    ? selectedFiscalYear.title ||
      selectedFiscalYear.name ||
      `سال مالی ${selectedFiscalYear.id}`
    : "انتخاب سال مالی";

  return (
    <header
      className={`${
        isSticky ? "sticky top-0" : "relative"
      } z-30 flex h-16 items-center justify-between gap-3 border-b border-border/60 bg-card/85 px-4 shadow-[0_1px_3px_0_rgb(0,0,0,0.04)] backdrop-blur-md lg:px-6`}
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          className="rounded-xl p-2 text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground active:scale-95 lg:hidden"
          onClick={onOpenMobileSidebar}
          aria-label="باز کردن نوار کناری"
          aria-expanded={sidebarOpen}
          aria-controls="dashboard-sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <button
          type="button"
          className="hidden rounded-xl p-2 text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground active:scale-95 lg:inline-flex"
          onClick={onToggleDesktopSidebar}
          aria-label={desktopSidebarOpen ? "بستن نوار کناری" : "باز کردن نوار کناری"}
          aria-expanded={desktopSidebarOpen}
          aria-controls="dashboard-sidebar"
        >
          {desktopSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
          {pageTitle}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        {fiscalYears.length > 0 && (
          <div ref={fyDropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setFyMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={fyMenuOpen}
              aria-label="انتخاب سال مالی"
              className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-background/80 px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs transition-all hover:border-border hover:bg-secondary/70 active:scale-[0.98]"
            >
              <Calendar className="h-3.5 w-3.5 shrink-0 text-primary/80" />
              <span className="max-w-[110px] truncate sm:max-w-[160px]">
                {selectedFiscalYearLabel}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ${
                  fyMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {fyMenuOpen && (
              <div
                role="listbox"
                aria-label="فهرست سال‌های مالی"
                className="absolute end-0 top-full z-50 mt-2 min-w-[200px] rounded-xl border border-border bg-card p-1.5 text-card-foreground shadow-xl ring-1 ring-black/5"
              >
                <div className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                  سال مالی
                </div>
                <div className="max-h-60 space-y-0.5 overflow-y-auto">
                  {fiscalYears.map((fy) => {
                    const isSelected = fy.id === selectedFiscalYear?.id;
                    const label = fy.title || fy.name || `سال مالی ${fy.id}`;
                    return (
                      <button
                        key={fy.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onSelectFiscalYear(fy.id);
                          setFyMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-xs transition-colors ${
                          isSelected
                            ? "bg-primary/10 font-semibold text-primary"
                            : "text-foreground hover:bg-secondary/80"
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <Link
          href="/businesses"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-background/80 px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs transition-all hover:border-border hover:bg-secondary/70 active:scale-[0.98]"
          title="تغییر کسب‌وکار"
        >
          <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="hidden sm:inline">کسب‌وکارها</span>
        </Link>

        {isUserLoading ? (
          <div
            className="h-8 w-8 animate-pulse rounded-xl border border-border/50 bg-secondary/60 sm:w-24"
            aria-hidden="true"
          />
        ) : userDisplayName ? (
          <Link
            href="/user/profile/dashboard"
            className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-background/80 px-2.5 py-1.5 text-xs font-medium text-foreground shadow-2xs transition-all hover:border-border hover:bg-secondary/70 active:scale-[0.98] sm:px-3"
            title="پروفایل کاربری"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <User className="h-3 w-3" />
            </span>
            <span className="hidden max-w-[120px] truncate sm:inline">
              {userDisplayName}
            </span>
          </Link>
        ) : (
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary shadow-2xs transition-all hover:bg-primary/10 active:scale-[0.98]"
            title="ورود به حساب"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">ورود</span>
          </Link>
        )}

        <button
          type="button"
          onClick={toggleSticky}
          title={isSticky ? "آزادسازی هدر (غیرچسبان)" : "چسباندن هدر به بالا (Sticky)"}
          aria-label={isSticky ? "آزادسازی هدر" : "چسباندن هدر به بالا"}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium shadow-2xs transition-all active:scale-[0.98] ${
            isSticky
              ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15"
              : "border-border/70 bg-background/80 text-muted-foreground hover:border-border hover:bg-secondary/70 hover:text-foreground"
          }`}
        >
          {isSticky ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          title="بروزرسانی"
          aria-label="بروزرسانی"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-background/80 px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs transition-all hover:border-border hover:bg-secondary/70 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-muted-foreground ${isLoading ? "animate-spin text-primary" : ""}`}
          />
          <span className="hidden sm:inline">بروزرسانی</span>
        </button>
      </div>
    </header>
  );
}
