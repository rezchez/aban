/**
 * توابع کمکی استاندارد WebAuthn / Passkey برای مرورگر در Next.js
 */

export function isPasskeySupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.credentials?.create === "function" &&
    typeof navigator.credentials?.get === "function"
  );
}

export async function isPlatformPasskeyAvailable(): Promise<boolean> {
  if (!isPasskeySupported()) return false;
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = window.atob(padded + "=".repeat(padLen));
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export interface ServerPublicKeyCredentialDescriptor {
  type: "public-key";
  id: string;
  transports?: AuthenticatorTransport[];
}

export interface ServerCreationOptions {
  challenge: string;
  rp: { name: string; id: string };
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: PublicKeyCredentialParameters[];
  timeout?: number;
  attestation?: AttestationConveyancePreference;
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  excludeCredentials?: ServerPublicKeyCredentialDescriptor[];
}

export interface ServerRequestOptions {
  challenge: string;
  rpId?: string;
  timeout?: number;
  userVerification?: UserVerificationRequirement;
  allowCredentials?: ServerPublicKeyCredentialDescriptor[];
}

export async function startPasskeyRegistration(
  serverOptions: ServerCreationOptions
): Promise<Record<string, unknown>> {
  if (!isPasskeySupported()) {
    throw new Error("مرورگر شما از Passkey پشتیبانی نمی‌کند.");
  }

  const publicKey: PublicKeyCredentialCreationOptions = {
    challenge: base64UrlToUint8Array(serverOptions.challenge),
    rp: serverOptions.rp,
    user: {
      id: base64UrlToUint8Array(serverOptions.user.id),
      name: serverOptions.user.name,
      displayName: serverOptions.user.displayName,
    },
    pubKeyCredParams: serverOptions.pubKeyCredParams,
    timeout: serverOptions.timeout ?? 300_000,
    attestation: serverOptions.attestation ?? "none",
    authenticatorSelection: serverOptions.authenticatorSelection,
    excludeCredentials: (serverOptions.excludeCredentials ?? []).map((c) => ({
      type: "public-key",
      id: base64UrlToUint8Array(c.id),
      transports: c.transports,
    })),
  };

  const cred = (await navigator.credentials.create({
    publicKey,
  })) as PublicKeyCredential | null;

  if (!cred) {
    throw new Error("ساخت Passkey لغو شد.");
  }

  const response = cred.response as AuthenticatorAttestationResponse;
  const transports =
    typeof response.getTransports === "function" ? response.getTransports() : [];

  return {
    id: cred.id,
    rawId: bufferToBase64Url(cred.rawId),
    type: cred.type,
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      attestationObject: bufferToBase64Url(response.attestationObject),
      transports,
    },
  };
}

export async function startPasskeyAuthentication(
  serverOptions: ServerRequestOptions
): Promise<Record<string, unknown>> {
  if (!isPasskeySupported()) {
    throw new Error("مرورگر شما از Passkey پشتیبانی نمی‌کند.");
  }

  const publicKey: PublicKeyCredentialRequestOptions = {
    challenge: base64UrlToUint8Array(serverOptions.challenge),
    rpId: serverOptions.rpId,
    timeout: serverOptions.timeout ?? 300_000,
    userVerification: serverOptions.userVerification ?? "preferred",
    allowCredentials: serverOptions.allowCredentials?.map((c) => ({
      type: "public-key",
      id: base64UrlToUint8Array(c.id),
      transports: c.transports,
    })),
  };

  const cred = (await navigator.credentials.get({
    publicKey,
  })) as PublicKeyCredential | null;

  if (!cred) {
    throw new Error("تأیید Passkey لغو شد.");
  }

  const response = cred.response as AuthenticatorAssertionResponse;

  return {
    id: cred.id,
    rawId: bufferToBase64Url(cred.rawId),
    type: cred.type,
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      authenticatorData: bufferToBase64Url(response.authenticatorData),
      signature: bufferToBase64Url(response.signature),
      userHandle: response.userHandle ? bufferToBase64Url(response.userHandle) : null,
    },
  };
}

export function getPasskeyErrorMessage(err: unknown): string {
  if (err && typeof err === "object" && "name" in err) {
    const name = String((err as { name: string }).name);
    if (name === "NotAllowedError" || name === "AbortError") {
      return "عملیات Passkey لغو شد یا زمان آن به پایان رسید.";
    }
    if (name === "InvalidStateError") {
      return "این دستگاه قبلاً به‌عنوان Passkey ثبت شده است.";
    }
    if (name === "SecurityError") {
      return "استفاده از Passkey فقط روی HTTPS یا localhost مجاز است.";
    }
    if (name === "NotSupportedError") {
      return "این مرورگر یا دستگاه از این نوع Passkey پشتیبانی نمی‌کند.";
    }
  }
  return err instanceof Error ? err.message : "خطا در احراز هویت با Passkey";
}

export function suggestDefaultDeviceName(): string {
  if (typeof navigator === "undefined") return "دستگاه وب";
  const ua = navigator.userAgent || "";
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua)) return "گوشی اندروید";
  if (/Macintosh|Mac OS X/i.test(ua)) return "Mac";
  if (/Windows/i.test(ua)) return "ویندوز";
  if (/Linux/i.test(ua)) return "لینوکس";
  return "مرورگر وب";
}
