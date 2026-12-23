"use client";

import { Loader2, X } from "lucide-react";
import type { ReportTemplateScope } from "@/lib/api/report-templates";

interface SchemaKey {
  name: string;
  desc?: string | null;
}

interface TemplateSchemaData {
  keys: SchemaKey[];
  sample_context: unknown;
}

interface TemplateSchemaModalProps {
  scopes: ReportTemplateScope[];
  schemaScope: string;
  schemaLoading: boolean;
  schemaError: string | null;
  schemaData: TemplateSchemaData | null;
  onScopeChange: (scopeId: string) => void;
  onClose: () => void;
}

export function TemplateSchemaModal({
  scopes,
  schemaScope,
  schemaLoading,
  schemaError,
  schemaData,
  onScopeChange,
  onClose,
}: TemplateSchemaModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-background p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <h3 className="text-sm font-bold">متغیرهای قابل استفاده در قالب</h3>
          <button type="button" onClick={onClose}>
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>
        <div className="mb-4">
          <label className="mb-1 block text-xs font-medium">حوزه قالب</label>
          <select
            value={schemaScope}
            onChange={(e) => onScopeChange(e.target.value)}
            className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
          >
            {scopes.map((s) => (
              <option key={s.scope_id} value={s.scope_id}>
                {s.label_fa}
              </option>
            ))}
          </select>
        </div>
        {schemaLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : schemaError ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
            {schemaError}
          </div>
        ) : schemaData ? (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold">کلیدهای متغیر</p>
              <div className="divide-y rounded-xl border">
                {schemaData.keys.map((k) => (
                  <div
                    key={k.name}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div>
                      <code className="font-mono text-primary" dir="ltr">
                        {`{{ ${k.name} }}`}
                      </code>
                      {k.desc && (
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {k.desc}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void navigator.clipboard?.writeText(`{{ ${k.name} }}`)
                      }
                      className="rounded-lg border px-2 py-1 text-[10px] hover:bg-secondary"
                    >
                      کپی
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold">نمونه داده (sample context)</p>
              <pre
                dir="ltr"
                className="max-h-64 overflow-auto rounded-xl border bg-secondary/40 p-3 font-mono text-[11px] leading-5"
              >
                {JSON.stringify(schemaData.sample_context, null, 2)}
              </pre>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
