"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="debtors"
      title="بدهکاران"
      description="لیست اشخاص و طرف‌حساب‌های بدهکار"
      endpoint="/api/v1/businesses/{businessId}/reports/debtors"
    />
  );
}
