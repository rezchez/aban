"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="account-review"
      title="مرور حساب‌ها"
      description="بررسی گردش و مانده حساب‌های کل، معین و تفصیلی"
      endpoint="/api/v1/businesses/{businessId}/reports/account-review"
    />
  );
}
