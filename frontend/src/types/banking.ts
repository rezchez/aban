export interface CheckRecord {
  id: number;
  sayadi_code?: string;
  check_number?: string;
  amount: number;
  due_date?: string;
  bank_name?: string;
  person_name?: string;
  type?: "receivable" | "payable" | string;
  status?: "pending" | "cashed" | "bounced" | string;
}

export interface PettyCashRecord {
  id: number;
  name: string;
  balance: number;
  description?: string;
}

export interface CreateCheckPayload {
  sayadi_code?: string;
  check_number?: string;
  amount: number;
  due_date: string;
  bank_name?: string;
  type: "receivable" | "payable";
}
