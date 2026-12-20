"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="monthly-sales"
      title="فروش ماهانه"
      description="مقایسه و روند فروش به تفکیک ماه"
      endpoint="/api/v1/businesses/{businessId}/reports/monthly-sales"
    />
  );
}
