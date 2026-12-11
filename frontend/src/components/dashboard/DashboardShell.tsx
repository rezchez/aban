"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useSidebarState } from "@/lib/use-sidebar-state";
import { useOptionalBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath, parseBusinessId } from "@/lib/business-route";
import { authApi, type LoginResponse } from "@/lib/api/auth";
import { getAuthToken } from "@/lib/auth";
import {
  LayoutDashboard,
  FileText,
  Package,
  Users,
  Landmark,
  BarChart3,
  FolderTree,
  SlidersHorizontal,
  ListChecks,
  QrCode,
  Menu,
  X,
  Calendar,
  RefreshCw,
  Building2,
  LogIn,
  User,
} from "lucide-react";
import type { FiscalYear } from "@/types/dashboard";

interface DashboardShellProps {
  pageTitle?: string;
  businessName?: string;
  fiscalYears?: FiscalYear[];
  selectedFiscalYearId?: number | null;
  onSelectFiscalYear?: (id: number) => void;
  onRefresh?: () => void;
  isLoading?: boolean;
  children: React.ReactNode;
}

interface BusinessNavItem {
  label: string;
  icon: typeof LayoutDashboard;
  tail: string;
  section?: string;
  legacyHref?: string;
}

const BUSINESS_NAV_ITEMS: BusinessNavItem[] = [
  { label: "داشبورد مدیریت", icon: LayoutDashboard, tail: "dashboard" },
  { label: "اشخاص و طرف‌حساب‌ها", icon: Users, tail: "persons", section: "people" },
  { label: "کالاها و خدمات", icon: Package, tail: "products", section: "products" },
  { label: "گروه‌بندی کالاها", icon: FolderTree, tail: "categories", section: "categories" },
  { label: "ویژگی‌های کالا", icon: SlidersHorizontal, tail: "product-attributes", section: "product_attributes" },
  { label: "قالب مشخصات تأمین", icon: ListChecks, tail: "catalog-spec-fields", section: "products" },
  { label: "برچسب بارکد", icon: QrCode, tail: "barcode-labels", section: "barcode_labels" },
  { label: "فروش و فاکتورها", icon: FileText, tail: "invoice", section: "invoices", legacyHref: "/sales" },
  { label: "بانک و چک", icon: Landmark, tail: "accounts", section: "bank_accounts", legacyHref: "/banking" },
  { label: "گزارش‌ها", icon: BarChart3, tail: "reports", section: "reports", legacyHref: "/reports" },
];

export function DashboardShell({
  pageTitle = "داشبورد کسب‌وکار",
  businessName: propBusinessName,
  fiscalYears: propFiscalYears,
  selectedFiscalYearId: propSelectedFyId,
  onSelectFiscalYear: propOnSelectFy,
  onRefresh: propOnRefresh,
  isLoading = false,
  children,
}: DashboardShellProps) {
  const {
    sidebarOpen,
    setSidebarOpen,
    desktopSidebarOpen,
    toggleDesktopSidebar,
  } = useSidebarState();
  const pathname = usePathname();
  const params = useParams();
  const businessCtx = useOptionalBusiness();
  const [currentUser, setCurrentUser] = useState<LoginResponse["user"] | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setCurrentUser(null);
      return;
    }
    let cancelled = false;
    authApi
      .getMe()
      .then((user) => {
        if (!cancelled && user) {
          setCurrentUser(user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentUser(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const userDisplayName = currentUser
    ? [currentUser.first_name, currentUser.last_name]
        .filter(Boolean)
        .join(" ")
        .trim() ||
      currentUser.mobile ||
      currentUser.email ||
      "حساب کاربری"
    : null;

  const businessId =
    businessCtx?.businessId ?? parseBusinessId(params?.businessId);
  const businessName =
    propBusinessName ?? businessCtx?.businessName ?? "کسب‌وکار";
  const fiscalYears = propFiscalYears ?? businessCtx?.fiscalYears ?? [];
  const selectedFiscalYearId =
    propSelectedFyId !== undefined
      ? propSelectedFyId
      : businessCtx?.selectedFiscalYearId ?? null;
  const onSelectFiscalYear =
    propOnSelectFy ?? businessCtx?.setSelectedFiscalYearId ?? (() => {});
  const onRefresh =
    propOnRefresh ??
    (() => {
      if (businessCtx) void businessCtx.reload();
    });

  const visibleItems = BUSINESS_NAV_ITEMS.filter((item) => {
    if (!item.section || !businessCtx) return true;
    return businessCtx.canReadSection(item.section);
  });

  return (
    <div className="flex min-h-screen bg-background">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        id="dashboard-sidebar"
        className={`fixed inset-y-0 right-0 z-50 flex w-64 flex-col border-l bg-card transition-[width,transform,opacity] duration-200 lg:static lg:shrink-0 lg:overflow-hidden lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        } ${
          desktopSidebarOpen
            ? "lg:w-64 lg:border-l lg:opacity-100 lg:visible"
            : "lg:w-0 lg:border-l-0 lg:opacity-0 lg:pointer-events-none lg:invisible"
        }`}
      >
        <div className="flex h-full w-64 shrink-0 flex-col">
          <div className="flex h-16 items-center justify-between border-b px-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold">
                آ
              </div>
              <div>
                <p className="text-sm font-bold">آبان</p>
                <p className="text-xs text-muted-foreground truncate max-w-[140px]">
                  {businessName}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="lg:hidden text-muted-foreground"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const href = item.legacyHref
                ? item.legacyHref
                : businessId != null
                  ? buildBusinessPath(businessId, item.tail)
                  : "/businesses";
              const isActive =
                item.tail === "dashboard"
                  ? pathname === href
                  : pathname.startsWith(href);
              return (
                <Link
                  key={item.tail}
                  href={href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-card/80 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-muted-foreground hover:bg-secondary lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="باز کردن نوار کناری"
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              className="hidden rounded-lg p-2 text-muted-foreground hover:bg-secondary lg:inline-flex"
              onClick={toggleDesktopSidebar}
              aria-label={desktopSidebarOpen ? "بستن نوار کناری" : "باز کردن نوار کناری"}
              aria-expanded={desktopSidebarOpen}
              aria-controls="dashboard-sidebar"
            >
              {desktopSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <h1 className="text-lg font-bold">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-3">
            {fiscalYears.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-xs">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                <select
                  value={selectedFiscalYearId ?? ""}
                  onChange={(e) => onSelectFiscalYear(Number(e.target.value))}
                  className="bg-transparent font-medium outline-none"
                >
                  {fiscalYears.map((fy) => (
                    <option key={fy.id} value={fy.id}>
                      {fy.title || fy.name || `سال مالی ${fy.id}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Link
              href="/businesses"
              className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary"
              title="تغییر کسب‌وکار"
            >
              <Building2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">کسب‌وکارها</span>
            </Link>

            {userDisplayName ? (
              <Link
                href="/user/profile/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary"
                title="پروفایل کاربری"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{userDisplayName}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary"
                title="ورود به حساب"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ورود</span>
              </Link>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">بروزرسانی</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
