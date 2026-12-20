"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="trial-balance"
      title="تراز آزمایشی"
      description="گزارش تراز آزمایشی ۲، ۴ و ۶ ستونی سرفصل حساب‌ها"
      endpoint="/api/v1/businesses/{businessId}/reports/trial-balance"
    />
  );
}
