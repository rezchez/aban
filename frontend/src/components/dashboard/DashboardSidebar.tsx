"use client";

import { memo } from "react";
import Link from "next/link";
import { ChevronDown, Plus, Search, X } from "lucide-react";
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
  children: NavSimpleItem[];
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
  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onCloseMobileSidebar}
        />
      )}

      <aside
        id="dashboard-sidebar"
        className={`fixed inset-y-0 start-0 z-50 flex w-64 flex-col border-e border-border/60 bg-card transition-[width,transform,opacity] duration-200 lg:static lg:shrink-0 lg:overflow-hidden lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        } ${
          desktopSidebarOpen
            ? "lg:w-64 lg:border-e lg:opacity-100 lg:visible"
            : "lg:w-0 lg:border-e-0 lg:opacity-0 lg:pointer-events-none lg:invisible"
        }`}
      >
        <div className="flex h-full w-64 shrink-0 flex-col">
          <div className="flex h-16 items-center justify-between border-b border-border/60 px-4">
            <div className="flex items-center gap-2.5">
              <AbanLogo className="h-8 w-8 shrink-0" />
              <div>
                <p className="text-sm font-medium text-foreground">آبان</p>
                <p className="max-w-[144px] truncate text-xs text-muted-foreground">
                  {businessName}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="text-muted-foreground lg:hidden"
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
                  className="absolute end-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="پاک کردن جستجو"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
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
                  const Icon = entry.icon;
                  const isSearching = menuSearch.trim().length > 0;
                  const isExpanded = isSearching || Boolean(expandedGroups[entry.key]);
                  const hasActiveChild = entry.children.some((c) => isTailActive(c.tail));

                  return (
                    <div key={entry.key} className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => onToggleGroup(entry.key)}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          hasActiveChild
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{entry.label}</span>
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {isExpanded && (
                        <div className="ms-3 space-y-0.5 border-s border-border/60 ps-2.5">
                          {entry.children.map((child) => {
                            const ChildIcon = child.icon;
                            const href =
                              businessId != null
                                ? buildBusinessPath(businessId, child.tail)
                                : "/businesses";
                            const isActive = isTailActive(child.tail);
                            return (
                              <Link
                                key={child.key}
                                href={href}
                                onClick={onCloseMobileSidebar}
                                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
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
        </div>
      </aside>
    </>
  );
});
