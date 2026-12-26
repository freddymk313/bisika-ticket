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

/* -------------------------------------------------------------------------- */
/*  Versioned Password Hashing (OWASP-recommended scrypt, upgrade-ready)      */
/*                                                                            */
/*  Format: v1$scrypt$N=<cost>,r=<block>,p=<parallel>,dk=<len>$<salt>$<hash>  */
/*  - Salt and derived key are encoded in base64url (no padding).             */
/*  - Argon2id is not built into Node.js 22 and native addons complicate      */
/*    cross-platform builds; v1 uses Node's built-in scrypt at OWASP's        */
/*    recommended tier (N=65536, r=8, p=2 => 64 MiB RAM, dk=64 bytes).        */
/*  - The version prefix reserves room for a future v2$argon2id$... upgrade.  */
/* -------------------------------------------------------------------------- */

export const CURRENT_PASSWORD_HASH_VERSION = "v1";
export const CURRENT_SCRYPT_PARAMS = Object.freeze({
  N: 65_536, // 2^16 — OWASP scrypt recommendation (64 MiB with r=8, p=2)
  r: 8,
  p: 2,
  dkLen: 64,
  saltBytes: 16,
});

// Safety bounds enforced before running scrypt during verification (anti-DoS / anti-downgrade).
export const SCRYPT_VALIDATION_BOUNDS = Object.freeze({
  minN: 16_384, // 2^14
  maxN: 262_144, // 2^18
  minR: 8,
  maxR: 32,
  minP: 1,
  maxP: 16,
  minDkLen: 32,
  maxDkLen: 64,
  minSaltBytes: 16,
  maxSaltBytes: 64,
  maxMemoryBytes: 128 * 1024 * 1024, // 128 MiB hard cap
  maxWorkFactor: 2_097_152, // N * r * p <= 2^21
});

const MAX_PASSWORD_BYTES = 1024;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;
const PARAMS_REGEX = /^N=(\d+),r=(\d+),p=(\d+),dk=(\d+)$/;

function isPowerOfTwo(n: number): boolean {
  return Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;
}

function estimateScryptMemoryBytes(N: number, r: number): number {
  return 128 * N * r;
}

function validateScryptParams(params: {
  N: number;
  r: number;
  p: number;
  dkLen: number;
}): boolean {
  const { N, r, p, dkLen } = params;
  if (!isPowerOfTwo(N) || N < SCRYPT_VALIDATION_BOUNDS.minN || N > SCRYPT_VALIDATION_BOUNDS.maxN) {
    return false;
  }
  if (!Number.isInteger(r) || r < SCRYPT_VALIDATION_BOUNDS.minR || r > SCRYPT_VALIDATION_BOUNDS.maxR) {
    return false;
  }
  if (!Number.isInteger(p) || p < SCRYPT_VALIDATION_BOUNDS.minP || p > SCRYPT_VALIDATION_BOUNDS.maxP) {
    return false;
  }
  if (
    !Number.isInteger(dkLen) ||
    dkLen < SCRYPT_VALIDATION_BOUNDS.minDkLen ||
    dkLen > SCRYPT_VALIDATION_BOUNDS.maxDkLen
  ) {
    return false;
  }
  const memoryBytes = estimateScryptMemoryBytes(N, r);
  if (memoryBytes > SCRYPT_VALIDATION_BOUNDS.maxMemoryBytes) {
    return false;
  }
  if (N * r * p > SCRYPT_VALIDATION_BOUNDS.maxWorkFactor) {
    return false;
  }
  return true;
}

function scryptAsync(
  password: string,
  salt: Buffer,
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

function decodeStrictBase64Url(input: string): Buffer | null {
  if (!input || !BASE64URL_REGEX.test(input)) return null;
  const decoded = Buffer.from(input, "base64url");
  // Reject non-canonical base64url encodings (e.g. trailing junk bits).
  if (decoded.length === 0 || decoded.toString("base64url") !== input) return null;
  return decoded;
}

export interface ParsedPasswordHash {
  version: "v1";
  algorithm: "scrypt";
  N: number;
  r: number;
  p: number;
  dkLen: number;
  salt: Buffer;
  hash: Buffer;
}

export function parseVersionedPasswordHash(storedHash: string): ParsedPasswordHash | null {
  if (typeof storedHash !== "string" || storedHash.length === 0 || storedHash.length > 512) {
    return null;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 5) return null;
  const [version, algorithm, paramStr, saltStr, hashStr] = parts;
  if (version !== "v1" || algorithm !== "scrypt" || !paramStr || !saltStr || !hashStr) {
    return null;
  }

  const match = PARAMS_REGEX.exec(paramStr);
  if (!match) return null;
  const N = Number(match[1]);
  const r = Number(match[2]);
  const p = Number(match[3]);
  const dkLen = Number(match[4]);
  if (!validateScryptParams({ N, r, p, dkLen })) {
    return null;
  }

  const salt = decodeStrictBase64Url(saltStr);
  const hash = decodeStrictBase64Url(hashStr);
  if (!salt || !hash) return null;
  if (
    salt.length < SCRYPT_VALIDATION_BOUNDS.minSaltBytes ||
    salt.length > SCRYPT_VALIDATION_BOUNDS.maxSaltBytes
  ) {
    return null;
  }
  if (hash.length !== dkLen) return null;

  return { version: "v1", algorithm: "scrypt", N, r, p, dkLen, salt, hash };
}

function assertValidPasswordInput(plainPassword: string): void {
  if (typeof plainPassword !== "string" || plainPassword.length === 0) {
    throw new Error("Mot de passe invalide.");
  }
  if (plainPassword.includes("\0")) {
    throw new Error("Mot de passe invalide.");
  }
  if (Buffer.byteLength(plainPassword, "utf8") > MAX_PASSWORD_BYTES) {
    throw new Error("Mot de passe trop long.");
  }
}

export async function hashPassword(plainPassword: string): Promise<string> {
  assertValidPasswordInput(plainPassword);
  const { N, r, p, dkLen, saltBytes } = CURRENT_SCRYPT_PARAMS;
  const salt = randomBytes(saltBytes);
  const derived = await scryptAsync(plainPassword, salt, dkLen, {
    N,
    r,
    p,
    maxmem: SCRYPT_VALIDATION_BOUNDS.maxMemoryBytes,
  });
  return `${CURRENT_PASSWORD_HASH_VERSION}$scrypt$N=${N},r=${r},p=${p},dk=${dkLen}$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function verifyPassword(plainPassword: string, storedHash: string): Promise<boolean> {
  if (
    typeof plainPassword !== "string" ||
    plainPassword.length === 0 ||
    plainPassword.includes("\0") ||
    Buffer.byteLength(plainPassword, "utf8") > MAX_PASSWORD_BYTES
  ) {
    return false;
  }

  const parsed = parseVersionedPasswordHash(storedHash);
  if (!parsed) return false;

  try {
    const derived = await scryptAsync(plainPassword, parsed.salt, parsed.dkLen, {
      N: parsed.N,
      r: parsed.r,
      p: parsed.p,
      maxmem: SCRYPT_VALIDATION_BOUNDS.maxMemoryBytes,
    });
    if (derived.length !== parsed.hash.length) return false;
    return timingSafeEqual(derived, parsed.hash);
  } catch {
    return false;
  }
}

/**
 * Signals login flows to transparently re-hash a valid password when stored
 * under an older format version or weaker parameters.
 */
export function needsPasswordRehash(storedHash: string): boolean {
  const parsed = parseVersionedPasswordHash(storedHash);
  if (!parsed) return true;
  if (parsed.version !== CURRENT_PASSWORD_HASH_VERSION) return true;
  return (
    parsed.N < CURRENT_SCRYPT_PARAMS.N ||
    parsed.r < CURRENT_SCRYPT_PARAMS.r ||
    parsed.p < CURRENT_SCRYPT_PARAMS.p ||
    parsed.dkLen < CURRENT_SCRYPT_PARAMS.dkLen
  );
}

let dummyPasswordHashPromise: Promise<string> | null = null;

/**
 * Performs a real scrypt verification against a random ephemeral v1 hash so
 * login requests for unknown organizations/accounts match the latency profile
 * of valid account lookups (reduces account enumeration timing side-channels).
 */
export async function verifyPasswordDummy(plainPassword: string): Promise<void> {
  if (!dummyPasswordHashPromise) {
    dummyPasswordHashPromise = hashPassword(randomBytes(32).toString("base64url"));
  }
  const dummyHash = await dummyPasswordHashPromise;
  await verifyPassword(plainPassword, dummyHash);
}

/* -------------------------------------------------------------------------- */
/*  Session Tokens & First-Party Cookies                                      */
/* -------------------------------------------------------------------------- */

export const SESSION_COOKIE_NAME = "bisika_session";
export const PLATFORM_SESSION_COOKIE_NAME = "bisika_platform_session";

export const SESSION_DEFAULT_TTL_SECONDS = 12 * 60 * 60; // 12 hours
export const SESSION_REMEMBER_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
export const PLATFORM_SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours
export const PASSWORD_RESET_TTL_SECONDS = 30 * 60; // 30 minutes

const MIN_TOKEN_BYTES = 32; // 256-bit minimum entropy
const MIN_TOKEN_LENGTH = 32;
const MAX_TOKEN_LENGTH = 512;
const TOKEN_CHARSET_REGEX = /^[A-Za-z0-9._~-]+$/;
const COOKIE_NAME_REGEX = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const HOST_HEADER_REGEX = /^[A-Za-z0-9.-]+(:\d{1,5})?$/;

export function isValidOpaqueTokenFormat(token: string): boolean {
  return isValidTokenFormat(token);
}

export function buildSafeRequestMetadata(request: Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const rawIp = forwarded || realIp || null;
  const ipAddress = rawIp ? rawIp.slice(0, 64) : null;

  const rawUa = request.headers.get("user-agent")?.trim();
  const userAgent = rawUa ? rawUa.slice(0, 300) : null;

  return { ipAddress, userAgent };
}

export function generateOpaqueToken(bytes = MIN_TOKEN_BYTES): string {
  if (!Number.isInteger(bytes) || bytes < MIN_TOKEN_BYTES || bytes > 128) {
    throw new Error("Taille de jeton invalide (minimum 32 octets).");
  }
  return randomBytes(bytes).toString("base64url");
}

export function hashOpaqueToken(rawToken: string): string {
  if (typeof rawToken !== "string" || rawToken.length === 0) {
    throw new Error("Jeton manquant pour le hachage.");
  }
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

function isValidTokenFormat(token: string): boolean {
  return (
    token.length >= MIN_TOKEN_LENGTH &&
    token.length <= MAX_TOKEN_LENGTH &&
    TOKEN_CHARSET_REGEX.test(token)
  );
}

function readCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader || !COOKIE_NAME_REGEX.test(name)) return null;
  let found: string | null = null;

  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key !== name) continue;

    const rawValue = part.slice(idx + 1).trim();
    if (!rawValue) return null;

    let decoded: string;
    try {
      decoded = decodeURIComponent(rawValue);
    } catch {
      return null;
    }

    // Reject ambiguous duplicate cookies with conflicting values.
    if (found !== null && found !== decoded) {
      return null;
    }
    found = decoded;
  }

  return found;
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
  if (authHeader !== null) {
    const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
    const token = match?.[1];
    if (token && isValidTokenFormat(token)) {
      return { token, source: "bearer" };
    }
    // Fail closed when an Authorization header is present but invalid; never fall back to cookie.
    return null;
  }

  const cookieToken = readCookieValue(request.headers.get("cookie"), cookieName);
  if (cookieToken && isValidTokenFormat(cookieToken)) {
    return { token: cookieToken, source: "cookie" };
  }
  return null;
}

export interface SessionCookieOptions {
  /** Defaults to `true` in production (`NODE_ENV === "production"`). */
  secure?: boolean;
}

function assertValidCookieName(name: string): void {
  if (!COOKIE_NAME_REGEX.test(name)) {
    throw new Error("Nom de cookie invalide.");
  }
}

/**
 * First-party web session cookie policy:
 * - HttpOnly (never readable from JS)
 * - SameSite=Lax (first-party CSRF defense without breaking top-level navigation)
 * - Path=/
 * - No Domain attribute (host-only cookie)
 * - No Partitioned attribute (no cross-site embedding requirement)
 * - Secure enabled in production by default
 */
export function buildSessionCookieHeader(
  name: string,
  token: string,
  maxAgeSeconds: number,
  options?: SessionCookieOptions,
): string {
  assertValidCookieName(name);
  if (!isValidTokenFormat(token)) {
    throw new Error("Jeton de session invalide.");
  }
  if (!Number.isInteger(maxAgeSeconds) || maxAgeSeconds <= 0) {
    throw new Error("Duree de session invalide.");
  }
  const secure = options?.secure ?? process.env.NODE_ENV === "production";
  const attributes = [
    `${name}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${maxAgeSeconds}`,
    "HttpOnly",
    "SameSite=Lax",
    ...(secure ? ["Secure"] : []),
  ];
  return attributes.join("; ");
}

export function buildClearSessionCookieHeader(
  name: string,
  options?: SessionCookieOptions,
): string {
  assertValidCookieName(name);
  const secure = options?.secure ?? process.env.NODE_ENV === "production";
  const attributes = [
    `${name}=`,
    "Path=/",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "HttpOnly",
    "SameSite=Lax",
    ...(secure ? ["Secure"] : []),
  ];
  return attributes.join("; ");
}

/* -------------------------------------------------------------------------- */
/*  CSRF & Trusted-Origin Validation (for cookie-authenticated mutations)     */
/* -------------------------------------------------------------------------- */

export interface CsrfValidationOptions {
  /** Optional explicit allowlist of exact origins (e.g. `["https://app.bisika.cd"]`). */
  trustedOrigins?: string[];
}

function getExpectedRequestOrigin(request: Request): string | null {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = request.headers.get("host")?.trim();
  const candidateHost = forwardedHost || hostHeader;

  if (candidateHost && HOST_HEADER_REGEX.test(candidateHost)) {
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    let proto: string | null = null;
    if (forwardedProto === "https" || forwardedProto === "http") {
      proto = forwardedProto;
    } else {
      try {
        const parsedUrl = new URL(request.url);
        if (parsedUrl.protocol === "https:" || parsedUrl.protocol === "http:") {
          proto = parsedUrl.protocol.slice(0, -1);
        }
      } catch {
        proto = null;
      }
    }
    if (proto) {
      return `${proto}://${candidateHost}`;
    }
  }

  try {
    const parsedUrl = new URL(request.url);
    if (parsedUrl.protocol === "https:" || parsedUrl.protocol === "http:") {
      return parsedUrl.origin;
    }
  } catch {
    return null;
  }
  return null;
}

function parseExactOrigin(raw: string): string | null {
  if (!raw || raw.trim().toLowerCase() === "null") return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Verifies Fetch Metadata and full origin (scheme + host) for cookie-authenticated
 * state-changing requests. Bearer-authenticated API requests are exempt.
 */
export function assertCsrfOriginIfCookie(
  request: Request,
  source: "bearer" | "cookie",
  options?: CsrfValidationOptions,
): void {
  if (source !== "cookie") return;
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    throw new ForbiddenError("Requete rejetee : origine cross-site interdite.");
  }

  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  const requestOrigin = originHeader
    ? parseExactOrigin(originHeader)
    : refererHeader
      ? parseExactOrigin(refererHeader)
      : null;

  if (!requestOrigin) {
    throw new ForbiddenError("Requete rejetee : origine manquante ou invalide.");
  }

  const trustedOrigins = new Set<string>();
  for (const raw of options?.trustedOrigins ?? []) {
    const parsed = parseExactOrigin(raw);
    if (parsed) trustedOrigins.add(parsed);
  }
  const expectedOrigin = getExpectedRequestOrigin(request);
  if (expectedOrigin) {
    trustedOrigins.add(expectedOrigin);
  }

  if (trustedOrigins.size === 0 || !trustedOrigins.has(requestOrigin)) {
    throw new ForbiddenError("Requete rejetee : origine non autorisee.");
  }
}

/**
 * Defends public auth POST endpoints (login, forgot-password, reset-password,
 * cookieless logout) against browser cross-site request forgery (login CSRF).
 * - Blocks `Sec-Fetch-Site: cross-site`.
 * - Whenever `Origin` or `Referer` is sent, requires an exact match against the
 *   request origin or `trustedOrigins` (and rejects `Origin: null`).
 * - Allows non-browser API clients that omit Fetch Metadata, Origin, and Referer.
 */
export function assertCsrfOriginForPublicAuthPost(
  request: Request,
  options?: CsrfValidationOptions,
): void {
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    throw new ForbiddenError("Requete rejetee : origine cross-site interdite.");
  }

  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  if (originHeader === null && refererHeader === null) {
    return;
  }

  const requestOrigin = originHeader
    ? parseExactOrigin(originHeader)
    : refererHeader
      ? parseExactOrigin(refererHeader)
      : null;

  if (!requestOrigin) {
    throw new ForbiddenError("Requete rejetee : origine manquante ou invalide.");
  }

  const trustedOrigins = new Set<string>();
  for (const raw of options?.trustedOrigins ?? []) {
    const parsed = parseExactOrigin(raw);
    if (parsed) trustedOrigins.add(parsed);
  }
  const expectedOrigin = getExpectedRequestOrigin(request);
  if (expectedOrigin) {
    trustedOrigins.add(expectedOrigin);
  }

  if (trustedOrigins.size === 0 || !trustedOrigins.has(requestOrigin)) {
    throw new ForbiddenError("Requete rejetee : origine non autorisee.");
  }
}

/* -------------------------------------------------------------------------- */
/*  Server-Side Identity Resolution (reuses existing DB session functions)    */
/* -------------------------------------------------------------------------- */

export interface AuthenticateRequestOptions {
  trustedOrigins?: string[];
}

/**
 * Resolves the authenticated transport-company identity STRICTLY from the
 * server-side session table. Never trusts organizationId/agencyId headers or body.
 */
export async function authenticateTenantRequest(
  request: Request,
  db: ExecutableTx,
  options?: AuthenticateRequestOptions,
): Promise<{ identity: TenantIdentity; source: "bearer" | "cookie" }> {
  const extracted = extractSessionToken(request, SESSION_COOKIE_NAME);
  if (!extracted) {
    throw new UnauthorizedError("Session utilisateur absente ou invalide.");
  }

  assertCsrfOriginIfCookie(request, extracted.source, {
    trustedOrigins: options?.trustedOrigins,
  });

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

  // Drop stale activeAgencyId if a non-owner's agency assignment was revoked after login.
  const safeActiveAgencyId =
    session.activeAgencyId &&
    (session.role === "owner" || session.assignedAgencyIds.includes(session.activeAgencyId))
      ? session.activeAgencyId
      : null;

  return {
    source: extracted.source,
    identity: {
      kind: "tenant",
      sessionId: session.sessionId,
      organizationId: session.organizationId,
      userId: session.userId,
      role: session.role,
      assignedAgencyIds: session.assignedAgencyIds,
      activeAgencyId: safeActiveAgencyId,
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
  options?: AuthenticateRequestOptions,
): Promise<{ identity: PlatformIdentity; source: "bearer" | "cookie" }> {
  const extracted = extractSessionToken(request, PLATFORM_SESSION_COOKIE_NAME);
  if (!extracted) {
    throw new UnauthorizedError("Session plateforme absente ou invalide.");
  }

  assertCsrfOriginIfCookie(request, extracted.source, {
    trustedOrigins: options?.trustedOrigins,
  });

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
