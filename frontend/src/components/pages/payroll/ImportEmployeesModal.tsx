"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ImportEmployeesModalProps {
  importing: boolean;
  importFile: File | null;
  importResult: unknown;
  onDownloadTemplate: () => void;
  onFileChange: (file: File | null) => void;
  onImport: (dryRun: boolean) => void;
  onClose: () => void;
}

export function ImportEmployeesModal({
  importing,
  importFile,
  importResult,
  onDownloadTemplate,
  onFileChange,
  onImport,
  onClose,
}: ImportEmployeesModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            ورود گروهی کارمندان از اکسل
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
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-600">
              ابتدا فایل نمونه اکسل را دانلود و تکمیل کنید.
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={onDownloadTemplate}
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
              onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
              className="block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 file:ml-3 file:rounded file:border-0 file:bg-indigo-50 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-indigo-700"
            />
          </div>
          {importResult != null && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <div>بررسی انجام شد:</div>
              <pre className="mt-1 max-h-32 overflow-auto text-[11px]">
                {JSON.stringify(importResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            انصراف
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onImport(true)}
            disabled={importing || !importFile}
          >
            {importing ? "در حال بررسی..." : "بررسی آزمایشی"}
          </Button>
          <Button
            size="sm"
            onClick={() => onImport(false)}
            disabled={importing || !importFile}
          >
            {importing ? "در حال ورود..." : "ثبت نهایی"}
          </Button>
        </div>
      </div>
    </div>
  );
}
