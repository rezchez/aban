"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global layout error:", error);
  }, [error]);

  return (
    <html lang="fa" dir="rtl">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h2 className="mb-2 text-base font-semibold">
            خطای غیرمنتظره در بارگذاری برنامه
          </h2>
          <p className="mb-5 text-xs leading-6 text-slate-600">
            لطفاً دوباره تلاش کنید. در صورت ادامه مشکل، صفحه را تازه‌سازی کنید.
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            تلاش مجدد
          </button>
        </div>
      </body>
    </html>
  );
}
