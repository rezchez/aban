"use client";

import { useCallback, useEffect, useState } from "react";
import { Key, Plus, Trash2, Copy, Check, Loader2 } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { profileSettingsApi, type ApiKeyItem } from "@/lib/api/profile-settings";

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    try {
      const list = await profileSettingsApi.listApiKeys();
      setKeys(list);
    } catch {
      setKeys([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = await profileSettingsApi.createApiKey(newName.trim());
      setCreatedSecret(res.api_key || res.key || null);
      setNewName("");
      await loadKeys();
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: number) {
    await profileSettingsApi.revokeApiKey(id);
    setKeys((prev) => prev.filter((k) => k.id !== id));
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
        <Card>
          <CardHeader className="border-b px-5 py-4">
            <CardTitle className="text-sm font-semibold">
              ساخت کلید جدید
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            <form onSubmit={handleCreate} className="flex gap-2">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="نام کلید (مثلاً اتصال فروشگاه)"
                className="flex-1 rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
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

        <Card>
          <CardHeader className="flex flex-row items-center gap-2 border-b px-5 py-4">
            <Key className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              کلیدهای فعال
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : keys.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                هنوز کلید API ایجاد نکرده‌اید.
              </p>
            ) : (
              <div className="divide-y">
                {keys.map((k) => (
                  <div
                    key={k.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{k.name}</p>
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                        {k.key_prefix ? `${k.key_prefix}...` : `ID: ${k.id}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevoke(k.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
