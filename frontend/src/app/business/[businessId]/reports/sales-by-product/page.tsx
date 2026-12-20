"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="sales-by-product"
      title="فروش به تفکیک کالا"
      description="آمار تعداد و مبلغ فروش برای هر کالا و خدمت"
      endpoint="/api/v1/businesses/{businessId}/reports/sales-by-product"
    />
  );
}
