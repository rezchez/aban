"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="inter-warehouse-transfers"
      title="انتقالات بین انبارها"
      description="لیست حواله‌های انتقال کالا بین انبارهای مختلف"
      endpoint="/api/v1/warehouse-reports/businesses/{businessId}/inter-warehouse-transfers"
      method="POST"
    />
  );
}
