"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="warehouse-documents-summary"
      title="خلاصه اسناد انبار"
      description="جمع‌بندی رسیدها، حواله‌ها و اسناد انبارداری"
      endpoint="/api/v1/warehouse-reports/businesses/{businessId}/documents-summary"
      method="POST"
    />
  );
}
