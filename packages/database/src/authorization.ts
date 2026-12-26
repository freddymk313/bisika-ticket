import { z } from "zod";
import {
  ForbiddenError,
  MissingPlatformContextError,
  MissingTenantContextError,
  OrganizationBoundaryError,
} from "./errors";

/**
 * Strictly separated role namespaces:
 * - TenantRole belongs ONLY to transport-company users (`users` table).
 * - PlatformRole belongs ONLY to Bisika platform staff (`platform_admins` table).
 */
export const tenantRoleSchema = z.enum([
  "owner",
  "agency_manager",
  "ticket_agent",
  "parcel_agent",
  "cashier",
  "viewer",
]);
export type TenantRole = z.infer<typeof tenantRoleSchema>;

export const platformRoleSchema = z.enum(["super_admin", "support", "billing_admin"]);
export type PlatformRole = z.infer<typeof platformRoleSchema>;

export type TenantPermission =
  | "organization:read"
  | "organization:update"
  | "agencies:read"
  | "agencies:manage"
  | "users:read"
  | "users:manage"
  | "devices:read"
  | "devices:manage"
  | "catalog:read"
  | "catalog:manage"
  | "departures:read"
  | "departures:manage"
  | "departures:confirm"
  | "sales:read"
  | "sales:create"
  | "sales:cancel"
  | "sales:refund"
  | "sales:review"
  | "tickets:reprint"
  | "parcels:read"
  | "parcels:create"
  | "parcels:update_status"
  | "parcels:cancel"
  | "cash:read"
  | "cash:manage_own"
  | "cash:review"
  | "reports:read"
  | "audit:read";

export type PlatformPermission =
  | "platform:organizations:read"
  | "platform:organizations:create"
  | "platform:organizations:update_status"
  | "platform:organizations:update_plan"
  | "platform:admins:manage"
  | "platform:audit:read";

const ALL_TENANT_PERMISSIONS: readonly TenantPermission[] = [
  "organization:read",
  "organization:update",
  "agencies:read",
  "agencies:manage",
  "users:read",
  "users:manage",
  "devices:read",
  "devices:manage",
  "catalog:read",
  "catalog:manage",
  "departures:read",
  "departures:manage",
  "departures:confirm",
  "sales:read",
  "sales:create",
  "sales:cancel",
  "sales:refund",
  "sales:review",
  "tickets:reprint",
  "parcels:read",
  "parcels:create",
  "parcels:update_status",
  "parcels:cancel",
  "cash:read",
  "cash:manage_own",
  "cash:review",
  "reports:read",
  "audit:read",
];

export const TENANT_ROLE_PERMISSIONS: Readonly<Record<TenantRole, ReadonlySet<TenantPermission>>> = {
  owner: new Set<TenantPermission>(ALL_TENANT_PERMISSIONS),
  agency_manager: new Set<TenantPermission>([
    "organization:read",
    "agencies:read",
    "users:read",
    "devices:read",
    "catalog:read",
    "departures:read",
    "departures:manage",
    "departures:confirm",
    "sales:read",
    "sales:cancel",
    "sales:refund",
    "sales:review",
    "tickets:reprint",
    "parcels:read",
    "parcels:update_status",
    "parcels:cancel",
    "cash:read",
    "cash:review",
    "reports:read",
    "audit:read",
  ]),
  ticket_agent: new Set<TenantPermission>([
    "organization:read",
    "agencies:read",
    "catalog:read",
    "departures:read",
    "sales:read",
    "sales:create",
    "tickets:reprint",
  ]),
  parcel_agent: new Set<TenantPermission>([
    "organization:read",
    "agencies:read",
    "catalog:read",
    "departures:read",
    "parcels:read",
    "parcels:create",
    "parcels:update_status",
  ]),
  cashier: new Set<TenantPermission>([
    "organization:read",
    "agencies:read",
    "sales:read",
    "parcels:read",
    "cash:read",
    "cash:manage_own",
    "reports:read",
  ]),
  viewer: new Set<TenantPermission>([
    "organization:read",
    "agencies:read",
    "catalog:read",
    "departures:read",
    "sales:read",
    "parcels:read",
    "cash:read",
    "reports:read",
  ]),
};

export const PLATFORM_ROLE_PERMISSIONS: Readonly<
  Record<PlatformRole, ReadonlySet<PlatformPermission>>
> = {
  super_admin: new Set<PlatformPermission>([
    "platform:organizations:read",
    "platform:organizations:create",
    "platform:organizations:update_status",
    "platform:organizations:update_plan",
    "platform:admins:manage",
    "platform:audit:read",
  ]),
  billing_admin: new Set<PlatformPermission>([
    "platform:organizations:read",
    "platform:organizations:update_plan",
    "platform:audit:read",
  ]),
  support: new Set<PlatformPermission>(["platform:organizations:read", "platform:audit:read"]),
};

const uuidSchema = z.string().uuid();

export const tenantIdentitySchema = z.object({
  kind: z.literal("tenant"),
  organizationId: uuidSchema,
  userId: uuidSchema,
  role: tenantRoleSchema,
  assignedAgencyIds: z.array(uuidSchema),
  activeAgencyId: uuidSchema.nullable().optional(),
  sessionId: uuidSchema.optional(),
});
export type TenantIdentity = z.infer<typeof tenantIdentitySchema>;

export const platformIdentitySchema = z.object({
  kind: z.literal("platform"),
  platformAdminId: uuidSchema,
  role: platformRoleSchema,
  sessionId: uuidSchema.optional(),
});
export type PlatformIdentity = z.infer<typeof platformIdentitySchema>;

export type AuthenticatedIdentity = TenantIdentity | PlatformIdentity;

export function hasTenantPermission(identity: TenantIdentity, permission: TenantPermission): boolean {
  if (identity.kind !== "tenant") return false;
  return TENANT_ROLE_PERMISSIONS[identity.role]?.has(permission) ?? false;
}

export function assertTenantIdentity(identity: unknown): asserts identity is TenantIdentity {
  const parsed = tenantIdentitySchema.safeParse(identity);
  if (!parsed.success) {
    throw new MissingTenantContextError();
  }
}

export function assertPlatformIdentity(identity: unknown): asserts identity is PlatformIdentity {
  const parsed = platformIdentitySchema.safeParse(identity);
  if (!parsed.success) {
    throw new MissingPlatformContextError();
  }
}

export function assertPermission(
  identity: AuthenticatedIdentity | null | undefined,
  permission: TenantPermission,
): asserts identity is TenantIdentity {
  if (!identity || identity.kind !== "tenant") {
    throw new ForbiddenError("Acces reserve aux utilisateurs d'une compagnie de transport.");
  }
  assertTenantIdentity(identity);
  if (!hasTenantPermission(identity, permission)) {
    throw new ForbiddenError(`Permission manquante : ${permission}`);
  }
}

export function assertPlatformPermission(
  identity: AuthenticatedIdentity | null | undefined,
  permission: PlatformPermission,
): asserts identity is PlatformIdentity {
  if (!identity || identity.kind !== "platform") {
    throw new ForbiddenError("Acces reserve a l'administration plateforme Bisika Ticket.");
  }
  assertPlatformIdentity(identity);
  const allowed = PLATFORM_ROLE_PERMISSIONS[identity.role]?.has(permission) ?? false;
  if (!allowed) {
    throw new ForbiddenError(`Permission plateforme manquante : ${permission}`);
  }
}

export function assertOrganizationBoundary(
  identity: TenantIdentity,
  targetOrganizationId: string,
): void {
  assertTenantIdentity(identity);
  if (!uuidSchema.safeParse(targetOrganizationId).success) {
    throw new OrganizationBoundaryError("Identifiant d'organisation cible invalide.");
  }
  if (identity.organizationId !== targetOrganizationId) {
    throw new OrganizationBoundaryError();
  }
}

export function hasAgencyAccess(identity: TenantIdentity, agencyId: string): boolean {
  if (!uuidSchema.safeParse(agencyId).success) return false;
  // Company owners have organization-wide access to all agencies in their own org.
  if (identity.role === "owner") return true;
  // Every non-owner role requires an explicit agency assignment. Empty list fails closed.
  return identity.assignedAgencyIds.includes(agencyId);
}

export function assertAgencyAccess(identity: TenantIdentity, agencyId: string): void {
  assertTenantIdentity(identity);
  if (!uuidSchema.safeParse(agencyId).success) {
    throw new ForbiddenError("Identifiant d'agence invalide.");
  }
  if (!hasAgencyAccess(identity, agencyId)) {
    throw new ForbiddenError("Acces refuse pour cette agence.");
  }
}

/**
 * Resolves the effective agency filter for queries and mutations.
 * - Never widens permissions.
 * - If requestedAgencyId is provided, validates it against the user's scope.
 * - For non-owners without a requestedAgencyId, returns their exact assignedAgencyIds
 *   (and throws ForbiddenError if they have zero assigned agencies — fail-closed).
 */
export function resolveEffectiveAgencyScope(
  identity: TenantIdentity,
  requestedAgencyId?: string | null,
): { mode: "all_org_agencies" } | { mode: "restricted"; agencyIds: string[] } {
  assertTenantIdentity(identity);

  if (requestedAgencyId) {
    assertAgencyAccess(identity, requestedAgencyId);
    return { mode: "restricted", agencyIds: [requestedAgencyId] };
  }

  if (identity.role === "owner") {
    return { mode: "all_org_agencies" };
  }

  if (identity.assignedAgencyIds.length === 0) {
    throw new ForbiddenError("Aucune agence n'est assignee a ce compte.");
  }

  return { mode: "restricted", agencyIds: [...new Set(identity.assignedAgencyIds)] };
}
