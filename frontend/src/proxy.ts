import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const AUTH_TOKEN_KEY = "auth_token";
const CSRF_TOKEN_COOKIE = "csrf_token";
const PUBLIC_PATHS = ["/login"];
const STATIC_ASSET_RE =
  /\.(?:png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|eot|css|js|mjs|map|txt|xml|json|webmanifest)$/i;

const SESSION_CACHE_TTL_MS = (() => {
  const raw = Number(process.env.PROXY_SESSION_CACHE_TTL_MS);
  return Number.isFinite(raw) && raw >= 0 ? raw : 5_000;
})();
const SESSION_CACHE_MAX_ENTRIES = 500;
const SESSION_CHECK_TIMEOUT_MS = 2_500;

const validSessionCache = new Map<string, number>();

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (publicPath) =>
      pathname === publicPath || pathname.startsWith(`${publicPath}/`)
  );
}

async function hashToken(token: string): Promise<string> {
  const data = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getApiBase(): string {
  return (
    process.env.API_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000"
  );
}

function pruneSessionCache(now: number) {
  if (validSessionCache.size < SESSION_CACHE_MAX_ENTRIES) return;
  for (const [key, expiresAt] of validSessionCache.entries()) {
    if (expiresAt <= now) {
      validSessionCache.delete(key);
    }
  }
  if (validSessionCache.size >= SESSION_CACHE_MAX_ENTRIES) {
    const firstKey = validSessionCache.keys().next().value;
    if (firstKey) validSessionCache.delete(firstKey);
  }
}

/**
 * Validates the HttpOnly auth_token cookie against the backend with a short
 * SHA-256-keyed in-memory TTL cache. Fails closed by default (rejects on
 * backend errors/timeouts). Set PROXY_AUTH_FAIL_CLOSED=false only to opt out.
 */
async function validateSessionWithBackend(token: string): Promise<boolean> {
  const now = Date.now();
  const useCache = SESSION_CACHE_TTL_MS > 0;
  const cacheKey = useCache ? await hashToken(token) : "";
  if (useCache) {
    const cachedExpiry = validSessionCache.get(cacheKey);
    if (cachedExpiry && cachedExpiry > now) {
      return true;
    }
    if (cachedExpiry) {
      validSessionCache.delete(cacheKey);
    }
  }

  const failClosed = process.env.PROXY_AUTH_FAIL_CLOSED !== "false";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SESSION_CHECK_TIMEOUT_MS);
  try {
    const res = await fetch(`${getApiBase()}/api/v1/auth/me`, {
      method: "GET",
      headers: {
        Cookie: `${AUTH_TOKEN_KEY}=${encodeURIComponent(token)}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    if (res.status === 401 || res.status === 403) {
      if (useCache) validSessionCache.delete(cacheKey);
      return false;
    }
    if (res.ok) {
      if (useCache) {
        pruneSessionCache(now);
        validSessionCache.set(cacheKey, now + SESSION_CACHE_TTL_MS);
      }
      return true;
    }
    return !failClosed;
  } catch {
    return !failClosed;
  } finally {
    clearTimeout(timer);
  }
}

function redirectToLoginAndClearCookies(request: NextRequest): NextResponse {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  const response = NextResponse.redirect(loginUrl);
  response.cookies.delete(AUTH_TOKEN_KEY);
  response.cookies.delete(CSRF_TOKEN_COOKIE);
  return response;
}

function buildCspHeader(nonce: string): string {
  const isDev = process.env.NODE_ENV !== "production";
  const extraConnectSrc = (process.env.CSP_EXTRA_CONNECT_SRC || "")
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(" ");
  const extraImgSrc = (process.env.CSP_EXTRA_IMG_SRC || "")
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(" ");
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    isDev
      ? "img-src 'self' data: blob: https:"
      : `img-src 'self' data: blob:${extraImgSrc ? ` ${extraImgSrc}` : ""}`,
    "font-src 'self' data:",
    isDev
      ? "style-src 'self' 'unsafe-inline'"
      : `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
      : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    isDev
      ? "connect-src 'self' http: https: ws: wss:"
      : `connect-src 'self' wss:${extraConnectSrc ? ` ${extraConnectSrc}` : ""}`,
    "frame-src 'self' blob:",
  ].join("; ");
}

function nextWithCsp(request: NextRequest): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCspHeader(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    STATIC_ASSET_RE.test(pathname)
  ) {
    return NextResponse.next();
  }

  if (isPublicPath(pathname)) {
    return nextWithCsp(request);
  }

  const token = request.cookies.get(AUTH_TOKEN_KEY)?.value;
  if (!token) {
    return redirectToLoginAndClearCookies(request);
  }

  const isValid = await validateSessionWithBackend(token);
  if (!isValid) {
    return redirectToLoginAndClearCookies(request);
  }

  return nextWithCsp(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
