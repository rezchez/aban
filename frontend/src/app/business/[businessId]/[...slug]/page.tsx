"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import Link from "next/link";
import {
  buildBusinessPath,
  isValidTabSegment,
  parseBusinessId,
} from "@/lib/business-route";

export default function BusinessCatchAllPage() {
  const params = useParams();
  const router = useRouter();
  const businessId = parseBusinessId(params?.businessId);
  const slugParts = Array.isArray(params?.slug)
    ? params.slug
    : params?.slug
      ? [params.slug]
      : [];

  const firstSegment = slugParts[0];
  const hasTabPrefix = isValidTabSegment(firstSegment);
  const routeTail = (hasTabPrefix ? slugParts.slice(1) : slugParts).join("/");

  useEffect(() => {
    if (businessId == null) {
      router.replace("/businesses");
      return;
    }
    if (hasTabPrefix) {
      router.replace(buildBusinessPath(businessId, routeTail || "dashboard"));
    }
  }, [businessId, hasTabPrefix, routeTail, router]);

  if (businessId == null || hasTabPrefix) {
    return null;
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-bold text-slate-900">
            مسیر کسب‌وکار #{businessId}
          </h1>
          <Link
            href={buildBusinessPath(businessId, "dashboard")}
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-200"
          >
            بازگشت به داشبورد
          </Link>
        </div>
        <p className="text-sm text-slate-600">
          مسیر <code className="rounded bg-slate-100 px-1.5 py-0.5">{routeTail || "dashboard"}</code> در حال مهاجرت است و به روتر کسب‌وکار متصل شده است.
        </p>
      </div>
    </div>
  );
}
