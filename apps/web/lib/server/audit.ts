import "server-only";
import { postgresSchema, type BisikaPgTransaction } from "@bisika/database/client";

type TenantAuditAction = (typeof postgresSchema.auditActionEnum.enumValues)[number];

export interface TenantAuditEntry {
  organizationId: string;
  agencyId?: string | null;
  actorUserId?: string | null;
  deviceId?: string | null;
  action: TenantAuditAction;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface PlatformAuditEntry {
  platformAdminId: string;
  targetOrganizationId?: string | null;
  action: TenantAuditAction;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

export async function recordTenantAudit(
  tx: BisikaPgTransaction,
  entry: TenantAuditEntry,
): Promise<void> {
  await tx.insert(postgresSchema.auditLogs).values({
    organizationId: entry.organizationId,
    agencyId: entry.agencyId ?? null,
    actorUserId: entry.actorUserId ?? null,
    deviceId: entry.deviceId ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    metadata: entry.metadata ?? {},
  });
}

export async function recordPlatformAudit(
  tx: BisikaPgTransaction,
  entry: PlatformAuditEntry,
): Promise<void> {
  await tx.insert(postgresSchema.platformAuditLogs).values({
    platformAdminId: entry.platformAdminId,
    targetOrganizationId: entry.targetOrganizationId ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    metadata: entry.metadata ?? {},
  });
}
