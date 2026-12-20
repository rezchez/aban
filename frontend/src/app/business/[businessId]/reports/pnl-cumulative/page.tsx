"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="pnl-cumulative"
      title="سود و زیان تجمعی"
      description="گزارش تجمعی سود و زیان از ابتدای سال مالی"
      endpoint="/api/v1/businesses/{businessId}/reports/pnl-cumulative"
    />
  );
}
