"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="inventory-turnover"
      title="گردش موجودی کالا"
      description="نرخ گردش و سرعت فروش کالاها در انبار"
      endpoint="/api/v1/warehouse-reports/businesses/{businessId}/inventory-turnover"
      method="POST"
    />
  );
}
