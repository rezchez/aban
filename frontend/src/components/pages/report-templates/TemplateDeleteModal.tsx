"use client";

import { Trash2 } from "lucide-react";

interface TemplateDeleteModalProps {
  templateName: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function TemplateDeleteModal({
  templateName,
  onCancel,
  onConfirm,
}: TemplateDeleteModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center gap-2 border-b pb-3">
          <Trash2 className="h-5 w-5 text-rose-600" />
          <h3 className="text-sm font-bold">حذف قالب گزارش</h3>
        </div>
        <p className="text-xs leading-6">
          آیا از حذف قالب «{templateName}» اطمینان دارید؟ این عملیات قابل
          بازگشت نیست.
        </p>
        <div className="mt-5 flex justify-end gap-2 border-t pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border px-4 py-2 text-xs hover:bg-secondary"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700"
          >
            حذف قالب
          </button>
        </div>
      </div>
    </div>
  );
}
