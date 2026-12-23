export const AUTH_TOKEN_KEY = "auth_token";
export const CSRF_TOKEN_COOKIE = "csrf_token";
export const BUSINESS_ID_KEY = "business_id";
export const BUSINESS_NAME_KEY = "business_name";
export const FISCAL_YEAR_ID_KEY = "fiscal_year_id";
export const LOGIN_PATH = "/next/login";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.split("=").slice(1).join("=")) || null;
  } catch {
    return null;
  }
}

export function getCsrfToken(): string | null {
  return readCookie(CSRF_TOKEN_COOKIE);
}

/**
 * Checks whether an active web session exists via the server-issued
 * csrf_token cookie that accompanies the HttpOnly auth_token cookie.
 */
export function hasClientSession(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(getCsrfToken());
}

/**
 * Auth tokens are stored exclusively in server-managed HttpOnly cookies and
 * are never exposed to client-side JavaScript.
 */
export function getAuthToken(): string | null {
  return null;
}

export function redirectToLogin() {
  if (typeof window === "undefined") return;
  const { pathname } = window.location;
  if (!pathname.startsWith(LOGIN_PATH) && !pathname.startsWith("/login")) {
    window.location.replace(LOGIN_PATH);
  }
}

export function clearLegacyTokenStorage() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(BUSINESS_ID_KEY);
  localStorage.removeItem(BUSINESS_NAME_KEY);
  localStorage.removeItem(FISCAL_YEAR_ID_KEY);
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  // Note: auth_token is HttpOnly and cleared server-side by /api/v1/auth/logout.
  document.cookie = `${CSRF_TOKEN_COOKIE}=; path=/; max-age=0; SameSite=Lax${secure}`;
  document.cookie = `${BUSINESS_ID_KEY}=; path=/; max-age=0; SameSite=Lax${secure}`;
}

export function getSelectedBusinessId(): number | null {
  if (typeof window === "undefined") return null;
  const val = localStorage.getItem(BUSINESS_ID_KEY);
  if (!val) return null;
  const parsed = Number(val);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function setSelectedBusiness(id: number, name: string) {
  if (typeof window === "undefined") return;
  const prevId = getSelectedBusinessId();
  localStorage.setItem(BUSINESS_ID_KEY, String(id));
  localStorage.setItem(BUSINESS_NAME_KEY, name);
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${BUSINESS_ID_KEY}=${encodeURIComponent(String(id))}; path=/; max-age=2592000; SameSite=Lax${secure}`;
  if (prevId !== null && prevId !== id) {
    localStorage.removeItem(FISCAL_YEAR_ID_KEY);
  }
}

export function getSelectedFiscalYearId(): number | null {
  if (typeof window === "undefined") return null;
  const val = localStorage.getItem(FISCAL_YEAR_ID_KEY);
  if (!val) return null;
  const parsed = Number(val);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function setSelectedFiscalYearId(id: number | null) {
  if (typeof window === "undefined") return;
  if (id != null && Number.isFinite(id) && id > 0) {
    localStorage.setItem(FISCAL_YEAR_ID_KEY, String(id));
  } else {
    localStorage.removeItem(FISCAL_YEAR_ID_KEY);
  }
}
