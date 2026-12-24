"use client";

import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";

type Primitive = string | number | boolean | null | undefined;

function isPrimitive(v: unknown): v is Primitive {
  return (
    v == null || typeof v === "string" || typeof v === "number" || typeof v === "boolean"
  );
}

const LABELS: Record<string, string> = {
  api_key: "کلید API",
  api_token: "توکن API",
  client_id: "Client ID",
  client_secret: "Client Secret",
  access_token: "Access Token",
  refresh_token: "Refresh Token",
  webhook_url: "آدرس Webhook",
  webhook_secret: "کلید Webhook",
  callback_url: "آدرس بازگشت",
  enabled: "فعال",
  sync_enabled: "همگام‌سازی فعال",
  auto_sync: "همگام‌سازی خودکار",
  store_url: "آدرس فروشگاه",
  url: "آدرس",
  base_url: "آدرس پایه",
  default_warehouse_id: "شناسه انبار پیش‌فرض",
  default_currency_id: "شناسه ارز پیش‌فرض",
  timeout_seconds: "مهلت (ثانیه)",
  poll_interval_seconds: "فاصله بررسی (ثانیه)",
  sync_interval_minutes: "فاصله همگام‌سازی (دقیقه)",
  record_calls: "ضبط تماس‌ها",
  default_extension: "داخلی پیش‌فرض",
  caller_id: "شناسه تماس‌گیرنده",
  transcribe_calls: "رونویسی تماس‌ها",
};

function labelFor(key: string): string {
  return LABELS[key] ?? key;
}

export function KeyValueSettingsForm({
  data,
  saving,
  onSave,
  readOnlyKeys = [],
}: {
  data: Record<string, unknown>;
  saving?: boolean;
  onSave: (patch: Record<string, unknown>) => void | Promise<void>;
  readOnlyKeys?: string[];
}) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [dirty, setDirty] = useState<Record<string, unknown>>({});

  useEffect(() => {
    setValues(data || {});
    setDirty({});
  }, [data]);

  const keys = Object.keys(values || {}).filter((k) => isPrimitive(values[k]));
  const complexKeys = Object.keys(values || {}).filter((k) => !isPrimitive(values[k]));

  const setField = (key: string, val: unknown) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    setDirty((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="space-y-4">
      {keys.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
          تنظیماتی برای نمایش وجود ندارد.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {keys.map((key) => {
            const val = values[key];
            const isReadOnly = readOnlyKeys.includes(key) || /^(has_|is_|updated_at|created_at|id$)/.test(key);
            if (typeof val === "boolean") {
              return (
                <label
                  key={key}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(val)}
                    disabled={isReadOnly}
                    onChange={(e) => setField(key, e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  {labelFor(key)}
                </label>
              );
            }
            return (
              <div key={key}>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {labelFor(key)}
                </label>
                <input
                  type={typeof val === "number" ? "number" : "text"}
                  value={val == null ? "" : String(val)}
                  readOnly={isReadOnly}
                  dir={
                    /url|token|key|secret|id$/i.test(key) ||
                    (typeof val === "string" &&
                      val.length > 0 &&
                      Array.from(val).every((c) => c.charCodeAt(0) <= 127))
                      ? "ltr"
                      : undefined
                  }
                  onChange={(e) => {
                    if (typeof val === "number") {
                      setField(key, e.target.value === "" ? null : Number(e.target.value));
                    } else {
                      setField(key, e.target.value);
                    }
                  }}
                  className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${
                    isReadOnly
                      ? "border-slate-200 bg-slate-100 text-slate-500"
                      : "border-slate-300 focus:border-indigo-500"
                  }`}
                />
              </div>
            );
          })}
        </div>
      )}

      {complexKeys.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-2.5 text-xs">
          <summary className="cursor-pointer select-none font-medium text-slate-600">
            سایر تنظیمات (JSON)
          </summary>
          <div className="mt-2 space-y-2">
            {complexKeys.map((k) => (
              <div key={k}>
                <div className="mb-1 font-mono text-[10px] text-slate-500">{k}</div>
                <textarea
                  dir="ltr"
                  rows={3}
                  defaultValue={JSON.stringify(values[k], null, 2)}
                  readOnly
                  className="w-full rounded-lg border border-slate-200 bg-white p-2 font-mono text-[11px] text-slate-600"
                />
              </div>
            ))}
          </div>
        </details>
      )}

      <div className="flex justify-end border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onSave(dirty)}
          disabled={saving || Object.keys(dirty).length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          ذخیره تنظیمات
        </button>
      </div>
    </div>
  );
}
