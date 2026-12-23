"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AbanLogo } from "@/components/ui/AbanLogo";
import {
  LayoutDashboard,
  Building2,
  ListChecks,
  PlusSquare,
  Headphones,
  Settings,
  Sliders,
  UserCog,
  Palette,
  Bell,
  PenTool,
  KeyRound,
  ShieldCheck,
  Key,
  MonitorSmartphone,
  ChevronDown,
  LogOut,
  Menu,
  X,
  RefreshCw,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import { clearAuthSession } from "@/lib/auth";
import { authApi } from "@/lib/api/auth";
import { useSidebarState } from "@/lib/use-sidebar-state";

interface ProfileShellProps {
  title: string;
  onRefresh?: () => void;
  isLoading?: boolean;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

interface NavChild {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}

interface NavItem {
  keyId: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  matchPrefixes: string[];
  children?: NavChild[];
}

const PROFILE_NAV: NavItem[] = [
  {
    keyId: "dashboard",
    label: "داشبورد",
    icon: LayoutDashboard,
    href: "/user/profile/dashboard",
    matchPrefixes: ["/user/profile/dashboard"],
  },
  {
    keyId: "businesses",
    label: "کسب‌وکارها",
    icon: Building2,
    href: "/businesses",
    matchPrefixes: ["/businesses", "/user/profile/businesses", "/user/profile/new-business"],
    children: [
      { label: "کسب‌وکارها", icon: ListChecks, href: "/businesses" },
      { label: "کسب‌وکار جدید", icon: PlusSquare, href: "/user/profile/new-business" },
    ],
  },
  {
    keyId: "support",
    label: "پشتیبانی",
    icon: Headphones,
    href: "/user/profile/support",
    matchPrefixes: ["/user/profile/support"],
  },
  {
    keyId: "settings",
    label: "تنظیمات",
    icon: Settings,
    href: "/user/profile/settings",
    matchPrefixes: [
      "/user/profile/settings",
      "/user/profile/account-settings",
      "/user/profile/appearance-settings",
      "/user/profile/notifications",
      "/user/profile/signature",
      "/user/profile/change-password",
      "/user/profile/verification",
      "/user/profile/api-keys",
      "/user/profile/sessions",
    ],
    children: [
      { label: "تنظیمات حساب", icon: UserCog, href: "/user/profile/account-settings" },
      { label: "تنظیمات سیستم", icon: Sliders, href: "/user/profile/system-settings" },
    ],
  },
];

export function ProfileShell({
  title,
  onRefresh,
  isLoading,
  headerActions,
  children,
}: ProfileShellProps) {
  const {
    sidebarOpen,
    setSidebarOpen,
    desktopSidebarOpen,
    toggleDesktopSidebar,
  } = useSidebarState();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    businesses: true,
    settings: false,
  });
  const logoutDialogRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  function toggleGroup(keyId: string) {
    setExpanded((prev) => ({ ...prev, [keyId]: !prev[keyId] }));
  }

  async function handleLogout() {
    logoutDialogRef.current?.close();
    await authApi.logout().catch(() => undefined);
    clearAuthSession();
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen bg-background">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        id="profile-sidebar"
        className={`fixed inset-y-0 right-0 z-50 flex w-56 flex-col border-l bg-card transition-[width,transform,opacity] duration-200 lg:static lg:shrink-0 lg:overflow-hidden lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        } ${
          desktopSidebarOpen
            ? "lg:w-56 lg:border-l lg:opacity-100 lg:visible"
            : "lg:w-0 lg:border-l-0 lg:opacity-0 lg:pointer-events-none lg:invisible"
        }`}
      >
        <div className="flex h-full w-56 shrink-0 flex-col">
        <div className="flex h-16 items-center justify-between border-b px-5">
          <div className="flex items-center gap-3">
            <AbanLogo className="h-11 w-11 shrink-0 p-1 shadow-xs ring-1 ring-border/40" />
            <div>
              <p className="text-sm font-bold">آبان</p>
              <p className="text-xs text-muted-foreground">پروفایل کاربری</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-muted lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {PROFILE_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.matchPrefixes.some((p) => pathname.startsWith(p));
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const isOpen = expanded[item.keyId] ?? active;

            if (!hasChildren) {
              return (
                <Link
                  key={item.keyId}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            }

            return (
              <div key={item.keyId} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(item.keyId)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="mr-4 space-y-0.5 border-r pr-2.5">
                    {item.children!.map((child) => {
                      const ChildIcon = child.icon;
                      const childActive = pathname === child.href;
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={() => setSidebarOpen(false)}
                          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                            childActive
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          }`}
                        >
                          <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>{child.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="border-t p-3">
          <button
            type="button"
            onClick={() => logoutDialogRef.current?.showModal()}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>خروج از حساب</span>
          </button>
        </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-card/90 px-3 backdrop-blur sm:h-16 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-muted lg:hidden"
              aria-label="باز کردن نوار کناری"
              aria-expanded={sidebarOpen}
              aria-controls="profile-sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              title={desktopSidebarOpen ? "بستن منو" : "باز کردن منو"}
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-border/60 bg-background/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:inline-flex"
              aria-label={desktopSidebarOpen ? "بستن نوار کناری" : "باز کردن نوار کناری"}
              aria-expanded={desktopSidebarOpen}
              aria-controls="profile-sidebar"
            >
              {desktopSidebarOpen ? (
                <PanelRightClose className="h-4 w-4" />
              ) : (
                <PanelRightOpen className="h-4 w-4" />
              )}
            </button>
            <h1 className="truncate text-base font-bold sm:text-lg">{title}</h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {headerActions}
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50 sm:min-h-0 sm:min-w-0 sm:px-3"
                aria-label="بروزرسانی"
              >
                <RefreshCw
                  className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${isLoading ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">بروزرسانی</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>

      <dialog
        ref={logoutDialogRef}
        aria-labelledby="logout-dialog-title"
        aria-describedby="logout-dialog-description"
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-lg border bg-background p-0 text-foreground shadow-lg backdrop:bg-black/60"
      >
        <div className="space-y-5 p-6 text-right">
          <div className="space-y-2">
            <h2 id="logout-dialog-title" className="text-lg font-semibold">
              خروج از حساب
            </h2>
            <p id="logout-dialog-description" className="text-sm text-muted-foreground">
              آیا مطمئن هستید که می‌خواهید از حساب خود خارج شوید؟
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => logoutDialogRef.current?.close()}
              className="rounded-md border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md bg-rose-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rose-700"
            >
              خروج از حساب
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
