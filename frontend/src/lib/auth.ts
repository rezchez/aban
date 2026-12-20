export const AUTH_TOKEN_KEY = "auth_token";
export const BUSINESS_ID_KEY = "business_id";
export const BUSINESS_NAME_KEY = "business_name";
export const FISCAL_YEAR_ID_KEY = "fiscal_year_id";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  const fromStorage = localStorage.getItem(AUTH_TOKEN_KEY);
  if (fromStorage) return fromStorage;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${AUTH_TOKEN_KEY}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.split("=").slice(1).join("=")) || null;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${AUTH_TOKEN_KEY}=${encodeURIComponent(token)}; path=/; SameSite=Lax${secure}`;
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(BUSINESS_ID_KEY);
  localStorage.removeItem(BUSINESS_NAME_KEY);
  localStorage.removeItem(FISCAL_YEAR_ID_KEY);
  document.cookie = `${AUTH_TOKEN_KEY}=; path=/; max-age=0; SameSite=Lax`;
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
