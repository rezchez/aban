"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "aban_desktop_sidebar_open";

/**
 * Manages mobile drawer and persistent desktop sidebar open/close state.
 */
export function useSidebarState() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "false") {
        setDesktopSidebarOpen(false);
      }
    } catch {
      // Ignore storage access errors (e.g. private browsing restrictions).
    }
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const toggleDesktopSidebar = useCallback(() => {
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage access errors.
      }
      return next;
    });
  }, []);

  return {
    sidebarOpen,
    setSidebarOpen,
    desktopSidebarOpen,
    toggleDesktopSidebar,
  };
}
