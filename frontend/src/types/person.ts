export interface PersonGroupRecord {
  id: number;
  name?: string;
  title?: string;
  code?: string | number | null;
  description?: string | null;
  sort_order?: number;
  is_active?: boolean;
  persons_count?: number;
  profile_defaults?: Record<string, unknown> | null;
}

export interface PersonRecord {
  id: number;
  code?: string | number;
  person_code?: string | number;
  alias_name?: string;
  nikename?: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  group?: string | PersonGroupRecord | null;
  group_name?: string;
  group_id?: number | null;
  groups?: PersonGroupRecord[];
  person_type?: "customer" | "supplier" | "both" | string;
  company_name?: string;
  company?: string;
  prefix?: string;
  legal_type?: string;
  mobile?: string;
  mobile2?: string;
  mobile3?: string;
  phone?: string;
  tel?: string;
  fax?: string;
  email?: string;
  website?: string;
  national_id?: string;
  national_code?: string;
  shares_count?: number | string;
  sales_commission_percent?: number;
  sales_return_commission_percent?: number;
  sales_commission_amount?: number;
  sales_return_commission_amount?: number;
  payment_id?: string;
  registration_number?: string;
  economic_code?: string;
  country?: string;
  province?: string;
  city?: string;
  address?: string;
  postal_code?: string;
  balance?: number;
  status?: string;
}

export interface PersonsPagination {
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface PersonsListResult {
  items: PersonRecord[];
  pagination: PersonsPagination;
}

export interface CreatePersonPayload {
  nikename: string;
  mobile?: string;
  tel?: string;
  email?: string;
  address?: string;
  person_type?: string;
}
