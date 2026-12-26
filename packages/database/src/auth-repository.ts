import { and, asc, eq, gt, inArray, isNull } from "drizzle-orm";
import type { PlatformRole, TenantRole } from "./authorization";
import * as schema from "./schema/postgres/index";
import type { BisikaPgTransaction } from "./client";

export interface SafeAgencyRecord {
  id: string;
  code: string;
  name: string;
  city: string;
  isActive: boolean;
}

export interface SafeTenantProfileRecord {
  user: {
    id: string;
    email: string;
    fullName: string;
    phone: string | null;
    role: TenantRole;
    status: "invited" | "active" | "disabled";
    lastLoginAt: Date | null;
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
  agencies: SafeAgencyRecord[];
  assignedAgencyIds: string[];
  activeAgencyId: string | null;
}

export interface SafePlatformAdminRecord {
  id: string;
  email: string;
  fullName: string;
  role: PlatformRole;
  status: "active" | "disabled";
  lastLoginAt: Date | null;
}

export async function findSafeTenantProfile(
  tx: BisikaPgTransaction,
  input: {
    organizationId: string;
    userId: string;
    role: TenantRole;
    assignedAgencyIds: string[];
    activeAgencyId: string | null;
  },
): Promise<SafeTenantProfileRecord | null> {
  const [userRow] = await tx
    .select({
      id: schema.users.id,
      email: schema.users.email,
      fullName: schema.users.fullName,
      phone: schema.users.phone,
      role: schema.users.role,
      status: schema.users.status,
      lastLoginAt: schema.users.lastLoginAt,
    })
    .from(schema.users)
    .where(
      and(
        eq(schema.users.id, input.userId),
        eq(schema.users.organizationId, input.organizationId),
      ),
    )
    .limit(1);

  const [orgRow] = await tx
    .select({
      id: schema.organizations.id,
      slug: schema.organizations.slug,
      displayName: schema.organizations.displayName,
      legalName: schema.organizations.legalName,
      planCode: schema.organizations.planCode,
      timezone: schema.organizations.timezone,
      status: schema.organizations.status,
    })
    .from(schema.organizations)
    .where(eq(schema.organizations.id, input.organizationId))
    .limit(1);

  if (!userRow || !orgRow) {
    return null;
  }

  let agencyRows: SafeAgencyRecord[] = [];
  if (userRow.role === "owner") {
    agencyRows = await tx
      .select({
        id: schema.agencies.id,
        code: schema.agencies.code,
        name: schema.agencies.name,
        city: schema.agencies.city,
        isActive: schema.agencies.isActive,
      })
      .from(schema.agencies)
      .where(eq(schema.agencies.organizationId, input.organizationId))
      .orderBy(asc(schema.agencies.name), asc(schema.agencies.id));
  } else if (input.assignedAgencyIds.length > 0) {
    agencyRows = await tx
      .select({
        id: schema.agencies.id,
        code: schema.agencies.code,
        name: schema.agencies.name,
        city: schema.agencies.city,
        isActive: schema.agencies.isActive,
      })
      .from(schema.agencies)
      .where(
        and(
          eq(schema.agencies.organizationId, input.organizationId),
          inArray(schema.agencies.id, input.assignedAgencyIds),
        ),
      )
      .orderBy(asc(schema.agencies.name), asc(schema.agencies.id));
  }

  const safeActiveAgencyId =
    input.activeAgencyId &&
    (userRow.role === "owner" || input.assignedAgencyIds.includes(input.activeAgencyId)) &&
    agencyRows.some((agency) => agency.id === input.activeAgencyId)
      ? input.activeAgencyId
      : null;

  return {
    user: userRow,
    organization: orgRow,
    agencies: agencyRows,
    assignedAgencyIds:
      userRow.role === "owner"
        ? agencyRows.map((agency) => agency.id)
        : input.assignedAgencyIds.filter((id) =>
            agencyRows.some((agency) => agency.id === id),
          ),
    activeAgencyId: safeActiveAgencyId,
  };
}

export async function createTenantLoginSession(
  tx: BisikaPgTransaction,
  input: {
    organizationId: string;
    userId: string;
    role: TenantRole;
    tokenHash: string;
    ipAddress: string | null;
    userAgent: string | null;
    expiresAt: Date;
    now: Date;
    upgradedPasswordHash: string | null;
    rememberMe: boolean;
  },
): Promise<SafeTenantProfileRecord | null> {
  const assignedRows = await tx
    .select({ agencyId: schema.userAgencies.agencyId })
    .from(schema.userAgencies)
    .where(
      and(
        eq(schema.userAgencies.organizationId, input.organizationId),
        eq(schema.userAgencies.userId, input.userId),
      ),
    );
  const assignedAgencyIds = assignedRows.map((row) => row.agencyId);

  let activeAgencyId: string | null = null;
  if (input.role === "owner") {
    const [firstActive] = await tx
      .select({ id: schema.agencies.id })
      .from(schema.agencies)
      .where(
        and(
          eq(schema.agencies.organizationId, input.organizationId),
          eq(schema.agencies.isActive, true),
        ),
      )
      .orderBy(asc(schema.agencies.name), asc(schema.agencies.id))
      .limit(1);
    activeAgencyId = firstActive?.id ?? null;
  } else if (assignedAgencyIds.length > 0) {
    const [firstAssignedActive] = await tx
      .select({ id: schema.agencies.id })
      .from(schema.agencies)
      .where(
        and(
          eq(schema.agencies.organizationId, input.organizationId),
          eq(schema.agencies.isActive, true),
          inArray(schema.agencies.id, assignedAgencyIds),
        ),
      )
      .orderBy(asc(schema.agencies.name), asc(schema.agencies.id))
      .limit(1);
    activeAgencyId = firstAssignedActive?.id ?? null;
  }

  const [session] = await tx
    .insert(schema.authSessions)
    .values({
      organizationId: input.organizationId,
      userId: input.userId,
      activeAgencyId,
      tokenHash: input.tokenHash,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      expiresAt: input.expiresAt,
    })
    .returning({ id: schema.authSessions.id });

  await tx
    .update(schema.users)
    .set({
      lastLoginAt: input.now,
      updatedAt: input.now,
      ...(input.upgradedPasswordHash ? { passwordHash: input.upgradedPasswordHash } : {}),
    })
    .where(
      and(
        eq(schema.users.id, input.userId),
        eq(schema.users.organizationId, input.organizationId),
      ),
    );

  await tx.insert(schema.auditLogs).values({
    organizationId: input.organizationId,
    agencyId: activeAgencyId,
    actorUserId: input.userId,
    action: "login",
    entityType: "auth_session",
    entityId: session?.id ?? null,
    metadata: {
      rememberMe: input.rememberMe,
      rehashedPassword: Boolean(input.upgradedPasswordHash),
    },
  });

  return findSafeTenantProfile(tx, {
    organizationId: input.organizationId,
    userId: input.userId,
    role: input.role,
    assignedAgencyIds,
    activeAgencyId,
  });
}

export async function revokeTenantSessionById(
  tx: BisikaPgTransaction,
  input: {
    organizationId: string;
    userId: string;
    agencyId: string | null;
    sessionId: string;
    now: Date;
    source: "bearer" | "cookie";
  },
): Promise<boolean> {
  const updated = await tx
    .update(schema.authSessions)
    .set({ revokedAt: input.now })
    .where(
      and(
        eq(schema.authSessions.id, input.sessionId),
        eq(schema.authSessions.organizationId, input.organizationId),
        isNull(schema.authSessions.revokedAt),
      ),
    )
    .returning({ id: schema.authSessions.id });

  if (updated.length > 0) {
    await tx.insert(schema.auditLogs).values({
      organizationId: input.organizationId,
      agencyId: input.agencyId,
      actorUserId: input.userId,
      action: "logout",
      entityType: "auth_session",
      entityId: input.sessionId,
      metadata: { source: input.source },
    });
    return true;
  }
  return false;
}

export async function issuePasswordResetToken(
  tx: BisikaPgTransaction,
  input: {
    organizationId: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  },
): Promise<{ to: string; organizationDisplayName: string } | null> {
  // Invalidate prior unused reset tokens for this user so only the latest link works.
  await tx
    .update(schema.passwordResetTokens)
    .set({ usedAt: input.now })
    .where(
      and(
        eq(schema.passwordResetTokens.organizationId, input.organizationId),
        eq(schema.passwordResetTokens.userId, input.userId),
        isNull(schema.passwordResetTokens.usedAt),
      ),
    );

  const [tokenRow] = await tx
    .insert(schema.passwordResetTokens)
    .values({
      organizationId: input.organizationId,
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
    })
    .returning({ id: schema.passwordResetTokens.id });

  const [userRow] = await tx
    .select({ email: schema.users.email })
    .from(schema.users)
    .where(
      and(
        eq(schema.users.id, input.userId),
        eq(schema.users.organizationId, input.organizationId),
      ),
    )
    .limit(1);

  const [orgRow] = await tx
    .select({ displayName: schema.organizations.displayName })
    .from(schema.organizations)
    .where(eq(schema.organizations.id, input.organizationId))
    .limit(1);

  await tx.insert(schema.auditLogs).values({
    organizationId: input.organizationId,
    actorUserId: input.userId,
    action: "update",
    entityType: "password_reset_request",
    entityId: tokenRow?.id ?? null,
    metadata: { reason: "password_reset_requested" },
  });

  if (!userRow || !orgRow) return null;
  return {
    to: userRow.email,
    organizationDisplayName: orgRow.displayName,
  };
}

export async function consumePasswordResetAndRevokeSessions(
  tx: BisikaPgTransaction,
  input: {
    organizationId: string;
    userId: string;
    tokenId: string;
    newPasswordHash: string;
    now: Date;
  },
): Promise<{ consumed: boolean; revokedSessionsCount: number }> {
  const claimed = await tx
    .update(schema.passwordResetTokens)
    .set({ usedAt: input.now })
    .where(
      and(
        eq(schema.passwordResetTokens.id, input.tokenId),
        eq(schema.passwordResetTokens.organizationId, input.organizationId),
        isNull(schema.passwordResetTokens.usedAt),
        gt(schema.passwordResetTokens.expiresAt, input.now),
      ),
    )
    .returning({ id: schema.passwordResetTokens.id });

  if (claimed.length === 0) {
    return { consumed: false, revokedSessionsCount: 0 };
  }

  // Invalidate any remaining unused reset tokens for this user.
  await tx
    .update(schema.passwordResetTokens)
    .set({ usedAt: input.now })
    .where(
      and(
        eq(schema.passwordResetTokens.organizationId, input.organizationId),
        eq(schema.passwordResetTokens.userId, input.userId),
        isNull(schema.passwordResetTokens.usedAt),
      ),
    );

  await tx
    .update(schema.users)
    .set({
      passwordHash: input.newPasswordHash,
      updatedAt: input.now,
    })
    .where(
      and(
        eq(schema.users.id, input.userId),
        eq(schema.users.organizationId, input.organizationId),
      ),
    );

  const revokedSessions = await tx
    .update(schema.authSessions)
    .set({ revokedAt: input.now })
    .where(
      and(
        eq(schema.authSessions.organizationId, input.organizationId),
        eq(schema.authSessions.userId, input.userId),
        isNull(schema.authSessions.revokedAt),
      ),
    )
    .returning({ id: schema.authSessions.id });

  await tx.insert(schema.auditLogs).values({
    organizationId: input.organizationId,
    actorUserId: input.userId,
    action: "update",
    entityType: "user_password",
    entityId: input.userId,
    metadata: {
      reason: "password_reset",
      revokedSessionsCount: revokedSessions.length,
    },
  });

  return { consumed: true, revokedSessionsCount: revokedSessions.length };
}

export async function createPlatformLoginSession(
  tx: BisikaPgTransaction,
  input: {
    platformAdminId: string;
    tokenHash: string;
    ipAddress: string | null;
    userAgent: string | null;
    expiresAt: Date;
    now: Date;
    upgradedPasswordHash: string | null;
  },
): Promise<SafePlatformAdminRecord | null> {
  const [session] = await tx
    .insert(schema.platformSessions)
    .values({
      platformAdminId: input.platformAdminId,
      tokenHash: input.tokenHash,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      expiresAt: input.expiresAt,
    })
    .returning({ id: schema.platformSessions.id });

  const [adminRow] = await tx
    .update(schema.platformAdmins)
    .set({
      lastLoginAt: input.now,
      updatedAt: input.now,
      ...(input.upgradedPasswordHash ? { passwordHash: input.upgradedPasswordHash } : {}),
    })
    .where(eq(schema.platformAdmins.id, input.platformAdminId))
    .returning({
      id: schema.platformAdmins.id,
      email: schema.platformAdmins.email,
      fullName: schema.platformAdmins.fullName,
      role: schema.platformAdmins.role,
      status: schema.platformAdmins.status,
      lastLoginAt: schema.platformAdmins.lastLoginAt,
    });

  if (!adminRow) {
    return null;
  }

  await tx.insert(schema.platformAuditLogs).values({
    platformAdminId: input.platformAdminId,
    action: "login",
    entityType: "platform_session",
    entityId: session?.id ?? null,
    metadata: { rehashedPassword: Boolean(input.upgradedPasswordHash) },
  });

  return adminRow;
}

export async function revokePlatformSessionById(
  tx: BisikaPgTransaction,
  input: {
    platformAdminId: string;
    sessionId: string;
    now: Date;
    source: "bearer" | "cookie";
  },
): Promise<boolean> {
  const updated = await tx
    .update(schema.platformSessions)
    .set({ revokedAt: input.now })
    .where(
      and(
        eq(schema.platformSessions.id, input.sessionId),
        eq(schema.platformSessions.platformAdminId, input.platformAdminId),
        isNull(schema.platformSessions.revokedAt),
      ),
    )
    .returning({ id: schema.platformSessions.id });

  if (updated.length > 0) {
    await tx.insert(schema.platformAuditLogs).values({
      platformAdminId: input.platformAdminId,
      action: "logout",
      entityType: "platform_session",
      entityId: input.sessionId,
      metadata: { source: input.source },
    });
    return true;
  }
  return false;
}

export async function findSafePlatformAdminProfile(
  tx: BisikaPgTransaction,
  platformAdminId: string,
): Promise<SafePlatformAdminRecord | null> {
  const [adminRow] = await tx
    .select({
      id: schema.platformAdmins.id,
      email: schema.platformAdmins.email,
      fullName: schema.platformAdmins.fullName,
      role: schema.platformAdmins.role,
      status: schema.platformAdmins.status,
      lastLoginAt: schema.platformAdmins.lastLoginAt,
    })
    .from(schema.platformAdmins)
    .where(eq(schema.platformAdmins.id, platformAdminId))
    .limit(1);

  return adminRow ?? null;
}
