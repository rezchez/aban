"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";

export default function BusinessIndexPage() {
  const router = useRouter();
  const businessId = useRequiredBusinessId();

  useEffect(() => {
    if (businessId != null) {
      router.replace(buildBusinessPath(businessId, "dashboard"));
    }
  }, [businessId, router]);

  return null;
}
