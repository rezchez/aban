"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="daily-sales"
      title="فروش روزانه"
      description="گزارش آمار و مبالغ فروش به تفکیک روز"
      endpoint="/api/v1/businesses/{businessId}/reports/daily-sales"
    />
  );
}
