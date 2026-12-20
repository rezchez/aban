"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="distribution"
      title="گزارش‌های پخش مویرگی"
      description="عملکرد ویزیتورها، مسیرها و تحویل سفارش‌ها"
      endpoint="/api/v1/distribution/business/{businessId}/reports/dashboard"
    />
  );
}
