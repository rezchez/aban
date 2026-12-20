"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="fx-revaluation"
      title="تسعیر ارز"
      description="گزارش تفاوت تسعیر دارایی‌ها و بدهی‌های ارزی"
      endpoint="/api/v1/businesses/{businessId}/reports/fx-revaluation"
    />
  );
}
