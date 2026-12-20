"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="pending-documents"
      title="اسناد در انتظار تأیید"
      description="لیست اسناد حسابداری پیش‌نویس و منتظر قطعی‌شدن"
      endpoint="/api/v1/warehouse-reports/businesses/{businessId}/pending-documents"
      method="POST"
    />
  );
}
