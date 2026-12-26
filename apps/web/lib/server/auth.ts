import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import {
  UnauthorizedError,
  ForbiddenError,
  resolveAuthSessionByTokenHash,
  resolvePlatformSessionByTokenHash,
  type ExecutableTx,
  type PlatformIdentity,
  type TenantIdentity,
} from "@bisika/database";

function scryptAsync(
  password: string,
  salt: string,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export const SESSION_COOKIE_NAME = "bisika_session";
export const PLATFORM_SESSION_COOKIE_NAME = "bisika_platform_session";

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_COST = 16384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function hashOpaqueToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scryptAsync(plainPassword, salt, SCRYPT_KEY_LENGTH, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
  });
  return `scrypt:${SCRYPT_COST}:${SCRYPT_BLOCK_SIZE}:${SCRYPT_PARALLELIZATION}:${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(plainPassword: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, nStr, rStr, pStr, salt, expectedHex] = parts;
  if (!nStr || !rStr || !pStr || !salt || !expectedHex) return false;
  const N = Number(nStr);
  const r = Number(rStr);
  const p = Number(pStr);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return false;

  const expected = Buffer.from(expectedHex, "hex");
  const derived = await scryptAsync(plainPassword, salt, expected.length, { N, r, p });
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

function readCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const value = part.slice(idx + 1).trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

export interface ExtractedToken {
  token: string;
  source: "bearer" | "cookie";
}

export function extractSessionToken(
  request: Request,
  cookieName: string,
): ExtractedToken | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    const token = match?.[1]?.trim();
    if (token && token.length >= 20) {
      return { token, source: "bearer" };
    }
    return null;
  }

  const cookieToken = readCookieValue(request.headers.get("cookie"), cookieName);
  if (cookieToken && cookieToken.length >= 20) {
    return { token: cookieToken, source: "cookie" };
  }
  return null;
}

/**
 * Verifies same-origin for cookie-authenticated state-changing requests.
 */
export function assertCsrfOriginIfCookie(request: Request, source: "bearer" | "cookie"): void {
  if (source !== "cookie") return;
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;

  const origin = request.headers.get("origin");
  const expectedHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ??
    request.headers.get("host");

  if (!origin || !expectedHost) {
    throw new ForbiddenError("Requete rejetee : origine manquante.");
  }

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ForbiddenError("Requete rejetee : origine invalide.");
  }

  if (originHost !== expectedHost) {
    throw new ForbiddenError("Requete rejetee : origine non autorisee.");
  }
}

export function buildSessionCookieHeader(name: string, token: string, maxAgeSeconds: number): string {
  return `${name}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`;
}

export function buildClearSessionCookieHeader(name: string): string {
  return `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
}

/**
 * Resolves the authenticated transport-company identity STRICTLY from the
 * server-side session table. Never trusts organizationId/agencyId headers or body.
 */
export async function authenticateTenantRequest(
  request: Request,
  db: ExecutableTx,
): Promise<{ identity: TenantIdentity; source: "bearer" | "cookie" }> {
  const extracted = extractSessionToken(request, SESSION_COOKIE_NAME);
  if (!extracted) {
    throw new UnauthorizedError("Session utilisateur absente ou invalide.");
  }

  assertCsrfOriginIfCookie(request, extracted.source);

  const session = await resolveAuthSessionByTokenHash(db, hashOpaqueToken(extracted.token));
  if (!session) {
    throw new UnauthorizedError("Session expiree ou revoquee.");
  }
  if (session.orgStatus !== "active") {
    throw new ForbiddenError("Compagnie suspendue.");
  }
  if (session.userStatus !== "active") {
    throw new ForbiddenError("Compte utilisateur desactive.");
  }

  return {
    source: extracted.source,
    identity: {
      kind: "tenant",
      sessionId: session.sessionId,
      organizationId: session.organizationId,
      userId: session.userId,
      role: session.role,
      assignedAgencyIds: session.assignedAgencyIds,
      activeAgencyId: session.activeAgencyId,
    },
  };
}

/**
 * Resolves the authenticated Bisika platform admin identity strictly from the
 * dedicated `platform_sessions` / `platform_admins` tables.
 */
export async function authenticatePlatformRequest(
  request: Request,
  db: ExecutableTx,
): Promise<{ identity: PlatformIdentity; source: "bearer" | "cookie" }> {
  const extracted = extractSessionToken(request, PLATFORM_SESSION_COOKIE_NAME);
  if (!extracted) {
    throw new UnauthorizedError("Session plateforme absente ou invalide.");
  }

  assertCsrfOriginIfCookie(request, extracted.source);

  const session = await resolvePlatformSessionByTokenHash(db, hashOpaqueToken(extracted.token));
  if (!session) {
    throw new UnauthorizedError("Session plateforme expiree ou revoquee.");
  }
  if (session.status !== "active") {
    throw new ForbiddenError("Compte administrateur plateforme desactive.");
  }

  return {
    source: extracted.source,
    identity: {
      kind: "platform",
      sessionId: session.sessionId,
      platformAdminId: session.platformAdminId,
      role: session.role,
    },
  };
}
