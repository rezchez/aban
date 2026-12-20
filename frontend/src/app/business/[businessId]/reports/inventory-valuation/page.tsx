"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="inventory-valuation"
      title="ارزش‌گذاری موجودی"
      description="ارزش ریالی موجودی انبار بر اساس روش قیمت‌گذاری"
      endpoint="/api/v1/warehouse-reports/businesses/{businessId}/inventory-valuation"
      method="POST"
    />
  );
}
