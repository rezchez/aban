"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="financial-package"
      title="پکیج گزارش‌های مالی"
      description="مجموعه کامل صورت‌های مالی و یادداشت‌های همراه"
      endpoint="/api/v1/businesses/{businessId}/reports/financial-package"
    />
  );
}
