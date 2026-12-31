"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Folder,
  Layers,
  Search,
  X,
} from "lucide-react";
import type { AccountOption } from "@/components/pages/documents/helpers";

interface AccountTreePickerProps {
  accounts: AccountOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

function getLevelMeta(depth: number, hasChildren: boolean): {
  label: string;
  badgeClass: string;
} {
  if (depth === 0) {
    return { label: "گروه", badgeClass: "bg-purple-50 text-purple-700" };
  }
  if (depth === 1) {
    return { label: "کل", badgeClass: "bg-blue-50 text-blue-700" };
  }
  if (hasChildren) {
    return { label: "معین", badgeClass: "bg-emerald-50 text-emerald-700" };
  }
  return { label: "معین", badgeClass: "bg-emerald-50 text-emerald-700" };
}

export function AccountTreePicker({
  accounts,
  value,
  onChange,
  placeholder = "انتخاب حساب...",
  className = "",
}: AccountTreePickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const [popoverPos, setPopoverPos] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const accountById = useMemo(() => {
    const map = new Map<number, AccountOption>();
    for (const acc of accounts) map.set(acc.id, acc);
    return map;
  }, [accounts]);

  const childrenMap = useMemo(() => {
    const map = new Map<number | null, AccountOption[]>();
    for (const acc of accounts) {
      const pid = acc.parentId ?? null;
      const list = map.get(pid);
      if (list) list.push(acc);
      else map.set(pid, [acc]);
    }
    return map;
  }, [accounts]);

  const selectedAccount = useMemo(() => {
    if (!value) return undefined;
    return accountById.get(Number(value));
  }, [accountById, value]);

  // Expand root nodes by default when opening for the first time
  useEffect(() => {
    if (!open) return;
    setExpandedIds((prev) => {
      if (prev.size > 0) return prev;
      const next = new Set<number>();
      for (const acc of accounts) {
        if ((acc.depth ?? 0) === 0) next.add(acc.id);
      }
      return next;
    });
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
    return () => clearTimeout(timer);
  }, [open, accounts]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  // Position popover inside viewport using fixed coordinates
  useEffect(() => {
    if (!open) {
      setPopoverPos(null);
      return;
    }

    const updatePosition = () => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const margin = 8;
      const width = Math.min(
        Math.max(rect.width, 300),
        window.innerWidth - margin * 2
      );
      const popHeight = popoverRef.current?.offsetHeight || 360;

      let left = rect.right - width;
      if (left < margin) left = margin;
      if (left + width > window.innerWidth - margin) {
        left = Math.max(margin, window.innerWidth - width - margin);
      }

      const spaceBelow = window.innerHeight - rect.bottom - margin;
      const spaceAbove = rect.top - margin;
      let top =
        spaceBelow >= 260 || spaceBelow >= spaceAbove
          ? rect.bottom + 6
          : rect.top - Math.min(popHeight, spaceAbove) - 6;

      if (top < margin) top = margin;

      setPopoverPos({ top, left, width });
    };

    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, query, expandedIds]);

  const toggleExpand = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visibleAccounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return accounts.filter(
        (acc) =>
          acc.name.toLowerCase().includes(q) ||
          acc.code.toLowerCase().includes(q)
      );
    }

    const result: AccountOption[] = [];
    const roots = childrenMap.get(null) ?? [];
    const visit = (nodes: AccountOption[]) => {
      for (const node of nodes) {
        result.push(node);
        const kids = childrenMap.get(node.id);
        if (kids && kids.length > 0 && expandedIds.has(node.id)) {
          visit(kids);
        }
      }
    };
    visit(roots);
    return result.length > 0 ? result : accounts;
  }, [accounts, childrenMap, expandedIds, query]);

  const selectedLevelMeta = selectedAccount
    ? getLevelMeta(
        selectedAccount.depth ?? 2,
        Boolean(selectedAccount.hasChildren)
      )
    : null;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((o) => !o);
          }
        }}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-2.5 py-1.5 text-right transition outline-none ${
          open
            ? "border-amber-400 ring-2 ring-amber-200/70"
            : "border-slate-300 hover:border-slate-400"
        }`}
      >
        <div className="min-w-0 flex-1">
          {selectedAccount ? (
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedAccount.code && (
                  <span className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-700">
                    {selectedAccount.code}
                  </span>
                )}
                <span className="truncate text-xs font-semibold text-slate-800">
                  {selectedAccount.name}
                </span>
                {selectedLevelMeta && (
                  <span className="text-[10px] text-slate-400">
                    ({selectedLevelMeta.label})
                  </span>
                )}
              </div>
              {selectedAccount.path && (
                <div
                  dir="ltr"
                  className="truncate text-right font-mono text-[10px] text-slate-400"
                >
                  مسیر: {selectedAccount.path}
                </div>
              )}
            </div>
          ) : (
            <span className="block py-0.5 text-xs text-slate-400">
              {placeholder}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 text-slate-400">
          {selectedAccount && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-600"
              title="پاک کردن"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {open ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </div>
      </div>

      {open && (
        <div
          ref={popoverRef}
          style={
            popoverPos
              ? {
                  top: `${popoverPos.top}px`,
                  left: `${popoverPos.left}px`,
                  width: `${popoverPos.width}px`,
                }
              : { visibility: "hidden", top: 0, left: 0 }
          }
          className="fixed z-50 flex max-h-[380px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Search Header */}
          <div className="border-b border-slate-100 p-2.5">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجوی کد یا نام سرفصل..."
                className="w-full rounded-xl border border-amber-400 bg-white py-2 pr-9 pl-8 text-xs text-slate-800 outline-none ring-2 ring-amber-200/70 placeholder:text-slate-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute left-2.5 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Account Tree List */}
          <div className="flex-1 overflow-y-auto p-1.5">
            {visibleAccounts.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                سرفصلی با این جستجو پیدا نشد.
              </div>
            ) : (
              visibleAccounts.map((acc) => {
                const depth = acc.depth ?? 0;
                const kids = childrenMap.get(acc.id) ?? [];
                const hasKids = kids.length > 0 || Boolean(acc.hasChildren);
                const isExpanded = expandedIds.has(acc.id);
                const isSelected = String(acc.id) === value;
                const levelMeta = getLevelMeta(depth, hasKids);
                const indentPx = query.trim() ? 0 : Math.min(depth, 4) * 14;

                return (
                  <div
                    key={acc.id}
                    onClick={() => {
                      onChange(String(acc.id));
                      setOpen(false);
                    }}
                    style={{ paddingRight: `${8 + indentPx}px` }}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2 py-2 text-xs transition ${
                      isSelected
                        ? "bg-amber-50/90 text-slate-900"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      {!query.trim() && hasKids ? (
                        <button
                          type="button"
                          onClick={(e) => toggleExpand(acc.id, e)}
                          className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronUp className="h-3.5 w-3.5 rotate-180" />
                          )}
                        </button>
                      ) : (
                        <span className="w-4 shrink-0" />
                      )}

                      {hasKids ? (
                        <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      ) : (
                        <Layers className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}

                      {acc.code && (
                        <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-700">
                          {acc.code}
                        </span>
                      )}

                      <span className="truncate font-medium">{acc.name}</span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${levelMeta.badgeClass}`}
                      >
                        {levelMeta.label}
                      </span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 text-amber-600" />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px]">
            <span className="text-slate-400">
              {accounts.length.toLocaleString("fa-IR")} سرفصل بارگذاری شد
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="font-semibold text-amber-600 hover:text-amber-700"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
