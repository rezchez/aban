"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="slow-moving-items"
      title="کالاهای کم‌گردش و راکد"
      description="شناسایی کالاهای بدون فروش یا کم‌فروش در دوره"
      endpoint="/api/v1/businesses/{businessId}/warehouse-reports/slow-moving-items"
    />
  );
}
