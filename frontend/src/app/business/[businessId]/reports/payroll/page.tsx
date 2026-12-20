"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="payroll"
      title="گزارش‌های حقوق و دستمزد"
      description="خلاصه فیش‌ها، پرداختی‌ها و کسورات پرسنل"
      endpoint="/api/v1/payroll/business/{businessId}/reports/period-overview"
    />
  );
}
