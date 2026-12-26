import { beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { ForbiddenError, UnauthorizedError } from "@bisika/database";
import type { BisikaPgDatabase, BisikaPgTransaction } from "@bisika/database/client";
import {
  PLATFORM_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  hashOpaqueToken,
  hashPassword,
  verifyPassword,
} from "../auth";
import {
  confirmPasswordReset,
  getCurrentCompanyUser,
  getCurrentPlatformAdmin,
  loginCompanyUser,
  loginPlatformAdmin,
  logoutCompanyUser,
  logoutPlatformAdmin,
  requestPasswordReset,
  type AuthRepositoryPort,
} from "../auth-service";
import type { EmailDeliveryPort, PasswordResetEmailPayload } from "../email";
import { InMemorySlidingWindowRateLimiter, type AuthRateLimiters } from "../rate-limit";

const ORG_A = "10000000-0000-4000-8000-000000000001";
const ORG_B = "20000000-0000-4000-8000-000000000002";
const ORG_SUSPENDED = "30000000-0000-4000-8000-000000000003";

const AGENCY_A1 = "11000000-0000-4000-8000-000000000001";
const AGENCY_B1 = "21000000-0000-4000-8000-000000000001";

const USER_A = "12000000-0000-4000-8000-000000000001";
const USER_A_DISABLED = "12000000-0000-4000-8000-000000000002";
const USER_B = "22000000-0000-4000-8000-000000000001";
const USER_SUSPENDED_ORG = "32000000-0000-4000-8000-000000000001";

const ADMIN_ID = "90000000-0000-4000-8000-000000000001";
const ADMIN_DISABLED_ID = "90000000-0000-4000-8000-000000000002";

const VALID_PASSWORD = "Bisika!2026#StrongPassword";
const RESET_PASSWORD = "NewBisika!2026#Password";

interface Store {
  organizations: Array<{
    id: string;
    slug: string;
    displayName: string;
    legalName: string;
    planCode: string;
    timezone: string;
    status: "active" | "suspended";
  }>;
  agencies: Array<{
    id: string;
    organizationId: string;
    code: string;
    name: string;
    city: string;
    isActive: boolean;
  }>;
  users: Array<{
    id: string;
    organizationId: string;
    email: string;
    fullName: string;
    phone: string | null;
    passwordHash: string | null;
    role: "owner" | "agency_manager" | "ticket_agent" | "parcel_agent" | "cashier" | "viewer";
    status: "invited" | "active" | "disabled";
    lastLoginAt: Date | null;
  }>;
  userAgencies: Array<{ organizationId: string; userId: string; agencyId: string }>;
  authSessions: Array<{
    id: string;
    organizationId: string;
    userId: string;
    activeAgencyId: string | null;
    tokenHash: string;
    expiresAt: Date;
    revokedAt: Date | null;
  }>;
  passwordResetTokens: Array<{
    id: string;
    organizationId: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    usedAt: Date | null;
  }>;
  auditLogs: Array<{
    organizationId: string;
    actorUserId: string | null;
    action: string;
    entityType: string;
  }>;
  platformAdmins: Array<{
    id: string;
    email: string;
    fullName: string;
    passwordHash: string;
    role: "super_admin" | "support" | "billing_admin";
    status: "active" | "disabled";
    lastLoginAt: Date | null;
  }>;
  platformSessions: Array<{
    id: string;
    platformAdminId: string;
    tokenHash: string;
    expiresAt: Date;
    revokedAt: Date | null;
  }>;
  platformAuditLogs: Array<{
    platformAdminId: string;
    action: string;
    entityType: string;
  }>;
}

function createFakeRepo(store: Store, now: () => Date): AuthRepositoryPort {
  const findTenantProfile = async (
    _tx: BisikaPgTransaction,
    input: {
      organizationId: string;
      userId: string;
      role: "owner" | "agency_manager" | "ticket_agent" | "parcel_agent" | "cashier" | "viewer";
      assignedAgencyIds: string[];
      activeAgencyId: string | null;
    },
  ) => {
    const user = store.users.find(
      (u) => u.id === input.userId && u.organizationId === input.organizationId,
    );
    const org = store.organizations.find((o) => o.id === input.organizationId);
    if (!user || !org) return null;

    const agencies = store.agencies
      .filter((a) => a.organizationId === input.organizationId)
      .filter((a) => user.role === "owner" || input.assignedAgencyIds.includes(a.id))
      .map(({ id, code, name, city, isActive }) => ({ id, code, name, city, isActive }));

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        status: user.status,
        lastLoginAt: user.lastLoginAt,
      },
      organization: org,
      agencies,
      assignedAgencyIds:
        user.role === "owner" ? agencies.map((a) => a.id) : input.assignedAgencyIds,
      activeAgencyId:
        input.activeAgencyId && agencies.some((a) => a.id === input.activeAgencyId)
          ? input.activeAgencyId
          : null,
    };
  };

  return {
    async lookupLoginUserByOrgAndEmail(_db, orgSlug, email) {
      const org = store.organizations.find((o) => o.slug === orgSlug.trim().toLowerCase());
      if (!org) return null;
      const user = store.users.find(
        (u) => u.organizationId === org.id && u.email.toLowerCase() === email.trim().toLowerCase(),
      );
      if (!user) return null;
      return {
        userId: user.id,
        organizationId: org.id,
        orgStatus: org.status,
        userStatus: user.status,
        role: user.role,
        passwordHash: user.passwordHash,
      };
    },

    async lookupPlatformAdminByEmail(_db, email) {
      const admin = store.platformAdmins.find(
        (a) => a.email.toLowerCase() === email.trim().toLowerCase(),
      );
      if (!admin) return null;
      return {
        platformAdminId: admin.id,
        role: admin.role,
        status: admin.status,
        passwordHash: admin.passwordHash,
      };
    },

    async resolveAuthSessionByTokenHash(_db, tokenHash) {
      const session = store.authSessions.find(
        (s) => s.tokenHash === tokenHash && s.revokedAt === null && s.expiresAt > now(),
      );
      if (!session) return null;
      const user = store.users.find(
        (u) => u.id === session.userId && u.organizationId === session.organizationId,
      );
      const org = store.organizations.find((o) => o.id === session.organizationId);
      if (!user || !org) return null;
      return {
        sessionId: session.id,
        organizationId: session.organizationId,
        userId: session.userId,
        activeAgencyId: session.activeAgencyId,
        role: user.role,
        userStatus: user.status,
        orgStatus: org.status,
        assignedAgencyIds: store.userAgencies
          .filter((ua) => ua.organizationId === session.organizationId && ua.userId === session.userId)
          .map((ua) => ua.agencyId),
      };
    },

    async resolvePlatformSessionByTokenHash(_db, tokenHash) {
      const session = store.platformSessions.find(
        (s) => s.tokenHash === tokenHash && s.revokedAt === null && s.expiresAt > now(),
      );
      if (!session) return null;
      const admin = store.platformAdmins.find((a) => a.id === session.platformAdminId);
      if (!admin) return null;
      return {
        sessionId: session.id,
        platformAdminId: admin.id,
        role: admin.role,
        status: admin.status,
      };
    },

    async resolvePasswordResetTokenByHash(_db, tokenHash) {
      const token = store.passwordResetTokens.find(
        (t) => t.tokenHash === tokenHash && t.usedAt === null && t.expiresAt > now(),
      );
      if (!token) return null;
      const user = store.users.find(
        (u) => u.id === token.userId && u.organizationId === token.organizationId,
      );
      const org = store.organizations.find((o) => o.id === token.organizationId);
      if (!user || !org) return null;
      return {
        tokenId: token.id,
        organizationId: token.organizationId,
        userId: token.userId,
        orgStatus: org.status,
        userStatus: user.status,
      };
    },

    findSafeTenantProfile: findTenantProfile,

    async createTenantLoginSession(tx, input) {
      const assignedAgencyIds = store.userAgencies
        .filter((ua) => ua.organizationId === input.organizationId && ua.userId === input.userId)
        .map((ua) => ua.agencyId);
      const firstActive = store.agencies.find(
        (a) =>
          a.organizationId === input.organizationId &&
          a.isActive &&
          (input.role === "owner" || assignedAgencyIds.includes(a.id)),
      );
      store.authSessions.push({
        id: randomUUID(),
        organizationId: input.organizationId,
        userId: input.userId,
        activeAgencyId: firstActive?.id ?? null,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        revokedAt: null,
      });
      const user = store.users.find(
        (u) => u.id === input.userId && u.organizationId === input.organizationId,
      );
      if (user) {
        user.lastLoginAt = input.now;
        if (input.upgradedPasswordHash) user.passwordHash = input.upgradedPasswordHash;
      }
      store.auditLogs.push({
        organizationId: input.organizationId,
        actorUserId: input.userId,
        action: "login",
        entityType: "auth_session",
      });
      return findTenantProfile(tx, {
        organizationId: input.organizationId,
        userId: input.userId,
        role: input.role,
        assignedAgencyIds,
        activeAgencyId: firstActive?.id ?? null,
      });
    },

    async revokeTenantSessionById(_tx, input) {
      const session = store.authSessions.find(
        (s) =>
          s.id === input.sessionId &&
          s.organizationId === input.organizationId &&
          s.revokedAt === null,
      );
      if (!session) return false;
      session.revokedAt = input.now;
      store.auditLogs.push({
        organizationId: input.organizationId,
        actorUserId: input.userId,
        action: "logout",
        entityType: "auth_session",
      });
      return true;
    },

    async issuePasswordResetToken(_tx, input) {
      for (const t of store.passwordResetTokens) {
        if (
          t.organizationId === input.organizationId &&
          t.userId === input.userId &&
          t.usedAt === null
        ) {
          t.usedAt = input.now;
        }
      }
      store.passwordResetTokens.push({
        id: randomUUID(),
        organizationId: input.organizationId,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        usedAt: null,
      });
      const user = store.users.find(
        (u) => u.id === input.userId && u.organizationId === input.organizationId,
      );
      const org = store.organizations.find((o) => o.id === input.organizationId);
      store.auditLogs.push({
        organizationId: input.organizationId,
        actorUserId: input.userId,
        action: "update",
        entityType: "password_reset_request",
      });
      if (!user || !org) return null;
      return { to: user.email, organizationDisplayName: org.displayName };
    },

    async consumePasswordResetAndRevokeSessions(_tx, input) {
      const token = store.passwordResetTokens.find(
        (t) =>
          t.id === input.tokenId &&
          t.organizationId === input.organizationId &&
          t.usedAt === null &&
          t.expiresAt > input.now,
      );
      if (!token) return { consumed: false, revokedSessionsCount: 0 };
      token.usedAt = input.now;

      for (const other of store.passwordResetTokens) {
        if (
          other.organizationId === input.organizationId &&
          other.userId === input.userId &&
          other.usedAt === null
        ) {
          other.usedAt = input.now;
        }
      }

      const user = store.users.find(
        (u) => u.id === input.userId && u.organizationId === input.organizationId,
      );
      if (user) user.passwordHash = input.newPasswordHash;

      let revoked = 0;
      for (const s of store.authSessions) {
        if (
          s.organizationId === input.organizationId &&
          s.userId === input.userId &&
          s.revokedAt === null
        ) {
          s.revokedAt = input.now;
          revoked++;
        }
      }

      store.auditLogs.push({
        organizationId: input.organizationId,
        actorUserId: input.userId,
        action: "update",
        entityType: "user_password",
      });
      return { consumed: true, revokedSessionsCount: revoked };
    },

    async createPlatformLoginSession(_tx, input) {
      const admin = store.platformAdmins.find((a) => a.id === input.platformAdminId);
      if (!admin) return null;
      store.platformSessions.push({
        id: randomUUID(),
        platformAdminId: admin.id,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        revokedAt: null,
      });
      admin.lastLoginAt = input.now;
      if (input.upgradedPasswordHash) admin.passwordHash = input.upgradedPasswordHash;
      store.platformAuditLogs.push({
        platformAdminId: admin.id,
        action: "login",
        entityType: "platform_session",
      });
      return {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
        status: admin.status,
        lastLoginAt: admin.lastLoginAt,
      };
    },

    async revokePlatformSessionById(_tx, input) {
      const session = store.platformSessions.find(
        (s) =>
          s.id === input.sessionId &&
          s.platformAdminId === input.platformAdminId &&
          s.revokedAt === null,
      );
      if (!session) return false;
      session.revokedAt = input.now;
      store.platformAuditLogs.push({
        platformAdminId: input.platformAdminId,
        action: "logout",
        entityType: "platform_session",
      });
      return true;
    },

    async findSafePlatformAdminProfile(_tx, platformAdminId) {
      const admin = store.platformAdmins.find((a) => a.id === platformAdminId);
      if (!admin) return null;
      return {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
        status: admin.status,
        lastLoginAt: admin.lastLoginAt,
      };
    },
  };
}

function createFakeTxDb(): BisikaPgDatabase {
  const tx = { execute: async () => ({ rows: [] }) };
  return {
    transaction: async <T>(cb: (t: BisikaPgTransaction) => Promise<T>) =>
      cb(tx as unknown as BisikaPgTransaction),
  } as unknown as BisikaPgDatabase;
}

function createFreshRateLimiters(nowMs: () => number): AuthRateLimiters {
  return {
    tenantLoginIp: new InMemorySlidingWindowRateLimiter({ maxRequests: 20, windowMs: 60_000, now: nowMs }),
    tenantLoginAccount: new InMemorySlidingWindowRateLimiter({ maxRequests: 3, windowMs: 60_000, now: nowMs }),
    passwordResetIp: new InMemorySlidingWindowRateLimiter({ maxRequests: 10, windowMs: 60_000, now: nowMs }),
    passwordResetAccount: new InMemorySlidingWindowRateLimiter({ maxRequests: 2, windowMs: 60_000, now: nowMs }),
    passwordResetConfirmIp: new InMemorySlidingWindowRateLimiter({ maxRequests: 10, windowMs: 60_000, now: nowMs }),
    platformLoginIp: new InMemorySlidingWindowRateLimiter({ maxRequests: 10, windowMs: 60_000, now: nowMs }),
    platformLoginAccount: new InMemorySlidingWindowRateLimiter({ maxRequests: 2, windowMs: 60_000, now: nowMs }),
  };
}

function extractCookieToken(setCookieHeader: string | undefined, cookieName: string): string {
  if (!setCookieHeader) throw new Error("Missing Set-Cookie header");
  const match = new RegExp(`^${cookieName}=([^;]+);`).exec(setCookieHeader);
  if (!match?.[1]) throw new Error(`Cookie ${cookieName} not found`);
  return decodeURIComponent(match[1]);
}

function makeJsonPost(url: string, body: unknown, headers?: Record<string, string>): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://app.bisika.cd",
      Host: "app.bisika.cd",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("Authentication service flows", () => {
  let validPasswordHash: string;

  beforeAll(async () => {
    validPasswordHash = await hashPassword(VALID_PASSWORD);
  }, 15_000);

  function setupHarness() {
    let clock = new Date("2026-12-25T10:00:00Z");
    const store: Store = {
      organizations: [
        {
          id: ORG_A,
          slug: "katanga-express",
          displayName: "Katanga Express",
          legalName: "Katanga Express SARL",
          planCode: "pro",
          timezone: "Africa/Lubumbashi",
          status: "active",
        },
        {
          id: ORG_B,
          slug: "lualaba-trans",
          displayName: "Lualaba Trans",
          legalName: "Lualaba Trans SARL",
          planCode: "starter",
          timezone: "Africa/Lubumbashi",
          status: "active",
        },
        {
          id: ORG_SUSPENDED,
          slug: "suspended-bus",
          displayName: "Suspended Bus",
          legalName: "Suspended Bus SARL",
          planCode: "starter",
          timezone: "Africa/Lubumbashi",
          status: "suspended",
        },
      ],
      agencies: [
        {
          id: AGENCY_A1,
          organizationId: ORG_A,
          code: "LSH",
          name: "Lubumbashi Centre",
          city: "Lubumbashi",
          isActive: true,
        },
        {
          id: AGENCY_B1,
          organizationId: ORG_B,
          code: "KLZ",
          name: "Kolwezi Centre",
          city: "Kolwezi",
          isActive: true,
        },
      ],
      users: [
        {
          id: USER_A,
          organizationId: ORG_A,
          email: "owner@shared.cd",
          fullName: "Owner A",
          phone: null,
          passwordHash: validPasswordHash,
          role: "owner",
          status: "active",
          lastLoginAt: null,
        },
        {
          id: USER_A_DISABLED,
          organizationId: ORG_A,
          email: "disabled@katanga.cd",
          fullName: "Disabled User",
          phone: null,
          passwordHash: validPasswordHash,
          role: "ticket_agent",
          status: "disabled",
          lastLoginAt: null,
        },
        {
          id: USER_B,
          organizationId: ORG_B,
          email: "owner@shared.cd",
          fullName: "Owner B",
          phone: null,
          passwordHash: validPasswordHash,
          role: "owner",
          status: "active",
          lastLoginAt: null,
        },
        {
          id: USER_SUSPENDED_ORG,
          organizationId: ORG_SUSPENDED,
          email: "owner@suspended.cd",
          fullName: "Suspended Owner",
          phone: null,
          passwordHash: validPasswordHash,
          role: "owner",
          status: "active",
          lastLoginAt: null,
        },
      ],
      userAgencies: [
        { organizationId: ORG_A, userId: USER_A, agencyId: AGENCY_A1 },
        { organizationId: ORG_B, userId: USER_B, agencyId: AGENCY_B1 },
      ],
      authSessions: [],
      passwordResetTokens: [],
      auditLogs: [],
      platformAdmins: [
        {
          id: ADMIN_ID,
          email: "ops@bisika.cd",
          fullName: "Platform Super Admin",
          passwordHash: validPasswordHash,
          role: "super_admin",
          status: "active",
          lastLoginAt: null,
        },
        {
          id: ADMIN_DISABLED_ID,
          email: "disabled-ops@bisika.cd",
          fullName: "Disabled Admin",
          passwordHash: validPasswordHash,
          role: "support",
          status: "disabled",
          lastLoginAt: null,
        },
      ],
      platformSessions: [],
      platformAuditLogs: [],
    };

    const sentEmails: PasswordResetEmailPayload[] = [];
    const emailDelivery: EmailDeliveryPort = {
      async sendPasswordResetEmail(payload) {
        sentEmails.push(payload);
        return { delivered: true };
      },
    };

    const repository = createFakeRepo(store, () => clock);
    const db = createFakeTxDb();
    const deps = {
      db,
      repository,
      rateLimiters: createFreshRateLimiters(() => clock.getTime()),
      emailDelivery,
      appUrl: "https://app.bisika.cd",
      trustedOrigins: ["https://app.bisika.cd"],
      secureCookies: true,
      now: () => clock,
    };

    return {
      store,
      sentEmails,
      repository,
      db,
      deps,
      advanceMs: (ms: number) => {
        clock = new Date(clock.getTime() + ms);
      },
    };
  }

  it("logs in company user, hashes stored token, sets secure cookie, ignores spoofed org/agency, serves /me, blocks CSRF logout, and revokes on logout", async () => {
    const { store, repository, deps } = setupHarness();

    const loginRes = await loginCompanyUser(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/login", {
        orgSlug: "katanga-express",
        email: "OWNER@shared.cd",
        password: VALID_PASSWORD,
        rememberMe: true,
        organizationId: ORG_B,
        agencyId: AGENCY_B1,
      }),
      deps,
    );

    expect(loginRes.status).toBe(200);
    const rawJson = JSON.stringify(loginRes.body);
    expect(rawJson).not.toContain("passwordHash");
    expect(rawJson).not.toContain(validPasswordHash);
    expect(rawJson).not.toContain("tokenHash");

    const setCookie = loginRes.headers?.["Set-Cookie"];
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Secure");
    expect(setCookie).toContain("Path=/");
    const rawToken = extractCookieToken(setCookie, SESSION_COOKIE_NAME);

    expect(store.authSessions).toHaveLength(1);
    expect(store.authSessions[0]?.tokenHash).toBe(hashOpaqueToken(rawToken));
    expect(store.authSessions[0]?.organizationId).toBe(ORG_A);
    expect(store.authSessions[0]?.activeAgencyId).toBe(AGENCY_A1);
    expect(store.auditLogs.some((l) => l.action === "login" && l.organizationId === ORG_A)).toBe(true);

    const mePayload = await getCurrentCompanyUser(
      {} as BisikaPgTransaction,
      {
        kind: "tenant",
        organizationId: ORG_A,
        userId: USER_A,
        role: "owner",
        assignedAgencyIds: [AGENCY_A1],
        activeAgencyId: AGENCY_A1,
      },
      repository,
    );
    expect(mePayload.organization.id).toBe(ORG_A);
    expect(mePayload.user.id).toBe(USER_A);
    expect(mePayload.agencies.map((a) => a.id)).toEqual([AGENCY_A1]);

    // Company cookie cannot resolve platform session.
    expect(
      await repository.resolvePlatformSessionByTokenHash(
        { execute: async () => ({ rows: [] }) },
        hashOpaqueToken(rawToken),
      ),
    ).toBeNull();

    // Cross-site logout blocked by CSRF check.
    await expect(
      logoutCompanyUser(
        new Request("https://app.bisika.cd/api/v1/auth/logout", {
          method: "POST",
          headers: {
            Cookie: `${SESSION_COOKIE_NAME}=${rawToken}`,
            Origin: "https://evil.example",
          },
        }),
        deps,
      ),
    ).rejects.toThrow(ForbiddenError);
    expect(store.authSessions[0]?.revokedAt).toBeNull();

    // Same-origin logout revokes session, clears cookie, logs audit.
    const logoutRes = await logoutCompanyUser(
      new Request("https://app.bisika.cd/api/v1/auth/logout", {
        method: "POST",
        headers: {
          Cookie: `${SESSION_COOKIE_NAME}=${rawToken}`,
          Origin: "https://app.bisika.cd",
        },
      }),
      deps,
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers?.["Set-Cookie"]).toContain("Max-Age=0");
    expect(store.authSessions[0]?.revokedAt).not.toBeNull();
    expect(store.auditLogs.some((l) => l.action === "logout" && l.organizationId === ORG_A)).toBe(true);

    // Revoked token no longer resolves.
    expect(
      await repository.resolveAuthSessionByTokenHash(
        { execute: async () => ({ rows: [] }) },
        hashOpaqueToken(rawToken),
      ),
    ).toBeNull();
  }, 15_000);

  it("returns identical generic errors for wrong password, unknown org, disabled user, and suspended org", async () => {
    const { deps, store } = setupHarness();

    const wrongPwd = await loginCompanyUser(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/login", {
        orgSlug: "katanga-express",
        email: "owner@shared.cd",
        password: "WrongPassword!123",
      }),
      deps,
    );
    const unknownOrg = await loginCompanyUser(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/login", {
        orgSlug: "does-not-exist",
        email: "owner@shared.cd",
        password: VALID_PASSWORD,
      }),
      deps,
    );
    const disabledUser = await loginCompanyUser(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/login", {
        orgSlug: "katanga-express",
        email: "disabled@katanga.cd",
        password: VALID_PASSWORD,
      }),
      deps,
    );
    const suspendedOrg = await loginCompanyUser(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/login", {
        orgSlug: "suspended-bus",
        email: "owner@suspended.cd",
        password: VALID_PASSWORD,
      }),
      deps,
    );

    expect(wrongPwd.status).toBe(401);
    expect(unknownOrg.body).toEqual(wrongPwd.body);
    expect(disabledUser.body).toEqual(wrongPwd.body);
    expect(suspendedOrg.body).toEqual(wrongPwd.body);
    expect(store.authSessions).toHaveLength(0);
  }, 20_000);

  it("enforces login rate limiting with 429 and Retry-After", async () => {
    const { deps } = setupHarness();
    for (let i = 0; i < 3; i++) {
      const res = await loginCompanyUser(
        makeJsonPost("https://app.bisika.cd/api/v1/auth/login", {
          orgSlug: "katanga-express",
          email: "owner@shared.cd",
          password: "wrong",
        }),
        deps,
      );
      expect(res.status).toBe(401);
    }

    const throttled = await loginCompanyUser(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/login", {
        orgSlug: "katanga-express",
        email: "owner@shared.cd",
        password: VALID_PASSWORD,
      }),
      deps,
    );
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers?.["Retry-After"])).toBeGreaterThan(0);
  }, 20_000);

  it("handles password recovery without enumeration or leaked tokens, blocks reuse/expiry, and revokes existing sessions", async () => {
    const { store, sentEmails, deps, advanceMs } = setupHarness();

    await loginCompanyUser(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/login", {
        orgSlug: "katanga-express",
        email: "owner@shared.cd",
        password: VALID_PASSWORD,
      }),
      deps,
    );
    expect(store.authSessions).toHaveLength(1);

    const unknownResetRes = await requestPasswordReset(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/forgot-password", {
        orgSlug: "katanga-express",
        email: "nobody@shared.cd",
      }),
      deps,
    );
    const realResetRes = await requestPasswordReset(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/forgot-password", {
        orgSlug: "katanga-express",
        email: "owner@shared.cd",
      }),
      deps,
    );

    expect(realResetRes.status).toBe(200);
    expect(realResetRes.body).toEqual(unknownResetRes.body);
    expect(sentEmails).toHaveLength(1);

    const rawResetToken = new URL(sentEmails[0]!.resetUrl).searchParams.get("token")!;
    expect(JSON.stringify(realResetRes.body)).not.toContain(rawResetToken);
    expect(store.passwordResetTokens[0]?.tokenHash).toBe(hashOpaqueToken(rawResetToken));

    const confirmRes = await confirmPasswordReset(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/reset-password", {
        token: rawResetToken,
        newPassword: RESET_PASSWORD,
      }),
      deps,
    );
    expect(confirmRes.status).toBe(200);
    expect(store.authSessions[0]?.revokedAt).not.toBeNull();
    expect(store.passwordResetTokens[0]?.usedAt).not.toBeNull();
    expect(
      await verifyPassword(RESET_PASSWORD, store.users.find((u) => u.id === USER_A)!.passwordHash!),
    ).toBe(true);
    expect(
      store.auditLogs.some((l) => l.entityType === "user_password" && l.organizationId === ORG_A),
    ).toBe(true);

    // Replay rejected.
    expect(
      (
        await confirmPasswordReset(
          makeJsonPost("https://app.bisika.cd/api/v1/auth/reset-password", {
            token: rawResetToken,
            newPassword: "AnotherPassword!2026",
          }),
          deps,
        )
      ).status,
    ).toBe(400);

    // Expired token rejected.
    await requestPasswordReset(
      makeJsonPost("https://app.bisika.cd/api/v1/auth/forgot-password", {
        orgSlug: "katanga-express",
        email: "owner@shared.cd",
      }),
      deps,
    );
    const secondToken = new URL(sentEmails[1]!.resetUrl).searchParams.get("token")!;
    advanceMs(31 * 60 * 1_000);
    expect(
      (
        await confirmPasswordReset(
          makeJsonPost("https://app.bisika.cd/api/v1/auth/reset-password", {
            token: secondToken,
            newPassword: "ExpiredAttempt!2026",
          }),
          deps,
        )
      ).status,
    ).toBe(400);
  }, 25_000);

  it("keeps platform admin authentication strictly isolated from company accounts", async () => {
    const { store, repository, deps } = setupHarness();

    const companyOnPlatform = await loginPlatformAdmin(
      makeJsonPost("https://app.bisika.cd/api/v1/platform/auth/login", {
        email: "owner@shared.cd",
        password: VALID_PASSWORD,
      }),
      deps,
    );
    expect(companyOnPlatform.status).toBe(401);

    const disabledAdmin = await loginPlatformAdmin(
      makeJsonPost("https://app.bisika.cd/api/v1/platform/auth/login", {
        email: "disabled-ops@bisika.cd",
        password: VALID_PASSWORD,
      }),
      deps,
    );
    expect(disabledAdmin.status).toBe(401);
    expect(disabledAdmin.body).toEqual(companyOnPlatform.body);

    const adminLogin = await loginPlatformAdmin(
      makeJsonPost("https://app.bisika.cd/api/v1/platform/auth/login", {
        email: "OPS@bisika.cd",
        password: VALID_PASSWORD,
      }),
      deps,
    );
    expect(adminLogin.status).toBe(200);
    const platformToken = extractCookieToken(
      adminLogin.headers?.["Set-Cookie"],
      PLATFORM_SESSION_COOKIE_NAME,
    );
    expect(store.platformSessions[0]?.tokenHash).toBe(hashOpaqueToken(platformToken));
    expect(store.platformAuditLogs.some((l) => l.action === "login")).toBe(true);

    // Platform cookie cannot resolve tenant session.
    expect(
      await repository.resolveAuthSessionByTokenHash(
        { execute: async () => ({ rows: [] }) },
        hashOpaqueToken(platformToken),
      ),
    ).toBeNull();

    const adminMe = await getCurrentPlatformAdmin(
      {} as BisikaPgTransaction,
      { kind: "platform", platformAdminId: ADMIN_ID, role: "super_admin" },
      repository,
    );
    expect(adminMe.admin.id).toBe(ADMIN_ID);

    const logoutRes = await logoutPlatformAdmin(
      new Request("https://app.bisika.cd/api/v1/platform/auth/logout", {
        method: "POST",
        headers: {
          Cookie: `${PLATFORM_SESSION_COOKIE_NAME}=${platformToken}`,
          Origin: "https://app.bisika.cd",
        },
      }),
      deps,
    );
    expect(logoutRes.status).toBe(200);
    expect(store.platformSessions[0]?.revokedAt).not.toBeNull();
    expect(store.platformAuditLogs.some((l) => l.action === "logout")).toBe(true);

    await expect(
      getCurrentPlatformAdmin(
        {} as BisikaPgTransaction,
        { kind: "platform", platformAdminId: "99999999-9999-4999-8999-999999999999", role: "super_admin" },
        repository,
      ),
    ).rejects.toThrow(UnauthorizedError);
  }, 20_000);
});
