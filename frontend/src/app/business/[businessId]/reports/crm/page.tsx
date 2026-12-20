"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="crm"
      title="گزارش‌های CRM"
      description="تحلیل سرنخ‌ها، فرصت‌های فروش و فعالیت‌های تیم"
      endpoint="/api/v1/crm/businesses/{businessId}/reports/won-reasons"
    />
  );
}
