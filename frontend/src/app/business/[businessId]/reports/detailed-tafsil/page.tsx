"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="detailed-tafsil"
      title="گزارش تفصیلی"
      description="ریز گردش حساب‌های تفصیلی و سطوح آن"
      endpoint="/api/v1/businesses/{businessId}/reports/detailed-tafsil"
    />
  );
}
