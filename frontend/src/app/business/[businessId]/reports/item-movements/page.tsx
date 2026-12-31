
import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="item-movements"
      title="گردش کالاها"
      description="خلاصه ورودی‌ها، خروجی‌ها و انتقال‌های کالا"
      endpoint="/api/v1/products/businesses/{businessId}/reports/item-movements"
    />
  );
}
