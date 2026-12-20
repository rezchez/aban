"use client";

import { ReportPageTemplate } from "@/components/reports/ReportPageTemplate";

export default function Page() {
  return (
    <ReportPageTemplate
      reportKey="adjustment-documents"
      title="اسناد تعدیلی"
      description="لیست اسناد اصلاحی و تعدیلی ثبت‌شده"
      endpoint="/api/v1/businesses/{businessId}/reports/adjustment-documents"
    />
  );
}
