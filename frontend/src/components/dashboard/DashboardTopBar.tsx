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
  Moon,
  Pin,
  PinOff,
  RefreshCw,
  Sun,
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
  const [isDark, setIsDark] = useState(false);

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
      root.classList.toggle("dark", dark);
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
      } z-30 border-b border-border/60 bg-card`}
    >
      {/* Dedicated Mobile TopBar (< 640px) */}
      <div className="flex h-14 items-center justify-between gap-2 px-2.5 sm:h-16 sm:px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground lg:hidden"
            onClick={onOpenMobileSidebar}
            aria-label="باز کردن نوار کناری"
            aria-expanded={sidebarOpen}
            aria-controls="dashboard-sidebar"
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="hidden rounded-lg p-2 text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground lg:inline-flex"
            onClick={onToggleDesktopSidebar}
            aria-label={desktopSidebarOpen ? "بستن نوار کناری" : "باز کردن نوار کناری"}
            aria-expanded={desktopSidebarOpen}
            aria-controls="dashboard-sidebar"
          >
            {desktopSidebarOpen ? <X className="h-5 w-5" strokeWidth={1.5} /> : <Menu className="h-5 w-5" strokeWidth={1.5} />}
          </button>
          <h1 className="truncate text-[15px] font-semibold text-foreground sm:text-lg sm:font-medium">
            {pageTitle}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {fiscalYears.length > 0 && (
            <div ref={fyDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setFyMenuOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={fyMenuOpen}
                aria-label="انتخاب سال مالی"
                title={selectedFiscalYearLabel}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-secondary/70 px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary sm:h-auto sm:gap-2 sm:rounded-lg sm:border sm:border-border/60 sm:bg-background sm:px-3 sm:py-1.5 sm:text-xs sm:hover:border-border sm:hover:bg-secondary/70"
              >
                <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" strokeWidth={1.5} />
                <span className="max-w-[72px] truncate sm:hidden">
                  {selectedFiscalYearLabel.replace("سال مالی", "س.م")}
                </span>
                <span className="hidden max-w-[160px] truncate sm:inline">
                  {selectedFiscalYearLabel}
                </span>
                <ChevronDown
                  className={`hidden h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 sm:block ${
                    fyMenuOpen ? "rotate-180" : ""
                  }`}
                  strokeWidth={1.5}
                />
              </button>

              {fyMenuOpen && (
                <div
                  role="listbox"
                  aria-label="فهرست سال‌های مالی"
                  className="absolute end-0 top-full z-50 mt-2 min-w-[200px] rounded-xl border border-border bg-card p-1.5 text-card-foreground shadow-sm"
                >
                  <div className="px-2.5 py-1 text-xs font-medium text-muted-foreground">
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
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-xs transition-colors ${
                            isSelected
                              ? "bg-primary/10 font-medium text-primary"
                              : "text-foreground hover:bg-secondary/80"
                          }`}
                        >
                          <span className="truncate">{label}</span>
                          {isSelected && (
                            <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.5} />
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground sm:h-auto sm:w-auto sm:gap-1.5 sm:rounded-lg sm:border sm:border-border/60 sm:bg-background sm:px-3 sm:py-1.5 sm:text-xs sm:font-medium sm:text-foreground sm:hover:border-border sm:hover:bg-secondary/70"
            title="تغییر کسب‌وکار"
            aria-label="تغییر کسب‌وکار"
          >
            <Building2 className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <span className="hidden sm:inline">کسب‌وکارها</span>
          </Link>

          {isUserLoading ? (
            <div
              className="h-9 w-9 rounded-full bg-secondary/60 sm:h-8 sm:w-24 sm:rounded-lg sm:border sm:border-border/50"
              aria-hidden="true"
            />
          ) : userDisplayName ? (
            <Link
              href="/user/profile/dashboard"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground sm:h-auto sm:w-auto sm:gap-2 sm:rounded-lg sm:border sm:border-border/60 sm:bg-background sm:px-3 sm:py-1.5 sm:text-xs sm:font-medium sm:text-foreground sm:hover:border-border sm:hover:bg-secondary/70"
              title="پروفایل کاربری"
            >
              <User className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <span className="hidden max-w-[120px] truncate sm:inline">
                {userDisplayName}
              </span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary/15 sm:h-auto sm:w-auto sm:gap-1.5 sm:rounded-lg sm:border sm:border-primary/30 sm:px-3 sm:py-1.5 sm:text-xs sm:font-medium"
              title="ورود به حساب"
            >
              <LogIn className="h-4 w-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">ورود</span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? "تغییر به حالت روز" : "تغییر به حالت شب"}
            aria-label={isDark ? "تغییر به حالت روز" : "تغییر به حالت شب"}
            className="hidden items-center gap-1.5 rounded-lg border border-border/60 bg-background px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-border hover:bg-secondary/70 hover:text-foreground sm:inline-flex"
          >
            {isDark ? <Sun className="h-4 w-4" strokeWidth={1.5} /> : <Moon className="h-4 w-4" strokeWidth={1.5} />}
          </button>

          <button
            type="button"
            onClick={toggleSticky}
            title={isSticky ? "آزادسازی هدر (غیرچسبان)" : "چسباندن هدر به بالا (Sticky)"}
            aria-label={isSticky ? "آزادسازی هدر" : "چسباندن هدر به بالا"}
            className={`hidden items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors sm:inline-flex ${
              isSticky
                ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15"
                : "border-border/60 bg-background text-muted-foreground hover:border-border hover:bg-secondary/70 hover:text-foreground"
            }`}
          >
            {isSticky ? <Pin className="h-4 w-4" strokeWidth={1.5} /> : <PinOff className="h-4 w-4" strokeWidth={1.5} />}
          </button>
        </div>
      </div>

    </header>
  );
}
