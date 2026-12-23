import { apiFetchBlob, apiRequest } from "./client";

// ---------------------------------------------------------------------------
// Business profile / branding / print settings
// ---------------------------------------------------------------------------

export interface FxRevaluationPolicy {
  as_of_source: "document_date" | "registered_at" | string;
  document_date_effective: "start_of_day" | "noon" | "end_of_day" | string;
  when_no_rate: "block" | "allow_without_fx" | string;
  rate_display_unit: "as_base" | "irr" | "toman" | string;
}

export interface BusinessRecord {
  id: number;
  name: string;
  business_type?: string;
  business_field?: string;
  owner_id?: number;
  address?: string | null;
  phone?: string | null;
  mobile?: string | null;
  national_id?: string | null;
  registration_number?: string | null;
  economic_id?: string | null;
  country?: string | null;
  province?: string | null;
  city?: string | null;
  postal_code?: string | null;
  display_timezone?: string | null;
  logo_file_id?: string | null;
  stamp_file_id?: string | null;
  fx_revaluation_policy?: FxRevaluationPolicy | null;
  default_currency_id?: number | null;
  default_currency?: {
    id: number;
    code?: string;
    title?: string;
    symbol?: string;
  } | null;
  [key: string]: unknown;
}

export interface BusinessUpdatePayload {
  name?: string;
  business_type?: string;
  business_field?: string;
  address?: string | null;
  phone?: string | null;
  mobile?: string | null;
  national_id?: string | null;
  registration_number?: string | null;
  economic_id?: string | null;
  country?: string | null;
  province?: string | null;
  city?: string | null;
  postal_code?: string | null;
  display_timezone?: string | null;
  fx_revaluation_policy?: FxRevaluationPolicy | null;
}

export interface PrintSettingsConfig {
  document_type: string;
  show_logo: boolean;
  show_stamp: boolean;
  show_payments: boolean;
  show_installment_plan: boolean;
  show_share_qr: boolean;
  show_footer_print_time: boolean;
  show_footer_preparer: boolean;
  footer_note: string | null;
  show_customer_balance: boolean;
  show_seller_signature_area: boolean;
  show_buyer_signature_area: boolean;
  stamp_scale_percent: number;
  signature_scale_percent: number;
  [key: string]: unknown;
}

export interface BusinessPrintSettings {
  default: PrintSettingsConfig;
  per_type: Record<string, PrintSettingsConfig>;
}

// ---------------------------------------------------------------------------
// Fiscal years
// ---------------------------------------------------------------------------

export interface FiscalYearRecord {
  id: number;
  title: string;
  start_date?: string | null;
  end_date?: string | null;
  start_date_raw?: string | null;
  end_date_raw?: string | null;
  is_current?: boolean;
  is_all?: boolean;
}

export interface FiscalYearCreatePayload {
  title: string;
  start_date: string;
  end_date: string;
  set_as_current?: boolean;
}

export interface FiscalYearUpdatePayload {
  title: string;
  start_date: string;
  end_date: string;
}

export interface ClosingAccountItem {
  account_id: number;
  account_code: string;
  account_name: string;
  opening_debit: number;
  opening_credit: number;
  period_debit: number;
  period_credit: number;
  closing_balance: number;
}

export interface FiscalYearClosingPreview {
  fiscal_year: {
    id: number;
    title: string;
    start_date?: string | null;
    end_date?: string | null;
    start_date_raw?: string | null;
    end_date_raw?: string | null;
    calendar_period_end_date?: string | null;
    calendar_period_end_date_raw?: string | null;
  };
  closing_options?: {
    calendar_period_end_date?: string | null;
    calendar_period_end_date_raw?: string | null;
    closing_period_end_date?: string | null;
    closing_period_end_date_raw?: string | null;
    is_period_shortened?: boolean;
    document_relocation_basis?: string;
    post_cutoff_documents_to_relocate?: number;
    post_cutoff_warehouse_documents_to_relocate?: number;
  };
  revenue_accounts: ClosingAccountItem[];
  expense_accounts: ClosingAccountItem[];
  summary: {
    total_revenue: number;
    total_expense: number;
    net_profit_loss: number;
  };
  retained_earnings: {
    account_id: number;
    account_code: string;
    account_name: string;
    opening_balance: number;
    current_year_profit_loss: number;
    closing_balance: number;
  };
}

export interface FiscalYearClosePayload {
  new_fiscal_year_title: string;
  auto_create_opening_balance?: boolean;
  tax_amount?: number | null;
  tax_percentage?: number | null;
  profit_distribution_percentage?: number | null;
  profit_distribution_amount?: number | null;
  retained_earnings_from_previous_years?: number | null;
  auto_issue_person_balance_document?: boolean;
  new_fiscal_year_start_date?: string | null;
  new_fiscal_year_end_date?: string | null;
  inventory_valuation_method?: "FIFO" | "LIFO" | "WeightedAverage" | string;
  closing_fiscal_end_date?: string | null;
  document_relocation_basis?: "document_date" | "registered_at" | string;
  move_post_cutoff_documents_to_new_fiscal_year?: boolean;
}

export interface FiscalYearRollbackPreview {
  can_execute: boolean;
  block_reasons: string[];
  current_fiscal_year: {
    id: number;
    title: string;
    start_date?: string | null;
    end_date?: string | null;
    start_date_raw?: string | null;
    end_date_raw?: string | null;
  };
  previous_fiscal_year: {
    id: number;
    title: string;
    start_date?: string | null;
    end_date?: string | null;
    start_date_raw?: string | null;
    end_date_raw?: string | null;
  } | null;
  documents_in_current_year_count: number;
  documents_by_type?: Record<string, number>;
  confirmation_token?: string | null;
  confirmation_token_expires_in_seconds?: number;
}

export interface FiscalYearRollbackResult {
  removed_fiscal_year_id: number;
  current_fiscal_year_id: number;
  message?: string;
}

// ---------------------------------------------------------------------------
// Currencies & rates
// ---------------------------------------------------------------------------

export interface CurrencyOption {
  id: number;
  code: string;
  name?: string;
  title?: string;
  symbol?: string;
  decimal_places?: number;
  round_monetary_amounts?: boolean;
  is_default?: boolean;
}

export interface CurrencyUsage {
  is_used: boolean;
  document_count: number;
  total: number;
  can_delete: boolean;
  is_last_secondary: boolean;
  secondary_count: number;
  blockers: string[];
}

export interface CurrencyRateRow {
  id: number;
  business_id?: number;
  currency_id: number;
  currency?: {
    id: number;
    code?: string;
    title?: string;
    symbol?: string;
  } | null;
  effective_at?: string | null;
  effective_at_raw?: string | null;
  effective_at_formatted?: string | null;
  rate: string | number;
  note?: string | null;
  created_by_user_id?: number | null;
}

export interface CurrencyRateListResponse {
  items: CurrencyRateRow[];
  total: number;
  skip: number;
  take: number;
}

export interface CreateCurrencyRatePayload {
  currency_id: number;
  effective_at: string;
  rate: string | number;
  note?: string | null;
}

export interface UpdateCurrencyRatePayload {
  currency_id?: number;
  effective_at?: string;
  rate?: string | number;
  note?: string | null;
}

export interface LatestCurrencyRateItem {
  currency_id: number;
  currency_code?: string;
  currency_title?: string;
  currency_symbol?: string;
  rate?: string | null;
  rate_row_id?: number | null;
  effective_at?: string | null;
  effective_at_raw?: string | null;
  age_hours?: number | null;
  missing?: boolean;
}

export interface LatestCurrencyRatesResponse {
  is_multi_currency: boolean;
  base_currency?: { id: number; code?: string; title?: string; symbol?: string };
  items: LatestCurrencyRateItem[];
  missing_count?: number;
}

export interface FxGlobalRateItem {
  id: number;
  currency_code?: string;
  symbol?: string;
  name_fa?: string;
  price_irr?: string | number;
  fetched_at?: string | null;
  rate_to_base?: string | null;
  base_currency_code?: string;
  business_currency_id?: number | null;
  provider_active?: boolean;
  [key: string]: unknown;
}

export interface FxGlobalRatesResponse {
  is_multi_currency: boolean;
  base_currency_code?: string;
  items: FxGlobalRateItem[];
  stale?: boolean;
  max_age_hours?: number | null;
}

// ---------------------------------------------------------------------------
// Business users & permissions
// ---------------------------------------------------------------------------

export interface BusinessUser {
  id: number;
  business_id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  user_phone?: string | null;
  role: "owner" | "member" | string;
  status: string;
  added_at?: string | null;
  last_active?: string | null;
  permissions: Record<string, Record<string, boolean> | boolean>;
  membership_expires_at?: string | null;
  membership_expires_at_raw?: string | null;
  membership_unlimited?: boolean;
  membership_active?: boolean;
}

export interface BusinessUsersListResponse {
  users: BusinessUser[];
  total_count: number;
}

export interface AddBusinessUserPayload {
  email_or_phone: string;
  membership_expires_at?: string | null;
}

// ---------------------------------------------------------------------------
// Document numbering
// ---------------------------------------------------------------------------

export interface DocumentNumberingSetting {
  id?: number;
  business_id?: number;
  document_type: string;
  numbering_mode?: string | null;
  prefix?: string | null;
  include_date: boolean;
  calendar_type: string;
  date_format?: string | null;
  separator: string;
  start_number: number;
  number_padding: number;
  reset_period?: string | null;
  custom_format?: string | null;
  is_active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface DocumentNumberingSettingPayload {
  document_type: string;
  numbering_mode?: string | null;
  prefix?: string | null;
  include_date: boolean;
  calendar_type: string;
  date_format?: string | null;
  separator: string;
  start_number: number;
  number_padding: number;
  reset_period?: string | null;
  custom_format?: string | null;
  is_active: boolean;
}

// ---------------------------------------------------------------------------
// Credit
// ---------------------------------------------------------------------------

export interface CreditSettings {
  business_id: number;
  is_enabled: boolean;
  default_limit: number | null;
  grace_days: number | null;
  late_fee_rate: number | null;
  auto_block_after_days: number | null;
  strategy: string;
}

export interface CreditSettingsPayload {
  is_enabled: boolean;
  default_limit: number | null;
  grace_days: number | null;
  late_fee_rate: number | null;
  auto_block_after_days: number | null;
  strategy: string;
}

export interface InstallmentPlan {
  id: number;
  business_id?: number;
  name: string;
  method: string;
  num_installments: number;
  period_days: number;
  down_payment_percent?: number | null;
  interest_rate?: number | null;
  late_fee_rate?: number | null;
  issue_fee?: number | null;
  description?: string | null;
  is_active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface InstallmentPlanPayload {
  name: string;
  method: string;
  num_installments: number;
  period_days: number;
  down_payment_percent?: number | null;
  interest_rate?: number | null;
  late_fee_rate?: number | null;
  issue_fee?: number | null;
  description?: string | null;
  is_active: boolean;
}

export interface PersonCredit {
  person_id: number;
  business_id: number;
  credit_limit: number | null;
  credit_check_enabled: boolean | null;
  effective_credit_limit: number | null;
}

export interface PersonCreditPayload {
  credit_limit?: number | null;
  credit_check_enabled?: boolean | null;
}

// ---------------------------------------------------------------------------
// FX auto sync
// ---------------------------------------------------------------------------

export interface FxAutoSyncRule {
  id?: number | null;
  currency_id: number;
  currency?: {
    id: number;
    code?: string;
    title?: string;
    symbol?: string;
  } | null;
  enabled: boolean;
  offset_type: "none" | "percent" | "amount" | string;
  offset_direction: "up" | "down" | string;
  offset_value: string;
}

export interface FxAutoSyncSettings {
  business_id: number;
  enabled: boolean;
  schedule_mode: "interval" | "daily_times" | string;
  interval_hours: number;
  daily_times: string[];
  timezone?: string | null;
  skip_if_unchanged: boolean;
  min_change_percent: string;
  block_if_stale: boolean;
  stale_after_hours: number;
  last_run_at?: string | null;
  last_run_at_raw?: string | null;
  last_run_status?: string | null;
  last_run_message?: string | null;
  next_run_at?: string | null;
  next_run_at_raw?: string | null;
  rules: FxAutoSyncRule[];
  allowed_interval_hours?: number[];
  max_percent_offset?: string;
}

export interface FxAutoSyncPayload {
  enabled: boolean;
  schedule_mode: string;
  interval_hours: number;
  daily_times: string[];
  timezone?: string | null;
  skip_if_unchanged: boolean;
  min_change_percent: string | number;
  block_if_stale: boolean;
  stale_after_hours: number;
  rules: Array<{
    currency_id: number;
    enabled: boolean;
    offset_type: string;
    offset_direction: string;
    offset_value: string;
  }>;
}

export interface FxAutoSyncPreviewItem {
  currency_id: number;
  currency_code?: string;
  currency_title?: string;
  enabled?: boolean;
  offset_type?: string;
  offset_direction?: string;
  offset_value?: string;
  reference_rate?: string | null;
  final_rate?: string | null;
  snapshot_symbol?: string | null;
  snapshot_fetched_at?: string | null;
  age_hours?: number | null;
  status?: string;
  message?: string | null;
}

export interface FxAutoSyncPreviewResponse {
  base_currency_code?: string;
  items: FxAutoSyncPreviewItem[];
  warning?: string | null;
  draft?: boolean;
}

export interface FxAutoSyncRunResponse {
  status: string;
  message: string;
  created: Record<string, unknown>[];
  skipped: Record<string, unknown>[];
  errors: Record<string, unknown>[];
  last_run_at?: string | null;
  next_run_at?: string | null;
}

// ---------------------------------------------------------------------------
// Period-end FX revaluation & report
// ---------------------------------------------------------------------------

export interface PeriodEndFxPosition {
  kind: string;
  ref_id: number;
  name: string;
  currency_id: number;
  currency_code?: string | null;
  coa_account_code?: string;
  native_balance: string;
  book_base?: string;
  closing_rate?: string;
  revalued_base?: string;
  adjustment_base?: string;
  needs_backfill_warning?: boolean;
  skipped?: boolean;
  error?: string;
  message?: string;
  [key: string]: unknown;
}

export interface PeriodEndFxPreview {
  business_id: number;
  fiscal_year_id: number;
  as_of: string;
  base_currency: { id: number; code?: string | null; title?: string | null };
  positions: PeriodEndFxPosition[];
  positions_by_kind_count: Record<string, number>;
  adjustable_count: number;
  total_unrealized_gain_base: string;
  total_unrealized_loss_base: string;
}

export interface PeriodEndFxCreatePayload {
  fiscal_year_id?: number | null;
  as_of?: string | null;
  document_date?: string | null;
  description?: string | null;
}

export interface PeriodEndFxCreateResult {
  preview?: PeriodEndFxPreview;
  document?: Record<string, unknown>;
}

export interface FxRevaluationReportItem {
  document_id: number;
  document_code: string;
  document_date?: string | null;
  description?: string;
  fx_gain: number;
  fx_loss: number;
  net_fx: number;
}

export interface FxRevaluationReportResponse {
  items: FxRevaluationReportItem[];
  summary: {
    total_count: number;
    total_fx_gain: number;
    total_fx_loss: number;
    net_fx: number;
  };
  preview?: PeriodEndFxPreview | null;
  pagination?: {
    total: number;
    page: number;
    per_page: number;
    total_pages: number;
    has_next: boolean;
    has_prev: boolean;
  };
}

export interface FxRevaluationReportPayload {
  fiscal_year_id?: number | null;
  date_from?: string | null;
  date_to?: string | null;
  skip?: number;
  take?: number;
}

// ---------------------------------------------------------------------------
// API functions
// ---------------------------------------------------------------------------

export function getBusiness(businessId: number): Promise<BusinessRecord> {
  return apiRequest<BusinessRecord>(`/api/v1/businesses/${businessId}`, { cacheTtlMs: 15000,
    method: "GET",
  });
}

export function updateBusiness(
  businessId: number,
  payload: BusinessUpdatePayload
): Promise<BusinessRecord> {
  return apiRequest<BusinessRecord>(`/api/v1/businesses/${businessId}`, { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function uploadBusinessLogo(
  businessId: number,
  file: File
): Promise<{ logo_file_id?: string }> {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest(`/api/v1/businesses/${businessId}/logo`, { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
    method: "POST",
    body: formData,
  });
}

export function uploadBusinessStamp(
  businessId: number,
  file: File
): Promise<{ stamp_file_id?: string }> {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest(`/api/v1/businesses/${businessId}/stamp`, { invalidatePrefixes: [`/api/v1/businesses/${businessId}`],
    method: "POST",
    body: formData,
  });
}

export async function fetchBusinessAsset(
  businessId: number,
  kind: "logo" | "stamp"
): Promise<Blob | null> {
  try {
    return await apiFetchBlob(`/api/v1/businesses/${businessId}/${kind}`, {
      method: "GET",
    });
  } catch {
    return null;
  }
}

export function getPrintSettings(businessId: number): Promise<BusinessPrintSettings> {
  return apiRequest<BusinessPrintSettings>(
    `/api/v1/businesses/${businessId}/print-settings`,
    { cacheTtlMs: 30000, method: "GET" }
  );
}

export function updatePrintSettings(
  businessId: number,
  payload: BusinessPrintSettings
): Promise<BusinessPrintSettings> {
  return apiRequest<BusinessPrintSettings>(
    `/api/v1/businesses/${businessId}/print-settings`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
  );
}

export function listFiscalYears(businessId: number): Promise<FiscalYearRecord[]> {
  return apiRequest<{ items: FiscalYearRecord[] }>(
    `/api/v1/business/${businessId}/fiscal-years`,
    { cacheTtlMs: 15000, method: "GET" }
  ).then((d) => d.items ?? []);
}

export function getCurrentFiscalYear(
  businessId: number
): Promise<FiscalYearRecord | null> {
  return apiRequest<FiscalYearRecord | null>(
    `/api/v1/business/${businessId}/fiscal-years/current`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function createFiscalYear(
  businessId: number,
  payload: FiscalYearCreatePayload
): Promise<FiscalYearRecord> {
  return apiRequest<FiscalYearRecord>(
    `/api/v1/business/${businessId}/fiscal-years`,
    { invalidatePrefixes: [`/api/v1/business/${businessId}`], method: "POST", body: JSON.stringify(payload) }
  );
}

export function updateCurrentFiscalYear(
  businessId: number,
  payload: FiscalYearUpdatePayload
): Promise<FiscalYearRecord> {
  return apiRequest<FiscalYearRecord>(
    `/api/v1/business/${businessId}/fiscal-years/current`,
    { invalidatePrefixes: [`/api/v1/business/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
  );
}

export function setCurrentFiscalYear(
  businessId: number,
  fiscalYearId: number
): Promise<FiscalYearRecord> {
  return apiRequest<FiscalYearRecord>(
    `/api/v1/business/${businessId}/fiscal-years/${fiscalYearId}/set-current`,
    { invalidatePrefixes: [`/api/v1/business/${businessId}`], method: "POST" }
  );
}

export function previewFiscalYearClosing(
  businessId: number,
  fiscalYearId: number,
  params: { closing_fiscal_end_date?: string; document_relocation_basis?: string } = {}
): Promise<FiscalYearClosingPreview> {
  const qs = new URLSearchParams();
  if (params.closing_fiscal_end_date) {
    qs.set("closing_fiscal_end_date", params.closing_fiscal_end_date);
  }
  if (params.document_relocation_basis) {
    qs.set("document_relocation_basis", params.document_relocation_basis);
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<FiscalYearClosingPreview>(
    `/api/v1/business/${businessId}/fiscal-years/${fiscalYearId}/closing/preview${suffix}`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function closeFiscalYear(
  businessId: number,
  fiscalYearId: number,
  payload: FiscalYearClosePayload
): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(
    `/api/v1/business/${businessId}/fiscal-years/${fiscalYearId}/close`,
    { invalidatePrefixes: [`/api/v1/business/${businessId}`], method: "POST", body: JSON.stringify(payload) }
  );
}

export function previewFiscalYearRollback(
  businessId: number
): Promise<FiscalYearRollbackPreview> {
  return apiRequest<FiscalYearRollbackPreview>(
    `/api/v1/business/${businessId}/fiscal-years/current/rollback/preview`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function executeFiscalYearRollback(
  businessId: number,
  confirmationToken: string
): Promise<FiscalYearRollbackResult> {
  return apiRequest<FiscalYearRollbackResult>(
    `/api/v1/business/${businessId}/fiscal-years/current/rollback/execute`,
    { invalidatePrefixes: [`/api/v1/business/${businessId}`],
      method: "POST",
      body: JSON.stringify({ confirmation_token: confirmationToken }),
    }
  );
}

export function listCurrencies(): Promise<CurrencyOption[]> {
  return apiRequest<CurrencyOption[]>(`/api/v1/currencies`, { cacheTtlMs: 30000, method: "GET" });
}

export function listBusinessCurrencies(
  businessId: number
): Promise<CurrencyOption[]> {
  return apiRequest<CurrencyOption[]>(
    `/api/v1/currencies/business/${businessId}`,
    { cacheTtlMs: 30000, method: "GET" }
  );
}

export function addBusinessCurrency(
  businessId: number,
  currencyId: number
): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(
    `/api/v1/businesses/${businessId}/currencies`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify({ currency_id: currencyId }) }
  );
}

export function removeBusinessCurrency(
  businessId: number,
  currencyId: number
): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `/api/v1/businesses/${businessId}/currencies/${currencyId}`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "DELETE" }
  );
}

export function checkCurrencyUsage(
  businessId: number,
  currencyId: number
): Promise<CurrencyUsage> {
  return apiRequest<CurrencyUsage>(
    `/api/v1/businesses/${businessId}/currencies/${currencyId}/usage-check`,
    { cacheTtlMs: 30000, method: "GET" }
  );
}

export function listCurrencyRates(
  businessId: number,
  params: { currencyId?: number | null; skip?: number; take?: number } = {}
): Promise<CurrencyRateListResponse> {
  const qs = new URLSearchParams();
  qs.set("skip", String(params.skip ?? 0));
  qs.set("take", String(params.take ?? 50));
  if (params.currencyId != null) {
    qs.set("currency_id", String(params.currencyId));
  }
  return apiRequest<CurrencyRateListResponse>(
    `/api/v1/businesses/${businessId}/currency-rates?${qs.toString()}`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function createCurrencyRate(
  businessId: number,
  payload: CreateCurrencyRatePayload
): Promise<CurrencyRateRow> {
  return apiRequest<CurrencyRateRow>(
    `/api/v1/businesses/${businessId}/currency-rates`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
  );
}

export function updateCurrencyRate(
  businessId: number,
  rateId: number,
  payload: UpdateCurrencyRatePayload
): Promise<CurrencyRateRow> {
  return apiRequest<CurrencyRateRow>(
    `/api/v1/businesses/${businessId}/currency-rates/${rateId}`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
  );
}

export function deleteCurrencyRate(
  businessId: number,
  rateId: number
): Promise<{ id: number }> {
  return apiRequest<{ id: number }>(
    `/api/v1/businesses/${businessId}/currency-rates/${rateId}`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "DELETE" }
  );
}

export function getLatestCurrencyRates(
  businessId: number
): Promise<LatestCurrencyRatesResponse> {
  return apiRequest<LatestCurrencyRatesResponse>(
    `/api/v1/businesses/${businessId}/currency-rates/latest`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function applyRatesFromGlobal(
  businessId: number,
  items: Array<{ currency_id: number; symbol?: string }>,
  note?: string
): Promise<{ created: Record<string, unknown>[]; count: number }> {
  return apiRequest<{ created: Record<string, unknown>[]; count: number }>(
    `/api/v1/businesses/${businessId}/currency-rates/apply-from-global`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify({ items, note }) }
  );
}

export function listBusinessUsers(
  businessId: number
): Promise<BusinessUsersListResponse> {
  return apiRequest<BusinessUsersListResponse>(
    `/api/v1/business/${businessId}/users`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function getBusinessUserDetail(
  businessId: number,
  userId: number
): Promise<BusinessUser> {
  return apiRequest<{ user: BusinessUser }>(
    `/api/v1/business/${businessId}/users/${userId}`,
    { cacheTtlMs: 15000, method: "GET" }
  ).then((d) => d.user);
}

export function addBusinessUser(
  businessId: number,
  payload: AddBusinessUserPayload
): Promise<{ user: BusinessUser }> {
  return apiRequest<{ user: BusinessUser }>(
    `/api/v1/business/${businessId}/users`,
    { invalidatePrefixes: [`/api/v1/business/${businessId}`], method: "POST", body: JSON.stringify(payload) }
  );
}

export function updateUserPermissions(
  businessId: number,
  userId: number,
  payload: {
    permissions: Record<string, Record<string, boolean> | boolean>;
    apply_membership_expiry?: boolean;
    membership_expires_at?: string | null;
  }
): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(
    `/api/v1/business/${businessId}/users/${userId}/permissions`,
    { invalidatePrefixes: [`/api/v1/business/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
  );
}

export function removeBusinessUser(
  businessId: number,
  userId: number
): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(
    `/api/v1/business/${businessId}/users/${userId}`,
    { invalidatePrefixes: [`/api/v1/business/${businessId}`], method: "DELETE" }
  );
}

export function getDocumentNumberingSettings(
  businessId: number
): Promise<DocumentNumberingSetting[]> {
  return apiRequest<DocumentNumberingSetting[]>(
    `/api/v1/businesses/${businessId}/document-numbering-settings`,
    { cacheTtlMs: 30000, method: "GET" }
  );
}

export function getDocumentNumberingStrategy(
  businessId: number
): Promise<{ numbering_mode: string }> {
  return apiRequest<{ numbering_mode: string }>(
    `/api/v1/businesses/${businessId}/document-numbering-settings/strategy`,
    { cacheTtlMs: 30000, method: "GET" }
  );
}

export function setDocumentNumberingStrategy(
  businessId: number,
  numberingMode: "simple" | "advanced"
): Promise<{ numbering_mode: string }> {
  return apiRequest<{ numbering_mode: string }>(
    `/api/v1/businesses/${businessId}/document-numbering-settings/strategy`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify({ numbering_mode: numberingMode }) }
  );
}

export function saveDocumentNumberingSetting(
  businessId: number,
  payload: DocumentNumberingSettingPayload
): Promise<DocumentNumberingSetting> {
  return apiRequest<DocumentNumberingSetting>(
    `/api/v1/businesses/${businessId}/document-numbering-settings`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
  );
}

export function deleteDocumentNumberingSetting(
  businessId: number,
  documentType: string
): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(
    `/api/v1/businesses/${businessId}/document-numbering-settings/${encodeURIComponent(documentType)}`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "DELETE" }
  );
}

export function getCreditSettings(businessId: number): Promise<CreditSettings> {
  return apiRequest<CreditSettings>(
    `/api/v1/businesses/${businessId}/credit/settings`,
    { cacheTtlMs: 30000, method: "GET" }
  );
}

export function updateCreditSettings(
  businessId: number,
  payload: CreditSettingsPayload
): Promise<CreditSettings> {
  return apiRequest<CreditSettings>(
    `/api/v1/businesses/${businessId}/credit/settings`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
  );
}

export function listInstallmentPlans(
  businessId: number
): Promise<InstallmentPlan[]> {
  return apiRequest<{ items: InstallmentPlan[] }>(
    `/api/v1/businesses/${businessId}/credit/installment-plans`,
    { cacheTtlMs: 15000, method: "GET" }
  ).then((d) => d.items ?? []);
}

export function createInstallmentPlan(
  businessId: number,
  payload: InstallmentPlanPayload
): Promise<InstallmentPlan> {
  return apiRequest<InstallmentPlan>(
    `/api/v1/businesses/${businessId}/credit/installment-plans`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
  );
}

export function updateInstallmentPlan(
  businessId: number,
  planId: number,
  payload: Partial<InstallmentPlanPayload>
): Promise<InstallmentPlan> {
  return apiRequest<InstallmentPlan>(
    `/api/v1/businesses/${businessId}/credit/installment-plans/${planId}`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
  );
}

export function deleteInstallmentPlan(
  businessId: number,
  planId: number
): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>(
    `/api/v1/businesses/${businessId}/credit/installment-plans/${planId}`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "DELETE" }
  );
}

export function getPersonCredit(
  businessId: number,
  personId: number
): Promise<PersonCredit> {
  return apiRequest<PersonCredit>(
    `/api/v1/businesses/${businessId}/credit/persons/${personId}`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function updatePersonCredit(
  businessId: number,
  personId: number,
  payload: PersonCreditPayload
): Promise<PersonCredit> {
  return apiRequest<PersonCredit>(
    `/api/v1/businesses/${businessId}/credit/persons/${personId}`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
  );
}

export function getFxAutoSyncSettings(
  businessId: number
): Promise<FxAutoSyncSettings> {
  return apiRequest<FxAutoSyncSettings>(
    `/api/v1/businesses/${businessId}/fx-auto-sync`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function updateFxAutoSyncSettings(
  businessId: number,
  payload: FxAutoSyncPayload
): Promise<FxAutoSyncSettings> {
  return apiRequest<FxAutoSyncSettings>(
    `/api/v1/businesses/${businessId}/fx-auto-sync`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "PUT", body: JSON.stringify(payload) }
  );
}

export function previewFxAutoSync(
  businessId: number,
  draft?: FxAutoSyncPayload
): Promise<FxAutoSyncPreviewResponse> {
  return apiRequest<FxAutoSyncPreviewResponse>(
    `/api/v1/businesses/${businessId}/fx-auto-sync/preview`,
    { method: "POST", body: JSON.stringify(draft ?? {}), skipCacheInvalidation: true }
  );
}

export function runFxAutoSyncNow(
  businessId: number
): Promise<FxAutoSyncRunResponse> {
  return apiRequest<FxAutoSyncRunResponse>(
    `/api/v1/businesses/${businessId}/fx-auto-sync/run-now`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST" }
  );
}

export function getFxGlobalRatesLatest(
  businessId: number
): Promise<FxGlobalRatesResponse> {
  return apiRequest<FxGlobalRatesResponse>(
    `/api/v1/businesses/${businessId}/fx-global-rates/latest`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function previewPeriodEndFxRevaluation(
  businessId: number,
  fiscalYearId?: number | null
): Promise<PeriodEndFxPreview> {
  const qs = new URLSearchParams();
  if (fiscalYearId != null && fiscalYearId > 0) {
    qs.set("fiscal_year_id", String(fiscalYearId));
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<PeriodEndFxPreview>(
    `/api/v1/businesses/${businessId}/period-end-fx-revaluation/preview${suffix}`,
    { cacheTtlMs: 15000, method: "GET" }
  );
}

export function createPeriodEndFxRevaluation(
  businessId: number,
  payload: PeriodEndFxCreatePayload
): Promise<PeriodEndFxCreateResult> {
  return apiRequest<PeriodEndFxCreateResult>(
    `/api/v1/businesses/${businessId}/period-end-fx-revaluation`,
    { invalidatePrefixes: [`/api/v1/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
  );
}

export function getFxRevaluationReport(
  businessId: number,
  payload: FxRevaluationReportPayload
): Promise<FxRevaluationReportResponse> {
  return apiRequest<FxRevaluationReportResponse>(
    `/api/v1/businesses/${businessId}/reports/fx-revaluation`,
    { method: "POST", body: JSON.stringify(payload), skipCacheInvalidation: true }
  );
}
