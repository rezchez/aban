"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="production"
      title="گزارش تولید"
      description="آمار و بهای تمام‌شده سفارش‌های تولید"
      endpoint="/api/v1/businesses/{businessId}/warehouse-reports/production"
    />
  );
}
