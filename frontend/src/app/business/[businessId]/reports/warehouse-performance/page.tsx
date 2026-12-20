"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="warehouse-performance"
      title="عملکرد انبارها"
      description="شاخص‌های عملکرد و بهره‌وری انبارهای کسب‌وکار"
      endpoint="/api/v1/businesses/{businessId}/warehouse-reports/warehouse-performance"
    />
  );
}
