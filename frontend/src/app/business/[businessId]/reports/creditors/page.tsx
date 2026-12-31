
import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="creditors"
      title="بستانکاران"
      description="لیست اشخاص و طرف‌حساب‌های بستانکار"
      endpoint="/api/v1/persons/businesses/{businessId}/reports/creditors"
    />
  );
}
