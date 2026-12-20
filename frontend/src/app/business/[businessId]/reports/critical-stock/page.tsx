"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="critical-stock"
      title="کالاهای بحرانی و کسری موجودی"
      description="لیست کالاهایی که به نقطه سفارش یا حداقل موجودی رسیده‌اند"
      endpoint="/api/v1/warehouse-reports/businesses/{businessId}/critical-stock"
      method="POST"
    />
  );
}
