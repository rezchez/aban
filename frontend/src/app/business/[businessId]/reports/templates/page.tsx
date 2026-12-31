
import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="templates"
      title="استودیو قالب‌های گزارش"
      description="مدیریت و سفارشی‌سازی قالب‌های چاپ و PDF گزارش‌ها"
      endpoint="/api/v1/report-templates/business/{businessId}"
    />
  );
}
