"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="top-suppliers"
      title="تأمین‌کنندگان برتر"
      description="رتبه‌بندی تأمین‌کنندگان بر اساس حجم و مبلغ خرید"
      endpoint="/api/v1/businesses/{businessId}/reports/top-suppliers"
    />
  );
}
