"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="daily-purchases"
      title="خرید روزانه"
      description="گزارش آمار و مبالغ خرید به تفکیک روز"
      endpoint="/api/v1/businesses/{businessId}/reports/daily-purchases"
    />
  );
}
