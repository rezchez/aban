import { apiDownloadFile, apiRequest } from "@/lib/api/client";

export interface PayrollDashboard {
  total_employees?: number;
  active_employees?: number;
  total_runs?: number;
  draft_runs?: number;
  finalized_runs?: number;
  last_run_total_net?: number;
  [key: string]: unknown;
}

export interface PayrollRunItem {
  id: number;
  title?: string | null;
  code?: string | null;
  period_name?: string | null;
  period?: string | null;
  status?: string | null;
  total_gross?: number | null;
  total_deductions?: number | null;
  total_net?: number | null;
  employee_count?: number | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export interface PayrollEmployee {
  id: number;
  person_id?: number | null;
  person_name?: string | null;
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  national_code?: string | null;
  employee_code?: string | null;
  personnel_code?: string | null;
  department_id?: number | null;
  department_name?: string | null;
  job_title?: string | null;
  employment_type?: string | null;
  base_salary?: number | null;
  hire_date?: string | null;
  termination_date?: string | null;
  insurance_number?: string | null;
  tax_id?: string | null;
  is_active?: boolean;
  [key: string]: unknown;
}

export interface PayrollItemDef {
  id: number;
  title?: string | null;
  name?: string | null;
  code?: string | null;
  type?: string | null;
  category_name?: string | null;
  is_taxable?: boolean;
  is_insurable?: boolean;
  [key: string]: unknown;
}

export interface PayrollDepartment {
  id: number;
  name?: string | null;
  title?: string | null;
  code?: string | null;
  [key: string]: unknown;
}

function extractList<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.rows)) return obj.rows as T[];
  }
  return [];
}

export async function getPayrollDashboard(
  businessId: number
): Promise<PayrollDashboard> {
  return apiRequest<PayrollDashboard>(
    `/api/v1/payroll/business/${businessId}/dashboard`, { cacheTtlMs: 10000 });
}

export async function listPayrollRuns(
  businessId: number
): Promise<PayrollRunItem[]> {
  const res = await apiRequest<unknown>(
    `/api/v1/payroll/business/${businessId}/runs`, { cacheTtlMs: 15000 });
  return extractList<PayrollRunItem>(res);
}

export async function listPayrollEmployees(
  businessId: number,
  includeInactive = false
): Promise<PayrollEmployee[]> {
  const res = await apiRequest<unknown>(
    `/api/v1/payroll/business/${businessId}/employees?limit=500&include_inactive=${includeInactive}`, { cacheTtlMs: 15000 });
  return extractList<PayrollEmployee>(res);
}

export async function listPayrollItems(
  businessId: number
): Promise<PayrollItemDef[]> {
  const res = await apiRequest<unknown>(
    `/api/v1/payroll/business/${businessId}/items`, { cacheTtlMs: 15000 });
  return extractList<PayrollItemDef>(res);
}

export async function listPayrollDepartments(
  businessId: number
): Promise<PayrollDepartment[]> {
  const res = await apiRequest<unknown>(
    `/api/v1/payroll/business/${businessId}/departments`, { cacheTtlMs: 15000 });
  return extractList<PayrollDepartment>(res);
}

export async function createPayrollDepartment(
  businessId: number,
  name: string
): Promise<PayrollDepartment> {
  return apiRequest<PayrollDepartment>(
    `/api/v1/payroll/business/${businessId}/departments`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`],
      method: "POST",
      body: JSON.stringify({ name }),
    }
  );
}

export async function getPayrollRun(
  businessId: number,
  runId: number
): Promise<PayrollRunItem> {
  return apiRequest<PayrollRunItem>(
    `/api/v1/payroll/business/${businessId}/runs/${runId}`, { cacheTtlMs: 15000 });
}

export async function createPayrollRun(
  businessId: number,
  payload: { title: string; period?: string; description?: string }
): Promise<PayrollRunItem> {
  return apiRequest<PayrollRunItem>(
    `/api/v1/payroll/business/${businessId}/runs`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function finalizePayrollRun(
  businessId: number,
  runId: number
): Promise<PayrollRunItem> {
  return apiRequest<PayrollRunItem>(
    `/api/v1/payroll/business/${businessId}/runs/${runId}/finalize`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`], method: "POST" }
  );
}

export async function approvePayrollRun(
  businessId: number,
  runId: number
): Promise<PayrollRunItem> {
  return apiRequest<PayrollRunItem>(
    `/api/v1/payroll/business/${businessId}/runs/${runId}/approve`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`], method: "POST" }
  );
}

export async function cancelPayrollRun(
  businessId: number,
  runId: number
): Promise<PayrollRunItem> {
  return apiRequest<PayrollRunItem>(
    `/api/v1/payroll/business/${businessId}/runs/${runId}/cancel`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`], method: "POST" }
  );
}

export async function deletePayrollRun(
  businessId: number,
  runId: number
): Promise<void> {
  await apiRequest<void>(
    `/api/v1/payroll/business/${businessId}/runs/${runId}`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`], method: "DELETE" }
  );
}

export async function getPayrollSettings(
  businessId: number
): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(
    `/api/v1/payroll/business/${businessId}/settings`, { cacheTtlMs: 30000 });
}

export async function updatePayrollSettings(
  businessId: number,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(
    `/api/v1/payroll/business/${businessId}/settings`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function getPayrollReport(
  businessId: number,
  reportType: "item-summary" | "employee-summary" | "statutory-summary" | "period-overview"
): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(
    `/api/v1/payroll/business/${businessId}/reports/${reportType}`, { cacheTtlMs: 15000 });
}

export async function createPayrollEmployee(
  businessId: number,
  payload: Record<string, unknown>
): Promise<PayrollEmployee> {
  return apiRequest<PayrollEmployee>(
    `/api/v1/payroll/business/${businessId}/employees`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function updatePayrollEmployee(
  businessId: number,
  employeeId: number,
  payload: Record<string, unknown>
): Promise<PayrollEmployee> {
  return apiRequest<PayrollEmployee>(
    `/api/v1/payroll/business/${businessId}/employees/${employeeId}`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

export async function createPayrollItem(
  businessId: number,
  payload: Record<string, unknown>
): Promise<PayrollItemDef> {
  return apiRequest<PayrollItemDef>(
    `/api/v1/payroll/business/${businessId}/items`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function updatePayrollItem(
  businessId: number,
  itemId: number,
  payload: Record<string, unknown>
): Promise<PayrollItemDef> {
  return apiRequest<PayrollItemDef>(
    `/api/v1/payroll/business/${businessId}/items/${itemId}`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}

export async function deletePayrollItem(
  businessId: number,
  itemId: number
): Promise<void> {
  await apiRequest<void>(
    `/api/v1/payroll/business/${businessId}/items/${itemId}`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`], method: "DELETE" }
  );
}

export async function downloadEmployeesTemplate(businessId: number): Promise<void> {
  await apiDownloadFile(
    `/api/v1/payroll/business/${businessId}/employees/import/template`,
    {},
    "payroll_employees_template.xlsx"
  );
}

export async function importEmployeesExcel(
  businessId: number,
  file: File,
  dryRun = true
): Promise<Record<string, unknown>> {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest<Record<string, unknown>>(
    `/api/v1/payroll/business/${businessId}/employees/import/excel?dry_run=${dryRun}`,
    { invalidatePrefixes: [`/api/v1/payroll/business/${businessId}`],
      method: "POST",
      body: formData,
    }
  );
}

export interface PayrollPeriod {
  id: number;
  title?: string | null;
  year?: number | null;
  month?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  status?: string | null;
  [key: string]: unknown;
}

export async function listPayrollPeriods(
  businessId: number
): Promise<PayrollPeriod[]> {
  const res = await apiRequest<unknown>(
    `/api/v1/payroll/business/${businessId}/periods`, { cacheTtlMs: 15000 });
  return extractList<PayrollPeriod>(res);
}

export async function downloadPayslipPdf(
  businessId: number,
  runId: number,
  lineId?: number
): Promise<void> {
  const qs = lineId != null ? `?line_id=${lineId}` : "";
  await apiDownloadFile(
    `/api/v1/payroll/business/${businessId}/runs/${runId}/payslip/pdf${qs}`,
    {},
    `payslip_${runId}${lineId != null ? `_line_${lineId}` : ""}.pdf`
  );
}
