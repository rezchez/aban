"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="materials-consumption"
      title="مصرف مواد اولیه"
      description="گزارش مقدار و ارزش مواد مصرف‌شده در تولید"
      endpoint="/api/v1/businesses/{businessId}/warehouse-reports/materials-consumption"
    />
  );
}
