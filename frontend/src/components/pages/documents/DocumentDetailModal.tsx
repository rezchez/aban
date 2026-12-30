"use client";

import type { RefObject, UIEventHandler } from "react";
import { Pencil, X } from "lucide-react";
import {
  formatMoney,
  lineTafsirLabel,
  type AccountingDocument,
  type DocumentLine,
} from "./helpers";

interface DocumentDetailModalProps {
  detailDoc: AccountingDocument;
  detailLoading: boolean;
  detailLines: DocumentLine[];
  detailHeaderRef: RefObject<HTMLTableElement | null>;
  detailBodyRef: RefObject<HTMLDivElement | null>;
  handleDetailBodyScroll: UIEventHandler<HTMLDivElement>;
  onClose: () => void;
  onEdit: (doc: AccountingDocument) => void;
}

export function DocumentDetailModal({
  detailDoc,
  detailLoading,
  detailLines,
  detailHeaderRef,
  detailBodyRef,
  handleDetailBodyScroll,
  onClose,
  onEdit,
}: DocumentDetailModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-bold text-slate-900">
            جزئیات سند {detailDoc.code ?? detailDoc.id}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {/* No top padding on the scroll container itself: it would stay as a
            gap above the sticky table header, with rows visible in it. The
            top spacing lives on the inner wrapper instead. */}
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {detailLoading ? (
            <div className="py-10 text-center text-sm text-slate-400">در حال بارگذاری...</div>
          ) : (
            <div className="space-y-4 pt-6">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-slate-500">تاریخ: </span>
                  <span className="font-semibold">{detailDoc.document_date || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-500">وضعیت: </span>
                  <span className="font-semibold">{detailDoc.status_name || "قطعی"}</span>
                </div>
                <div>
                  <span className="text-slate-500">توضیحات: </span>
                  <span className="font-semibold">{detailDoc.description || "—"}</span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200">
                {/* Sticky inside the modal's own scroll area: no page top-bar offset,
                    otherwise rows scroll into the gap above the header. */}
                <div className="sticky top-0 z-10 overflow-hidden rounded-t-xl border-b border-slate-200 bg-slate-50">
                  <table
                    ref={detailHeaderRef}
                    className="w-full min-w-max sm:min-w-full table-fixed text-right text-xs will-change-transform"
                  >
                    <colgroup>
                      <col style={{ width: "160px", minWidth: "160px" }} />
                      <col style={{ width: "140px", minWidth: "140px" }} />
                      <col style={{ width: "180px", minWidth: "180px" }} />
                      <col style={{ width: "120px", minWidth: "120px" }} />
                      <col style={{ width: "120px", minWidth: "120px" }} />
                    </colgroup>
                    <thead className="text-slate-600">
                      <tr>
                        <th className="px-3 py-2">حساب</th>
                        <th className="px-3 py-2">تفصیل</th>
                        <th className="px-3 py-2">توضیحات</th>
                        <th className="px-3 py-2">بدهکار</th>
                        <th className="px-3 py-2">بستانکار</th>
                      </tr>
                    </thead>
                  </table>
                </div>
                <div
                  ref={detailBodyRef}
                  onScroll={handleDetailBodyScroll}
                  className="overflow-x-auto overscroll-x-contain"
                >
                  <table className="w-full min-w-max sm:min-w-full table-fixed text-right text-xs">
                    <colgroup>
                      <col style={{ width: "160px", minWidth: "160px" }} />
                      <col style={{ width: "140px", minWidth: "140px" }} />
                      <col style={{ width: "180px", minWidth: "180px" }} />
                      <col style={{ width: "120px", minWidth: "120px" }} />
                      <col style={{ width: "120px", minWidth: "120px" }} />
                    </colgroup>
                    <tbody className="divide-y divide-slate-100">
                      {detailLines.map((ln, idx) => (
                        <tr key={ln.id ?? idx}>
                          <td className="px-3 py-2 font-medium">
                            {ln.account_code ? `${ln.account_code} - ` : ""}
                            {ln.account_name || "—"}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {lineTafsirLabel(ln) || "—"}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{ln.description || "—"}</td>
                          <td className="px-3 py-2 font-medium">{formatMoney(ln.debit)}</td>
                          <td className="px-3 py-2 font-medium">{formatMoney(ln.credit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={() => onEdit(detailDoc)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Pencil className="h-3.5 w-3.5" />
            ویرایش سند
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
