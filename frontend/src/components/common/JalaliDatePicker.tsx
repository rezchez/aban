"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { gregorianToJalali, jalaliToGregorian } from "@/lib/jalali";

const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

function isJalaliLeapYear(jy: number): boolean {
  const [gy, gm, gd] = jalaliToGregorian(jy, 12, 30);
  const [jy2, jm2, gd2] = gregorianToJalali(gy, gm, gd);
  return jy2 === jy && jm2 === 12 && gd2 === 30;
}

function getJalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

function getFirstWeekdayOfJalaliMonth(jy: number, jm: number): number {
  const [gy, gm, gd] = jalaliToGregorian(jy, jm, 1);
  // JS getDay(): 0=Sun, 1=Mon, ..., 6=Sat. Persian week starts on Sat (0).
  const jsDay = new Date(gy, gm - 1, gd).getDay();
  return (jsDay + 1) % 7;
}

function parseJalaliString(val: string): [number, number, number] | null {
  const m = val.trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!m) return null;
  const jy = Number(m[1]);
  const jm = Number(m[2]);
  const jd = Number(m[3]);
  if (jm < 1 || jm > 12 || jd < 1 || jd > 31) return null;
  return [jy, jm, jd];
}

function formatJalali(jy: number, jm: number, jd: number): string {
  return `${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`;
}

interface JalaliDatePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function JalaliDatePicker({
  value,
  onChange,
  placeholder = "مثال: 1405/01/01",
  className = "",
}: JalaliDatePickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);

  const todayJalali = useMemo(() => {
    const now = new Date();
    return gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);

  const parsedValue = useMemo(() => parseJalaliString(value), [value]);

  const [viewYear, setViewYear] = useState<number>(parsedValue?.[0] ?? todayJalali[0]);
  const [viewMonth, setViewMonth] = useState<number>(parsedValue?.[1] ?? todayJalali[1]);
  const [viewMode, setViewMode] = useState<"days" | "months" | "years">("days");

  useEffect(() => {
    if (parsedValue) {
      setViewYear(parsedValue[0]);
      setViewMonth(parsedValue[1]);
    }
  }, [parsedValue]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setPopoverPos(null);
      return;
    }

    const updatePosition = () => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const popWidth = popoverRef.current?.offsetWidth || 256;
      const popHeight = popoverRef.current?.offsetHeight || 300;
      const margin = 8;

      let left = rect.right - popWidth;
      if (left < margin) left = margin;
      if (left + popWidth > window.innerWidth - margin) {
        left = Math.max(margin, window.innerWidth - popWidth - margin);
      }

      const spaceBelow = window.innerHeight - rect.bottom - margin;
      const spaceAbove = rect.top - margin;
      let top =
        spaceBelow >= popHeight || spaceBelow >= spaceAbove
          ? rect.bottom + 6
          : rect.top - popHeight - 6;

      if (top + popHeight > window.innerHeight - margin) {
        top = Math.max(margin, window.innerHeight - popHeight - margin);
      }
      if (top < margin) {
        top = margin;
      }

      setPopoverPos({ top, left });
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
  }, [open, viewMode]);

  const daysInMonth = getJalaliMonthLength(viewYear, viewMonth);
  const startOffset = getFirstWeekdayOfJalaliMonth(viewYear, viewMonth);

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-14 text-xs text-slate-700 outline-none focus:border-blue-500"
        />
        <div className="absolute left-2 flex items-center gap-1">
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              title="پاک کردن"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
            title="انتخاب تاریخ"
          >
            <Calendar className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {open && (
        <div
          ref={popoverRef}
          style={
            popoverPos
              ? { top: `${popoverPos.top}px`, left: `${popoverPos.left}px` }
              : { visibility: "hidden", top: 0, left: 0 }
          }
          className="fixed z-50 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (viewMode === "years") setViewYear((y) => y - 12);
                else prevMonth();
              }}
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === "months" ? "days" : "months"))}
                className="rounded px-1.5 py-0.5 hover:bg-slate-100 hover:text-blue-600"
              >
                {JALALI_MONTHS[viewMonth - 1]}
              </button>
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === "years" ? "days" : "years"))}
                className="rounded px-1.5 py-0.5 hover:bg-slate-100 hover:text-blue-600"
              >
                {viewYear.toLocaleString("fa-IR", { useGrouping: false })}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                if (viewMode === "years") setViewYear((y) => y + 12);
                else nextMonth();
              }}
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          {viewMode === "months" ? (
            <div className="grid grid-cols-3 gap-1.5 py-1 text-xs">
              {JALALI_MONTHS.map((mName, idx) => {
                const mNum = idx + 1;
                const active = mNum === viewMonth;
                return (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => {
                      setViewMonth(mNum);
                      setViewMode("days");
                    }}
                    className={`rounded-lg py-2 text-center transition ${
                      active
                        ? "bg-blue-600 font-bold text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {mName}
                  </button>
                );
              })}
            </div>
          ) : viewMode === "years" ? (
            <div className="grid grid-cols-3 gap-1.5 py-1 text-xs">
              {Array.from({ length: 12 }, (_, idx) => viewYear - 5 + idx).map((y) => {
                const active = y === viewYear;
                return (
                  <button
                    key={y}
                    type="button"
                    onClick={() => {
                      setViewYear(y);
                      setViewMode("days");
                    }}
                    className={`rounded-lg py-2 text-center transition ${
                      active
                        ? "bg-blue-600 font-bold text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {y.toLocaleString("fa-IR", { useGrouping: false })}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-slate-400">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
                {Array.from({ length: startOffset }).map((_, idx) => (
                  <div key={`empty-${idx}`} />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const isSelected =
                    parsedValue?.[0] === viewYear &&
                    parsedValue?.[1] === viewMonth &&
                    parsedValue?.[2] === day;
                  const isToday =
                    todayJalali[0] === viewYear &&
                    todayJalali[1] === viewMonth &&
                    todayJalali[2] === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        onChange(formatJalali(viewYear, viewMonth, day));
                        setOpen(false);
                      }}
                      className={`rounded-lg py-1.5 text-xs transition ${
                        isSelected
                          ? "bg-blue-600 font-bold text-white"
                          : isToday
                            ? "border border-blue-300 bg-blue-50 font-semibold text-blue-700"
                            : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {day.toLocaleString("fa-IR")}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
                onChange(formatJalali(todayJalali[0], todayJalali[1], todayJalali[2]));
                setOpen(false);
              }}
              className="font-medium text-blue-600 hover:underline"
            >
              امروز
            </button>
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="text-slate-500 hover:text-slate-700"
            >
              پاک کردن
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
