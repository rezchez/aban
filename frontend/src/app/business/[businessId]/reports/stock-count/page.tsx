"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="stock-count"
      title="گزارش انبارگردانی"
      description="مقایسه موجودی سیستمی با شمارش فیزیکی و مغایرت‌ها"
      endpoint="/api/v1/businesses/{businessId}/warehouse-reports/stock-count"
    />
  );
}
