"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

export function parseBusinessId(raw: string | string[] | undefined): number | null {
  if (!raw || Array.isArray(raw)) return null;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export function isValidTabSegment(tab: string | string[] | undefined): boolean {
  if (!tab || Array.isArray(tab)) return false;
  return /^tab\d+$/.test(tab);
}

export function buildBusinessPath(businessId: number, routeTail = "dashboard"): string {
  const cleanTail = routeTail.replace(/^\/+/, "");
  return `/business/${businessId}/${cleanTail}`;
}

/**
 * Resolves businessId strictly from route params.
 * Never falls back to a hardcoded ID (e.g. 1) or localStorage; redirects to /businesses if missing.
 */
export function useRequiredBusinessId(): number | null {
  const params = useParams();
  const router = useRouter();
  const businessId = parseBusinessId(params?.businessId);

  useEffect(() => {
    if (businessId == null) {
      router.replace("/businesses");
    }
  }, [businessId, router]);

  return businessId;
}
