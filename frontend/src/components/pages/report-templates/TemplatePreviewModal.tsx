"use client";

import { Loader2, X } from "lucide-react";
import type { PreviewState } from "./helpers";

interface TemplatePreviewModalProps {
  preview: PreviewState;
  onClose: () => void;
  onTabChange: (tab: "html" | "pdf") => void;
}

export function TemplatePreviewModal({
  preview,
  onClose,
  onTabChange,
}: TemplatePreviewModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="flex h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-background p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b pb-3">
          <h3 className="text-sm font-bold">پیش‌نمایش قالب: {preview.name}</h3>
          <button type="button" onClick={onClose}>
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>
        <div className="mb-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onTabChange("html")}
            className={`rounded-lg px-3 py-1.5 text-xs ${
              preview.tab === "html"
                ? "bg-primary text-primary-foreground"
                : "border hover:bg-secondary"
            }`}
          >
            HTML
          </button>
          <button
            type="button"
            onClick={() => onTabChange("pdf")}
            className={`rounded-lg px-3 py-1.5 text-xs ${
              preview.tab === "pdf"
                ? "bg-primary text-primary-foreground"
                : "border hover:bg-secondary"
            }`}
          >
            PDF
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden rounded-xl border bg-white">
          {preview.loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            </div>
          ) : preview.error ? (
            <div className="p-6 text-center text-xs text-rose-600">
              {preview.error}
            </div>
          ) : preview.tab === "html" ? (
            <iframe
              title="template-preview-html"
              srcDoc={preview.html}
              sandbox=""
              className="h-full w-full"
            />
          ) : preview.pdfLoading ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              در حال تولید PDF...
            </div>
          ) : preview.pdfUrl ? (
            <iframe
              title="template-preview-pdf"
              src={preview.pdfUrl}
              referrerPolicy="no-referrer"
              className="h-full w-full"
            />
          ) : (
            <div className="p-6 text-center text-xs text-amber-700">
              {preview.pdfError || "پیش‌نمایش PDF در دسترس نیست."}
            </div>
          )}
        </div>
        {preview.pdfUrl && !preview.pdfLoading && (
          <div className="mt-3 flex justify-end">
            <a
              href={preview.pdfUrl}
              download="template-preview.pdf"
              className="rounded-xl border px-3 py-1.5 text-xs hover:bg-secondary"
            >
              دانلود PDF
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
