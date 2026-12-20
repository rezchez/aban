"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="telephony"
      title="گزارش‌های تلفن ابری"
      description="آمار تماس‌های ورودی، خروجی و عملکرد اپراتورها"
      endpoint="/api/v1/telephony/business/{businessId}/reports/summary"
    />
  );
}
