import "server-only";
import { NextResponse } from "next/server";
import {
  assertPermission,
  assertPlatformPermission,
  resolveEffectiveAgencyScope,
  withPlatformAdminTx,
  withTenantTx,
  type PlatformIdentity,
  type PlatformPermission,
  type TenantIdentity,
  type TenantPermission,
} from "@bisika/database";
import type { BisikaPgTransaction } from "@bisika/database/client";
import { getVerifiedRuntimeDb } from "./db";
import { getTrustedOrigins } from "./env";
import { authenticatePlatformRequest, authenticateTenantRequest } from "./auth";
import { handleApiError } from "./api-response";

export interface TenantHandlerContext {
  request: Request;
  identity: TenantIdentity;
  agencyScope: { mode: "all_org_agencies" } | { mode: "restricted"; agencyIds: string[] };
  tx: BisikaPgTransaction;
}

export interface TenantRouteOptions {
  permission: TenantPermission;
  /** Optional agencyId resolver (e.g. from validated URL param) checked strictly against user assignments. */
  resolveRequestedAgencyId?: (request: Request) => string | null | undefined;
}

/**
 * Wraps future tenant API Route Handlers with:
 * 1. Verified NOBYPASSRLS runtime DB pool.
 * 2. Strict server-side session authentication (never trusts client organizationId).
 * 3. Tenant role permission check.
 * 4. Agency assignment validation (fail-closed).
 * 5. Transaction-local PostgreSQL RLS context (`SET LOCAL`).
 */
export function withTenantApi(
  options: TenantRouteOptions,
  handler: (ctx: TenantHandlerContext) => Promise<NextResponse>,
) {
  return async function routeHandler(request: Request): Promise<NextResponse> {
    try {
      const db = await getVerifiedRuntimeDb();
      const { identity } = await authenticateTenantRequest(request, db, {
        trustedOrigins: getTrustedOrigins(),
      });
      assertPermission(identity, options.permission);

      const requestedAgencyId = options.resolveRequestedAgencyId?.(request);
      const agencyScope = resolveEffectiveAgencyScope(identity, requestedAgencyId);

      return await withTenantTx(
        db,
        { organizationId: identity.organizationId, userId: identity.userId },
        async (tx) => handler({ request, identity, agencyScope, tx }),
      );
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export interface PlatformHandlerContext {
  request: Request;
  identity: PlatformIdentity;
  tx: BisikaPgTransaction;
}

export interface PlatformRouteOptions {
  permission: PlatformPermission;
}

/**
 * Wraps future Bisika platform-administration Route Handlers.
 * Strictly isolated from transport-company permissions and tenant operational data.
 */
export function withPlatformApi(
  options: PlatformRouteOptions,
  handler: (ctx: PlatformHandlerContext) => Promise<NextResponse>,
) {
  return async function routeHandler(request: Request): Promise<NextResponse> {
    try {
      const db = await getVerifiedRuntimeDb();
      const { identity } = await authenticatePlatformRequest(request, db, {
        trustedOrigins: getTrustedOrigins(),
      });
      assertPlatformPermission(identity, options.permission);

      return await withPlatformAdminTx(
        db,
        { platformAdminId: identity.platformAdminId, role: identity.role },
        async (tx) => handler({ request, identity, tx }),
      );
    } catch (error) {
      return handleApiError(error);
    }
  };
}
