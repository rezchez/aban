"use client";

import { useEffect } from "react";

let lockCount = 0;
let previousOverflow = "";
let previousHtmlOverflow = "";

/**
 * قفل اسکرول صفحه زیرین هنگام باز بودن مودال/دیالوگ (با پشتیبانی از مودال‌های تودرتو).
 */
export function useBodyScrollLock(isOpen: boolean) {
  useEffect(() => {
    if (!isOpen) return;

    if (lockCount === 0) {
      previousOverflow = document.body.style.overflow;
      previousHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    }
    lockCount += 1;

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = previousOverflow;
        document.documentElement.style.overflow = previousHtmlOverflow;
      }
    };
  }, [isOpen]);
}
