import "server-only";
import { z } from "zod";
import {
  ForbiddenError,
  UnauthorizedError,
  lookupLoginUserByOrgAndEmail,
  lookupPlatformAdminByEmail,
  resolveAuthSessionByTokenHash,
  resolvePasswordResetTokenByHash,
  resolvePlatformSessionByTokenHash,
  withPlatformAdminTx,
  withTenantTx,
  type PlatformIdentity,
  type PlatformRole,
  type TenantIdentity,
  type TenantRole,
} from "@bisika/database";
import {
  consumePasswordResetAndRevokeSessions,
  createPlatformLoginSession,
  createTenantLoginSession,
  findSafePlatformAdminProfile,
  findSafeTenantProfile,
  issuePasswordResetToken,
  revokePlatformSessionById,
  revokeTenantSessionById,
  type BisikaPgDatabase,
  type BisikaPgTransaction,
  type SafeAgencyRecord,
  type SafePlatformAdminRecord,
  type SafeTenantProfileRecord,
} from "@bisika/database/client";
import {
  PLATFORM_SESSION_COOKIE_NAME,
  PLATFORM_SESSION_TTL_SECONDS,
  PASSWORD_RESET_TTL_SECONDS,
  SESSION_COOKIE_NAME,
  SESSION_DEFAULT_TTL_SECONDS,
  SESSION_REMEMBER_TTL_SECONDS,
  assertCsrfOriginForPublicAuthPost,
  assertCsrfOriginIfCookie,
  buildClearSessionCookieHeader,
  buildSafeRequestMetadata,
  buildSessionCookieHeader,
  extractSessionToken,
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  isValidOpaqueTokenFormat,
  needsPasswordRehash,
  verifyPassword,
  verifyPasswordDummy,
} from "./auth";
import { getEmailDeliveryAdapter, type EmailDeliveryPort } from "./email";
import {
  extractClientIp,
  getDefaultAuthRateLimiters,
  hashRateLimitKey,
  type AuthRateLimiters,
} from "./rate-limit";

/* -------------------------------------------------------------------------- */
/*  Shared Schemas & Safe Response Shapes                                     */
/* -------------------------------------------------------------------------- */

const MAX_PASSWORD_BYTES = 1024;
const MIN_RESET_PASSWORD_LENGTH = 8;

const orgSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/);

const emailSchema = z.string().trim().toLowerCase().email().max(180);

const loginPasswordSchema = z
  .string()
  .min(1)
  .refine(
    (val) => !val.includes("\0") && Buffer.byteLength(val, "utf8") <= MAX_PASSWORD_BYTES,
    "Mot de passe invalide.",
  );

const newPasswordSchema = z
  .string()
  .min(MIN_RESET_PASSWORD_LENGTH, "Le mot de passe doit contenir au moins 8 caractères.")
  .refine(
    (val) => !val.includes("\0") && Buffer.byteLength(val, "utf8") <= MAX_PASSWORD_BYTES,
    "Mot de passe invalide.",
  );

export const tenantLoginInputSchema = z.object({
  orgSlug: orgSlugSchema,
  email: emailSchema,
  password: loginPasswordSchema,
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordInputSchema = z.object({
  orgSlug: orgSlugSchema,
  email: emailSchema,
});

export const resetPasswordInputSchema = z.object({
  token: z
    .string()
    .trim()
    .refine(isValidOpaqueTokenFormat, "Jeton de réinitialisation invalide."),
  newPassword: newPasswordSchema,
});

export const platformLoginInputSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});

export type SafeAgencyInfo = SafeAgencyRecord;

export interface SafeTenantSessionPayload {
  user: {
    id: string;
    email: string;
    fullName: string;
    phone: string | null;
    role: TenantRole;
    status: "invited" | "active" | "disabled";
    lastLoginAt: string | null;
  };
  organization: {
    id: string;
    slug: string;
    displayName: string;
    legalName: string;
    planCode: string;
    timezone: string;
    status: "active" | "suspended";
  };
  agencies: SafeAgencyInfo[];
  assignedAgencyIds: string[];
  activeAgencyId: string | null;
}

export interface SafePlatformSessionPayload {
  admin: {
    id: string;
    email: string;
    fullName: string;
    role: PlatformRole;
    status: "active" | "disabled";
    lastLoginAt: string | null;
  };
}

export interface AuthServiceResult<TBody> {
  status: number;
  body: TBody;
  headers?: Record<string, string>;
}

/** Injectable repository seam (defaults to real PostgreSQL Drizzle helpers in @bisika/database/client). */
export interface AuthRepositoryPort {
  lookupLoginUserByOrgAndEmail: typeof lookupLoginUserByOrgAndEmail;
  lookupPlatformAdminByEmail: typeof lookupPlatformAdminByEmail;
  resolveAuthSessionByTokenHash: typeof resolveAuthSessionByTokenHash;
  resolvePlatformSessionByTokenHash: typeof resolvePlatformSessionByTokenHash;
  resolvePasswordResetTokenByHash: typeof resolvePasswordResetTokenByHash;
  findSafeTenantProfile: typeof findSafeTenantProfile;
  createTenantLoginSession: typeof createTenantLoginSession;
  revokeTenantSessionById: typeof revokeTenantSessionById;
  issuePasswordResetToken: typeof issuePasswordResetToken;
  consumePasswordResetAndRevokeSessions: typeof consumePasswordResetAndRevokeSessions;
  createPlatformLoginSession: typeof createPlatformLoginSession;
  revokePlatformSessionById: typeof revokePlatformSessionById;
  findSafePlatformAdminProfile: typeof findSafePlatformAdminProfile;
}

const DEFAULT_AUTH_REPOSITORY: AuthRepositoryPort = {
  lookupLoginUserByOrgAndEmail,
  lookupPlatformAdminByEmail,
  resolveAuthSessionByTokenHash,
  resolvePlatformSessionByTokenHash,
  resolvePasswordResetTokenByHash,
  findSafeTenantProfile,
  createTenantLoginSession,
  revokeTenantSessionById,
  issuePasswordResetToken,
  consumePasswordResetAndRevokeSessions,
  createPlatformLoginSession,
  revokePlatformSessionById,
  findSafePlatformAdminProfile,
};

export interface AuthServiceDeps {
  db: BisikaPgDatabase;
  repository?: AuthRepositoryPort;
  rateLimiters?: AuthRateLimiters;
  emailDelivery?: EmailDeliveryPort;
  trustedOrigins?: string[];
  appUrl?: string;
  secureCookies?: boolean;
  now?: () => Date;
}

type ApiErrorBody = { error: { code: string; message: string } };

const GENERIC_LOGIN_ERROR: AuthServiceResult<ApiErrorBody> = {
  status: 401,
  body: {
    error: {
      code: "invalid_credentials",
      message: "Identifiants incorrects ou compte indisponible.",
    },
  },
};

const GENERIC_FORGOT_PASSWORD_MESSAGE =
  "Si un compte actif correspond à ces informations, un lien de réinitialisation sera envoyé.";

const GENERIC_RESET_TOKEN_ERROR: AuthServiceResult<ApiErrorBody> = {
  status: 400,
  body: {
    error: {
      code: "invalid_reset_token",
      message: "Lien de réinitialisation invalide ou expiré.",
    },
  },
};

function serializeTenantProfile(record: SafeTenantProfileRecord): SafeTenantSessionPayload {
  return {
    user: {
      ...record.user,
      lastLoginAt: record.user.lastLoginAt ? record.user.lastLoginAt.toISOString() : null,
    },
    organization: record.organization,
    agencies: record.agencies,
    assignedAgencyIds: record.assignedAgencyIds,
    activeAgencyId: record.activeAgencyId,
  };
}

function serializePlatformAdmin(record: SafePlatformAdminRecord): SafePlatformSessionPayload {
  return {
    admin: {
      ...record,
      lastLoginAt: record.lastLoginAt ? record.lastLoginAt.toISOString() : null,
    },
  };
}

function rateLimitedResult(retryAfterSeconds: number): AuthServiceResult<ApiErrorBody> {
  return {
    status: 429,
    headers: {
      "Retry-After": String(Math.max(1, retryAfterSeconds)),
    },
    body: {
      error: {
        code: "rate_limited",
        message: "Trop de tentatives. Veuillez réessayer dans quelques minutes.",
      },
    },
  };
}

function invalidJsonResult(): AuthServiceResult<ApiErrorBody> {
  return {
    status: 400,
    body: {
      error: {
        code: "invalid_request",
        message: "Données invalides.",
      },
    },
  };
}

function noStoreHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    ...extra,
  };
}

async function readSafeJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return null;
  }
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function resolveAppBaseUrl(request: Request, configuredAppUrl?: string): string {
  if (configuredAppUrl) {
    try {
      const parsed = new URL(configuredAppUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Fallback safely to request origin below.
    }
  }
  try {
    const parsed = new URL(request.url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Fallback below.
  }
  return "http://localhost:3000";
}

/* -------------------------------------------------------------------------- */
/*  1. Company User Authentication                                            */
/* -------------------------------------------------------------------------- */

export async function loginCompanyUser(
  request: Request,
  deps: AuthServiceDeps,
): Promise<AuthServiceResult<SafeTenantSessionPayload | ApiErrorBody>> {
  assertCsrfOriginForPublicAuthPost(request, { trustedOrigins: deps.trustedOrigins });

  const repo = deps.repository ?? DEFAULT_AUTH_REPOSITORY;
  const limiters = deps.rateLimiters ?? getDefaultAuthRateLimiters();
  const ip = extractClientIp(request);
  const ipLimit = await limiters.tenantLoginIp.consume(hashRateLimitKey(["tenant-login-ip", ip]));
  if (!ipLimit.allowed) {
    return rateLimitedResult(ipLimit.retryAfterSeconds);
  }

  const rawBody = await readSafeJsonBody(request);
  const parsed = tenantLoginInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return invalidJsonResult();
  }

  const { orgSlug, email, password, rememberMe } = parsed.data;
  const accountLimit = await limiters.tenantLoginAccount.consume(
    hashRateLimitKey(["tenant-login-acct", orgSlug, email]),
  );
  if (!accountLimit.allowed) {
    return rateLimitedResult(accountLimit.retryAfterSeconds);
  }

  const candidate = await repo.lookupLoginUserByOrgAndEmail(deps.db, orgSlug, email);
  if (!candidate || !candidate.passwordHash) {
    await verifyPasswordDummy(password);
    return GENERIC_LOGIN_ERROR;
  }

  const validPassword = await verifyPassword(password, candidate.passwordHash);
  if (!validPassword) {
    return GENERIC_LOGIN_ERROR;
  }

  // Identical generic error prevents enumeration of disabled/suspended accounts.
  if (candidate.orgStatus !== "active" || candidate.userStatus !== "active") {
    return GENERIC_LOGIN_ERROR;
  }

  const now = deps.now?.() ?? new Date();
  const ttlSeconds = rememberMe ? SESSION_REMEMBER_TTL_SECONDS : SESSION_DEFAULT_TTL_SECONDS;
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1_000);
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const metadata = buildSafeRequestMetadata(request);
  const upgradedHash = needsPasswordRehash(candidate.passwordHash)
    ? await hashPassword(password)
    : null;

  const profile = await withTenantTx(
    deps.db,
    { organizationId: candidate.organizationId, userId: candidate.userId },
    async (tx) =>
      repo.createTenantLoginSession(tx, {
        organizationId: candidate.organizationId,
        userId: candidate.userId,
        role: candidate.role,
        tokenHash,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        expiresAt,
        now,
        upgradedPasswordHash: upgradedHash,
        rememberMe,
      }),
  );

  if (!profile) {
    throw new UnauthorizedError("Session utilisateur absente ou invalide.");
  }

  const cookieHeader = buildSessionCookieHeader(SESSION_COOKIE_NAME, rawToken, ttlSeconds, {
    secure: deps.secureCookies,
  });

  return {
    status: 200,
    headers: noStoreHeaders({ "Set-Cookie": cookieHeader }),
    body: serializeTenantProfile(profile),
  };
}

export async function logoutCompanyUser(
  request: Request,
  deps: AuthServiceDeps,
): Promise<AuthServiceResult<{ ok: true }>> {
  const repo = deps.repository ?? DEFAULT_AUTH_REPOSITORY;
  const extracted = extractSessionToken(request, SESSION_COOKIE_NAME);
  if (extracted) {
    assertCsrfOriginIfCookie(request, extracted.source, {
      trustedOrigins: deps.trustedOrigins,
    });

    const session = await repo.resolveAuthSessionByTokenHash(
      deps.db,
      hashOpaqueToken(extracted.token),
    );
    if (session) {
      const now = deps.now?.() ?? new Date();
      await withTenantTx(
        deps.db,
        { organizationId: session.organizationId, userId: session.userId },
        async (tx) =>
          repo.revokeTenantSessionById(tx, {
            organizationId: session.organizationId,
            userId: session.userId,
            agencyId: session.activeAgencyId,
            sessionId: session.sessionId,
            now,
            source: extracted.source,
          }),
      );
    }
  } else {
    assertCsrfOriginForPublicAuthPost(request, { trustedOrigins: deps.trustedOrigins });
  }

  return {
    status: 200,
    headers: noStoreHeaders({
      "Set-Cookie": buildClearSessionCookieHeader(SESSION_COOKIE_NAME, {
        secure: deps.secureCookies,
      }),
    }),
    body: { ok: true },
  };
}

export async function getCurrentCompanyUser(
  tx: BisikaPgTransaction,
  identity: TenantIdentity,
  repository: Pick<AuthRepositoryPort, "findSafeTenantProfile"> = DEFAULT_AUTH_REPOSITORY,
): Promise<SafeTenantSessionPayload> {
  const profile = await repository.findSafeTenantProfile(tx, {
    organizationId: identity.organizationId,
    userId: identity.userId,
    role: identity.role,
    assignedAgencyIds: identity.assignedAgencyIds,
    activeAgencyId: identity.activeAgencyId ?? null,
  });
  if (!profile) {
    throw new UnauthorizedError("Session utilisateur absente ou invalide.");
  }
  return serializeTenantProfile(profile);
}

/* -------------------------------------------------------------------------- */
/*  2. Password Recovery (single-use CSPRNG hashed tokens, provider-agnostic) */
/* -------------------------------------------------------------------------- */

export async function requestPasswordReset(
  request: Request,
  deps: AuthServiceDeps,
): Promise<AuthServiceResult<{ ok: true; message: string } | ApiErrorBody>> {
  assertCsrfOriginForPublicAuthPost(request, { trustedOrigins: deps.trustedOrigins });

  const repo = deps.repository ?? DEFAULT_AUTH_REPOSITORY;
  const limiters = deps.rateLimiters ?? getDefaultAuthRateLimiters();
  const ip = extractClientIp(request);
  const ipLimit = await limiters.passwordResetIp.consume(hashRateLimitKey(["reset-req-ip", ip]));
  if (!ipLimit.allowed) {
    return rateLimitedResult(ipLimit.retryAfterSeconds);
  }

  const rawBody = await readSafeJsonBody(request);
  const parsed = forgotPasswordInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return invalidJsonResult();
  }

  const { orgSlug, email } = parsed.data;
  const accountLimit = await limiters.passwordResetAccount.consume(
    hashRateLimitKey(["reset-req-acct", orgSlug, email]),
  );
  if (!accountLimit.allowed) {
    return rateLimitedResult(accountLimit.retryAfterSeconds);
  }

  const candidate = await repo.lookupLoginUserByOrgAndEmail(deps.db, orgSlug, email);
  if (candidate && candidate.orgStatus === "active" && candidate.userStatus === "active") {
    const now = deps.now?.() ?? new Date();
    const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_SECONDS * 1_000);
    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashOpaqueToken(rawToken);

    const deliveryTarget = await withTenantTx(
      deps.db,
      { organizationId: candidate.organizationId, userId: candidate.userId },
      async (tx) =>
        repo.issuePasswordResetToken(tx, {
          organizationId: candidate.organizationId,
          userId: candidate.userId,
          tokenHash,
          expiresAt,
          now,
        }),
    );

    if (deliveryTarget) {
      const baseUrl = resolveAppBaseUrl(request, deps.appUrl);
      const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
      const emailAdapter = deps.emailDelivery ?? getEmailDeliveryAdapter();
      await emailAdapter.sendPasswordResetEmail({
        to: deliveryTarget.to,
        organizationDisplayName: deliveryTarget.organizationDisplayName,
        resetUrl,
        expiresAt,
      });
    }
  }

  return {
    status: 200,
    headers: noStoreHeaders(),
    body: {
      ok: true,
      message: GENERIC_FORGOT_PASSWORD_MESSAGE,
    },
  };
}

export async function confirmPasswordReset(
  request: Request,
  deps: AuthServiceDeps,
): Promise<AuthServiceResult<{ ok: true; message: string } | ApiErrorBody>> {
  assertCsrfOriginForPublicAuthPost(request, { trustedOrigins: deps.trustedOrigins });

  const repo = deps.repository ?? DEFAULT_AUTH_REPOSITORY;
  const limiters = deps.rateLimiters ?? getDefaultAuthRateLimiters();
  const ip = extractClientIp(request);
  const ipLimit = await limiters.passwordResetConfirmIp.consume(
    hashRateLimitKey(["reset-confirm-ip", ip]),
  );
  if (!ipLimit.allowed) {
    return rateLimitedResult(ipLimit.retryAfterSeconds);
  }

  const rawBody = await readSafeJsonBody(request);
  const parsed = resetPasswordInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return invalidJsonResult();
  }

  const tokenHash = hashOpaqueToken(parsed.data.token);
  const resolved = await repo.resolvePasswordResetTokenByHash(deps.db, tokenHash);
  if (!resolved || resolved.orgStatus !== "active" || resolved.userStatus !== "active") {
    return GENERIC_RESET_TOKEN_ERROR;
  }

  const now = deps.now?.() ?? new Date();
  const newPasswordHash = await hashPassword(parsed.data.newPassword);

  const result = await withTenantTx(
    deps.db,
    { organizationId: resolved.organizationId, userId: resolved.userId },
    async (tx) =>
      repo.consumePasswordResetAndRevokeSessions(tx, {
        organizationId: resolved.organizationId,
        userId: resolved.userId,
        tokenId: resolved.tokenId,
        newPasswordHash,
        now,
      }),
  );

  if (!result.consumed) {
    return GENERIC_RESET_TOKEN_ERROR;
  }

  return {
    status: 200,
    headers: noStoreHeaders({
      "Set-Cookie": buildClearSessionCookieHeader(SESSION_COOKIE_NAME, {
        secure: deps.secureCookies,
      }),
    }),
    body: {
      ok: true,
      message: "Votre mot de passe a été mis à jour. Veuillez vous reconnecter.",
    },
  };
}

/* -------------------------------------------------------------------------- */
/*  3. Platform Administrator Authentication (strictly separate from tenants) */
/* -------------------------------------------------------------------------- */

export async function loginPlatformAdmin(
  request: Request,
  deps: AuthServiceDeps,
): Promise<AuthServiceResult<SafePlatformSessionPayload | ApiErrorBody>> {
  assertCsrfOriginForPublicAuthPost(request, { trustedOrigins: deps.trustedOrigins });

  const repo = deps.repository ?? DEFAULT_AUTH_REPOSITORY;
  const limiters = deps.rateLimiters ?? getDefaultAuthRateLimiters();
  const ip = extractClientIp(request);
  const ipLimit = await limiters.platformLoginIp.consume(
    hashRateLimitKey(["platform-login-ip", ip]),
  );
  if (!ipLimit.allowed) {
    return rateLimitedResult(ipLimit.retryAfterSeconds);
  }

  const rawBody = await readSafeJsonBody(request);
  const parsed = platformLoginInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return invalidJsonResult();
  }

  const { email, password } = parsed.data;
  const accountLimit = await limiters.platformLoginAccount.consume(
    hashRateLimitKey(["platform-login-acct", email]),
  );
  if (!accountLimit.allowed) {
    return rateLimitedResult(accountLimit.retryAfterSeconds);
  }

  const candidate = await repo.lookupPlatformAdminByEmail(deps.db, email);
  if (!candidate) {
    await verifyPasswordDummy(password);
    return GENERIC_LOGIN_ERROR;
  }

  const validPassword = await verifyPassword(password, candidate.passwordHash);
  if (!validPassword || candidate.status !== "active") {
    return GENERIC_LOGIN_ERROR;
  }

  const now = deps.now?.() ?? new Date();
  const expiresAt = new Date(now.getTime() + PLATFORM_SESSION_TTL_SECONDS * 1_000);
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const metadata = buildSafeRequestMetadata(request);
  const upgradedHash = needsPasswordRehash(candidate.passwordHash)
    ? await hashPassword(password)
    : null;

  const adminRow = await withPlatformAdminTx(
    deps.db,
    { platformAdminId: candidate.platformAdminId, role: candidate.role },
    async (tx) =>
      repo.createPlatformLoginSession(tx, {
        platformAdminId: candidate.platformAdminId,
        tokenHash,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        expiresAt,
        now,
        upgradedPasswordHash: upgradedHash,
      }),
  );

  if (!adminRow) {
    throw new ForbiddenError("Compte administrateur plateforme indisponible.");
  }

  const cookieHeader = buildSessionCookieHeader(
    PLATFORM_SESSION_COOKIE_NAME,
    rawToken,
    PLATFORM_SESSION_TTL_SECONDS,
    { secure: deps.secureCookies },
  );

  return {
    status: 200,
    headers: noStoreHeaders({ "Set-Cookie": cookieHeader }),
    body: serializePlatformAdmin(adminRow),
  };
}

export async function logoutPlatformAdmin(
  request: Request,
  deps: AuthServiceDeps,
): Promise<AuthServiceResult<{ ok: true }>> {
  const repo = deps.repository ?? DEFAULT_AUTH_REPOSITORY;
  const extracted = extractSessionToken(request, PLATFORM_SESSION_COOKIE_NAME);
  if (extracted) {
    assertCsrfOriginIfCookie(request, extracted.source, {
      trustedOrigins: deps.trustedOrigins,
    });

    const session = await repo.resolvePlatformSessionByTokenHash(
      deps.db,
      hashOpaqueToken(extracted.token),
    );
    if (session) {
      const now = deps.now?.() ?? new Date();
      await withPlatformAdminTx(
        deps.db,
        { platformAdminId: session.platformAdminId, role: session.role },
        async (tx) =>
          repo.revokePlatformSessionById(tx, {
            platformAdminId: session.platformAdminId,
            sessionId: session.sessionId,
            now,
            source: extracted.source,
          }),
      );
    }
  } else {
    assertCsrfOriginForPublicAuthPost(request, { trustedOrigins: deps.trustedOrigins });
  }

  return {
    status: 200,
    headers: noStoreHeaders({
      "Set-Cookie": buildClearSessionCookieHeader(PLATFORM_SESSION_COOKIE_NAME, {
        secure: deps.secureCookies,
      }),
    }),
    body: { ok: true },
  };
}

export async function getCurrentPlatformAdmin(
  tx: BisikaPgTransaction,
  identity: PlatformIdentity,
  repository: Pick<AuthRepositoryPort, "findSafePlatformAdminProfile"> = DEFAULT_AUTH_REPOSITORY,
): Promise<SafePlatformSessionPayload> {
  const adminRow = await repository.findSafePlatformAdminProfile(tx, identity.platformAdminId);
  if (!adminRow) {
    throw new UnauthorizedError("Session plateforme absente ou invalide.");
  }
  return serializePlatformAdmin(adminRow);
}
