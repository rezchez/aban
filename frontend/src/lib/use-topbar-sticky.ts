"use client";

import { useEffect, useState } from "react";

export function useTopBarSticky(): boolean {
  const [topBarSticky, setTopBarSticky] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("aban_topbar_sticky");
      if (saved === "false") setTopBarSticky(false);
    } catch {
      // ignore
    }
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      if (typeof detail === "boolean") setTopBarSticky(detail);
    };
    window.addEventListener("aban-topbar-sticky-change", handler);
    return () => window.removeEventListener("aban-topbar-sticky-change", handler);
  }, []);

  return topBarSticky;
}
