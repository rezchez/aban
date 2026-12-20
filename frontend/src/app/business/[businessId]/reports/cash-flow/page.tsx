"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="cash-flow"
      title="جریان وجوه نقد"
      description="گزارش ورودی و خروجی نقدینگی کسب‌وکار"
      endpoint="/api/v1/businesses/{businessId}/reports/cash-flow"
    />
  );
}
