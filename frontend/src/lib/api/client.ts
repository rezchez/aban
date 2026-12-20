import {
  clearAuthSession,
  getAuthToken,
  getCsrfToken,
  getSelectedFiscalYearId,
  redirectToLogin,
} from "@/lib/auth";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function isMutatingMethod(method?: string): boolean {
  return MUTATING_METHODS.has((method || "GET").toUpperCase());
}

const DEFAULT_REQUEST_TIMEOUT_MS = 60_000;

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
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, "_").trim();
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
  const { fiscalYearId, skipAuth, ...fetchOptions } = options;
  const token = skipAuth ? null : getAuthToken();
  const csrfToken = !skipAuth && isMutatingMethod(fetchOptions.method) ? getCsrfToken() : null;
  const isFormData =
    typeof FormData !== "undefined" && fetchOptions.body instanceof FormData;

  const effectiveFiscalYearId =
    fiscalYearId === undefined ? getSelectedFiscalYearId() : fiscalYearId;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `ApiKey ${token}` } : {}),
    ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
    ...(effectiveFiscalYearId != null && effectiveFiscalYearId > 0
      ? { "X-Fiscal-Year-ID": String(effectiveFiscalYearId) }
      : {}),
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  const { signal, cleanup, didTimeout } = createTimeoutController(
    fetchOptions.signal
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

  return (json?.data !== undefined ? json.data : (json as unknown)) as T;
}

export async function apiDownloadFile(
  path: string,
  options: ApiRequestOptions = {},
  defaultFilename = "export"
): Promise<void> {
  const { fiscalYearId, skipAuth, ...fetchOptions } = options;
  const token = skipAuth ? null : getAuthToken();
  const csrfToken = !skipAuth && isMutatingMethod(fetchOptions.method) ? getCsrfToken() : null;
  const isFormData =
    typeof FormData !== "undefined" && fetchOptions.body instanceof FormData;

  const effectiveFiscalYearId =
    fiscalYearId === undefined ? getSelectedFiscalYearId() : fiscalYearId;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `ApiKey ${token}` } : {}),
    ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
    ...(effectiveFiscalYearId != null && effectiveFiscalYearId > 0
      ? { "X-Fiscal-Year-ID": String(effectiveFiscalYearId) }
      : {}),
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  const { signal, cleanup, didTimeout } = createTimeoutController(
    fetchOptions.signal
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
      clearAuthSession();
      redirectToLogin();
    }
    throw new ApiError(
      extractErrorMessage(json, res.status),
      res.status,
      json?.detail
    );
  }

  const blob = await res.blob();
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
  URL.revokeObjectURL(url);
}
