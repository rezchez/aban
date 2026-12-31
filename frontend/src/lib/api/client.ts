import {
  clearAuthSession,
  getAuthToken,
  getCsrfToken,
  getSelectedFiscalYearId,
  redirectToLogin,
} from "@/lib/auth";
import { invalidateQueryCache } from "@/lib/use-cached-query";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function isMutatingMethod(method?: string): boolean {
  return MUTATING_METHODS.has((method || "GET").toUpperCase());
}

const DEFAULT_REQUEST_TIMEOUT_MS = 25_000;
const DEFAULT_BLOB_TIMEOUT_MS = 90_000;
const MAX_RESPONSE_CACHE_ENTRIES = 200;
const inFlightGetRequests = new Map<string, Promise<unknown>>();
const getResponseCache = new Map<string, { data: unknown; expiresAt: number }>();

function setResponseCacheEntry(key: string, data: unknown, ttlMs: number) {
  const now = Date.now();
  if (getResponseCache.size >= MAX_RESPONSE_CACHE_ENTRIES) {
    for (const [k, entry] of getResponseCache.entries()) {
      if (entry.expiresAt <= now) {
        getResponseCache.delete(k);
      }
    }
    while (getResponseCache.size >= MAX_RESPONSE_CACHE_ENTRIES) {
      const oldestKey = getResponseCache.keys().next().value;
      if (oldestKey === undefined) break;
      getResponseCache.delete(oldestKey);
    }
  }
  getResponseCache.delete(key);
  getResponseCache.set(key, { data, expiresAt: now + ttlMs });
}

export function invalidateApiCache(prefix?: string) {
  if (!prefix) {
    getResponseCache.clear();
    invalidateQueryCache();
    return;
  }
  for (const key of getResponseCache.keys()) {
    if (key.includes(prefix)) {
      getResponseCache.delete(key);
    }
  }
  invalidateQueryCache(prefix);
}

function buildRequestKey(
  path: string,
  fiscalYearId: number | null
): string {
  return `${fiscalYearId ?? "none"}::${path}`;
}

function extractBusinessIdFromPath(path?: string): string | null {
  if (!path) return null;
  const match = path.match(/\/businesses\/(\d+)(?:\/|$|\?)/);
  return match ? match[1] : null;
}

function buildRequestHeaders(
  fetchOptions: RequestInit,
  options: { fiscalYearId?: number | null; skipAuth?: boolean; path?: string }
): { headers: Record<string, string>; effectiveFiscalYearId: number | null } {
  const { fiscalYearId, skipAuth, path } = options;
  const token = skipAuth ? null : getAuthToken();
  const csrfToken =
    !skipAuth && isMutatingMethod(fetchOptions.method) ? getCsrfToken() : null;
  const isFormData =
    typeof FormData !== "undefined" && fetchOptions.body instanceof FormData;

  const effectiveFiscalYearId =
    fiscalYearId === undefined ? getSelectedFiscalYearId() : fiscalYearId;
  const existingHeaders = (fetchOptions.headers as Record<string, string>) || {};
  const hasBusinessIdHeader =
    "X-Business-ID" in existingHeaders || "x-business-id" in existingHeaders;
  const pathBusinessId = !hasBusinessIdHeader
    ? extractBusinessIdFromPath(path)
    : null;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `ApiKey ${token}` } : {}),
    ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
    ...(effectiveFiscalYearId != null && effectiveFiscalYearId > 0
      ? { "X-Fiscal-Year-ID": String(effectiveFiscalYearId) }
      : {}),
    ...(pathBusinessId ? { "X-Business-ID": pathBusinessId } : {}),
    ...existingHeaders,
  };

  return { headers, effectiveFiscalYearId };
}

function createTimeoutController(
  externalSignal?: AbortSignal | null,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS
): { signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException("Request timed out", "AbortError"));
  }, timeoutMs);
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener("abort", onExternalAbort);
      }
    },
    didTimeout: () => timedOut,
  };
}

function sanitizeDownloadFilename(raw: string, fallback: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  const withoutControls = Array.from(base)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join("");
  const cleaned = withoutControls.replace(/[<>:"/\\|?*]/g, "_").trim();
  return cleaned || fallback;
}

export class ApiError extends Error {
  status: number;
  detail?: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
  detail?: unknown;
  error?: {
    code?: string;
    message?: string;
  };
}

export interface ApiRequestOptions extends RequestInit {
  fiscalYearId?: number | null;
  skipAuth?: boolean;
  /** Optional custom request timeout in milliseconds. */
  timeoutMs?: number;
  /** Optional in-memory TTL cache for GET requests (in milliseconds). */
  cacheTtlMs?: number;
  /** Disable in-flight GET request deduplication for this call. */
  skipDedup?: boolean;
  /** Skip global cache invalidation for read-only POST endpoints (e.g. list/dashboard/search). */
  skipCacheInvalidation?: boolean;
  /** Optional list of cache key prefixes to invalidate instead of clearing all caches on mutation. */
  invalidatePrefixes?: string[];
}

function extractErrorMessage(
  json: ApiEnvelope<unknown> | null,
  status: number
): string {
  if (status === 401) {
    return "نشست کاربری منقضی شده یا معتبر نیست. لطفاً دوباره وارد شوید.";
  }
  if (status === 403) {
    const serverMsg =
      (json?.error?.message && typeof json.error.message === "string"
        ? json.error.message
        : undefined) ||
      (json?.message && typeof json.message === "string"
        ? json.message
        : undefined) ||
      (typeof json?.detail === "string" ? json.detail : undefined);
    return serverMsg
      ? `عدم دسترسی: ${serverMsg}`
      : "شما مجوز دسترسی به این بخش یا انجام این عملیات را ندارید.";
  }
  if (status === 404) {
    return "منبع یا مسیر درخواستی یافت نشد.";
  }
  if (json?.error?.message && typeof json.error.message === "string") {
    return json.error.message;
  }
  if (json?.message && typeof json.message === "string") {
    return json.message;
  }
  if (typeof json?.detail === "string") {
    return json.detail;
  }
  if (Array.isArray(json?.detail) && json.detail.length > 0) {
    const first = json.detail[0] as { msg?: string; loc?: unknown[] };
    if (first?.msg) {
      return first.msg;
    }
  }
  return `خطا در ارتباط با سرور (${status})`;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    fiscalYearId,
    skipAuth,
    timeoutMs,
    cacheTtlMs,
    skipDedup,
    skipCacheInvalidation,
    invalidatePrefixes,
    ...fetchOptions
  } = options;
  const method = (fetchOptions.method || "GET").toUpperCase();
  const { headers, effectiveFiscalYearId } = buildRequestHeaders(fetchOptions, {
    fiscalYearId,
    skipAuth,
    path,
  });

  if (isMutatingMethod(method) && !skipCacheInvalidation) {
    if (invalidatePrefixes && invalidatePrefixes.length > 0) {
      for (const prefix of invalidatePrefixes) {
        invalidateApiCache(prefix);
      }
    } else {
      invalidateApiCache();
    }
  }

  const canDedupe =
    method === "GET" && !skipDedup && !fetchOptions.signal && !fetchOptions.body;
  const requestKey = canDedupe
    ? buildRequestKey(path, effectiveFiscalYearId)
    : null;

  if (requestKey && cacheTtlMs && cacheTtlMs > 0) {
    const cached = getResponseCache.get(requestKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
    if (cached) {
      getResponseCache.delete(requestKey);
    }
  }

  if (requestKey) {
    const existing = inFlightGetRequests.get(requestKey);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const execute = async (): Promise<T> => {
    const { signal, cleanup, didTimeout } = createTimeoutController(
      fetchOptions.signal,
      timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS
    );
    let res: Response;
    try {
      res = await fetch(path, {
        ...fetchOptions,
        credentials: fetchOptions.credentials ?? "include",
        headers,
        signal,
      });
    } catch {
      throw new ApiError(
        didTimeout()
          ? "زمان پاسخ‌گویی سرور به پایان رسید. لطفاً دوباره تلاش کنید."
          : "ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید.",
        0
      );
    } finally {
      cleanup();
    }

    const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;

    if (!res.ok) {
      if (res.status === 401 && typeof window !== "undefined" && !skipAuth) {
        invalidateApiCache();
        clearAuthSession();
        redirectToLogin();
      }
      throw new ApiError(
        extractErrorMessage(json, res.status),
        res.status,
        json?.detail
      );
    }

    if (json && json.success === false) {
      throw new ApiError(
        json.message || "عملیات ناموفق بود",
        res.status,
        json
      );
    }

    const result = (json?.data !== undefined ? json.data : (json as unknown)) as T;
    if (requestKey && cacheTtlMs && cacheTtlMs > 0) {
      setResponseCacheEntry(requestKey, result, cacheTtlMs);
    }
    return result;
  };

  if (!requestKey) {
    return execute();
  }

  const promise = execute().finally(() => {
    inFlightGetRequests.delete(requestKey);
  });
  inFlightGetRequests.set(requestKey, promise);
  return promise;
}

export async function apiFetchBlobResponse(
  path: string,
  options: ApiRequestOptions = {}
): Promise<Response> {
  const {
    fiscalYearId,
    skipAuth,
    timeoutMs,
    cacheTtlMs: _cacheTtlMs,
    skipDedup: _skipDedup,
    ...fetchOptions
  } = options;
  const { headers } = buildRequestHeaders(fetchOptions, {
    fiscalYearId,
    skipAuth,
    path,
  });

  const { signal, cleanup, didTimeout } = createTimeoutController(
    fetchOptions.signal,
    timeoutMs ?? DEFAULT_BLOB_TIMEOUT_MS
  );
  let res: Response;
  try {
    res = await fetch(path, {
      ...fetchOptions,
      credentials: fetchOptions.credentials ?? "include",
      headers,
      signal,
    });
  } catch {
    throw new ApiError(
      didTimeout()
        ? "زمان پاسخ‌گویی سرور به پایان رسید. لطفاً دوباره تلاش کنید."
        : "ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید.",
      0
    );
  } finally {
    cleanup();
  }

  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    if (res.status === 401 && typeof window !== "undefined" && !skipAuth) {
      invalidateApiCache();
      clearAuthSession();
      redirectToLogin();
    }
    throw new ApiError(
      extractErrorMessage(json, res.status),
      res.status,
      json?.detail
    );
  }

  return res;
}

export async function apiFetchBlob(
  path: string,
  options: ApiRequestOptions = {}
): Promise<Blob> {
  const res = await apiFetchBlobResponse(path, options);
  return res.blob();
}

export async function apiDownloadFile(
  path: string,
  options: ApiRequestOptions = {},
  defaultFilename = "export"
): Promise<void> {
  const res = await apiFetchBlobResponse(path, options);

  const blob = await res.blob();
  if (blob.size === 0) {
    throw new Error("فایل دریافت‌شده خالی (۰ بایت) است. لطفاً دوباره تلاش کنید یا تنظیمات سرور را بررسی نمایید.");
  }
  const disposition = res.headers.get("content-disposition") || "";
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  let rawFilename = plainMatch?.[1] || defaultFilename;
  if (utf8Match?.[1]) {
    try {
      rawFilename = decodeURIComponent(utf8Match[1]);
    } catch {
      rawFilename = plainMatch?.[1] || defaultFilename;
    }
  }
  const filename = sanitizeDownloadFilename(rawFilename, defaultFilename);

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
