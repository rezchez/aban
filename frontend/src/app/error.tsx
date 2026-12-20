"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="mb-2 text-base font-semibold text-foreground">
          خطایی در نمایش این صفحه رخ داد
        </h2>
        <p className="mb-5 text-xs leading-6 text-muted-foreground">
          لطفاً دوباره تلاش کنید. در صورت تکرار مشکل، صفحه را تازه‌سازی کنید.
        </p>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
        >
          <RotateCcw className="h-4 w-4" />
          تلاش مجدد
        </button>
      </div>
    </div>
  );
}
