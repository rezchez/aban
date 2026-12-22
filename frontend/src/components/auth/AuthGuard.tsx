"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { hasClientSession } from "@/lib/auth";
import { ConcurrentLoginAlert } from "@/components/auth/ConcurrentLoginAlert";

const PUBLIC_PATHS = ["/login"];

function isPublicPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return PUBLIC_PATHS.some(
    (publicPath) =>
      pathname === publicPath || pathname.startsWith(`${publicPath}/`)
  );
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // Initial server-rendered request is already validated by proxy.ts, so
  // start authorized to avoid blocking SSR/hydration with a full-screen spinner.
  const [authorized, setAuthorized] = useState(true);

  useEffect(() => {
    if (isPublicPath(pathname)) {
      setAuthorized(true);
      return;
    }

    if (!hasClientSession()) {
      setAuthorized(false);
      router.replace("/login");
      return;
    }

    setAuthorized(true);
  }, [pathname, router]);

  if (!authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      {children}
      {!isPublicPath(pathname) && <ConcurrentLoginAlert />}
    </>
  );
}
