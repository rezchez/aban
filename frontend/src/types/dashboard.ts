export interface CurrencyLite {
  id?: number;
  name?: string;
  symbol?: string;
  code?: string;
}

export interface BusinessInfo {
  id: number;
  name: string;
  business_type: string;
  business_field: string;
  owner_id: number;
  address?: string | null;
  phone?: string | null;
  mobile?: string | null;
  created_at: string | { formatted?: string; date_only?: string };
  member_count: number;
}

export interface BusinessStatistics {
  total_sales: number;
  total_purchases: number;
  active_members: number;
  recent_transactions: number;
  currency?: CurrencyLite | null;
  fiscal_year_id?: number | null;
}

export interface Activity {
  id: number;
  title: string;
  description: string;
  icon: string;
  time_ago: string;
}

export interface BusinessDashboardResponse {
  business_info: BusinessInfo;
  statistics: BusinessStatistics;
  recent_activities: Activity[];
}

export interface FiscalYear {
  id: number;
  name?: string;
  title?: string;
  start_date?: string;
  end_date?: string;
  is_current?: boolean;
}

export interface QuickLinkItem {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  icon: string;
  color?: string;
}

export interface TopProductItem {
  id: number;
  name: string;
  quantity: number;
  total_amount: number;
}

export interface CheckSummary {
  receivable_count: number;
  receivable_amount: number;
  payable_count: number;
  payable_amount: number;
  due_soon_count: number;
}

export interface DashboardWidgetDefinition {
  key: string;
  title: string;
  description?: string;
  category?: string;
  default_col_span?: number;
  min_col_span?: number;
  max_col_span?: number;
  icon?: string;
}

export interface DashboardLayoutItem {
  widget_key: string;
  col_span: number;
  order: number;
  visible?: boolean;
}

export interface DashboardLayoutProfile {
  breakpoint: string;
  items: DashboardLayoutItem[];
}

export interface DashboardDefinitionsResponse {
  widgets: DashboardWidgetDefinition[];
}
