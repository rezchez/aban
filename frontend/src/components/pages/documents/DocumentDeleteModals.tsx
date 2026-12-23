"use client";

import type { AccountingDocument } from "./helpers";

interface DocumentDeleteModalsProps {
  deleteTarget: AccountingDocument | null;
  bulkDeleteOpen: boolean;
  selectedCount: number;
  deleting: boolean;
  onCancelSingle: () => void;
  onConfirmSingle: () => void;
  onCancelBulk: () => void;
  onConfirmBulk: () => void;
}

export function DocumentDeleteModals({
  deleteTarget,
  bulkDeleteOpen,
  selectedCount,
  deleting,
  onCancelSingle,
  onConfirmSingle,
  onCancelBulk,
  onConfirmBulk,
}: DocumentDeleteModalsProps) {
  return (
    <>
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">حذف سند حسابداری</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف سند {deleteTarget.code ?? deleteTarget.id} اطمینان دارید؟
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancelSingle}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={onConfirmSingle}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "در حال حذف..." : "حذف"}
              </button>
            </div>
          </div>
        </div>
      )}

      {bulkDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">حذف گروهی اسناد</h3>
            <p className="mt-2 text-sm text-slate-600">
              آیا از حذف {selectedCount.toLocaleString("fa-IR")} سند انتخاب‌شده اطمینان دارید؟
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancelBulk}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={onConfirmBulk}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "در حال حذف..." : "حذف همه"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
