"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="installments"
      title="گزارش اقساط"
      description="وضعیت اقساط سررسیدشده، پرداخت‌شده و آتی"
      endpoint="/api/v1/businesses/{businessId}/reports/installments"
    />
  );
}
