"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Key,
  Plus,
  Trash2,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Shield,
  Clock,
  Globe,
  Pencil,
  X,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profileSettingsApi, type ApiKeyItem } from "@/lib/api/profile-settings";

type FilterType = "active" | "revoked" | "all";

function isKeyRevoked(k: ApiKeyItem) {
  return k.is_active === false || Boolean(k.revoked_at);
}

function formatDateFa(value?: string | null) {
  if (!value) return "نامشخص";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("active");

  const [newName, setNewName] = useState("");
  const [newScopes, setNewScopes] = useState("");
  const [newIpWhitelist, setNewIpWhitelist] = useState("");
  const [newExpiresAt, setNewExpiresAt] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingKey, setEditingKey] = useState<ApiKeyItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editScopes, setEditScopes] = useState("");
  const [editIpWhitelist, setEditIpWhitelist] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await profileSettingsApi.listApiKeys();
      setKeys(list);
    } catch (err) {
      setKeys([]);
      setError(err instanceof Error ? err.message : "خطا در دریافت لیست کلیدهای API");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const filteredKeys = useMemo(() => {
    if (filter === "active") return keys.filter((k) => !isKeyRevoked(k));
    if (filter === "revoked") return keys.filter((k) => isKeyRevoked(k));
    return keys;
  }, [keys, filter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await profileSettingsApi.createApiKey({
        name: newName.trim(),
        scopes: newScopes.trim() || undefined,
        ip_whitelist: newIpWhitelist.trim() || undefined,
        expires_at: newExpiresAt ? new Date(newExpiresAt).toISOString() : undefined,
      });
      setCreatedSecret(res.api_key || res.key || null);
      setNewName("");
      setNewScopes("");
      setNewIpWhitelist("");
      setNewExpiresAt("");
      setSuccess("کلید API جدید با موفقیت ایجاد شد.");
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ایجاد کلید API");
    } finally {
      setCreating(false);
    }
  }

  function startEdit(k: ApiKeyItem) {
    setEditingKey(k);
    setEditName(k.name || "");
    setEditScopes(k.scopes || "");
    setEditIpWhitelist(k.ip_whitelist || "");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingKey) return;
    setSavingEdit(true);
    setError(null);
    setSuccess(null);
    try {
      await profileSettingsApi.updateApiKey(editingKey.id, {
        name: editName.trim() || undefined,
        scopes: editScopes.trim(),
        ip_whitelist: editIpWhitelist.trim(),
      });
      setEditingKey(null);
      setSuccess("کلید API با موفقیت ویرایش شد.");
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ویرایش کلید API");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleRevoke(k: ApiKeyItem) {
    const confirmed = window.confirm(
      `آیا از لغو کلید «${k.name}» مطمئن هستید؟ این عملیات قابل بازگشت نیست.`
    );
    if (!confirmed) return;

    setRevokingId(k.id);
    setError(null);
    setSuccess(null);
    try {
      await profileSettingsApi.revokeApiKey(k.id);
      setSuccess("کلید API با موفقیت لغو شد.");
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در لغو کلید API");
    } finally {
      setRevokingId(null);
    }
  }

  function handleCopy() {
    if (!createdSecret) return;
    navigator.clipboard.writeText(createdSecret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <ProfileShell title="کلیدهای API" onRefresh={loadKeys} isLoading={loading}>
      <div className="mx-auto max-w-3xl space-y-5">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-600">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <Card>
          <CardHeader className="border-b px-5 py-4">
            <CardTitle className="text-sm font-semibold">
              ساخت کلید جدید
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="نام کلید (مثلاً اتصال فروشگاه)"
                  className="rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
                <input
                  type="text"
                  value={newScopes}
                  onChange={(e) => setNewScopes(e.target.value)}
                  placeholder="دسترسی‌ها (اختیاری، مثلاً read,write)"
                  className="rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
                <input
                  type="text"
                  value={newIpWhitelist}
                  onChange={(e) => setNewIpWhitelist(e.target.value)}
                  placeholder="IPهای مجاز (اختیاری، با کاما جدا کنید)"
                  className="rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
                <input
                  type="datetime-local"
                  value={newExpiresAt}
                  onChange={(e) => setNewExpiresAt(e.target.value)}
                  className="rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {creating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  ایجاد کلید
                </button>
              </div>
            </form>

            {createdSecret && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <p className="text-xs font-medium text-emerald-700">
                  کلید جدید ایجاد شد. این مقدار فقط یک‌بار نمایش داده می‌شود:
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-background px-3 py-2 font-mono text-xs">
                  <span className="truncate">{createdSecret}</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="shrink-0 rounded p-1 hover:bg-muted"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {editingKey && (
          <Card className="border-primary/40">
            <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-3">
              <CardTitle className="text-sm font-semibold">
                ویرایش کلید: {editingKey.name}
              </CardTitle>
              <button
                type="button"
                onClick={() => setEditingKey(null)}
                className="rounded p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="p-5">
              <form onSubmit={handleSaveEdit} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="نام کلید"
                    className="rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={editScopes}
                    onChange={(e) => setEditScopes(e.target.value)}
                    placeholder="دسترسی‌ها (scopes)"
                    className="rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={editIpWhitelist}
                    onChange={(e) => setEditIpWhitelist(e.target.value)}
                    placeholder="IPهای مجاز"
                    className="rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingKey(null)}
                    className="rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    ذخیره تغییرات
                  </button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 border-b px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <Key className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                کلیدهای API ({filteredKeys.length})
              </CardTitle>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-muted p-1 text-xs">
              {(
                [
                  { id: "active", label: "فعال" },
                  { id: "revoked", label: "لغوشده" },
                  { id: "all", label: "همه" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    filter === tab.id
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : filteredKeys.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                کلیدی در این بخش یافت نشد.
              </p>
            ) : (
              <div className="divide-y">
                {filteredKeys.map((k) => {
                  const revoked = isKeyRevoked(k);
                  return (
                    <div
                      key={k.id}
                      className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{k.name}</p>
                          {revoked ? (
                            <span className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-600">
                              لغوشده
                            </span>
                          ) : (
                            <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
                              فعال
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                          {k.key_prefix && (
                            <span className="font-mono">پیشوند: {k.key_prefix}...</span>
                          )}
                          {k.scopes && (
                            <span className="inline-flex items-center gap-1">
                              <Shield className="h-3 w-3" />
                              دسترسی: {k.scopes}
                            </span>
                          )}
                          {k.ip_whitelist && (
                            <span className="inline-flex items-center gap-1">
                              <Globe className="h-3 w-3" />
                              IP: {k.ip_whitelist}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            ایجاد: {formatDateFa(k.created_at)}
                          </span>
                          {k.last_used_at && (
                            <span>آخرین استفاده: {formatDateFa(k.last_used_at)}</span>
                          )}
                          {k.expires_at && (
                            <span>انقضا: {formatDateFa(k.expires_at)}</span>
                          )}
                        </div>
                      </div>
                      {!revoked && (
                        <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => startEdit(k)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            ویرایش
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRevoke(k)}
                            disabled={revokingId === k.id}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-500/10 disabled:opacity-50"
                          >
                            {revokingId === k.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            لغو کلید
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
