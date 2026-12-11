"use client";

import { useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  buildBusinessPath,
  isValidTabSegment,
  parseBusinessId,
} from "@/lib/business-route";

export default function BusinessTabDeepLinkPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const businessId = parseBusinessId(params?.businessId);
    if (businessId == null) {
      router.replace("/businesses");
      return;
    }

    const tab = params?.tab;
    const slug = params?.slug;
    if (!isValidTabSegment(tab)) {
      router.replace(buildBusinessPath(businessId, "dashboard"));
      return;
    }

    const tail = Array.isArray(slug) ? slug.join("/") : slug || "dashboard";
    const qs = searchParams.toString();
    const target = buildBusinessPath(businessId, tail) + (qs ? `?${qs}` : "");
    router.replace(target);
  }, [params, router, searchParams]);

  return null;
}
