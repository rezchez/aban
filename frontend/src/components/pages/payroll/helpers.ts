export type TabKey = "runs" | "employees" | "items" | "departments";

export function formatNumber(val: unknown): string {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return "-";
  return new Intl.NumberFormat("fa-IR").format(num);
}

export function formatMoneyInput(val: string | number | null | undefined): string {
  if (val == null || val === "") return "";
  const digits = String(val).replace(/[^\d]/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("en-US").format(Number(digits));
}

export function parseMoneyInput(val: string): number | null {
  const digits = val.replace(/[^\d]/g, "");
  if (!digits) return null;
  return Number(digits);
}

export function formatJalaliDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return new Intl.DateTimeFormat("fa-IR").format(d);
}

export function toDateInputValue(val?: string | null): string {
  if (!val) return "";
  const m = String(val).match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: "تمام‌وقت",
  part_time: "پاره‌وقت",
  contract: "قراردادی",
};

export const RUN_STATUS_META: Record<string, { label: string; className: string }> = {
  draft: {
    label: "پیش‌نویس",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  finalized: {
    label: "نهایی شده",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  approved: {
    label: "تایید شده",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  cancelled: {
    label: "لغو شده",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
};
