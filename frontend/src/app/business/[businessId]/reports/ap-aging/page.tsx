"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="ap-aging"
      title="سنی بدهی‌ها (AP Aging)"
      description="تحلیل سررسید بدهی‌های تأمین‌کنندگان بر اساس بازه زمانی"
      endpoint="/api/v1/businesses/{businessId}/reports/ap-aging"
    />
  );
}
