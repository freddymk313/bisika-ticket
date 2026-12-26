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
import {
  PLATFORM_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  authenticatePlatformRequest,
  authenticateTenantRequest,
  extractSessionToken,
} from "./auth";
import { handleApiError, jsonError } from "./api-response";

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
  /** Defaults to true (fail-closed). Set to false only for self-identity endpoints like GET /auth/me. */
  requireAgencyAssignment?: boolean;
}

/**
 * Wraps tenant API Route Handlers with:
 * 1. Early 401 rejection when no session token is present (no wasted DB roundtrip).
 * 2. Verified NOBYPASSRLS runtime DB pool.
 * 3. Strict server-side session authentication (never trusts client organizationId).
 * 4. Tenant role permission check.
 * 5. Agency assignment validation (fail-closed by default).
 * 6. Transaction-local PostgreSQL RLS context (`SET LOCAL`).
 */
export function withTenantApi(
  options: TenantRouteOptions,
  handler: (ctx: TenantHandlerContext) => Promise<NextResponse>,
) {
  return async function routeHandler(request: Request): Promise<NextResponse> {
    try {
      if (!extractSessionToken(request, SESSION_COOKIE_NAME)) {
        return jsonError("unauthorized", "Session utilisateur absente ou invalide.", 401, {
          "Cache-Control": "no-store",
        });
      }

      const db = await getVerifiedRuntimeDb();
      const { identity } = await authenticateTenantRequest(request, db, {
        trustedOrigins: getTrustedOrigins(),
      });
      assertPermission(identity, options.permission);

      const requestedAgencyId = options.resolveRequestedAgencyId?.(request);
      const requireAgency = options.requireAgencyAssignment ?? true;
      const agencyScope =
        !requireAgency &&
        !requestedAgencyId &&
        identity.role !== "owner" &&
        identity.assignedAgencyIds.length === 0
          ? { mode: "restricted" as const, agencyIds: [] as string[] }
          : resolveEffectiveAgencyScope(identity, requestedAgencyId);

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
 * Wraps Bisika platform-administration Route Handlers.
 * Strictly isolated from transport-company permissions and tenant operational data.
 */
export function withPlatformApi(
  options: PlatformRouteOptions,
  handler: (ctx: PlatformHandlerContext) => Promise<NextResponse>,
) {
  return async function routeHandler(request: Request): Promise<NextResponse> {
    try {
      if (!extractSessionToken(request, PLATFORM_SESSION_COOKIE_NAME)) {
        return jsonError("unauthorized", "Session plateforme absente ou invalide.", 401, {
          "Cache-Control": "no-store",
        });
      }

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
