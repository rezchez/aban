"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Link2,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  dashboardApi,
  type QuickLinkPresetOption,
  type QuickLinkStoredItem,
} from "@/lib/api/dashboard";

export function QuickLinksEditorModal({
  businessId,
  onClose,
  onSaved,
  getIconComponent,
}: {
  businessId: number;
  onClose: () => void;
  onSaved: () => void;
  getIconComponent: (iconName: string) => React.ComponentType<{ className?: string }>;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presets, setPresets] = useState<QuickLinkPresetOption[]>([]);
  const [items, setItems] = useState<QuickLinkStoredItem[]>([]);

  const [extTitle, setExtTitle] = useState("");
  const [extUrl, setExtUrl] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [presetsRes, rawRes] = await Promise.all([
        dashboardApi.getQuickLinkPresets(businessId),
        dashboardApi.getQuickLinks(businessId),
      ]);
      setPresets(presetsRes);
      setItems(Array.isArray(rawRes?.items) ? rawRes.items : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بارگذاری میانبرها");
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const moveItem = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const updateTitle = (id: string, value: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        if (it.kind === "external") {
          return { ...it, title: value };
        }
        return { ...it, title_override: value };
      })
    );
  };

  const addPreset = (preset: QuickLinkPresetOption) => {
    const newId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [
      ...prev,
      {
        id: newId,
        kind: "preset",
        preset_id: preset.id,
      },
    ]);
  };

  const addExternal = () => {
    const trimmedUrl = extUrl.trim();
    if (!trimmedUrl) return;
    let normalizedUrl: string;
    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        setError("آدرس لینک خارجی باید با http:// یا https:// شروع شود.");
        return;
      }
      normalizedUrl = parsed.toString();
    } catch {
      setError("فرمت آدرس لینک خارجی معتبر نیست.");
      return;
    }
    setError(null);
    const newId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `ext-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [
      ...prev,
      {
        id: newId,
        kind: "external",
        url: normalizedUrl,
        title: extTitle.trim() || "لینک",
      },
    ]);
    setExtTitle("");
    setExtUrl("");
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await dashboardApi.putQuickLinks(businessId, items);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره میانبرها");
    } finally {
      setSaving(false);
    }
  };

  const presetMap = new Map(presets.map((p) => [p.id, p]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-border bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-3.5">
          <h3 className="text-base font-semibold text-foreground">
            ویرایش دسترسی سریع
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  کاشی‌های فعلی ({items.length})
                </p>
                {items.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    هنوز کاشی‌ای انتخاب نشده است.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {items.map((it, idx) => {
                      const preset = it.preset_id ? presetMap.get(it.preset_id) : undefined;
                      const displayTitle =
                        it.kind === "external"
                          ? it.title ?? ""
                          : it.title_override ?? preset?.title ?? it.preset_id ?? "";
                      return (
                        <div
                          key={it.id}
                          className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/60 p-2.5"
                        >
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              onClick={() => moveItem(idx, -1)}
                              disabled={idx === 0}
                              className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                              title="بالا"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItem(idx, 1)}
                              disabled={idx === items.length - 1}
                              className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-30"
                              title="پایین"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <input
                              type="text"
                              value={displayTitle}
                              onChange={(e) => updateTitle(it.id, e.target.value)}
                              placeholder={preset?.title ?? "عنوان"}
                              className="w-full rounded-lg border border-border/60 bg-background px-2.5 py-1 text-xs text-foreground focus:border-primary focus:outline-none"
                            />
                            {it.kind === "external" && it.url && (
                              <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                                {it.url}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => removeItem(it.id)}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                            title="حذف"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  افزودن از میانبرهای آماده
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((p) => {
                    const Icon = getIconComponent(p.icon);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addPreset(p)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs text-foreground hover:border-primary/40 hover:bg-primary/5 transition-colors"
                      >
                        <Icon className="h-3.5 w-3.5 text-primary" />
                        <span>{p.title}</span>
                        <Plus className="h-3 w-3 text-muted-foreground" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-border/60 bg-muted/20 p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Link2 className="h-3.5 w-3.5" />
                  افزودن لینک خارجی
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={extTitle}
                    onChange={(e) => setExtTitle(e.target.value)}
                    placeholder="عنوان لینک"
                    className="rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                  />
                  <input
                    type="url"
                    value={extUrl}
                    onChange={(e) => setExtUrl(e.target.value)}
                    placeholder="https://example.com"
                    dir="ltr"
                    className="rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={addExternal}
                  disabled={!extUrl.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  افزودن لینک
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border/60 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={loading || saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            ذخیره
          </button>
        </div>
      </div>
    </div>
  );
}
