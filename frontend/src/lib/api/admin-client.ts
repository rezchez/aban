import { clearAuthSession, getAuthToken } from "@/lib/auth";

export class AdminApiError extends Error {
  status: number;
  detail?: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.detail = detail;
  }
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
  detail?: unknown;
}

function extractErrorMessage(json: ApiEnvelope<unknown> | null, status: number): string {
  if (status === 401) {
    return "نشست کاربری منقضی شده یا معتبر نیست. لطفاً دوباره وارد شوید.";
  }
  if (status === 403) {
    return "شما مجوز دسترسی به این بخش یا انجام این عملیات را ندارید.";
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

export async function adminRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `ApiKey ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      headers,
    });
  } catch {
    throw new AdminApiError("ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کنید.", 0);
  }

  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") {
      clearAuthSession();
      if (!window.location.pathname.startsWith("/login")) {
        window.location.replace("/login");
      }
    }
    throw new AdminApiError(extractErrorMessage(json, res.status), res.status, json?.detail);
  }

  if (json && json.success === false) {
    throw new AdminApiError(json.message || "عملیات ناموفق بود", res.status, json);
  }

  return (json?.data !== undefined ? json.data : (json as unknown)) as T;
}
