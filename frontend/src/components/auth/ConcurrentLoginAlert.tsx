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
  type ConcurrentLoginPolicy,
  type SessionItem,
} from "@/lib/api/profile-settings";
import { ApiError } from "@/lib/api/client";
import { hasClientSession } from "@/lib/auth";

const DEFAULT_POLL_INTERVAL_SEC = 30;
const MIN_POLL_INTERVAL_SEC = 10;
const MAX_POLL_INTERVAL_SEC = 300;
const FOCUS_THROTTLE_MS = 5_000;
const POLICY_UPDATED_EVENT = "aban:concurrent-login-policy-updated";

const DEFAULT_POLICY: ConcurrentLoginPolicy = {
  enabled: true,
  action: "alert",
  allow_approve: true,
  poll_interval_sec: DEFAULT_POLL_INTERVAL_SEC,
  ignore_same_ip: false,
  exclude_superadmin: true,
  bypassed_for_current_user: false,
};

function clampPollIntervalMs(seconds: number): number {
  const safeSec = Number.isFinite(seconds)
    ? Math.min(MAX_POLL_INTERVAL_SEC, Math.max(MIN_POLL_INTERVAL_SEC, seconds))
    : DEFAULT_POLL_INTERVAL_SEC;
  return safeSec * 1000;
}

function normalizeIp(ip?: string | null): string {
  if (!ip) return "";
  return ip.trim().split("%")[0].trim().toLowerCase();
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
  const [policy, setPolicy] = useState<ConcurrentLoginPolicy>(DEFAULT_POLICY);
  const [policyLoaded, setPolicyLoaded] = useState(false);
  const [queue, setQueue] = useState<SessionItem[]>([]);
  const [terminating, setTerminating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const policyInFlightRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const lastPolicyCheckAtRef = useRef(0);
  const baselineLoadedRef = useRef(false);
  const knownSessionIdsRef = useRef<Set<number>>(new Set());
  const policyRef = useRef<ConcurrentLoginPolicy>(DEFAULT_POLICY);

  const isAlertActive =
    policyLoaded &&
    policy.enabled &&
    policy.action === "alert" &&
    !policy.bypassed_for_current_user;

  const loadPolicy = useCallback(async (respectThrottle = false) => {
    if (policyInFlightRef.current || !hasClientSession()) return;
    const now = Date.now();
    if (
      respectThrottle &&
      now - lastPolicyCheckAtRef.current < FOCUS_THROTTLE_MS
    ) {
      return;
    }
    lastPolicyCheckAtRef.current = now;
    policyInFlightRef.current = true;
    try {
      const next = await profileSettingsApi.getConcurrentLoginPolicy();
      const merged: ConcurrentLoginPolicy = {
        ...DEFAULT_POLICY,
        ...next,
        poll_interval_sec: Math.min(
          MAX_POLL_INTERVAL_SEC,
          Math.max(
            MIN_POLL_INTERVAL_SEC,
            Number(next?.poll_interval_sec) || DEFAULT_POLL_INTERVAL_SEC
          )
        ),
      };
      policyRef.current = merged;
      setPolicy(merged);
      if (
        !merged.enabled ||
        merged.action !== "alert" ||
        merged.bypassed_for_current_user
      ) {
        setQueue([]);
        setErrorMessage(null);
      }
    } catch {
      // Keep previous/default policy on transient errors
    } finally {
      policyInFlightRef.current = false;
      setPolicyLoaded(true);
    }
  }, []);

  const checkSessions = useCallback(async (respectThrottle = false) => {
    if (inFlightRef.current || !hasClientSession()) return;
    const activePolicy = policyRef.current;
    if (
      !activePolicy.enabled ||
      activePolicy.action !== "alert" ||
      activePolicy.bypassed_for_current_user
    ) {
      return;
    }
    const now = Date.now();
    if (respectThrottle && now - lastCheckAtRef.current < FOCUS_THROTTLE_MS) {
      return;
    }
    lastCheckAtRef.current = now;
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

      const currentIp = normalizeIp(current.ip);
      const newSessions = sessions
        .filter((s) => {
          if (s.is_current) return false;
          if (knownSessionIdsRef.current.has(s.id)) return false;
          if (
            activePolicy.ignore_same_ip &&
            currentIp &&
            normalizeIp(s.ip) === currentIp
          ) {
            knownSessionIdsRef.current.add(s.id);
            return false;
          }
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
    void loadPolicy();

    const handlePolicyUpdated = () => {
      void loadPolicy(false);
    };

    window.addEventListener(POLICY_UPDATED_EVENT, handlePolicyUpdated);
    return () => {
      window.removeEventListener(POLICY_UPDATED_EVENT, handlePolicyUpdated);
    };
  }, [loadPolicy]);

  useEffect(() => {
    if (!policyLoaded) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void loadPolicy(true);
        if (isAlertActive) {
          void checkSessions(true);
        }
      }
    };

    const handleFocus = () => {
      void loadPolicy(true);
      if (isAlertActive) {
        void checkSessions(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    let intervalId: number | undefined;
    if (isAlertActive) {
      void checkSessions();
      intervalId = window.setInterval(() => {
        if (document.visibilityState === "visible") {
          void checkSessions();
        }
      }, clampPollIntervalMs(policy.poll_interval_sec));
    }

    return () => {
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [policyLoaded, isAlertActive, policy.poll_interval_sec, loadPolicy, checkSessions]);

  const activeSession = isAlertActive ? (queue[0] ?? null) : null;

  const handleApprove = () => {
    if (!activeSession || !policy.allow_approve) return;
    // Keep dismissal strictly in memory for the current tab session (not localStorage).
    knownSessionIdsRef.current.add(activeSession.id);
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
      if (
        err instanceof ApiError &&
        (err.status === 404 ||
          (err.status === 400 && err.message.includes("قبلاً حذف شده")))
      ) {
        setQueue((prev) => prev.filter((s) => s.id !== activeSession.id));
        return;
      }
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
      <AlertDialogContent className="max-w-md border-amber-300/70 bg-card text-card-foreground dark:border-amber-700/60">
        <AlertDialogHeader>
          <div className="mb-2 flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/60">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <AlertDialogTitle className="text-foreground">
              هشدار ورود جدید به حساب کاربری
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-muted-foreground">
            {policy.allow_approve
              ? "یک دستگاه جدید هم‌اکنون به حساب کاربری شما وارد شده است. آیا این ورود را تأیید می‌کنید یا می‌خواهید دسترسی آن را قطع (Terminate) کنید؟"
              : "یک دستگاه جدید هم‌اکنون به حساب کاربری شما وارد شده است. طبق سیاست امنیتی سیستم، باید دسترسی نشست جدید را قطع (Terminate) کنید."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="mt-4 space-y-2.5 rounded-lg border border-border bg-muted/50 p-3.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Monitor className="h-4 w-4" />
              سیستم / دستگاه:
            </span>
            <span className="font-medium text-foreground" dir="ltr">
              {formatDeviceLabel(activeSession)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Globe className="h-4 w-4" />
              آدرس IP:
            </span>
            <span className="font-mono font-medium text-foreground" dir="ltr">
              {activeSession.ip || "نامشخص"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="h-4 w-4" />
              زمان ورود:
            </span>
            <span className="font-medium text-foreground">
              {activeSession.last_used_relative || "همین الان"}
            </span>
          </div>
        </div>

        {errorMessage && (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
            {errorMessage}
          </p>
        )}

        <AlertDialogFooter>
          {policy.allow_approve && (
            <AlertDialogAction
              onClick={handleApprove}
              disabled={terminating}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              تأیید و ادامه
            </AlertDialogAction>
          )}
          <AlertDialogCancel
            onClick={() => {
              void handleTerminate();
            }}
            disabled={terminating}
            className="border-red-200 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800 dark:border-red-800/70 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950/80"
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
