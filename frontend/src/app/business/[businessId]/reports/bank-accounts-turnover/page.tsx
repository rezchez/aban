"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="bank-accounts-turnover"
      title="گردش حساب‌های بانکی"
      description="ریز واریزها، برداشت‌ها و مانده حساب‌های بانکی"
      endpoint="/api/v1/businesses/{businessId}/reports/bank-accounts-turnover"
    />
  );
}
