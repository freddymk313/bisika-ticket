import { describe, expect, it } from "vitest";
import {
  assertAgencyAccess,
  assertOrganizationBoundary,
  assertPermission,
  assertPlatformPermission,
  hasAgencyAccess,
  resolveEffectiveAgencyScope,
  type PlatformIdentity,
  type TenantIdentity,
} from "../authorization";
import {
  ForbiddenError,
  MissingPlatformContextError,
  MissingTenantContextError,
  OrganizationBoundaryError,
} from "../errors";

const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";
const AGENCY_A1 = "aaaa1111-1111-4111-8111-111111111111";
const AGENCY_A2 = "aaaa2222-2222-4222-8222-222222222222";
const USER_1 = "33333333-3333-4333-8333-333333333333";
const ADMIN_1 = "44444444-4444-4444-8444-444444444444";

const ownerA: TenantIdentity = {
  kind: "tenant",
  organizationId: ORG_A,
  userId: USER_1,
  role: "owner",
  assignedAgencyIds: [],
};

const managerA1: TenantIdentity = {
  kind: "tenant",
  organizationId: ORG_A,
  userId: USER_1,
  role: "agency_manager",
  assignedAgencyIds: [AGENCY_A1],
};

const ticketAgentA1: TenantIdentity = {
  kind: "tenant",
  organizationId: ORG_A,
  userId: USER_1,
  role: "ticket_agent",
  assignedAgencyIds: [AGENCY_A1],
};

const unassignedAgentA: TenantIdentity = {
  kind: "tenant",
  organizationId: ORG_A,
  userId: USER_1,
  role: "ticket_agent",
  assignedAgencyIds: [],
};

const cashierA1: TenantIdentity = {
  kind: "tenant",
  organizationId: ORG_A,
  userId: USER_1,
  role: "cashier",
  assignedAgencyIds: [AGENCY_A1],
};

const platformSuperAdmin: PlatformIdentity = {
  kind: "platform",
  platformAdminId: ADMIN_1,
  role: "super_admin",
};

const platformSupport: PlatformIdentity = {
  kind: "platform",
  platformAdminId: ADMIN_1,
  role: "support",
};

describe("Agency-level authorization", () => {
  it("restricts non-owners strictly to assigned agencies", () => {
    expect(hasAgencyAccess(managerA1, AGENCY_A1)).toBe(true);
    expect(hasAgencyAccess(managerA1, AGENCY_A2)).toBe(false);
    expect(() => assertAgencyAccess(managerA1, AGENCY_A2)).toThrow(ForbiddenError);
  });

  it("fails closed when a non-owner has zero agency assignments", () => {
    expect(hasAgencyAccess(unassignedAgentA, AGENCY_A1)).toBe(false);
    expect(() => resolveEffectiveAgencyScope(unassignedAgentA)).toThrow(ForbiddenError);
  });

  it("rejects requesting an unassigned agency even when user has another assignment", () => {
    expect(() => resolveEffectiveAgencyScope(ticketAgentA1, AGENCY_A2)).toThrow(ForbiddenError);
    expect(resolveEffectiveAgencyScope(ticketAgentA1, AGENCY_A1)).toEqual({
      mode: "restricted",
      agencyIds: [AGENCY_A1],
    });
  });

  it("grants owners access across agencies within their own organization", () => {
    expect(hasAgencyAccess(ownerA, AGENCY_A1)).toBe(true);
    expect(hasAgencyAccess(ownerA, AGENCY_A2)).toBe(true);
    expect(resolveEffectiveAgencyScope(ownerA)).toEqual({ mode: "all_org_agencies" });
    expect(resolveEffectiveAgencyScope(ownerA, AGENCY_A2)).toEqual({
      mode: "restricted",
      agencyIds: [AGENCY_A2],
    });
  });
});

describe("Organization boundary checks", () => {
  it("allows matching organization ID and blocks cross-organization access", () => {
    expect(() => assertOrganizationBoundary(ownerA, ORG_A)).not.toThrow();
    expect(() => assertOrganizationBoundary(ownerA, ORG_B)).toThrow(OrganizationBoundaryError);
    expect(() => assertOrganizationBoundary(ownerA, "not-a-uuid")).toThrow(
      OrganizationBoundaryError,
    );
  });
});

describe("Strict separation of platform and tenant permissions", () => {
  it("prevents platform admins from holding transport-company operational permissions", () => {
    expect(() => assertPermission(platformSuperAdmin, "sales:read")).toThrow(ForbiddenError);
    expect(() => assertPermission(platformSuperAdmin, "cash:read")).toThrow(ForbiddenError);
    expect(() => assertPermission(platformSuperAdmin, "organization:update")).toThrow(
      ForbiddenError,
    );
  });

  it("prevents company owners from holding platform administration permissions", () => {
    expect(() => assertPlatformPermission(ownerA, "platform:organizations:create")).toThrow(
      ForbiddenError,
    );
    expect(() => assertPlatformPermission(ownerA, "platform:organizations:read")).toThrow(
      ForbiddenError,
    );
    expect(() => assertPlatformPermission(ownerA, "platform:admins:manage")).toThrow(
      ForbiddenError,
    );
  });

  it("enforces fine-grained role permissions for tenant and platform roles", () => {
    expect(() => assertPermission(ticketAgentA1, "sales:create")).not.toThrow();
    expect(() => assertPermission(ticketAgentA1, "sales:refund")).toThrow(ForbiddenError);
    expect(() => assertPermission(ticketAgentA1, "departures:confirm")).toThrow(ForbiddenError);
    expect(() => assertPermission(managerA1, "departures:confirm")).not.toThrow();
    expect(() => assertPermission(cashierA1, "cash:manage_own")).not.toThrow();
    expect(() => assertPermission(cashierA1, "cash:review")).toThrow(ForbiddenError);

    expect(() =>
      assertPlatformPermission(platformSuperAdmin, "platform:organizations:create"),
    ).not.toThrow();
    expect(() =>
      assertPlatformPermission(platformSupport, "platform:organizations:read"),
    ).not.toThrow();
    expect(() =>
      assertPlatformPermission(platformSupport, "platform:organizations:create"),
    ).toThrow(ForbiddenError);
  });

  it("fails closed on missing/invalid identity objects", () => {
    expect(() => assertPermission(undefined, "sales:read")).toThrow(ForbiddenError);
    expect(() => assertPlatformPermission(null, "platform:organizations:read")).toThrow(
      ForbiddenError,
    );
    expect(() =>
      assertPermission(
        { kind: "tenant", organizationId: "", userId: USER_1, role: "owner", assignedAgencyIds: [] },
        "sales:read",
      ),
    ).toThrow(MissingTenantContextError);
    expect(() =>
      assertPlatformPermission(
        { kind: "platform", platformAdminId: "bad-id", role: "super_admin" },
        "platform:organizations:read",
      ),
    ).toThrow(MissingPlatformContextError);
  });
});
