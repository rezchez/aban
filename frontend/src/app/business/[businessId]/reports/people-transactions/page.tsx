"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="people-transactions"
      title="تراکنش‌های اشخاص"
      description="ریز دریافت‌ها، پرداخت‌ها و گردش مالی اشخاص"
      endpoint="/api/v1/businesses/{businessId}/reports/people-transactions"
    />
  );
}
