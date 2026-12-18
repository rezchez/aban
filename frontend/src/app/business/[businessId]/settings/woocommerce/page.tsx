"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useBusiness } from "@/components/business/BusinessContext";
import { buildBusinessPath } from "@/lib/business-route";

export default function WoocommerceSettingsRedirectPage() {
  const router = useRouter();
  const { businessId } = useBusiness();
  useEffect(() => {
    router.replace(buildBusinessPath(businessId, "woocommerce"));
  }, [businessId, router]);
  return null;
}
