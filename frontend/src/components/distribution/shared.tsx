"use client";

import type { PersonRecord } from "@/types/person";
import type { OrderStatus } from "@/lib/api/distribution";

export const ORDER_STATUS: Record<string, string> = {
  draft: "پیش‌نویس",
  confirmed: "تأییدشده",
  picking: "در حال جمع‌آوری",
  loaded: "بارگیری‌شده",
  out_for_delivery: "در مسیر تحویل",
  delivered: "تحویل‌شده",
  cancelled: "لغوشده",
};

export const ORDER_STATUSES: OrderStatus[] = [
  "draft",
  "confirmed",
  "picking",
  "loaded",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

export const inp =
  "w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary";
export const btnP =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50";
export const btnB =
  "inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs hover:bg-secondary";

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

export function personLabel(p: PersonRecord): string {
  return p.alias_name || p.name || p.company_name || p.nikename || `#${p.id}`;
}

export function fmt(v?: string | null): string {
  return v ? v.slice(0, 16).replace("T", " ") : "—";
}

export function Banner({ text, type }: { text: string; type: "error" | "success" }) {
  return (
    <div
      className={`rounded-xl border px-3 py-2 text-xs ${
        type === "error"
          ? "border-rose-500/30 bg-rose-500/10 text-rose-700"
          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
      }`}
    >
      {text}
    </div>
  );
}
