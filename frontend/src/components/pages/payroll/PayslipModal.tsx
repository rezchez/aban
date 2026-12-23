"use client";

import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PeriodLike {
  id: number;
  year?: number | null;
}

interface RunLike {
  id: number;
  period_id?: number | null;
  title?: string | null;
  code?: string | null;
}

interface EmployeeLike {
  person_name?: string | null;
  full_name?: string | null;
  employee_code?: string | null;
}

interface PayslipModalProps {
  employee: EmployeeLike;
  periods: PeriodLike[];
  runs: RunLike[];
  payslipYear: string;
  payslipRunId: string;
  printingPayslip: boolean;
  onYearChange: (year: string) => void;
  onRunIdChange: (runId: string) => void;
  onPrint: () => void;
  onClose: () => void;
}

export function PayslipModal({
  employee,
  periods,
  runs,
  payslipYear,
  payslipRunId,
  printingPayslip,
  onYearChange,
  onRunIdChange,
  onPrint,
  onClose,
}: PayslipModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            چاپ فیش حقوقی —{" "}
            {employee.person_name || employee.full_name || employee.employee_code}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3">
          {periods.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">سال</label>
              <select
                value={payslipYear}
                onChange={(e) => onYearChange(e.target.value)}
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
              onChange={(e) => onRunIdChange(e.target.value)}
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
          <Button variant="outline" size="sm" onClick={onClose}>
            انصراف
          </Button>
          <Button
            size="sm"
            onClick={onPrint}
            disabled={printingPayslip || !payslipRunId}
          >
            <Printer className="ml-1.5 h-3.5 w-3.5" />
            {printingPayslip ? "در حال دریافت..." : "چاپ فیش حقوقی"}
          </Button>
        </div>
      </div>
    </div>
  );
}
