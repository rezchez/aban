
import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="cash-petty-turnover"
      title="گردش صندوق و تنخواه"
      description="گزارش تراکنش‌های صندوق‌ها و تنخواه‌گردان‌ها"
      endpoint="/api/v1/cash-registers/businesses/{businessId}/reports/cash-petty-turnover"
    />
  );
}
