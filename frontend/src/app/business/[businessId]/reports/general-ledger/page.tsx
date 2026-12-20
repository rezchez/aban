"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";
import { apiRequest } from "@/lib/api/client";
import { useRequiredBusinessId } from "@/lib/business-route";

function collectIds(node: unknown, out: number[]) {
  if (Array.isArray(node)) {
    for (const item of node) collectIds(item, out);
    return;
  }
  if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>;
    const id = Number(obj.id ?? obj.account_id);
    if (Number.isFinite(id) && id > 0 && !out.includes(id)) {
      out.push(id);
    }
    for (const k of ["children", "items", "accounts", "data", "rows"]) {
      if (obj[k]) collectIds(obj[k], out);
    }
  }
}

export default function Page() {
  const businessId = useRequiredBusinessId();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<unknown>(
          `/api/v1/businesses/${businessId}/reports/accounts-review`,
          { method: "POST", body: JSON.stringify({}) }
        );
        const ids: number[] = [];
        collectIds(res, ids);
        if (active) setSelectedIds(ids);
      } catch {
        // leave empty
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [businessId]);

  if (!ready) {
    return (
      <DashboardShell>
        <div className="flex items-center justify-center py-20 text-xs text-slate-500 gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          در حال بارگذاری حساب‌های حسابداری...
        </div>
      </DashboardShell>
    );
  }

  return (
    <ReportPageTemplate
      reportKey="general-ledger"
      title="دفتر کل"
      description="گردش و مانده حساب‌های کل به ترتیب تاریخ"
      endpoint="/api/v1/businesses/{businessId}/reports/general-ledger"
      extraQueryParams={{ account_ids: selectedIds }}
    />
  );
}
