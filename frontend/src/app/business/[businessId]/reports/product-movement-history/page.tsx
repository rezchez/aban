"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="product-movement-history"
      title="تاریخچه حرکت کالا"
      description="رهگیری کامل جابه‌جایی‌های یک کالا بین انبارها"
      endpoint="/api/v1/warehouse-reports/businesses/{businessId}/product-movement-history"
      method="POST"
    />
  );
}
