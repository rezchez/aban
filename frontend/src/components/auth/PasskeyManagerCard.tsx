"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Fingerprint,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Cloud,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authApi, type PasskeyItem } from "@/lib/api/auth";
import {
  getPasskeyErrorMessage,
  isPasskeySupported,
  startPasskeyRegistration,
  suggestDefaultDeviceName,
} from "@/lib/webauthn";

function formatDateFa(value?: string | null) {
  if (!value) return "تاکنون استفاده نشده";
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

export function PasskeyManagerCard() {
  const [supported, setSupported] = useState(false);
  const [items, setItems] = useState<PasskeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [deviceName, setDeviceName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadPasskeys = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authApi.listPasskeys();
      setItems(res?.items ?? []);
    } catch (err) {
      setItems([]);
      setError(err instanceof Error ? err.message : "خطا در دریافت لیست Passkeyها");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSupported(isPasskeySupported());
    setDeviceName(suggestDefaultDeviceName());
    loadPasskeys();
  }, [loadPasskeys]);

  async function handleRegister() {
    setError(null);
    setSuccess(null);
    setRegistering(true);
    try {
      const optionsRes = await authApi.getPasskeyRegisterOptions();
      const credential = await startPasskeyRegistration(optionsRes.publicKey);
      const created = await authApi.verifyPasskeyRegister({
        challenge_id: optionsRes.challenge_id,
        credential,
        device_name: deviceName.trim() || suggestDefaultDeviceName(),
      });
      setItems((prev) => [created, ...prev]);
      setSuccess("Passkey جدید با موفقیت ثبت شد. از این پس می‌توانید بدون رمز عبور وارد شوید.");
    } catch (err) {
      setError(getPasskeyErrorMessage(err));
    } finally {
      setRegistering(false);
    }
  }

  async function handleRename(id: number) {
    const clean = editingName.trim();
    if (!clean) return;
    setBusyId(id);
    setError(null);
    setSuccess(null);
    try {
      const updated = await authApi.renamePasskey(id, clean);
      setItems((prev) => prev.map((it) => (it.id === id ? updated : it)));
      setEditingId(null);
      setSuccess("نام Passkey بروزرسانی شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تغییر نام Passkey");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(pk: PasskeyItem) {
    const confirmed = window.confirm(
      `آیا از حذف Passkey «${pk.device_name}» مطمئن هستید؟`
    );
    if (!confirmed) return;
    setBusyId(pk.id);
    setError(null);
    setSuccess(null);
    try {
      await authApi.deletePasskey(pk.id);
      setItems((prev) => prev.filter((it) => it.id !== pk.id));
      setSuccess("Passkey حذف شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف Passkey");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Fingerprint className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-sm font-semibold">
              کلیدهای عبور (Passkey)
            </CardTitle>
            <p className="text-[11px] text-muted-foreground">
              ورود سریع و ایمن با اثر انگشت، چهره یا کلید امنیتی بدون نیاز به رمز عبور
            </p>
          </div>
        </div>

        {supported && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="نام دستگاه (مثلاً مک‌بوک)"
              className="w-40 rounded-xl border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
            />
            <button
              type="button"
              disabled={registering}
              onClick={handleRegister}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {registering ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              افزودن Passkey
            </button>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-3 p-4">
        {!supported && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              مرورگر فعلی از Passkey پشتیبانی نمی‌کند یا اتصال HTTPS فعال نیست.
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            هنوز هیچ Passkey برای حساب شما ثبت نشده است.
          </p>
        ) : (
          <div className="divide-y rounded-xl border">
            {items.map((pk) => {
              const isEditing = editingId === pk.id;
              const isBusy = busyId === pk.id;
              return (
                <div
                  key={pk.id}
                  className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          className="rounded-lg border bg-background px-2.5 py-1 text-xs outline-none focus:border-primary"
                          autoFocus
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRename(pk.id)}
                          className="rounded-lg bg-emerald-600 p-1 text-white hover:opacity-90"
                          title="ذخیره"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border p-1 hover:bg-muted"
                          title="انصراف"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{pk.device_name}</span>
                        {pk.backup_state && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-600">
                            <Cloud className="h-3 w-3" />
                            همگام‌سازی‌شده
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      آخرین استفاده: {formatDateFa(pk.last_used_at)} • ثبت:{" "}
                      {formatDateFa(pk.created_at)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 self-end sm:self-center">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingId(pk.id);
                        setEditingName(pk.device_name);
                      }}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="تغییر نام"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(pk)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                      title="حذف Passkey"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
