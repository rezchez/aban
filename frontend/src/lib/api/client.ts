import {
  clearAuthSession,
  getAuthToken,
  getSelectedFiscalYearId,
} from "@/lib/auth";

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
  const isFormData =
    typeof FormData !== "undefined" && fetchOptions.body instanceof FormData;

  const effectiveFiscalYearId =
    fiscalYearId === undefined ? getSelectedFiscalYearId() : fiscalYearId;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `ApiKey ${token}` } : {}),
    ...(effectiveFiscalYearId != null && effectiveFiscalYearId > 0
      ? { "X-Fiscal-Year-ID": String(effectiveFiscalYearId) }
      : {}),
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  let res: Response;
  try {
    res = await fetch(path, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new ApiError(
      "ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید.",
      0
    );
  }

  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !skipAuth) {
      clearAuthSession();
      if (!window.location.pathname.startsWith("/login")) {
        window.location.replace("/login");
      }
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
  const isFormData =
    typeof FormData !== "undefined" && fetchOptions.body instanceof FormData;

  const effectiveFiscalYearId =
    fiscalYearId === undefined ? getSelectedFiscalYearId() : fiscalYearId;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `ApiKey ${token}` } : {}),
    ...(effectiveFiscalYearId != null && effectiveFiscalYearId > 0
      ? { "X-Fiscal-Year-ID": String(effectiveFiscalYearId) }
      : {}),
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  let res: Response;
  try {
    res = await fetch(path, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new ApiError(
      "ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید.",
      0
    );
  }

  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    if (res.status === 401 && typeof window !== "undefined" && !skipAuth) {
      clearAuthSession();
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
  const filename = utf8Match?.[1]
    ? decodeURIComponent(utf8Match[1])
    : plainMatch?.[1] || defaultFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
