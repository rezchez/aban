"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="ar-aging"
      title="سنی مطالبات (AR Aging)"
      description="تحلیل سررسید مطالبات مشتریان بر اساس بازه زمانی"
      endpoint="/api/v1/businesses/{businessId}/reports/ar-aging"
    />
  );
}
