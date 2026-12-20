"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="top-customers"
      title="مشتریان برتر"
      description="رتبه‌بندی مشتریان بر اساس حجم و مبلغ خرید"
      endpoint="/api/v1/businesses/{businessId}/reports/top-customers"
    />
  );
}
