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

const sha256HexSchema = z.string().regex(/^[0-9a-f]{64}$/);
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
  if (!sessionId.success || !organizationId.success || !userId.success || !tenantRoleValues.has(role)) {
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
    userStatus: row.userStatus as ResolvedAuthSessionRow["userStatus"],
    orgStatus: row.orgStatus as ResolvedAuthSessionRow["orgStatus"],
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
  if (!sessionId.success || !platformAdminId.success || !platformRoleValues.has(role)) {
    return null;
  }

  return {
    sessionId: sessionId.data,
    platformAdminId: platformAdminId.data,
    role,
    status: row.status as ResolvedPlatformSessionRow["status"],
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

  return {
    userId: String(row.userId),
    organizationId: String(row.organizationId),
    orgStatus: row.orgStatus as LoginUserLookupRow["orgStatus"],
    userStatus: row.userStatus as LoginUserLookupRow["userStatus"],
    role: row.role as TenantRole,
    passwordHash: row.passwordHash ? String(row.passwordHash) : null,
  };
}
