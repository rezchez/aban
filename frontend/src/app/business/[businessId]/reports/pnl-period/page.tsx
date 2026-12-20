"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="pnl-period"
      title="سود و زیان دوره‌ای"
      description="گزارش درآمدها، هزینه‌ها و سود و زیان در بازه زمانی انتخابی"
      endpoint="/api/v1/businesses/{businessId}/reports/pnl-period"
    />
  );
}
