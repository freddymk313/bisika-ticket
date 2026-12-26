import { describe, expect, it, vi } from "vitest";
import {
  CURRENT_PASSWORD_HASH_VERSION,
  CURRENT_SCRYPT_PARAMS,
  PLATFORM_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  assertCsrfOriginIfCookie,
  authenticatePlatformRequest,
  authenticateTenantRequest,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  extractSessionToken,
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  needsPasswordRehash,
  parseVersionedPasswordHash,
  verifyPassword,
} from "../auth";
import { ForbiddenError, UnauthorizedError, type ExecutableTx } from "@bisika/database";

const ORG_ID = "10000000-0000-4000-8000-000000000001";
const USER_ID = "12000000-0000-4000-8000-000000000001";
const SESSION_ID = "13000000-0000-4000-8000-000000000001";
const AGENCY_1 = "11000000-0000-4000-8000-000000000001";
const AGENCY_2 = "11000000-0000-4000-8000-000000000002";
const ADMIN_ID = "90000000-0000-4000-8000-000000000001";

function mockTx(rows: Array<Record<string, unknown>>): ExecutableTx {
  return {
    execute: vi.fn(async () => ({ rows })),
  };
}

describe("Versioned password hashing (OWASP scrypt)", () => {
  it("hashes with versioned v1 OWASP parameters, unique salts, and verifies cleanly", async () => {
    const hash1 = await hashPassword("Bisika!2026#Secure");
    const hash2 = await hashPassword("Bisika!2026#Secure");

    expect(hash1).not.toBe(hash2);
    expect(hash1.startsWith(`${CURRENT_PASSWORD_HASH_VERSION}$scrypt$`)).toBe(true);

    const parsed = parseVersionedPasswordHash(hash1);
    expect(parsed).not.toBeNull();
    expect(parsed?.N).toBe(CURRENT_SCRYPT_PARAMS.N);
    expect(parsed?.r).toBe(CURRENT_SCRYPT_PARAMS.r);
    expect(parsed?.p).toBe(CURRENT_SCRYPT_PARAMS.p);
    expect(parsed?.dkLen).toBe(CURRENT_SCRYPT_PARAMS.dkLen);
    expect(parsed?.salt.length).toBe(CURRENT_SCRYPT_PARAMS.saltBytes);

    expect(await verifyPassword("Bisika!2026#Secure", hash1)).toBe(true);
    expect(await verifyPassword("WrongPassword!2026", hash1)).toBe(false);
    expect(needsPasswordRehash(hash1)).toBe(false);
  }, 15_000);

  it("rejects empty, null-byte, and oversized password inputs", async () => {
    await expect(hashPassword("")).rejects.toThrow();
    await expect(hashPassword("pass\0word")).rejects.toThrow();
    await expect(hashPassword("a".repeat(1025))).rejects.toThrow();

    const validSalt = Buffer.alloc(16, 1).toString("base64url");
    const validKey = Buffer.alloc(64, 2).toString("base64url");
    const hash = `v1$scrypt$N=65536,r=8,p=2,dk=64$${validSalt}$${validKey}`;
    expect(await verifyPassword("", hash)).toBe(false);
    expect(await verifyPassword("a".repeat(1025), hash)).toBe(false);
    expect(await verifyPassword("pass\0word", hash)).toBe(false);
  });

  it("rejects legacy formats, invalid/weak/DoS scrypt parameters, and malformed encodings", async () => {
    const salt16 = Buffer.alloc(16, 3).toString("base64url");
    const key64 = Buffer.alloc(64, 4).toString("base64url");
    const key32 = Buffer.alloc(32, 5).toString("base64url");

    // Legacy unversioned format rejected
    expect(parseVersionedPasswordHash(`scrypt:16384:8:1:${"a".repeat(32)}:${"b".repeat(128)}`)).toBeNull();
    // Non-power-of-two N
    expect(parseVersionedPasswordHash(`v1$scrypt$N=50000,r=8,p=1,dk=64$${salt16}$${key64}`)).toBeNull();
    // Weak N below minimum
    expect(parseVersionedPasswordHash(`v1$scrypt$N=4096,r=8,p=1,dk=64$${salt16}$${key64}`)).toBeNull();
    // Huge N exceeding memory cap (DoS protection)
    expect(parseVersionedPasswordHash(`v1$scrypt$N=1048576,r=8,p=1,dk=64$${salt16}$${key64}`)).toBeNull();
    // Excessive work factor (N * r * p > 2^21)
    expect(parseVersionedPasswordHash(`v1$scrypt$N=131072,r=8,p=4,dk=64$${salt16}$${key64}`)).toBeNull();
    // Mismatched hash length vs dk
    expect(parseVersionedPasswordHash(`v1$scrypt$N=65536,r=8,p=2,dk=64$${salt16}$${key32}`)).toBeNull();
    // Short salt
    expect(parseVersionedPasswordHash(`v1$scrypt$N=65536,r=8,p=2,dk=64$short$${key64}`)).toBeNull();
    // Invalid base64url characters
    expect(parseVersionedPasswordHash(`v1$scrypt$N=65536,r=8,p=2,dk=64$${salt16}$bad+hash=`)).toBeNull();
    // Future unknown version cannot verify as v1 and signals rehash
    expect(parseVersionedPasswordHash(`v2$argon2id$m=65536,t=3,p=1$${salt16}$${key64}`)).toBeNull();
    expect(needsPasswordRehash(`v1$scrypt$N=16384,r=8,p=1,dk=64$${salt16}$${key64}`)).toBe(true);
    expect(await verifyPassword("anything", "corrupt")).toBe(false);
  });
});

describe("First-party session cookie security attributes", () => {
  it("sets HttpOnly, SameSite=Lax, Path=/, Secure in prod, and omits Domain and Partitioned", () => {
    const token = generateOpaqueToken(32);
    const prodHeader = buildSessionCookieHeader(SESSION_COOKIE_NAME, token, 3600, {
      secure: true,
    });

    expect(prodHeader).toContain(`${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`);
    expect(prodHeader).toContain("Path=/");
    expect(prodHeader).toContain("Max-Age=3600");
    expect(prodHeader).toContain("HttpOnly");
    expect(prodHeader).toContain("SameSite=Lax");
    expect(prodHeader).toContain("Secure");
    expect(prodHeader).not.toMatch(/SameSite=None/i);
    expect(prodHeader).not.toMatch(/Partitioned/i);
    expect(prodHeader).not.toMatch(/Domain=/i);

    const devHeader = buildSessionCookieHeader(SESSION_COOKIE_NAME, token, 3600, {
      secure: false,
    });
    expect(devHeader).not.toContain("Secure");
    expect(devHeader).toContain("HttpOnly");
    expect(devHeader).toContain("SameSite=Lax");
  });

  it("clears cookies with matching attributes, Max-Age=0, and epoch Expires", () => {
    const clearProd = buildClearSessionCookieHeader(SESSION_COOKIE_NAME, { secure: true });
    expect(clearProd).toContain(`${SESSION_COOKIE_NAME}=;`);
    expect(clearProd).toContain("Max-Age=0");
    expect(clearProd).toContain("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    expect(clearProd).toContain("Path=/");
    expect(clearProd).toContain("HttpOnly");
    expect(clearProd).toContain("SameSite=Lax");
    expect(clearProd).toContain("Secure");
    expect(clearProd).not.toMatch(/Partitioned/i);
    expect(clearProd).not.toMatch(/Domain=/i);
  });

  it("rejects unsafe cookie names, weak tokens, and invalid maxAge", () => {
    const token = generateOpaqueToken(32);
    expect(() => buildSessionCookieHeader("bad;name", token, 3600)).toThrow();
    expect(() => buildSessionCookieHeader("bad\r\nname", token, 3600)).toThrow();
    expect(() => buildSessionCookieHeader(SESSION_COOKIE_NAME, "short", 3600)).toThrow();
    expect(() => buildSessionCookieHeader(SESSION_COOKIE_NAME, token, 0)).toThrow();
    expect(() => buildSessionCookieHeader(SESSION_COOKIE_NAME, token, -10)).toThrow();
  });
});

describe("Token generation, extraction & CSRF defense", () => {
  it("generates minimum 256-bit tokens and SHA-256 hex digests", () => {
    expect(() => generateOpaqueToken(16)).toThrow();
    const token = generateOpaqueToken(32);
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(hashOpaqueToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(() => hashOpaqueToken("")).toThrow();
  });

  it("extracts valid tokens and fails closed on malformed or ambiguous headers/cookies", () => {
    const valid = generateOpaqueToken(32);

    const bearerReq = new Request("https://app.bisika.cd/api/v1/test", {
      headers: { Authorization: `Bearer ${valid}` },
    });
    expect(extractSessionToken(bearerReq, SESSION_COOKIE_NAME)).toEqual({
      token: valid,
      source: "bearer",
    });

    // Invalid Authorization header must NOT fall back to a valid cookie.
    const badAuthReq = new Request("https://app.bisika.cd/api/v1/test", {
      headers: {
        Authorization: "Basic abc",
        Cookie: `${SESSION_COOKIE_NAME}=${valid}`,
      },
    });
    expect(extractSessionToken(badAuthReq, SESSION_COOKIE_NAME)).toBeNull();

    // Malformed percent encoding must not throw URIError.
    const malformedCookieReq = new Request("https://app.bisika.cd/api/v1/test", {
      headers: { Cookie: `${SESSION_COOKIE_NAME}=%E0%A4%A` },
    });
    expect(extractSessionToken(malformedCookieReq, SESSION_COOKIE_NAME)).toBeNull();

    // Conflicting duplicate cookies rejected.
    const other = generateOpaqueToken(32);
    const dupCookieReq = new Request("https://app.bisika.cd/api/v1/test", {
      headers: { Cookie: `${SESSION_COOKIE_NAME}=${valid}; ${SESSION_COOKIE_NAME}=${other}` },
    });
    expect(extractSessionToken(dupCookieReq, SESSION_COOKIE_NAME)).toBeNull();
  });

  it("enforces Sec-Fetch-Site and exact trusted-origin validation for cookie mutations", () => {
    const validSameOrigin = new Request("https://app.bisika.cd/api/v1/test", {
      method: "POST",
      headers: { Origin: "https://app.bisika.cd", Host: "app.bisika.cd" },
    });
    expect(() => assertCsrfOriginIfCookie(validSameOrigin, "cookie")).not.toThrow();

    const trustedAllowlistReq = new Request("https://internal.local/api/v1/test", {
      method: "POST",
      headers: { Origin: "https://admin.bisika.cd", Host: "internal.local" },
    });
    expect(() =>
      assertCsrfOriginIfCookie(trustedAllowlistReq, "cookie", {
        trustedOrigins: ["https://admin.bisika.cd"],
      }),
    ).not.toThrow();

    const crossSiteFetchMeta = new Request("https://app.bisika.cd/api/v1/test", {
      method: "POST",
      headers: { Origin: "https://app.bisika.cd", "Sec-Fetch-Site": "cross-site" },
    });
    expect(() => assertCsrfOriginIfCookie(crossSiteFetchMeta, "cookie")).toThrow(ForbiddenError);

    const nullOrigin = new Request("https://app.bisika.cd/api/v1/test", {
      method: "POST",
      headers: { Origin: "null", Host: "app.bisika.cd" },
    });
    expect(() => assertCsrfOriginIfCookie(nullOrigin, "cookie")).toThrow(ForbiddenError);

    const schemeMismatch = new Request("https://app.bisika.cd/api/v1/test", {
      method: "POST",
      headers: { Origin: "http://app.bisika.cd", Host: "app.bisika.cd" },
    });
    expect(() => assertCsrfOriginIfCookie(schemeMismatch, "cookie")).toThrow(ForbiddenError);

    const missingOrigin = new Request("https://app.bisika.cd/api/v1/test", {
      method: "DELETE",
      headers: { Host: "app.bisika.cd" },
    });
    expect(() => assertCsrfOriginIfCookie(missingOrigin, "cookie")).toThrow(ForbiddenError);

    // Safe GET & Bearer requests allowed.
    const safeGet = new Request("https://app.bisika.cd/api/v1/test", { method: "GET" });
    expect(() => assertCsrfOriginIfCookie(safeGet, "cookie")).not.toThrow();
    expect(() => assertCsrfOriginIfCookie(missingOrigin, "bearer")).not.toThrow();
  });
});

describe("Session resolution & identity handling", () => {
  it("resolves tenant identity strictly from DB session and clears stale activeAgencyId", async () => {
    const token = generateOpaqueToken(32);
    const req = new Request("https://app.bisika.cd/api/v1/test", {
      headers: {
        Cookie: `${SESSION_COOKIE_NAME}=${token}`,
        "x-organization-id": "99999999-9999-4999-8999-999999999999",
      },
    });

    const tx = mockTx([
      {
        sessionId: SESSION_ID,
        organizationId: ORG_ID,
        userId: USER_ID,
        activeAgencyId: AGENCY_2, // no longer assigned!
        role: "agency_manager",
        userStatus: "active",
        orgStatus: "active",
        assignedAgencyIds: [AGENCY_1],
      },
    ]);

    const { identity, source } = await authenticateTenantRequest(req, tx);
    expect(source).toBe("cookie");
    expect(identity.organizationId).toBe(ORG_ID);
    expect(identity.activeAgencyId).toBeNull();
    expect(identity.assignedAgencyIds).toEqual([AGENCY_1]);
  });

  it("rejects missing, expired/revoked, suspended org, and disabled user/platform sessions", async () => {
    const token = generateOpaqueToken(32);
    const req = new Request("https://app.bisika.cd/api/v1/test", {
      headers: { Authorization: `Bearer ${token}` },
    });

    await expect(
      authenticateTenantRequest(new Request("https://app.bisika.cd/api/v1/test"), mockTx([])),
    ).rejects.toThrow(UnauthorizedError);

    await expect(authenticateTenantRequest(req, mockTx([]))).rejects.toThrow(UnauthorizedError);

    await expect(
      authenticateTenantRequest(
        req,
        mockTx([
          {
            sessionId: SESSION_ID,
            organizationId: ORG_ID,
            userId: USER_ID,
            activeAgencyId: AGENCY_1,
            role: "ticket_agent",
            userStatus: "active",
            orgStatus: "suspended",
            assignedAgencyIds: [AGENCY_1],
          },
        ]),
      ),
    ).rejects.toThrow(ForbiddenError);

    await expect(
      authenticateTenantRequest(
        req,
        mockTx([
          {
            sessionId: SESSION_ID,
            organizationId: ORG_ID,
            userId: USER_ID,
            activeAgencyId: AGENCY_1,
            role: "ticket_agent",
            userStatus: "disabled",
            orgStatus: "active",
            assignedAgencyIds: [AGENCY_1],
          },
        ]),
      ),
    ).rejects.toThrow(ForbiddenError);

    const platformReq = new Request("https://app.bisika.cd/api/v1/platform", {
      headers: { Cookie: `${PLATFORM_SESSION_COOKIE_NAME}=${token}` },
    });
    await expect(
      authenticatePlatformRequest(
        platformReq,
        mockTx([
          {
            sessionId: SESSION_ID,
            platformAdminId: ADMIN_ID,
            role: "super_admin",
            status: "disabled",
          },
        ]),
      ),
    ).rejects.toThrow(ForbiddenError);
  });
});
