import { sql } from "drizzle-orm";
import { z } from "zod";
import {
  MissingPlatformContextError,
  MissingTenantContextError,
  UnsafeDatabaseRoleError,
} from "./errors";
import { platformRoleSchema, type PlatformRole, type TenantRole } from "./authorization";

const uuidSchema = z.string().uuid();

export const tenantDbContextSchema = z.object({
  organizationId: uuidSchema,
  userId: uuidSchema.optional(),
});
export type TenantDbContext = z.infer<typeof tenantDbContextSchema>;

export const platformDbContextSchema = z.object({
  platformAdminId: uuidSchema,
  role: platformRoleSchema,
});
export type PlatformDbContext = z.infer<typeof platformDbContextSchema>;

/**
 * Minimal structural interface satisfied by both Drizzle node-postgres (Neon pool)
 * and Drizzle PGlite (automated PostgreSQL RLS tests).
 */
export interface TransactionalDb<TTx = unknown> {
  transaction<T>(callback: (tx: TTx) => Promise<T>): Promise<T>;
}

export interface ExecutableTx {
  execute(query: ReturnType<typeof sql>): Promise<unknown>;
}

/**
 * Neon connection pooling note:
 * `set_config(key, value, true)` is strictly equivalent to `SET LOCAL`.
 * PostgreSQL scopes the setting to the CURRENT TRANSACTION only and clears it
 * automatically on COMMIT or ROLLBACK, before the physical connection returns
 * to Neon's PgBouncer pool.
 *
 * Never use session-level `SET` (is_local = false) or HTTP-only stateless
 * requests for multi-statement tenant-scoped operations.
 */
export async function withTenantTx<TTx extends ExecutableTx, TResult>(
  db: TransactionalDb<TTx>,
  context: TenantDbContext | null | undefined,
  callback: (tx: TTx) => Promise<TResult>,
): Promise<TResult> {
  const parsed = tenantDbContextSchema.safeParse(context);
  if (!parsed.success) {
    throw new MissingTenantContextError();
  }

  const orgId = parsed.data.organizationId;
  const userId = parsed.data.userId ?? "";

  return db.transaction(async (tx) => {
    await tx.execute(sql`
      SELECT
        set_config('app.current_organization_id', ${orgId}, true),
        set_config('app.current_user_id', ${userId}, true),
        set_config('app.platform_admin_mode', 'false', true),
        set_config('app.current_platform_admin_id', '', true)
    `);

    return callback(tx);
  });
}

/**
 * Runs a transaction in platform-administration mode ONLY.
 * Explicitly clears tenant GUCs so platform sessions cannot accidentally act
 * as a transport-company user, and RLS denies access to tenant operational/financial tables.
 */
export async function withPlatformAdminTx<TTx extends ExecutableTx, TResult>(
  db: TransactionalDb<TTx>,
  context: PlatformDbContext | null | undefined,
  callback: (tx: TTx) => Promise<TResult>,
): Promise<TResult> {
  const parsed = platformDbContextSchema.safeParse(context);
  if (!parsed.success) {
    throw new MissingPlatformContextError();
  }

  const adminId = parsed.data.platformAdminId;

  return db.transaction(async (tx) => {
    await tx.execute(sql`
      SELECT
        set_config('app.current_organization_id', '', true),
        set_config('app.current_user_id', '', true),
        set_config('app.platform_admin_mode', 'true', true),
        set_config('app.current_platform_admin_id', ${adminId}, true)
    `);

    return callback(tx);
  });
}

export interface RuntimeRoleStatus {
  currentUser: string;
  sessionUser: string;
  isSuperuser: boolean;
  hasBypassRls: boolean;
}

/**
 * Confirms the active runtime database role cannot silently bypass PostgreSQL RLS.
 */
export async function verifyRuntimeRoleSafety(db: ExecutableTx): Promise<RuntimeRoleStatus> {
  const result = (await db.execute(sql`
    SELECT
      current_user AS "currentUser",
      session_user AS "sessionUser",
      r.rolsuper AS "isSuperuser",
      r.rolbypassrls AS "hasBypassRls"
    FROM pg_roles r
    WHERE r.rolname = current_user
  `)) as { rows?: Array<Record<string, unknown>> };

  const row = result?.rows?.[0];
  if (!row) {
    throw new UnsafeDatabaseRoleError("Impossible de verifier le role PostgreSQL runtime.");
  }

  const status: RuntimeRoleStatus = {
    currentUser: String(row.currentUser ?? ""),
    sessionUser: String(row.sessionUser ?? ""),
    isSuperuser: Boolean(row.isSuperuser),
    hasBypassRls: Boolean(row.hasBypassRls),
  };

  if (status.isSuperuser || status.hasBypassRls) {
    throw new UnsafeDatabaseRoleError(
      `Role PostgreSQL runtime non securise (${status.currentUser}): superuser=${status.isSuperuser}, bypassrls=${status.hasBypassRls}.`,
    );
  }

  return status;
}

export interface ResolvedAuthSessionRow {
  sessionId: string;
  organizationId: string;
  userId: string;
  activeAgencyId: string | null;
  role: TenantRole;
  userStatus: "invited" | "active" | "disabled";
  orgStatus: "active" | "suspended";
  assignedAgencyIds: string[];
}

export interface ResolvedPlatformSessionRow {
  sessionId: string;
  platformAdminId: string;
  role: PlatformRole;
  status: "active" | "disabled";
}

export interface LoginUserLookupRow {
  userId: string;
  organizationId: string;
  orgStatus: "active" | "suspended";
  userStatus: "invited" | "active" | "disabled";
  role: TenantRole;
  passwordHash: string | null;
}

export interface PlatformAdminLoginLookupRow {
  platformAdminId: string;
  role: PlatformRole;
  status: "active" | "disabled";
  passwordHash: string;
}

export interface ResolvedPasswordResetTokenRow {
  tokenId: string;
  organizationId: string;
  userId: string;
  orgStatus: "active" | "suspended";
  userStatus: "invited" | "active" | "disabled";
}

const sha256HexSchema = z.string().regex(/^[0-9a-f]{64}$/);
const orgStatusValues = new Set<"active" | "suspended">(["active", "suspended"]);
const userStatusValues = new Set<"invited" | "active" | "disabled">([
  "invited",
  "active",
  "disabled",
]);
const platformAdminStatusValues = new Set<"active" | "disabled">(["active", "disabled"]);
const tenantRoleValues = new Set<TenantRole>([
  "owner",
  "agency_manager",
  "ticket_agent",
  "parcel_agent",
  "cashier",
  "viewer",
]);
const platformRoleValues = new Set<PlatformRole>(["super_admin", "support", "billing_admin"]);

export async function resolveAuthSessionByTokenHash(
  db: ExecutableTx,
  tokenHash: string,
): Promise<ResolvedAuthSessionRow | null> {
  if (!sha256HexSchema.safeParse(tokenHash).success) return null;
  const result = (await db.execute(sql`
    SELECT
      session_id AS "sessionId",
      organization_id AS "organizationId",
      user_id AS "userId",
      active_agency_id AS "activeAgencyId",
      role,
      user_status AS "userStatus",
      org_status AS "orgStatus",
      assigned_agency_ids AS "assignedAgencyIds"
    FROM public.bisika_resolve_auth_session(${tokenHash})
  `)) as { rows?: Array<Record<string, unknown>> };

  const row = result?.rows?.[0];
  if (!row) return null;

  const sessionId = uuidSchema.safeParse(row.sessionId);
  const organizationId = uuidSchema.safeParse(row.organizationId);
  const userId = uuidSchema.safeParse(row.userId);
  const role = String(row.role) as TenantRole;
  const userStatus = String(row.userStatus) as ResolvedAuthSessionRow["userStatus"];
  const orgStatus = String(row.orgStatus) as ResolvedAuthSessionRow["orgStatus"];
  if (
    !sessionId.success ||
    !organizationId.success ||
    !userId.success ||
    !tenantRoleValues.has(role) ||
    !userStatusValues.has(userStatus) ||
    !orgStatusValues.has(orgStatus)
  ) {
    return null;
  }

  const activeAgencyParsed = row.activeAgencyId
    ? uuidSchema.safeParse(row.activeAgencyId)
    : null;
  const assignedAgencyIds = Array.isArray(row.assignedAgencyIds)
    ? row.assignedAgencyIds
        .map(String)
        .filter((id) => uuidSchema.safeParse(id).success)
    : [];

  return {
    sessionId: sessionId.data,
    organizationId: organizationId.data,
    userId: userId.data,
    activeAgencyId: activeAgencyParsed?.success ? activeAgencyParsed.data : null,
    role,
    userStatus,
    orgStatus,
    assignedAgencyIds,
  };
}

export async function resolvePlatformSessionByTokenHash(
  db: ExecutableTx,
  tokenHash: string,
): Promise<ResolvedPlatformSessionRow | null> {
  if (!sha256HexSchema.safeParse(tokenHash).success) return null;
  const result = (await db.execute(sql`
    SELECT
      session_id AS "sessionId",
      platform_admin_id AS "platformAdminId",
      role,
      status
    FROM public.bisika_resolve_platform_session(${tokenHash})
  `)) as { rows?: Array<Record<string, unknown>> };

  const row = result?.rows?.[0];
  if (!row) return null;

  const sessionId = uuidSchema.safeParse(row.sessionId);
  const platformAdminId = uuidSchema.safeParse(row.platformAdminId);
  const role = String(row.role) as PlatformRole;
  const status = String(row.status) as ResolvedPlatformSessionRow["status"];
  if (
    !sessionId.success ||
    !platformAdminId.success ||
    !platformRoleValues.has(role) ||
    !platformAdminStatusValues.has(status)
  ) {
    return null;
  }

  return {
    sessionId: sessionId.data,
    platformAdminId: platformAdminId.data,
    role,
    status,
  };
}

export async function lookupLoginUserByOrgAndEmail(
  db: ExecutableTx,
  orgSlug: string,
  email: string,
): Promise<LoginUserLookupRow | null> {
  if (!orgSlug.trim() || !email.trim()) return null;
  const result = (await db.execute(sql`
    SELECT
      user_id AS "userId",
      organization_id AS "organizationId",
      org_status AS "orgStatus",
      user_status AS "userStatus",
      role,
      password_hash AS "passwordHash"
    FROM public.bisika_lookup_login_user(${orgSlug}, ${email})
  `)) as { rows?: Array<Record<string, unknown>> };

  const row = result?.rows?.[0];
  if (!row) return null;

  const userId = uuidSchema.safeParse(row.userId);
  const organizationId = uuidSchema.safeParse(row.organizationId);
  const orgStatus = String(row.orgStatus) as LoginUserLookupRow["orgStatus"];
  const userStatus = String(row.userStatus) as LoginUserLookupRow["userStatus"];
  const role = String(row.role) as TenantRole;
  if (
    !userId.success ||
    !organizationId.success ||
    !orgStatusValues.has(orgStatus) ||
    !userStatusValues.has(userStatus) ||
    !tenantRoleValues.has(role)
  ) {
    return null;
  }

  return {
    userId: userId.data,
    organizationId: organizationId.data,
    orgStatus,
    userStatus,
    role,
    passwordHash: row.passwordHash ? String(row.passwordHash) : null,
  };
}

export async function lookupPlatformAdminByEmail(
  db: ExecutableTx,
  email: string,
): Promise<PlatformAdminLoginLookupRow | null> {
  if (!email.trim()) return null;
  const result = (await db.execute(sql`
    SELECT
      platform_admin_id AS "platformAdminId",
      role,
      status,
      password_hash AS "passwordHash"
    FROM public.bisika_lookup_platform_admin_login(${email})
  `)) as { rows?: Array<Record<string, unknown>> };

  const row = result?.rows?.[0];
  if (!row) return null;

  const platformAdminId = uuidSchema.safeParse(row.platformAdminId);
  const role = String(row.role) as PlatformRole;
  const status = String(row.status) as PlatformAdminLoginLookupRow["status"];
  if (
    !platformAdminId.success ||
    !platformRoleValues.has(role) ||
    !platformAdminStatusValues.has(status) ||
    typeof row.passwordHash !== "string" ||
    row.passwordHash.length === 0
  ) {
    return null;
  }

  return {
    platformAdminId: platformAdminId.data,
    role,
    status,
    passwordHash: row.passwordHash,
  };
}

export async function resolvePasswordResetTokenByHash(
  db: ExecutableTx,
  tokenHash: string,
): Promise<ResolvedPasswordResetTokenRow | null> {
  if (!sha256HexSchema.safeParse(tokenHash).success) return null;
  const result = (await db.execute(sql`
    SELECT
      token_id AS "tokenId",
      organization_id AS "organizationId",
      user_id AS "userId",
      org_status AS "orgStatus",
      user_status AS "userStatus"
    FROM public.bisika_resolve_password_reset_token(${tokenHash})
  `)) as { rows?: Array<Record<string, unknown>> };

  const row = result?.rows?.[0];
  if (!row) return null;

  const tokenId = uuidSchema.safeParse(row.tokenId);
  const organizationId = uuidSchema.safeParse(row.organizationId);
  const userId = uuidSchema.safeParse(row.userId);
  const orgStatus = String(row.orgStatus) as ResolvedPasswordResetTokenRow["orgStatus"];
  const userStatus = String(row.userStatus) as ResolvedPasswordResetTokenRow["userStatus"];
  if (
    !tokenId.success ||
    !organizationId.success ||
    !userId.success ||
    !orgStatusValues.has(orgStatus) ||
    !userStatusValues.has(userStatus)
  ) {
    return null;
  }

  return {
    tokenId: tokenId.data,
    organizationId: organizationId.data,
    userId: userId.data,
    orgStatus,
    userStatus,
  };
}
