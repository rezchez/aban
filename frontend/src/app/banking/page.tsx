"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSelectedBusinessId } from "@/lib/auth";
import { buildBusinessPath } from "@/lib/business-route";

export default function LegacyBankingRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    const id = getSelectedBusinessId();
    router.replace(id ? buildBusinessPath(id, "receipts-payments") : "/businesses");
  }, [router]);
  return null;
}
