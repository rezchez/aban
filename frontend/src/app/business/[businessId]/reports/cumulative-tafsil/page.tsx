"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="cumulative-tafsil"
      title="تفصیلی تجمعی"
      description="خلاصه گردش و مانده تجمعی حساب‌های تفصیلی"
      endpoint="/api/v1/businesses/{businessId}/reports/cumulative-tafsil"
    />
  );
}
