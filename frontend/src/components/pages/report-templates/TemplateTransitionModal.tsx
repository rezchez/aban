"use client";

import { Loader2, X } from "lucide-react";
import { statusLabel } from "./helpers";

interface TemplateTransitionModalProps {
  templateName: string;
  toStatus: string;
  reason: string;
  busy: boolean;
  onReasonChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export function TemplateTransitionModal({
  templateName,
  toStatus,
  reason,
  busy,
  onReasonChange,
  onClose,
  onConfirm,
}: TemplateTransitionModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <h3 className="text-sm font-bold">
            تغییر وضعیت به «{statusLabel(toStatus)}»
          </h3>
          <button type="button" onClick={onClose}>
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">قالب: {templateName}</p>
        <label className="mb-1 block text-xs font-medium">دلیل تغییر وضعیت *</label>
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
          className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
          placeholder="دلیل را وارد کنید"
        />
        <div className="mt-4 flex justify-end gap-2 border-t pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border px-4 py-2 text-xs hover:bg-secondary"
          >
            انصراف
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            تأیید
          </button>
        </div>
      </div>
    </div>
  );
}
