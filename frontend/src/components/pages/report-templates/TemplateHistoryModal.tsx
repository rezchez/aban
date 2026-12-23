"use client";

import { Loader2, X } from "lucide-react";
import { formatDate, statusLabel } from "./helpers";

interface HistoryEvent {
  id: number | string;
  from_status?: string | null;
  to_status?: string | null;
  created_at?: string | null;
  actor_display?: string | null;
  reason?: string | null;
}

interface TemplateHistoryModalProps {
  name: string;
  loading: boolean;
  events: HistoryEvent[];
  onClose: () => void;
}

export function TemplateHistoryModal({
  name,
  loading,
  events,
  onClose,
}: TemplateHistoryModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[80vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-background p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <h3 className="text-sm font-bold">تاریخچه وضعیت: {name}</h3>
          <button type="button" onClick={onClose}>
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : events.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted-foreground">
            تاریخچه‌ای ثبت نشده است.
          </p>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div key={ev.id} className="rounded-xl border px-3 py-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">
                    {statusLabel(ev.from_status)} ← {statusLabel(ev.to_status)}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {formatDate(ev.created_at)}
                  </span>
                </div>
                {ev.actor_display && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    کاربر: {ev.actor_display}
                  </p>
                )}
                {ev.reason && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    دلیل: {ev.reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
