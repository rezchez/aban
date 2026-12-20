"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="person-balances-by-currency"
      title="مانده اشخاص به تفکیک ارز"
      description="گزارش مانده حساب اشخاص بر اساس ارز"
      endpoint="/api/v1/businesses/{businessId}/reports/person-balances-by-currency"
    />
  );
}
