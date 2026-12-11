export interface PersonRecord {
  id: number;
  alias_name?: string;
  nikename?: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  mobile?: string;
  phone?: string;
  tel?: string;
  email?: string;
  address?: string;
  balance?: number;
  person_type?: "customer" | "supplier" | "both" | string;
}

export interface CreatePersonPayload {
  nikename: string;
  mobile?: string;
  tel?: string;
  email?: string;
  address?: string;
  person_type?: string;
}
