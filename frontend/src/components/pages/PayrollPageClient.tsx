"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Building2,
  Calculator,
  Edit2,
  FileSpreadsheet,
  ListChecks,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createPayrollDepartment,
  createPayrollEmployee,
  createPayrollItem,
  deletePayrollItem,
  downloadEmployeesTemplate,
  downloadPayslipPdf,
  getPayrollDashboard,
  getPayrollRun,
  importEmployeesExcel,
  listPayrollDepartments,
  listPayrollEmployees,
  listPayrollItems,
  listPayrollPeriods,
  listPayrollRuns,
  updatePayrollEmployee,
  updatePayrollItem,
  type PayrollDashboard,
  type PayrollDepartment,
  type PayrollEmployee,
  type PayrollItemDef,
  type PayrollPeriod,
  type PayrollRunItem,
} from "@/lib/api/payroll";
import { accountingApi, type AccountNode } from "@/lib/api/accounting";
import { personsApi } from "@/lib/api/persons";
import type { PersonRecord } from "@/types/person";
import { ApiError } from "@/lib/api/client";
import { useTopBarSticky } from "@/lib/use-topbar-sticky";
import { useSyncedTableScroll } from "@/lib/use-synced-table-scroll";
import { DataTable } from "@/components/common/DataTable";

type TabKey = "runs" | "employees" | "items" | "departments";

function formatNumber(val: unknown): string {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return "-";
  return new Intl.NumberFormat("fa-IR").format(num);
}

function formatMoneyInput(val: string | number | null | undefined): string {
  if (val == null || val === "") return "";
  const digits = String(val).replace(/[^\d]/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("en-US").format(Number(digits));
}

function parseMoneyInput(val: string): number | null {
  const digits = val.replace(/[^\d]/g, "");
  if (!digits) return null;
  return Number(digits);
}

function formatJalaliDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return new Intl.DateTimeFormat("fa-IR").format(d);
}

function toDateInputValue(val?: string | null): string {
  if (!val) return "";
  const m = String(val).match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: "تمام‌وقت",
  part_time: "پاره‌وقت",
  contract: "قراردادی",
};

const RUN_STATUS_META: Record<string, { label: string; className: string }> = {
  draft: {
    label: "پیش‌نویس",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  finalized: {
    label: "نهایی شده",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  approved: {
    label: "تایید شده",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  cancelled: {
    label: "لغو شده",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export default function PayrollPage() {
  const params = useParams<{ businessId: string }>();
  const businessId = Number(params?.businessId ?? 0);
  const topBarSticky = useTopBarSticky();
  const {
    headerTableRef: itemsHeaderRef,
    bodyScrollRef: itemsBodyRef,
    handleBodyScroll: handleItemsBodyScroll,
  } = useSyncedTableScroll();

  const [tab, setTab] = useState<TabKey>("runs");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<PayrollDashboard>({});
  const [runs, setRuns] = useState<PayrollRunItem[]>([]);
  const [employees, setEmployees] = useState<PayrollEmployee[]>([]);
  const [items, setItems] = useState<PayrollItemDef[]>([]);
  const [departments, setDepartments] = useState<PayrollDepartment[]>([]);
  const [periods, setPeriods] = useState<PayrollPeriod[]>([]);
  const [accounts, setAccounts] = useState<AccountNode[]>([]);

  const [newDeptName, setNewDeptName] = useState("");
  const [creatingDept, setCreatingDept] = useState(false);

  const [empSearch, setEmpSearch] = useState("");
  const [includeInactiveEmps, setIncludeInactiveEmps] = useState(false);
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<PayrollEmployee | null>(null);
  const [empForm, setEmpForm] = useState({
    person_id: "",
    employee_code: "",
    job_title: "",
    base_salary: "",
    department_id: "",
    employment_type: "full_time",
    hire_date: "",
    termination_date: "",
    insurance_number: "",
    tax_id: "",
    is_active: true,
  });
  const [savingEmp, setSavingEmp] = useState(false);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<Record<string, unknown> | null>(null);

  const [payslipEmp, setPayslipEmp] = useState<PayrollEmployee | null>(null);
  const [payslipYear, setPayslipYear] = useState<string>("");
  const [payslipRunId, setPayslipRunId] = useState<string>("");
  const [printingPayslip, setPrintingPayslip] = useState(false);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PayrollItemDef | null>(null);
  const [itemForm, setItemForm] = useState({
    code: "",
    name: "",
    item_kind: "earning",
    calculation_type: "fixed",
    default_amount: "",
    percent_value: "",
    account_id: "",
    sort_order: "0",
    show_on_payslip: true,
    is_active: true,
    is_taxable: true,
    is_insurable: true,
  });
  const [savingItem, setSavingItem] = useState(false);

  const loadAll = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    setError(null);
    try {
      const [dashRes, runsRes, empRes, itemsRes, deptRes, periodsRes, accRes, personsRes] = await Promise.all([
        getPayrollDashboard(businessId).catch(() => ({})),
        listPayrollRuns(businessId).catch(() => []),
        listPayrollEmployees(businessId, includeInactiveEmps),
        listPayrollItems(businessId).catch(() => []),
        listPayrollDepartments(businessId).catch(() => []),
        listPayrollPeriods(businessId).catch(() => []),
        accountingApi.listAccounts(businessId).catch(() => []),
        personsApi.listPersons(businessId, { limit: 200 }).catch(() => ({ items: [] })),
      ]);
      setDashboard(dashRes);
      setRuns(runsRes);
      setEmployees(empRes);
      setItems(itemsRes);
      setDepartments(deptRes);
      setPeriods(periodsRes);
      setAccounts(accRes);
      setPersons(personsRes.items ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "خطا در بارگذاری اطلاعات حقوق و دستمزد"
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, includeInactiveEmps]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateDepartment = async () => {
    if (!newDeptName.trim()) return;
    setCreatingDept(true);
    try {
      await createPayrollDepartment(businessId, newDeptName.trim());
      setNewDeptName("");
      const updated = await listPayrollDepartments(businessId);
      setDepartments(updated);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در ایجاد دپارتمان"
      );
    } finally {
      setCreatingDept(false);
    }
  };

  const openEmpModal = (emp?: PayrollEmployee) => {
    if (emp) {
      setEditingEmp(emp);
      setEmpForm({
        person_id: emp.person_id ? String(emp.person_id) : "",
        employee_code: String(emp.employee_code ?? emp.personnel_code ?? ""),
        job_title: String(emp.job_title ?? ""),
        base_salary: formatMoneyInput(emp.base_salary),
        department_id: emp.department_id ? String(emp.department_id) : "",
        employment_type: String(emp.employment_type ?? "full_time"),
        hire_date: toDateInputValue(emp.hire_date),
        termination_date: toDateInputValue(emp.termination_date),
        insurance_number: String(emp.insurance_number ?? ""),
        tax_id: String(emp.tax_id ?? ""),
        is_active: emp.is_active !== false,
      });
    } else {
      setEditingEmp(null);
      setEmpForm({
        person_id: "",
        employee_code: "",
        job_title: "",
        base_salary: "",
        department_id: "",
        employment_type: "full_time",
        hire_date: "",
        termination_date: "",
        insurance_number: "",
        tax_id: "",
        is_active: true,
      });
    }
    setEmpModalOpen(true);
  };

  const handleSaveEmployee = async () => {
    if (!empForm.employee_code.trim()) {
      setError("کد پرسنلی الزامی است.");
      return;
    }
    if (!editingEmp && !empForm.person_id) {
      setError("انتخاب شخص (کارمند) الزامی است.");
      return;
    }
    setSavingEmp(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        employee_code: empForm.employee_code.trim(),
        job_title: empForm.job_title.trim() || null,
        base_salary: parseMoneyInput(empForm.base_salary),
        department_id: empForm.department_id ? Number(empForm.department_id) : null,
        employment_type: empForm.employment_type || "full_time",
        hire_date: empForm.hire_date || null,
        termination_date: empForm.termination_date || null,
        insurance_number: empForm.insurance_number.trim() || null,
        tax_id: empForm.tax_id.trim() || null,
        is_active: empForm.is_active,
      };
      if (!editingEmp) {
        payload.person_id = Number(empForm.person_id);
        await createPayrollEmployee(businessId, payload);
      } else {
        await updatePayrollEmployee(businessId, editingEmp.id, payload);
      }
      setEmpModalOpen(false);
      setEmployees(await listPayrollEmployees(businessId, includeInactiveEmps));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در ذخیره اطلاعات کارمند"
      );
    } finally {
      setSavingEmp(false);
    }
  };

  const handleDownloadTemplate = async () => {
    setError(null);
    try {
      await downloadEmployeesTemplate(businessId);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در دانلود فایل نمونه"
      );
    }
  };

  const handleImportEmployees = async (dryRun: boolean) => {
    if (!importFile) {
      setError("لطفاً ابتدا فایل اکسل را انتخاب کنید.");
      return;
    }
    setImporting(true);
    setError(null);
    setImportResult(null);
    try {
      const res = await importEmployeesExcel(businessId, importFile, dryRun);
      setImportResult(res);
      if (!dryRun) {
        setImportModalOpen(false);
        setEmployees(await listPayrollEmployees(businessId, includeInactiveEmps));
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در ورود اطلاعات از اکسل"
      );
    } finally {
      setImporting(false);
    }
  };

  const openPayslipModal = (emp: PayrollEmployee) => {
    setPayslipEmp(emp);
    const years = Array.from(
      new Set(
        periods
          .map((p) => p.year)
          .filter((y): y is number => typeof y === "number")
      )
    ).sort((a, b) => b - a);
    setPayslipYear(years[0] ? String(years[0]) : "");
    setPayslipRunId(runs[0] ? String(runs[0].id) : "");
  };

  const handlePrintPayslip = async () => {
    if (!payslipEmp || !payslipRunId) {
      setError("لطفاً لیست/دوره حقوق را انتخاب کنید.");
      return;
    }
    setPrintingPayslip(true);
    setError(null);
    try {
      const runId = Number(payslipRunId);
      const runDetail = await getPayrollRun(businessId, runId);
      const lines = Array.isArray((runDetail as Record<string, unknown>).lines)
        ? ((runDetail as Record<string, unknown>).lines as Array<Record<string, unknown>>)
        : [];
      const empLine = lines.find(
        (l) => Number(l.employee_id) === Number(payslipEmp.id)
      );
      if (!empLine || empLine.id == null) {
        setError("این کارمند در لیست حقوق انتخاب‌شده وجود ندارد.");
        return;
      }
      await downloadPayslipPdf(businessId, runId, Number(empLine.id));
      setPayslipEmp(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در دریافت فیش حقوقی"
      );
    } finally {
      setPrintingPayslip(false);
    }
  };

  const openItemModal = (item?: PayrollItemDef) => {
    if (item) {
      setEditingItem(item);
      setItemForm({
        code: String(item.code ?? ""),
        name: String(item.title ?? item.name ?? ""),
        item_kind: String((item as Record<string, unknown>).item_kind ?? "earning"),
        calculation_type: String(
          (item as Record<string, unknown>).calculation_type ?? "fixed"
        ),
        default_amount: String(
          (item as Record<string, unknown>).default_amount ?? ""
        ),
        percent_value: String(
          (item as Record<string, unknown>).percent_value ?? ""
        ),
        account_id: String(
          (item as Record<string, unknown>).account_id ?? ""
        ),
        sort_order: String((item as Record<string, unknown>).sort_order ?? "0"),
        show_on_payslip:
          (item as Record<string, unknown>).show_on_payslip !== false,
        is_active: (item as Record<string, unknown>).is_active !== false,
        is_taxable: Boolean(item.is_taxable),
        is_insurable: Boolean(item.is_insurable),
      });
    } else {
      setEditingItem(null);
      setItemForm({
        code: "",
        name: "",
        item_kind: "earning",
        calculation_type: "fixed",
        default_amount: "",
        percent_value: "",
        account_id: "",
        sort_order: "0",
        show_on_payslip: true,
        is_active: true,
        is_taxable: true,
        is_insurable: true,
      });
    }
    setItemModalOpen(true);
  };

  const handleSaveItem = async () => {
    if (!itemForm.name.trim()) return;
    setSavingItem(true);
    setError(null);
    try {
      const isSystem = Boolean(
        (editingItem as Record<string, unknown> | null)?.is_system
      );
      const payload: Record<string, unknown> = {
        name: itemForm.name.trim(),
        title: itemForm.name.trim(),
        default_amount: itemForm.default_amount.trim()
          ? Number(itemForm.default_amount)
          : null,
        percent_value: itemForm.percent_value.trim()
          ? Number(itemForm.percent_value)
          : null,
        account_id: itemForm.account_id ? Number(itemForm.account_id) : null,
        sort_order: Number(itemForm.sort_order) || 0,
        show_on_payslip: itemForm.show_on_payslip,
        is_active: itemForm.is_active,
        is_taxable: itemForm.is_taxable,
        is_insurable: itemForm.is_insurable,
      };
      if (!isSystem) {
        if (itemForm.code.trim()) {
          payload.code = itemForm.code.trim().toLowerCase();
        }
        payload.item_kind = itemForm.item_kind;
        payload.calculation_type = itemForm.calculation_type;
      }
      if (editingItem) {
        await updatePayrollItem(businessId, editingItem.id, payload);
      } else {
        await createPayrollItem(businessId, payload);
      }
      setItemModalOpen(false);
      setItems(await listPayrollItems(businessId));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در ذخیره عامل حقوقی"
      );
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async (itemId: number) => {
    setError(null);
    try {
      await deletePayrollItem(businessId, itemId);
      setItems(await listPayrollItems(businessId));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "خطا در حذف عامل حقوقی"
      );
    }
  };

  const filteredEmployees = employees.filter((emp) => {
    if (!empSearch.trim()) return true;
    const q = empSearch.trim().toLowerCase();
    const name = (
      emp.full_name ||
      `${emp.first_name ?? ""} ${emp.last_name ?? ""}`
    ).toLowerCase();
    const code = String(emp.employee_code ?? emp.personnel_code ?? "").toLowerCase();
    return name.includes(q) || code.includes(q);
  });

  return (
    <DashboardShell title="حقوق و دستمزد">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                حقوق و دستمزد
              </h1>
              <p className="text-xs text-slate-500">
                مدیریت لیست‌های حقوق، کارکنان، عوامل حقوقی و دپارتمان‌ها
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadAll}
              disabled={loading}
            >
              <RefreshCw
                className={`ml-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              بروزرسانی
            </Button>
            <Link href={`/business/${businessId}/payroll/reports`}>
              <Button variant="outline" size="sm">
                <FileSpreadsheet className="ml-1.5 h-3.5 w-3.5" />
                گزارش‌ها
              </Button>
            </Link>
            <Link href={`/business/${businessId}/settings/payroll`}>
              <Button variant="outline" size="sm">
                <Settings className="ml-1.5 h-3.5 w-3.5" />
                تنظیمات
              </Button>
            </Link>
            <Link href={`/business/${businessId}/payroll/new`}>
              <Button size="sm">
                <Plus className="ml-1.5 h-3.5 w-3.5" />
                لیست حقوق جدید
              </Button>
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">کارکنان فعال</div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {formatNumber(
                dashboard.active_employees ??
                  employees.filter((e) => e.is_active !== false).length
              )}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">تعداد لیست‌های حقوق</div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {formatNumber(dashboard.total_runs ?? runs.length)}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">لیست‌های نهایی شده</div>
            <div className="mt-1 text-xl font-bold text-emerald-700">
              {formatNumber(
                dashboard.finalized_runs ??
                  runs.filter((r) => r.status === "finalized").length
              )}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">خالص آخرین لیست</div>
            <div className="mt-1 text-xl font-bold text-indigo-700">
              {formatNumber(dashboard.last_run_total_net ?? 0)}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
          <Button
            size="sm"
            variant={tab === "runs" ? "default" : "ghost"}
            onClick={() => setTab("runs")}
          >
            <Calculator className="ml-1.5 h-4 w-4" />
            لیست‌های حقوق ({runs.length})
          </Button>
          <Button
            size="sm"
            variant={tab === "employees" ? "default" : "ghost"}
            onClick={() => setTab("employees")}
          >
            <Users className="ml-1.5 h-4 w-4" />
            کارکنان ({employees.length})
          </Button>
          <Button
            size="sm"
            variant={tab === "items" ? "default" : "ghost"}
            onClick={() => setTab("items")}
          >
            <ListChecks className="ml-1.5 h-4 w-4" />
            عوامل حقوقی ({items.length})
          </Button>
          <Button
            size="sm"
            variant={tab === "departments" ? "default" : "ghost"}
            onClick={() => setTab("departments")}
          >
            <Building2 className="ml-1.5 h-4 w-4" />
            دپارتمان‌ها ({departments.length})
          </Button>
        </div>

        {/* Tab Content */}
        <div className="rounded-2xl border border-slate-200 bg-white">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              در حال بارگذاری...
            </div>
          ) : tab === "runs" ? (
            <DataTable
              data={runs}
              rowKey={(run) => run.id}
              emptyMessage="هنوز لیست حقوقی ثبت نشده است."
              columns={[
                {
                  key: "title",
                  header: "عنوان",
                  width: 220,
                  className: "font-medium text-slate-900",
                  sortValue: (run) => String(run.title || run.code || run.id),
                  render: (run) => (
                    <Link
                      href={`/business/${businessId}/payroll/${run.id}`}
                      className="text-indigo-600 hover:underline"
                    >
                      {run.title || run.code || `لیست حقوق #${run.id}`}
                    </Link>
                  ),
                },
                {
                  key: "code",
                  header: "کد",
                  width: 110,
                  className: "font-mono text-xs text-slate-600",
                  sortValue: (run) => String(run.code ?? ""),
                  render: (run) => run.code || "-",
                },
                {
                  key: "run_date",
                  header: "تاریخ لیست",
                  width: 130,
                  className: "text-slate-600",
                  sortValue: (run) => String(run.run_date ?? run.created_at ?? ""),
                  render: (run) =>
                    formatJalaliDate(
                      (run.run_date as string | null | undefined) ?? run.created_at
                    ),
                },
                {
                  key: "status",
                  header: "وضعیت",
                  width: 130,
                  sortValue: (run) => String(run.status ?? "draft"),
                  render: (run) => {
                    const st = RUN_STATUS_META[run.status ?? "draft"] ?? {
                      label: run.status || "نامشخص",
                      className: "bg-slate-100 text-slate-700 border-slate-200",
                    };
                    return (
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${st.className}`}
                      >
                        {st.label}
                      </span>
                    );
                  },
                },
                {
                  key: "net_total",
                  header: "جمع خالص پرداختی",
                  width: 160,
                  className: "font-medium text-emerald-700",
                  sortValue: (run) => Number(run.net_total ?? run.total_net ?? 0),
                  render: (run) => formatNumber(run.net_total ?? run.total_net ?? 0),
                },
                {
                  key: "gross_total",
                  header: "جمع ناخالص",
                  width: 160,
                  className: "font-medium text-slate-900",
                  sortValue: (run) => Number(run.gross_total ?? run.total_gross ?? 0),
                  render: (run) => formatNumber(run.gross_total ?? run.total_gross ?? 0),
                },
              ]}
            />
          ) : tab === "employees" ? (
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-full max-w-xs">
                    <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
                    <Input
                      value={empSearch}
                      onChange={(e) => setEmpSearch(e.target.value)}
                      placeholder="جستجوی کارمند یا کد پرسنلی..."
                      className="pr-9 text-sm"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={includeInactiveEmps}
                      onChange={(e) => setIncludeInactiveEmps(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    نمایش غیرفعال‌ها
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setImportFile(null);
                      setImportResult(null);
                      setImportModalOpen(true);
                    }}
                  >
                    <FileSpreadsheet className="ml-1.5 h-3.5 w-3.5" />
                    ورود از اکسل
                  </Button>
                  <Button size="sm" onClick={() => openEmpModal()}>
                    <Plus className="ml-1.5 h-3.5 w-3.5" />
                    افزودن کارمند
                  </Button>
                </div>
              </div>
              <DataTable
                data={filteredEmployees}
                rowKey={(emp) => emp.id}
                emptyMessage="کارمندی یافت نشد."
                columns={[
                  {
                    key: "code",
                    header: "کد پرسنلی",
                    width: 110,
                    className: "font-mono text-xs text-slate-600",
                    sortValue: (emp) =>
                      String(emp.employee_code || emp.personnel_code || emp.id || ""),
                    render: (emp) =>
                      (emp.employee_code as string) ||
                      emp.personnel_code ||
                      emp.id,
                  },
                  {
                    key: "name",
                    header: "نام و نام خانوادگی",
                    width: 170,
                    className: "font-medium text-slate-900",
                    sortValue: (emp) =>
                      emp.person_name ||
                      emp.full_name ||
                      `${emp.first_name ?? ""} ${emp.last_name ?? ""}`.trim() ||
                      String(emp.employee_code ?? ""),
                    render: (emp) => (
                      <button
                        type="button"
                        onClick={() => openEmpModal(emp)}
                        className="text-right font-medium text-indigo-600 hover:underline"
                      >
                        {emp.person_name ||
                          emp.full_name ||
                          `${emp.first_name ?? ""} ${emp.last_name ?? ""}`.trim() ||
                          emp.employee_code ||
                          "-"}
                      </button>
                    ),
                  },
                  {
                    key: "actions",
                    header: "عملیات",
                    width: 145,
                    sortable: false,
                    render: (emp) => (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPayslipModal(emp)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                          title="چاپ فیش حقوقی"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          فیش
                        </button>
                        <button
                          type="button"
                          onClick={() => openEmpModal(emp)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                          title="ویرایش کارمند"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          ویرایش
                        </button>
                      </div>
                    ),
                  },
                  {
                    key: "job_title",
                    header: "سمت",
                    width: 140,
                    className: "text-slate-600",
                    sortValue: (emp) => emp.job_title || "",
                    render: (emp) => emp.job_title || "-",
                  },
                  {
                    key: "department",
                    header: "دپارتمان",
                    width: 140,
                    className: "text-slate-600",
                    sortValue: (emp) => {
                      if (emp.department_name) return emp.department_name;
                      if (emp.department_id) {
                        const d = departments.find((x) => x.id === emp.department_id);
                        return d?.name || d?.title || d?.code || "";
                      }
                      return "";
                    },
                    render: (emp) => {
                      if (emp.department_name) return emp.department_name;
                      if (emp.department_id) {
                        const d = departments.find((x) => x.id === emp.department_id);
                        return d?.name || d?.title || d?.code || "-";
                      }
                      return "-";
                    },
                  },
                  {
                    key: "employment_type",
                    header: "نوع همکاری",
                    width: 110,
                    className: "text-slate-600",
                    sortValue: (emp) =>
                      EMPLOYMENT_TYPE_LABELS[emp.employment_type ?? "full_time"] ??
                      emp.employment_type ??
                      "",
                    render: (emp) =>
                      EMPLOYMENT_TYPE_LABELS[emp.employment_type ?? "full_time"] ??
                      emp.employment_type ??
                      "-",
                  },
                  {
                    key: "hire_date",
                    header: "تاریخ استخدام",
                    width: 120,
                    className: "text-slate-600",
                    sortValue: (emp) => emp.hire_date || "",
                    render: (emp) => formatJalaliDate(emp.hire_date),
                  },
                  {
                    key: "base_salary",
                    header: "حقوق پایه",
                    width: 140,
                    className: "font-medium text-slate-900",
                    sortValue: (emp) => Number(emp.base_salary ?? 0),
                    render: (emp) =>
                      emp.base_salary != null ? formatNumber(emp.base_salary) : "-",
                  },
                  {
                    key: "insurance_number",
                    header: "شماره بیمه",
                    width: 120,
                    className: "font-mono text-xs text-slate-600",
                    sortValue: (emp) => emp.insurance_number || "",
                    render: (emp) => emp.insurance_number || "-",
                  },
                  {
                    key: "is_active",
                    header: "وضعیت",
                    width: 90,
                    sortValue: (emp) => (emp.is_active === false ? 0 : 1),
                    render: (emp) => (
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          emp.is_active === false
                            ? "border-slate-200 bg-slate-100 text-slate-600"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {emp.is_active === false ? "غیرفعال" : "فعال"}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          ) : tab === "items" ? (
            <div className="space-y-3 p-4">
              <div className="flex justify-end">
                <Button size="sm" onClick={() => openItemModal()}>
                  <Plus className="ml-1.5 h-3.5 w-3.5" />
                  افزودن عامل حقوقی
                </Button>
              </div>
              {items.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  عامل حقوقی ثبت نشده است.
                </div>
              ) : (
                <div>
                  <div
                    className={`sticky z-10 overflow-hidden border-b border-slate-200 bg-slate-50/95 backdrop-blur ${
                      topBarSticky ? "top-14 sm:top-16" : "top-0"
                    }`}
                  >
                    <table
                      ref={itemsHeaderRef}
                      className="w-full min-w-max sm:min-w-full table-fixed text-right text-sm will-change-transform"
                    >
                      <colgroup>
                        <col style={{ width: "90px", minWidth: "90px" }} />
                        <col style={{ width: "180px", minWidth: "180px" }} />
                        <col style={{ width: "130px", minWidth: "130px" }} />
                        <col style={{ width: "110px", minWidth: "110px" }} />
                        <col style={{ width: "110px", minWidth: "110px" }} />
                        <col style={{ width: "100px", minWidth: "100px" }} />
                      </colgroup>
                      <thead className="text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="px-4 py-3">کد</th>
                          <th className="px-4 py-3">عنوان</th>
                          <th className="px-4 py-3">دسته‌بندی</th>
                          <th className="px-4 py-3">مشمول مالیات</th>
                          <th className="px-4 py-3">مشمول بیمه</th>
                          <th className="px-4 py-3 text-left">عملیات</th>
                        </tr>
                      </thead>
                    </table>
                  </div>
                  <div
                    ref={itemsBodyRef}
                    onScroll={handleItemsBodyScroll}
                    className="overflow-x-auto overscroll-x-contain"
                  >
                    <table className="w-full min-w-max sm:min-w-full table-fixed text-right text-sm">
                      <colgroup>
                        <col style={{ width: "90px", minWidth: "90px" }} />
                        <col style={{ width: "180px", minWidth: "180px" }} />
                        <col style={{ width: "130px", minWidth: "130px" }} />
                        <col style={{ width: "110px", minWidth: "110px" }} />
                        <col style={{ width: "110px", minWidth: "110px" }} />
                        <col style={{ width: "100px", minWidth: "100px" }} />
                      </colgroup>
                      <tbody className="divide-y divide-slate-100">
                      {items.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {item.code || item.id}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {item.title || item.name || "-"}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {item.category_name || item.type || "-"}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {item.is_taxable ? "بله" : "خیر"}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {item.is_insurable ? "بله" : "خیر"}
                          </td>
                          <td className="px-4 py-3 text-left">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openItemModal(item)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                                title="ویرایش"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                title="حذف"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 p-4">
              <div className="flex items-center gap-2">
                <Input
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="نام دپارتمان جدید..."
                  className="max-w-xs text-sm"
                />
                <Button
                  size="sm"
                  onClick={handleCreateDepartment}
                  disabled={creatingDept || !newDeptName.trim()}
                >
                  <Plus className="ml-1.5 h-3.5 w-3.5" />
                  افزودن دپارتمان
                </Button>
              </div>
              {departments.length === 0 ? (
                <div className="py-6 text-center text-sm text-slate-500">
                  دپارتمانی ثبت نشده است.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {departments.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    >
                      <span className="font-medium text-slate-800">
                        {d.name || d.title || `#${d.id}`}
                      </span>
                      {d.code && (
                        <span className="font-mono text-xs text-slate-400">
                          {d.code}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Payslip Print Modal */}
      {payslipEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                چاپ فیش حقوقی —{" "}
                {payslipEmp.person_name ||
                  payslipEmp.full_name ||
                  payslipEmp.employee_code}
              </h3>
              <button
                type="button"
                onClick={() => setPayslipEmp(null)}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              {periods.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">
                    سال
                  </label>
                  <select
                    value={payslipYear}
                    onChange={(e) => setPayslipYear(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="">همه سال‌ها</option>
                    {Array.from(
                      new Set(
                        periods
                          .map((p) => p.year)
                          .filter((y): y is number => typeof y === "number")
                      )
                    )
                      .sort((a, b) => b - a)
                      .map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  دوره / لیست حقوق *
                </label>
                <select
                  value={payslipRunId}
                  onChange={(e) => setPayslipRunId(e.target.value)}
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">انتخاب لیست حقوق...</option>
                  {runs
                    .filter((r) => {
                      if (!payslipYear) return true;
                      const p = periods.find((x) => x.id === r.period_id);
                      return p ? String(p.year) === payslipYear : true;
                    })
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title || r.code || `لیست حقوق #${r.id}`}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPayslipEmp(null)}
              >
                انصراف
              </Button>
              <Button
                size="sm"
                onClick={handlePrintPayslip}
                disabled={printingPayslip || !payslipRunId}
              >
                <Printer className="ml-1.5 h-3.5 w-3.5" />
                {printingPayslip ? "در حال دریافت..." : "چاپ فیش حقوقی"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Import Employees Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                ورود گروهی کارمندان از اکسل
              </h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-xs text-slate-600">
                  ابتدا فایل نمونه اکسل را دانلود و تکمیل کنید.
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadTemplate}
                  disabled={importing}
                >
                  دانلود نمونه
                </Button>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  انتخاب فایل اکسل (.xlsx)
                </label>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => {
                    setImportFile(e.target.files?.[0] ?? null);
                    setImportResult(null);
                  }}
                  className="block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 file:ml-3 file:rounded file:border-0 file:bg-indigo-50 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-indigo-700"
                />
              </div>
              {importResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  <div>بررسی انجام شد:</div>
                  <pre className="mt-1 max-h-32 overflow-auto text-[11px]">
                    {JSON.stringify(importResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setImportModalOpen(false)}
              >
                انصراف
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleImportEmployees(true)}
                disabled={importing || !importFile}
              >
                {importing ? "در حال بررسی..." : "بررسی آزمایشی"}
              </Button>
              <Button
                size="sm"
                onClick={() => handleImportEmployees(false)}
                disabled={importing || !importFile}
              >
                {importing ? "در حال ورود..." : "ثبت نهایی"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Employee Modal */}
      {empModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingEmp ? "ویرایش کارمند" : "افزودن کارمند جدید"}
              </h3>
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {!editingEmp && (
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">
                    شخص (کارمند) *
                  </label>
                  <select
                    value={empForm.person_id}
                    onChange={(e) =>
                      setEmpForm((f) => ({ ...f, person_id: e.target.value }))
                    }
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="">انتخاب شخص...</option>
                    {persons.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nikename || p.name || `${p.id}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  کد پرسنلی *
                </label>
                <Input
                  value={empForm.employee_code}
                  onChange={(e) =>
                    setEmpForm((f) => ({ ...f, employee_code: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  دپارتمان
                </label>
                <select
                  value={empForm.department_id}
                  onChange={(e) =>
                    setEmpForm((f) => ({ ...f, department_id: e.target.value }))
                  }
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">بدون دپارتمان</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name || d.title || d.code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  سمت شغلی
                </label>
                <Input
                  value={empForm.job_title}
                  onChange={(e) =>
                    setEmpForm((f) => ({ ...f, job_title: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  حقوق پایه
                </label>
                <Input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={empForm.base_salary}
                  onChange={(e) =>
                    setEmpForm((f) => ({
                      ...f,
                      base_salary: formatMoneyInput(e.target.value),
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  نوع همکاری
                </label>
                <select
                  value={empForm.employment_type}
                  onChange={(e) =>
                    setEmpForm((f) => ({ ...f, employment_type: e.target.value }))
                  }
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="full_time">تمام‌وقت</option>
                  <option value="part_time">پاره‌وقت</option>
                  <option value="contract">قراردادی</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  تاریخ استخدام
                </label>
                <Input
                  type="date"
                  value={empForm.hire_date}
                  onChange={(e) =>
                    setEmpForm((f) => ({ ...f, hire_date: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  تاریخ ترک کار
                </label>
                <Input
                  type="date"
                  value={empForm.termination_date}
                  onChange={(e) =>
                    setEmpForm((f) => ({ ...f, termination_date: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  شماره بیمه
                </label>
                <Input
                  value={empForm.insurance_number}
                  onChange={(e) =>
                    setEmpForm((f) => ({ ...f, insurance_number: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  کد مالیاتی
                </label>
                <Input
                  value={empForm.tax_id}
                  onChange={(e) =>
                    setEmpForm((f) => ({ ...f, tax_id: e.target.value }))
                  }
                />
              </div>
              <div className="flex items-center sm:col-span-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={empForm.is_active}
                    onChange={(e) =>
                      setEmpForm((f) => ({ ...f, is_active: e.target.checked }))
                    }
                    className="rounded border-slate-300"
                  />
                  کارمند فعال است
                </label>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEmpModalOpen(false)}
              >
                انصراف
              </Button>
              <Button size="sm" onClick={handleSaveEmployee} disabled={savingEmp}>
                {savingEmp ? "در حال ذخیره..." : "ذخیره"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingItem ? "ویرایش عامل حقوقی" : "افزودن عامل حقوقی"}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">کد</label>
                <Input
                  value={itemForm.code}
                  disabled={Boolean((editingItem as Record<string, unknown> | null)?.is_system)}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, code: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  عنوان *
                </label>
                <Input
                  value={itemForm.name}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, name: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  نوع عامل
                </label>
                <select
                  value={itemForm.item_kind}
                  disabled={Boolean((editingItem as Record<string, unknown> | null)?.is_system)}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, item_kind: e.target.value }))
                  }
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="earning">اضافات / مزایا (Earning)</option>
                  <option value="deduction">کسورات (Deduction)</option>
                  <option value="employer_contribution">سهم کارفرما</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  نحوه محاسبه
                </label>
                <select
                  value={itemForm.calculation_type}
                  disabled={Boolean((editingItem as Record<string, unknown> | null)?.is_system)}
                  onChange={(e) =>
                    setItemForm((f) => ({
                      ...f,
                      calculation_type: e.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="fixed">مبلغ ثابت</option>
                  <option value="percentage">درصدی</option>
                  <option value="formula">فرمولی / سیستمی</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  مبلغ پیش‌فرض
                </label>
                <Input
                  type="number"
                  value={itemForm.default_amount}
                  onChange={(e) =>
                    setItemForm((f) => ({
                      ...f,
                      default_amount: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  درصد (%)
                </label>
                <Input
                  type="number"
                  value={itemForm.percent_value}
                  onChange={(e) =>
                    setItemForm((f) => ({
                      ...f,
                      percent_value: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">
                  سرفصل حساب (درختواره حساب‌ها)
                </label>
                <select
                  value={itemForm.account_id}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, account_id: e.target.value }))
                  }
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">بدون سرفصل حساب</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.code} - {acc.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  ترتیب نمایش
                </label>
                <Input
                  type="number"
                  value={itemForm.sort_order}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, sort_order: e.target.value }))
                  }
                />
              </div>
              <div className="flex flex-col justify-center gap-2 pt-2">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={itemForm.show_on_payslip}
                    onChange={(e) =>
                      setItemForm((f) => ({
                        ...f,
                        show_on_payslip: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span>نمایش در فیش حقوقی</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={itemForm.is_active}
                    onChange={(e) =>
                      setItemForm((f) => ({ ...f, is_active: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span>فعال</span>
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={itemForm.is_taxable}
                  onChange={(e) =>
                    setItemForm((f) => ({ ...f, is_taxable: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>مشمول مالیات</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={itemForm.is_insurable}
                  onChange={(e) =>
                    setItemForm((f) => ({
                      ...f,
                      is_insurable: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>مشمول بیمه</span>
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setItemModalOpen(false)}
              >
                انصراف
              </Button>
              <Button size="sm" onClick={handleSaveItem} disabled={savingItem}>
                {savingItem ? "در حال ذخیره..." : "ذخیره"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
