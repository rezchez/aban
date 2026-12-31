
import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="inventory-stock"
      title="موجودی انبار"
      description="گزارش لحظه‌ای موجودی کالاها در انبارها"
      endpoint="/api/v1/products/businesses/{businessId}/reports/inventory-stock"
    />
  );
}
