# دفتر تطبیق مسیرهای بخش کسب‌وکار (گام ۱ مهاجرت به Next.js)

این سند بر اساس `hesabixUI/hesabix_ui/lib/pages/business/business_shell.dart` (۶۶ ورودی منو)، `hesabixUI/hesabix_ui/lib/main.dart` (۱۹۱ route-tail کسب‌وکار) و `hesabixAPI/app/main.py` تولید شده است.

## ۱. قرارداد مسیریابی در Next.js
- الگوی اصلی: `/business/[businessId]/{route-tail}`
- پشتیبانی از Deep Link تب‌های Flutter: `/business/[businessId]/[tab]/...` با اعتبارسنجی `^tab\d+$` (تبدیل در یک نقطه در `frontend/src/lib/business-route.ts`).
- در صورت نبود `businessId` معتبر در مسیر، ریدایرکت به `/businesses` انجام می‌شود (بدون هرگونه fallback به `1`).
- احراز هویت: `Authorization: ApiKey <token>` و برای عملیات وابسته به سال مالی `X-Fiscal-Year-ID`.

## ۲. فهرست کامل ۱۹۱ route-tail در Flutter و تطبیق با Backend و Next.js

| # | Flutter route-tail | Widget مقصد در Flutter | Router در FastAPI (`adapters/api/v1/`) | مجوز / پلاگین | وضعیت در Next.js |
|---|---|---|---|---|---|
| 1 | `dashboard` | `BusinessDashboardPage` (`main.dart:2439`) | `business_dashboard.py (/api/v1/business/{businessId}/dashboard)` | `عمومی (همه اعضای کسب‌وکار)` | موجود (نیاز به انتقال به /business/[businessId]/dashboard و حذف demo/fallback) |
| 2 | `users-permissions` | `UsersPermissionsPage` (`main.dart:2453`) | `business_users.py (/api/v1/business/...)` | `settings / owner` | ناموجود (در برنامه مهاجرت) |
| 3 | `opening-balance` | `OpeningBalancePage` (`main.dart:2469`) | `opening_balance.py (/api/v1/...)` | `opening_balance` | ناموجود (در برنامه مهاجرت) |
| 4 | `year-end-closing` | `YearEndClosingPage` (`main.dart:2484`) | `fiscal_years.py (/api/v1/business/...)` | `fiscal_years` | ناموجود (در برنامه مهاجرت) |
| 5 | `currency-revaluation` | `AppBar` (`main.dart:2499`) | `business_currency_rates.py / period_end_fx_revaluation.py / business_fx_auto_sync.py` | `currency_revaluation / settings` | ناموجود (در برنامه مهاجرت) |
| 6 | `chart-of-accounts` | `AccountsPage` (`main.dart:2536`) | `accounts.py (/api/v1/accounts/...)` | `chart_of_accounts` | ناموجود (در برنامه مهاجرت) |
| 7 | `accounts` | `BankAccountsPage` (`main.dart:2549`) | `bank_accounts.py (/api/v1/bank-accounts/...)` | `bank_accounts` | ناقص (/banking موجود؛ تفکیک بانک/صندوق/تنخواه) |
| 8 | `petty-cash` | `PettyCashPage` (`main.dart:2564`) | `petty_cash.py (/api/v1/petty-cash/...)` | `petty_cash` | ناموجود (در برنامه مهاجرت) |
| 9 | `cash-box` | `CashRegistersPage` (`main.dart:2579`) | `cash_registers.py (/api/v1/cash-registers/...)` | `cash` | ناموجود (در برنامه مهاجرت) |
| 10 | `wallet` | `WalletPage` (`main.dart:2594`) | `wallet.py (/api/v1/businesses/{businessId}/wallet/...)` | `wallet` | ناموجود (در برنامه مهاجرت) |
| 11 | `loan-facilities` | `LoanFacilitiesPage` (`main.dart:2609`) | `received_loan_facilities.py (/api/v1/loan-facilities/...)` | `loan_facilities` | ناموجود (در برنامه مهاجرت) |
| 12 | `ai/chat` | `AIChatPage` (`main.dart:2625`) | `ai/chat.py (/api/v1/ai/chat/...)` | `ai` | ناموجود (در برنامه مهاجرت) |
| 13 | `ai/chat/:sessionId` | `AIChatPage` (`main.dart:2641`) | `ai/chat.py (/api/v1/ai/chat/...)` | `ai` | ناموجود (در برنامه مهاجرت) |
| 14 | `ai/subscription` | `AISubscriptionPage` (`main.dart:2661`) | `ai/subscription.py (/api/v1/ai/subscription/...)` | `ai` | ناموجود (در برنامه مهاجرت) |
| 15 | `ai/usage` | `AIUsagePage` (`main.dart:2676`) | `ai/usage.py (/api/v1/ai/usage/...)` | `ai` | ناموجود (در برنامه مهاجرت) |
| 16 | `zohal/inquiries` | `ZohalInquiriesPage` (`main.dart:2691`) | `zohal.py (/api/v1/businesses/{businessId}/zohal/...)` | `settings (read/join)` | ناموجود (در برنامه مهاجرت) |
| 17 | `workflows/new` | `WorkflowVisualEditorPage` (`main.dart:2706`) | `workflows.py (/api/v1/...)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 18 | `workflows/:workflow_id/edit` | `WorkflowVisualEditorPage` (`main.dart:2725`) | `workflows.py (/api/v1/...)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 19 | `warranty` | `WarrantyManagementPage` (`main.dart:2744`) | `warranty.py (/api/v1/warranty/...)` | `warranty + plugin` | ناموجود (در برنامه مهاجرت) |
| 20 | `warranty/settings` | `WarrantySettingsPage` (`main.dart:2760`) | `warranty.py (/api/v1/warranty/...)` | `warranty + plugin` | ناموجود (در برنامه مهاجرت) |
| 21 | `repair-shop` | `RepairOrdersListPage` (`main.dart:2776`) | `repair_shop.py (/api/v1/repair-shop/...)` | `repair_shop + plugin` | ناموجود (در برنامه مهاجرت) |
| 22 | `repair-shop/new` | `RepairOrderFormPage` (`main.dart:2791`) | `repair_shop.py (/api/v1/repair-shop/...)` | `repair_shop + plugin` | ناموجود (در برنامه مهاجرت) |
| 23 | `repair-shop/:order_id` | `RepairOrderDetailPage` (`main.dart:2806`) | `repair_shop.py (/api/v1/repair-shop/...)` | `repair_shop + plugin` | ناموجود (در برنامه مهاجرت) |
| 24 | `repair-shop-technicians` | `RepairTechniciansPage` (`main.dart:2825`) | `repair_shop.py (/api/v1/repair-shop/...)` | `repair_shop + plugin` | ناموجود (در برنامه مهاجرت) |
| 25 | `repair-shop-settings` | `RepairSettingsPage` (`main.dart:2840`) | `repair_shop.py (/api/v1/repair-shop/...)` | `repair_shop + plugin` | ناموجود (در برنامه مهاجرت) |
| 26 | `customer-club` | `CustomerClubMainPage` (`main.dart:2855`) | `customer_club.py (/api/v1/customer-club/...)` | `customer_club + plugin` | ناموجود (در برنامه مهاجرت) |
| 27 | `payroll` | `PayrollPluginGate` (`main.dart:2871`) | `payroll.py (/api/v1/payroll/...)` | `payroll + plugin` | ناموجود (در برنامه مهاجرت) |
| 28 | `telephony` | `TelephonyPluginGate` (`main.dart:2890`) | `telephony.py (/api/v1/telephony/...)` | `telephony + plugin` | ناموجود (در برنامه مهاجرت) |
| 29 | `telephony/calls` | `TelephonyPluginGate` (`main.dart:2908`) | `telephony.py (/api/v1/telephony/...)` | `telephony + plugin` | ناموجود (در برنامه مهاجرت) |
| 30 | `telephony/live` | `TelephonyPluginGate` (`main.dart:2926`) | `telephony.py (/api/v1/telephony/...)` | `telephony + plugin` | ناموجود (در برنامه مهاجرت) |
| 31 | `telephony/reports` | `TelephonyPluginGate` (`main.dart:2944`) | `telephony.py (/api/v1/telephony/...)` | `telephony + plugin` | ناموجود (در برنامه مهاجرت) |
| 32 | `telephony/softphone` | `TelephonyPluginGate` (`main.dart:2962`) | `telephony.py (/api/v1/telephony/...)` | `telephony + plugin` | ناموجود (در برنامه مهاجرت) |
| 33 | `settings/telephony` | `TelephonyPluginGate` (`main.dart:2980`) | `telephony.py (/api/v1/telephony/...)` | `telephony + plugin` | ناموجود (در برنامه مهاجرت) |
| 34 | `payroll/reports` | `PayrollPluginGate` (`main.dart:2998`) | `payroll.py (/api/v1/payroll/...)` | `payroll + plugin` | ناموجود (در برنامه مهاجرت) |
| 35 | `payroll/new` | `PayrollPluginGate` (`main.dart:3017`) | `payroll.py (/api/v1/payroll/...)` | `payroll + plugin` | ناموجود (در برنامه مهاجرت) |
| 36 | `payroll/:run_id` | `PayrollPluginGate` (`main.dart:3036`) | `payroll.py (/api/v1/payroll/...)` | `payroll + plugin` | ناموجود (در برنامه مهاجرت) |
| 37 | `distribution` | `DistributionPluginGate` (`main.dart:3059`) | `distribution.py (/api/v1/distribution/...)` | `distribution + plugin` | ناموجود (در برنامه مهاجرت) |
| 38 | `basalam` | `BasalamIntegrationPage` (`main.dart:3078`) | `basalam_integration.py (/api/v1/basalam/...)` | `basalam + plugin` | ناموجود (در برنامه مهاجرت) |
| 39 | `woocommerce` | `WoocommerceIntegrationPage` (`main.dart:3093`) | `woocommerce_integration.py (/api/v1/woocommerce/...)` | `woocommerce + plugin` | ناموجود (در برنامه مهاجرت) |
| 40 | `woocommerce/opening-inventory` | `WoocommerceOpeningInventoryBridgePage` (`main.dart:3108`) | `woocommerce_integration.py (/api/v1/woocommerce/...)` | `woocommerce + plugin` | ناموجود (در برنامه مهاجرت) |
| 41 | `notification-templates` | `NotificationTemplatesPage` (`main.dart:3135`) | `business_notifications.py (/api/v1/business-notifications/...)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 42 | `notification-templates/new` | `NotificationTemplateFormPage` (`main.dart:3149`) | `business_notifications.py (/api/v1/business-notifications/...)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 43 | `notification-templates/:template_id/edit` | `NotificationTemplateFormPage` (`main.dart:3163`) | `business_notifications.py (/api/v1/business-notifications/...)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 44 | `workflows` | `WorkflowsPage` (`main.dart:3181`) | `workflows.py (/api/v1/...)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 45 | `workflows/marketplace` | `WorkflowMarketplacePage` (`main.dart:3197`) | `workflow_marketplace.py (/api/v1/...)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 46 | `ai/skills/marketplace` | `AISkillsMarketplacePage` (`main.dart:3213`) | `ai/skills.py (/api/v1/ai/skills/...)` | `ai` | ناموجود (در برنامه مهاجرت) |
| 47 | `ai/skills/publisher` | `AISkillsPublisherRevenuePage` (`main.dart:3229`) | `ai/skills.py (/api/v1/ai/skills/...)` | `ai` | ناموجود (در برنامه مهاجرت) |
| 48 | `crm` | `CrmDashboardPage` (`main.dart:3245`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 49 | `crm/dashboard` | `CrmDashboardPage` (`main.dart:3250`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 50 | `crm/process-definitions` | `CrmProcessDefinitionsPage` (`main.dart:3265`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 51 | `crm/leads` | `CrmLeadsPage` (`main.dart:3280`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 52 | `crm/leads/:leadId` | `CrmLeadRecordPage` (`main.dart:3296`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 53 | `crm/deals` | `CrmDealsPage` (`main.dart:3316`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 54 | `crm/deals/:dealId` | `CrmDealRecordPage` (`main.dart:3332`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 55 | `crm/activities` | `CrmActivitiesPage` (`main.dart:3352`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 56 | `crm/reports` | `CrmReportsPage` (`main.dart:3368`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 57 | `crm/tasks` | `CrmTasksPage` (`main.dart:3383`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 58 | `crm/customer-360` | `CrmCustomer360Page` (`main.dart:3398`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 59 | `crm/sequences` | `CrmSequencesPage` (`main.dart:3420`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 60 | `crm/notes-calendar` | `CrmNotesCalendarPage` (`main.dart:3435`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 61 | `crm/web-chat` | `CrmWebChatPage` (`main.dart:3451`) | `crm_chat.py (/api/v1/...)` | `crm (canViewCrmWebChat)` | ناموجود (در برنامه مهاجرت) |
| 62 | `invoice` | `InvoicesListPage` (`main.dart:3467`) | `invoices.py (/api/v1/invoices/...)` | `invoices` | ناقص (/sales و /sales/new موجود؛ انتقال به /business/[businessId]/invoice) |
| 63 | `tax-workspace` | `TaxWorkspacePage` (`main.dart:3484`) | `tax_settings.py / tax_reports.py / tax_product_codes.py` | `moadian + plugin` | ناموجود (در برنامه مهاجرت) |
| 64 | `invoice/new` | `NewInvoicePage` (`main.dart:3512`) | `invoices.py (/api/v1/invoices/...)` | `invoices` | ناموجود (در برنامه مهاجرت) |
| 65 | `invoice/:invoice_id/edit` | `EditInvoicePage` (`main.dart:3544`) | `invoices.py (/api/v1/invoices/...)` | `invoices` | ناموجود (در برنامه مهاجرت) |
| 66 | `reports` | `ReportsPage` (`main.dart:3564`) | `business_dashboard.py (/api/v1/business/{businessId}/statistics)` | `reports` | ناقص (/reports موجود؛ انتقال به /business/[businessId]/reports) |
| 67 | `reports/kardex` | `UNKNOWN` (`main.dart:3579`) | `kardex.py (/api/v1/kardex/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 68 | `reports/debtors` | `DebtorsReportPage` (`main.dart:3635`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 69 | `reports/ar-aging` | `ArAgingReportPage` (`main.dart:3650`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 70 | `reports/ap-aging` | `ApAgingReportPage` (`main.dart:3665`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 71 | `reports/person-balances-by-currency` | `PersonBalancesByCurrencyReportPage` (`main.dart:3680`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 72 | `reports/cash-flow` | `CashFlowReportPage` (`main.dart:3695`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 73 | `reports/fx-revaluation` | `FxRevaluationReportPage` (`main.dart:3710`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 74 | `reports/creditors` | `CreditorsReportPage` (`main.dart:3725`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 75 | `reports/people-transactions` | `PeopleTransactionsReportPage` (`main.dart:3740`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 76 | `reports/item-movements` | `ItemMovementsReportPage` (`main.dart:3766`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 77 | `reports/sales-by-product` | `SalesByProductReportPage` (`main.dart:3781`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 78 | `reports/inventory-kardex` | `InventoryKardexReportPage` (`main.dart:3796`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 79 | `reports/inventory-stock` | `InventoryStockReportPage` (`main.dart:3811`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 80 | `reports/stock-count` | `StockCountReportPage` (`main.dart:3826`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 81 | `reports/warehouse-documents-summary` | `WarehouseDocumentsSummaryReportPage` (`main.dart:3841`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 82 | `reports/slow-moving-items` | `SlowMovingItemsReportPage` (`main.dart:3856`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 83 | `reports/critical-stock` | `CriticalStockReportPage` (`main.dart:3871`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 84 | `reports/inter-warehouse-transfers` | `InterWarehouseTransfersReportPage` (`main.dart:3886`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 85 | `reports/adjustment-documents` | `AdjustmentDocumentsReportPage` (`main.dart:3901`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 86 | `reports/warehouse-performance` | `WarehousePerformanceReportPage` (`main.dart:3916`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 87 | `reports/product-movement-history` | `ProductMovementHistoryReportPage` (`main.dart:3931`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 88 | `reports/inventory-valuation` | `InventoryValuationReportPage` (`main.dart:3946`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 89 | `reports/pending-documents` | `PendingDocumentsReportPage` (`main.dart:3961`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 90 | `reports/inventory-turnover` | `InventoryTurnoverReportPage` (`main.dart:3976`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 91 | `reports/bank-accounts-turnover` | `BankAccountsTurnoverReportPage` (`main.dart:3991`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 92 | `reports/cash-petty-turnover` | `CashPettyTurnoverReportPage` (`main.dart:4006`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 93 | `reports/distribution-dashboard` | `DistributionPluginGate` (`main.dart:4021`) | `distribution.py (/api/v1/distribution/...)` | `distribution + plugin` | ناموجود (در برنامه مهاجرت) |
| 94 | `reports/daily-sales` | `DailySalesReportPage` (`main.dart:4039`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 95 | `reports/daily-purchases` | `DailyPurchasesReportPage` (`main.dart:4054`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 96 | `reports/monthly-sales` | `MonthlySalesReportPage` (`main.dart:4069`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 97 | `reports/top-customers` | `TopCustomersReportPage` (`main.dart:4084`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 98 | `reports/top-suppliers` | `TopSuppliersReportPage` (`main.dart:4099`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 99 | `reports/materials-consumption` | `MaterialsConsumptionReportPage` (`main.dart:4114`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 100 | `reports/production` | `ProductionReportPage` (`main.dart:4129`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 101 | `reports/trial-balance` | `TrialBalanceReportPage` (`main.dart:4144`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 102 | `reports/general-ledger` | `GeneralLedgerReportPage` (`main.dart:4159`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 103 | `reports/journal-ledger` | `JournalLedgerReportPage` (`main.dart:4183`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 104 | `reports/detailed-tafsil` | `DetailedTafsilReportPage` (`main.dart:4198`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 105 | `reports/cumulative-tafsil` | `CumulativeTafsilReportPage` (`main.dart:4213`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 106 | `reports/pnl-period` | `PnlPeriodReportPage` (`main.dart:4228`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 107 | `reports/pnl-cumulative` | `PnlCumulativeReportPage` (`main.dart:4243`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 108 | `reports/financial-package` | `FinancialReportsPackagePage` (`main.dart:4258`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 109 | `reports/balance-sheet` | `BalanceSheetReportPage` (`main.dart:4273`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 110 | `reports/accounts-review` | `AccountReviewReportPage` (`main.dart:4288`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 111 | `reports/activity-logs` | `ActivityLogsPage` (`main.dart:4303`) | `business_dashboard.py / warehouse_reports.py / tafsil_reports.py / activity_logs.py` | `reports` | ناموجود (در برنامه مهاجرت) |
| 112 | `reports/basalam/overview` | `BasalamReportsOverviewPage` (`main.dart:4318`) | `basalam_integration.py (/api/v1/basalam/...)` | `basalam + plugin` | ناموجود (در برنامه مهاجرت) |
| 113 | `reports/basalam/synced-invoices` | `BasalamSyncedInvoicesReportPage` (`main.dart:4333`) | `basalam_integration.py (/api/v1/basalam/...)` | `basalam + plugin` | ناموجود (در برنامه مهاجرت) |
| 114 | `reports/basalam/dead-letter` | `BasalamDeadLetterReportPage` (`main.dart:4348`) | `basalam_integration.py (/api/v1/basalam/...)` | `basalam + plugin` | ناموجود (در برنامه مهاجرت) |
| 115 | `reports/basalam/product-conflicts` | `BasalamProductConflictsReportPage` (`main.dart:4363`) | `basalam_integration.py (/api/v1/basalam/...)` | `basalam + plugin` | ناموجود (در برنامه مهاجرت) |
| 116 | `reports/woocommerce/overview` | `WooCommerceReportsOverviewPage` (`main.dart:4378`) | `woocommerce_integration.py (/api/v1/woocommerce/...)` | `woocommerce + plugin` | ناموجود (در برنامه مهاجرت) |
| 117 | `reports/woocommerce/recent-orders` | `WooCommerceRecentOrdersReportPage` (`main.dart:4393`) | `woocommerce_integration.py (/api/v1/woocommerce/...)` | `woocommerce + plugin` | ناموجود (در برنامه مهاجرت) |
| 118 | `reports/woocommerce/catalog` | `WooCommerceCatalogReportPage` (`main.dart:4408`) | `woocommerce_integration.py (/api/v1/woocommerce/...)` | `woocommerce + plugin` | ناموجود (در برنامه مهاجرت) |
| 119 | `reports/woocommerce/bridge-health` | `WooCommerceBridgeHealthReportPage` (`main.dart:4423`) | `woocommerce_integration.py (/api/v1/woocommerce/...)` | `woocommerce + plugin` | ناموجود (در برنامه مهاجرت) |
| 120 | `settings` | `SettingsPage` (`main.dart:4438`) | `businesses.py (/api/v1/businesses/...)` | `settings (join)` | ناموجود (در برنامه مهاجرت) |
| 121 | `settings/backup` | `BusinessBackupPage` (`main.dart:4460`) | `business_backups.py (/api/v1/businesses/{businessId}/backups)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 122 | `settings/ftp-backup` | `BusinessFtpBackupSettingsPage` (`main.dart:4481`) | `business_ftp_backup.py (/api/v1/businesses/{businessId}/ftp-backup)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 123 | `settings/ai-provider` | `BusinessAIProviderSettingsPage` (`main.dart:4518`) | `ai/business_provider.py (/api/v1/businesses/{businessId}/ai-provider)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 124 | `settings/restore` | `BusinessRestorePage` (`main.dart:4546`) | `businesses.py (/api/v1/businesses/...)` | `settings (join)` | ناموجود (در برنامه مهاجرت) |
| 125 | `settings/migration` | `BusinessMigrationPage` (`main.dart:4567`) | `business_migration.py (/api/v1/businesses/{businessId}/migration)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 126 | `settings/delete` | `DeleteBusinessPage` (`main.dart:4588`) | `businesses.py (/api/v1/businesses/...)` | `settings (join)` | ناموجود (در برنامه مهاجرت) |
| 127 | `settings/fiscal-year-rollback` | `FiscalYearRollbackPage` (`main.dart:4608`) | `fiscal_years.py (/api/v1/business/...)` | `fiscal_years` | ناموجود (در برنامه مهاجرت) |
| 128 | `settings/business` | `BusinessInfoSettingsPage` (`main.dart:4636`) | `businesses.py (/api/v1/businesses/...)` | `settings (join)` | ناموجود (در برنامه مهاجرت) |
| 129 | `settings/currencies` | `BusinessCurrenciesSettingsPage` (`main.dart:4659`) | `business_currency_rates.py / period_end_fx_revaluation.py / business_fx_auto_sync.py` | `currency_revaluation / settings` | ناموجود (در برنامه مهاجرت) |
| 130 | `settings/fx-revaluation` | `FxRevaluationSettingsPage` (`main.dart:4683`) | `business_currency_rates.py / period_end_fx_revaluation.py / business_fx_auto_sync.py` | `currency_revaluation / settings` | ناموجود (در برنامه مهاجرت) |
| 131 | `settings/fx-auto-sync` | `FxAutoSyncSettingsPage` (`main.dart:4707`) | `business_currency_rates.py / period_end_fx_revaluation.py / business_fx_auto_sync.py` | `currency_revaluation / settings` | ناموجود (در برنامه مهاجرت) |
| 132 | `settings/period-end-fx` | `AppBar` (`main.dart:4735`) | `business_currency_rates.py / period_end_fx_revaluation.py / business_fx_auto_sync.py` | `currency_revaluation / settings` | ناموجود (در برنامه مهاجرت) |
| 133 | `settings/quick-sales` | `QuickSalesSettingsPage` (`main.dart:4782`) | `businesses.py (/api/v1/businesses/...)` | `settings (join)` | ناموجود (در برنامه مهاجرت) |
| 134 | `quick-sales` | `QuickSalesPage` (`main.dart:4806`) | `quick_sales.py (/api/v1/businesses/{businessId}/quick-sales)` | `invoices (add)` | ناموجود (در برنامه مهاجرت) |
| 135 | `settings/credit` | `CreditSettingsPage` (`main.dart:4831`) | `credit.py (/api/v1/businesses/{businessId}/credit)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 136 | `settings/crm` | `BusinessCrmSettingsPage` (`main.dart:4852`) | `crm.py (/api/v1/crm/...)` | `crm` | ناموجود (در برنامه مهاجرت) |
| 137 | `settings/basalam` | `BasalamSettingsPage` (`main.dart:4874`) | `basalam_integration.py (/api/v1/basalam/...)` | `basalam + plugin` | ناموجود (در برنامه مهاجرت) |
| 138 | `settings/woocommerce` | `WoocommerceSettingsPage` (`main.dart:4910`) | `woocommerce_integration.py (/api/v1/woocommerce/...)` | `woocommerce + plugin` | ناموجود (در برنامه مهاجرت) |
| 139 | `settings/customer-club` | `UNKNOWN` (`main.dart:4946`) | `customer_club.py (/api/v1/customer-club/...)` | `customer_club + plugin` | ناموجود (در برنامه مهاجرت) |
| 140 | `settings/payroll` | `UNKNOWN` (`main.dart:4990`) | `payroll.py (/api/v1/payroll/...)` | `payroll + plugin` | ناموجود (در برنامه مهاجرت) |
| 141 | `settings/document-numbering` | `DocumentNumberingSettingsPage` (`main.dart:5037`) | `document_numbering.py (/api/v1/businesses/{businessId}/document-numbering-settings)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 142 | `settings/tax` | `TaxSettingsPage` (`main.dart:5060`) | `tax_settings.py / tax_reports.py / tax_product_codes.py` | `moadian + plugin` | ناموجود (در برنامه مهاجرت) |
| 143 | `settings/fiscal-year` | `FiscalYearSettingsPage` (`main.dart:5084`) | `fiscal_years.py (/api/v1/business/...)` | `fiscal_years` | ناموجود (در برنامه مهاجرت) |
| 144 | `settings/print` | `BusinessPrintSettingsPage` (`main.dart:5105`) | `businesses.py (/api/v1/businesses/...)` | `settings (join)` | ناموجود (در برنامه مهاجرت) |
| 145 | `settings/invoice-share-payment` | `InvoiceSharePaymentSettingsPage` (`main.dart:5128`) | `businesses.py (/api/v1/businesses/...)` | `settings (join)` | ناموجود (در برنامه مهاجرت) |
| 146 | `settings/installments` | `InstallmentPlansPage` (`main.dart:5151`) | `businesses.py (/api/v1/businesses/...)` | `settings (join)` | ناموجود (در برنامه مهاجرت) |
| 147 | `settings/sms-bank` | `SmsBankAssistantSettingsPage` (`main.dart:5172`) | `businesses.py (/api/v1/businesses/...)` | `settings (join)` | ناموجود (در برنامه مهاجرت) |
| 148 | `document-monetization` | `DocumentMonetizationBusinessPage` (`main.dart:5195`) | `business/document_monetization.py (/api/v1/business/{businessId}/document-monetization)` | `settings` | ناموجود (در برنامه مهاجرت) |
| 149 | `product-attributes` | `ProductAttributesPage` (`main.dart:5218`) | `product_attributes.py (/api/v1/product-attributes/...)` | `product_attributes` | ناموجود (در برنامه مهاجرت) |
| 150 | `catalog-spec-fields` | `CatalogSpecFieldsPage` (`main.dart:5233`) | `catalog_spec_fields.py (/api/v1/catalog-spec-fields/...)` | `products` | ناموجود (در برنامه مهاجرت) |
| 151 | `products/bulk-prices-sheet` | `ProductBulkPricesSheetPage` (`main.dart:5257`) | `products.py (/api/v1/products/...)` | `products` | ناموجود (در برنامه مهاجرت) |
| 152 | `products` | `ProductsPage` (`main.dart:5281`) | `products.py (/api/v1/products/...)` | `products` | موجود (نیاز به انتقال به /business/[businessId]/products و دسته‌ها/ویژگی‌ها) |
| 153 | `office-automation` | `OfficeAutomationPage` (`main.dart:5296`) | `office_automation.py (/api/v1/businesses/{businessId}/office-automation)` | `office_automation + plugin` | ناموجود (در برنامه مهاجرت) |
| 154 | `fixed-assets` | `FixedAssetsPage` (`main.dart:5308`) | `fixed_assets.py (/api/v1/businesses/{businessId}/fixed-assets)` | `fixed_assets + plugin` | ناموجود (در برنامه مهاجرت) |
| 155 | `advanced-production` | `AdvancedProductionPage` (`main.dart:5320`) | `advanced_production.py / boms.py` | `advanced_production + plugin` | ناموجود (در برنامه مهاجرت) |
| 156 | `barcode-labels` | `BarcodeLabelPluginGate` (`main.dart:5332`) | `barcode_labels.py (/api/v1/barcode-labels/...)` | `barcode_labels + plugin` | ناموجود (در برنامه مهاجرت) |
| 157 | `studio/new` | `BarcodeLabelPluginGate` (`main.dart:5350`) | `barcode_labels.py (/api/v1/barcode-labels/...)` | `barcode_labels + plugin` | ناموجود (در برنامه مهاجرت) |
| 158 | `studio/:template_id` | `BarcodeLabelPluginGate` (`main.dart:5376`) | `barcode_labels.py (/api/v1/barcode-labels/...)` | `barcode_labels + plugin` | ناموجود (در برنامه مهاجرت) |
| 159 | `printers` | `BarcodeLabelPluginGate` (`main.dart:5398`) | `barcode_labels.py (/api/v1/barcode-labels/...)` | `barcode_labels + plugin` | ناموجود (در برنامه مهاجرت) |
| 160 | `price-lists` | `PriceListsPage` (`main.dart:5418`) | `price_lists.py (/api/v1/price-lists/...)` | `products` | ناموجود (در برنامه مهاجرت) |
| 161 | `price-lists/:price_list_id/items` | `PriceListItemsPage` (`main.dart:5433`) | `price_lists.py (/api/v1/price-lists/...)` | `products` | ناموجود (در برنامه مهاجرت) |
| 162 | `persons` | `PersonsPage` (`main.dart:5452`) | `persons.py / person_group_routes.py (/api/v1/persons/...)` | `people` | موجود (نیاز به انتقال به /business/[businessId]/persons و ویرایش/جزئیات) |
| 163 | `projects` | `ProjectsPage` (`main.dart:5467`) | `projects.py (/api/v1/...)` | `settings / projects` | ناموجود (در برنامه مهاجرت) |
| 164 | `receipts-payments` | `ReceiptsPaymentsListPage` (`main.dart:5485`) | `receipts_payments.py (/api/v1/...)` | `people_transactions` | ناموجود (در برنامه مهاجرت) |
| 165 | `installments-report` | `InstallmentsReportPage` (`main.dart:5503`) | `received_loan_facilities.py / invoices.py` | `reports / loan_facilities` | ناموجود (در برنامه مهاجرت) |
| 166 | `expense-income` | `ExpenseIncomeListPage` (`main.dart:5519`) | `expense_income.py (/api/v1/...)` | `expenses_income` | ناموجود (در برنامه مهاجرت) |
| 167 | `transfers` | `TransfersPage` (`main.dart:5536`) | `transfers.py (/api/v1/...)` | `transfers` | ناموجود (در برنامه مهاجرت) |
| 168 | `warehouses/:warehouse_id/locations` | `WarehouseLocationsPage` (`main.dart:5553`) | `warehouses.py / warehouse_locations.py (/api/v1/warehouses/...)` | `warehouses` | ناموجود (در برنامه مهاجرت) |
| 169 | `warehouses` | `WarehousesPage` (`main.dart:5571`) | `warehouses.py / warehouse_locations.py (/api/v1/warehouses/...)` | `warehouses` | ناموجود (در برنامه مهاجرت) |
| 170 | `warehouse-docs` | `WarehouseDocsPage` (`main.dart:5583`) | `warehouse_docs.py (/api/v1/warehouse-docs/...)` | `warehouse_transfers` | ناموجود (در برنامه مهاجرت) |
| 171 | `warehouse-docs/:doc_id` | `WarehouseDocumentDetailsPage` (`main.dart:5595`) | `warehouse_docs.py (/api/v1/warehouse-docs/...)` | `warehouse_transfers` | ناموجود (در برنامه مهاجرت) |
| 172 | `stock-count` | `StockCountPage` (`main.dart:5613`) | `warehouse_docs.py (/api/v1/warehouse-docs/...)` | `warehouse_transfers` | ناموجود (در برنامه مهاجرت) |
| 173 | `goods-expense-income` | `GoodsExpenseIncomeListPage` (`main.dart:5630`) | `goods_expense_income.py (/api/v1/...)` | `goods_expense_income` | ناموجود (در برنامه مهاجرت) |
| 174 | `documents` | `DocumentsPage` (`main.dart:5644`) | `documents.py (/api/v1/...)` | `accounting_documents` | ناموجود (در برنامه مهاجرت) |
| 175 | `storage-files` | `StorageFilesPage` (`main.dart:5661`) | `business/storage.py (/api/v1/business/{businessId}/storage)` | `storage` | ناموجود (در برنامه مهاجرت) |
| 176 | `storage-files/file-manager` | `StorageFileManagerPage` (`main.dart:5673`) | `business/storage.py (/api/v1/business/{businessId}/storage)` | `storage` | ناموجود (در برنامه مهاجرت) |
| 177 | `report-templates` | `ReportTemplatesPage` (`main.dart:5685`) | `report_templates.py (/api/v1/report-templates/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 178 | `hscript` | `HScriptReportsPage` (`main.dart:5700`) | `hscript_reports.py (/api/v1/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 179 | `hscript/studio/new` | `HScriptStudioPage` (`main.dart:5715`) | `hscript_reports.py (/api/v1/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 180 | `hscript/studio/:report_id` | `HScriptStudioPage` (`main.dart:5730`) | `hscript_reports.py (/api/v1/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 181 | `hscript/run/:report_id` | `HScriptRunPage` (`main.dart:5749`) | `hscript_reports.py (/api/v1/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 182 | `report-templates/studio/new` | `ReportTemplateStudioPage` (`main.dart:5768`) | `report_templates.py (/api/v1/report-templates/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 183 | `report-templates/studio/:template_id` | `ReportTemplateStudioPage` (`main.dart:5786`) | `report_templates.py (/api/v1/report-templates/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 184 | `report-templates/html/new` | `ReportTemplateHtmlEditorPage` (`main.dart:5805`) | `report_templates.py (/api/v1/report-templates/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 185 | `report-templates/html/:template_id/edit` | `ReportTemplateHtmlEditorPage` (`main.dart:5828`) | `report_templates.py (/api/v1/report-templates/...)` | `reports` | ناموجود (در برنامه مهاجرت) |
| 186 | `plugin-marketplace` | `PluginMarketplacePage` (`main.dart:5852`) | `marketplace.py (/api/v1/marketplace/...)` | `marketplace` | ناموجود (در برنامه مهاجرت) |
| 187 | `plugin-marketplace/invoices` | `MarketplaceInvoicesPage` (`main.dart:5880`) | `marketplace.py (/api/v1/marketplace/...)` | `marketplace` | ناموجود (در برنامه مهاجرت) |
| 188 | `checks` | `ChecksPage` (`main.dart:5910`) | `checks.py (/api/v1/checks/...)` | `checks` | ناموجود (در برنامه مهاجرت) |
| 189 | `checks/new` | `CheckFormPage` (`main.dart:5926`) | `checks.py (/api/v1/checks/...)` | `checks` | ناموجود (در برنامه مهاجرت) |
| 190 | `checks/:check_id/edit` | `CheckFormPage` (`main.dart:5942`) | `checks.py (/api/v1/checks/...)` | `checks` | ناموجود (در برنامه مهاجرت) |
| 191 | `checks/reconciliation` | `CheckReconciliationPage` (`main.dart:5962`) | `checks.py (/api/v1/checks/...)` | `checks` | ناموجود (در برنامه مهاجرت) |

## ۳. دسته‌بندی‌های گام ۴ (داده‌های پایه)
- `persons`: اشخاص و طرف‌حساب‌ها (`/api/v1/persons/businesses/{businessId}/persons`)
- `products`: کالاها و خدمات (`/api/v1/products/business/{businessId}/...`)
- `categories`: گروه‌بندی کالاها (`/api/v1/categories/businesses/{businessId}`)
- `product-attributes`: ویژگی‌های کالا (`/api/v1/product-attributes/businesses/{businessId}`)
- `catalog-spec-fields`: قالب مشخصات تأمین (`/api/v1/catalog-spec-fields/businesses/{businessId}`)
- `barcode-labels`: برچسب بارکد (`/api/v1/barcode-labels/...`)
