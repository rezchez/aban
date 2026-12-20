"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="balance-sheet"
      title="ترازنامه"
      description="وضعیت دارایی‌ها، بدهی‌ها و سرمایه کسب‌وکار"
      endpoint="/api/v1/businesses/{businessId}/reports/balance-sheet"
    />
  );
}
