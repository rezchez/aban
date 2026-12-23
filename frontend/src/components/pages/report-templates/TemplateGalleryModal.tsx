"use client";

import { Loader2, Plus, X } from "lucide-react";
import type { TemplateGalleryItem } from "@/lib/api/report-templates";

interface TemplateGalleryModalProps {
  galleryItems: TemplateGalleryItem[];
  galleryLoading: boolean;
  galleryError: string | null;
  galleryUsingId: string | number | null;
  canWrite: boolean;
  onUseItem: (item: TemplateGalleryItem) => void;
  onClose: () => void;
}

export function TemplateGalleryModal({
  galleryItems,
  galleryLoading,
  galleryError,
  galleryUsingId,
  canWrite,
  onUseItem,
  onClose,
}: TemplateGalleryModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-background p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <h3 className="text-sm font-bold">گالری قالب‌های آماده</h3>
          <button type="button" onClick={onClose}>
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>
        {galleryError && (
          <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
            {galleryError}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {galleryLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : galleryItems.length === 0 ? (
            <p className="py-12 text-center text-xs text-muted-foreground">
              قالبی در گالری یافت نشد.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {galleryItems.map((g) => (
                <div key={g.id} className="rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{g.label_fa}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {g.module_key} / {g.subtype || "—"}
                      </p>
                    </div>
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border"
                      style={{ background: g.preview_accent || "#64748b" }}
                    />
                  </div>
                  <p className="mt-2 text-xs leading-6 text-muted-foreground">
                    {g.description_fa}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {g.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-secondary px-2 py-0.5 text-[10px]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!canWrite || galleryUsingId != null}
                    onClick={() => onUseItem(g)}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {galleryUsingId === g.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    ایجاد قالب از این طرح
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
