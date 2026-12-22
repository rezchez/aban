"use client";

import { useCallback, useRef } from "react";

/**
 * Provides refs and an onScroll handler that keeps a sticky header <table>
 * horizontally aligned with a scrollable body <div> using GPU-accelerated
 * translate3d without React re-renders or scroll-event feedback loops.
 */
export function useSyncedTableScroll() {
  const headerTableRef = useRef<HTMLTableElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);

  const handleBodyScroll = useCallback(() => {
    const body = bodyScrollRef.current;
    const headerTable = headerTableRef.current;
    if (!body || !headerTable) return;
    headerTable.style.transform = `translate3d(${-body.scrollLeft}px, 0, 0)`;
  }, []);

  return { headerTableRef, bodyScrollRef, handleBodyScroll };
}
