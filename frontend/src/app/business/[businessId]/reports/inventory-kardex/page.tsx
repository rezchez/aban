"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="inventory-kardex"
      title="کاردکس کالا"
      description="گردش ورودی و خروجی و مانده تعدادی و ریالی کالا"
      endpoint="/api/v1/businesses/{businessId}/warehouse-reports/inventory-kardex"
    />
  );
}
