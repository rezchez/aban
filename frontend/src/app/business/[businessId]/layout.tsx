"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { parseBusinessId } from "@/lib/business-route";
import { BusinessProvider } from "@/components/business/BusinessContext";

export default function BusinessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const router = useRouter();
  const businessId = parseBusinessId(params?.businessId);

  useEffect(() => {
    if (businessId == null) {
      router.replace("/businesses");
    }
  }, [businessId, router]);

  if (businessId == null) {
    return null;
  }

  return <BusinessProvider businessId={businessId}>{children}</BusinessProvider>;
}
