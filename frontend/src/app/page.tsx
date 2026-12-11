"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getAuthToken, getSelectedBusinessId } from "@/lib/auth";
import { buildBusinessPath } from "@/lib/business-route";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    const selectedBusinessId = getSelectedBusinessId();
    if (selectedBusinessId && Number.isInteger(selectedBusinessId) && selectedBusinessId > 0) {
      router.replace(buildBusinessPath(selectedBusinessId, "dashboard"));
      return;
    }

    router.replace("/businesses");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}
