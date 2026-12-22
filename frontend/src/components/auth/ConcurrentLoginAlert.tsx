"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ShieldAlert, Monitor, Globe, Clock, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  profileSettingsApi,
  type SessionItem,
} from "@/lib/api/profile-settings";
import { hasClientSession } from "@/lib/auth";

const POLL_INTERVAL_MS = 5_000;
const APPROVED_STORAGE_KEY = "aban_approved_session_ids";

function readApprovedIds(): Set<number> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(APPROVED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is number => typeof id === "number"));
  } catch {
    return new Set();
  }
}

function saveApprovedIds(ids: Set<number>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      APPROVED_STORAGE_KEY,
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // ignore storage errors
  }
}

function parseTimestamp(value?: string | null): number {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
}

function formatDeviceLabel(session: SessionItem): string {
  if (session.device_name && session.device_name.trim()) {
    return session.device_name.trim();
  }
  const parts = [session.os, session.browser].filter(Boolean);
  return parts.length > 0 ? parts.join(" - ") : "دستگاه ناشناس";
}

export function ConcurrentLoginAlert() {
  const [queue, setQueue] = useState<SessionItem[]>([]);
  const [terminating, setTerminating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const baselineLoadedRef = useRef(false);
  const knownSessionIdsRef = useRef<Set<number>>(new Set());

  const checkSessions = useCallback(async () => {
    if (inFlightRef.current || !hasClientSession()) return;
    inFlightRef.current = true;
    try {
      const sessions = await profileSettingsApi.listSessions();
      const current = sessions.find((s) => s.is_current);
      if (!current) return;

      // On the first fetch, record all currently active sessions as baseline
      // so we only alert when a brand-new login happens afterwards.
      if (!baselineLoadedRef.current) {
        for (const s of sessions) {
          knownSessionIdsRef.current.add(s.id);
        }
        baselineLoadedRef.current = true;
        return;
      }

      const approvedIds = readApprovedIds();

      const newSessions = sessions
        .filter((s) => {
          if (s.is_current) return false;
          if (knownSessionIdsRef.current.has(s.id)) return false;
          if (approvedIds.has(s.id)) return false;
          return true;
        })
        .sort(
          (a, b) => parseTimestamp(b.created_at) - parseTimestamp(a.created_at)
        );

      if (newSessions.length > 0) {
        for (const s of newSessions) {
          knownSessionIdsRef.current.add(s.id);
        }
        setQueue((prev) => {
          const existingIds = new Set(prev.map((item) => item.id));
          const uniqueNew = newSessions.filter((s) => !existingIds.has(s.id));
          return uniqueNew.length > 0 ? [...prev, ...uniqueNew] : prev;
        });
      }
    } catch {
      // Silently ignore transient polling errors (e.g., offline or 401 handled by client)
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    void checkSessions();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkSessions();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkSessions();
      }
    };

    const handleFocus = () => {
      void checkSessions();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [checkSessions]);

  const activeSession = queue[0] ?? null;

  const handleApprove = () => {
    if (!activeSession) return;
    const approvedIds = readApprovedIds();
    approvedIds.add(activeSession.id);
    saveApprovedIds(approvedIds);
    setErrorMessage(null);
    setQueue((prev) => prev.filter((s) => s.id !== activeSession.id));
  };

  const handleTerminate = async () => {
    if (!activeSession || terminating) return;
    setTerminating(true);
    setErrorMessage(null);
    try {
      await profileSettingsApi.revokeSession(activeSession.id);
      setQueue((prev) => prev.filter((s) => s.id !== activeSession.id));
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "خطا در قطع دسترسی نشست جدید. لطفاً دوباره تلاش کنید.";
      setErrorMessage(msg);
    } finally {
      setTerminating(false);
    }
  };

  if (!activeSession) return null;

  return (
    <AlertDialog open={Boolean(activeSession)} onOpenChange={() => {}}>
      <AlertDialogContent className="max-w-md border-amber-200">
        <AlertDialogHeader>
          <div className="mb-2 flex items-center gap-2.5 text-amber-600">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <AlertDialogTitle className="text-slate-900">
              هشدار ورود جدید به حساب کاربری
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription>
            یک دستگاه جدید هم‌اکنون به حساب کاربری شما وارد شده است. آیا این
            ورود را تأیید می‌کنید یا می‌خواهید دسترسی آن را قطع (Terminate) کنید؟
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="mt-4 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-slate-500">
              <Monitor className="h-4 w-4" />
              سیستم / دستگاه:
            </span>
            <span className="font-medium text-slate-900" dir="ltr">
              {formatDeviceLabel(activeSession)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-slate-500">
              <Globe className="h-4 w-4" />
              آدرس IP:
            </span>
            <span className="font-mono font-medium text-slate-900" dir="ltr">
              {activeSession.ip || "نامشخص"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-slate-500">
              <Clock className="h-4 w-4" />
              زمان ورود:
            </span>
            <span className="font-medium text-slate-900">
              {activeSession.last_used_relative || "همین الان"}
            </span>
          </div>
        </div>

        {errorMessage && (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
            {errorMessage}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogAction
            onClick={handleApprove}
            disabled={terminating}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            تأیید و ادامه
          </AlertDialogAction>
          <AlertDialogCancel
            onClick={() => {
              void handleTerminate();
            }}
            disabled={terminating}
            className="border-red-200 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800"
          >
            {terminating ? (
              <>
                <Loader2 className="ml-1.5 h-4 w-4 animate-spin" />
                در حال قطع دسترسی...
              </>
            ) : (
              "قطع دسترسی (Terminate)"
            )}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
