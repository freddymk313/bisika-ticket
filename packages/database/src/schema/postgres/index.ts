import {
  pgEnum,
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  bigint,
  timestamp,
  jsonb,
  unique,
  uniqueIndex,
  index,
  check,
  foreignKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * Money convention:
 * - CDF: integer Congolese francs (no fractional FC in V1 operations).
 * - USD: cents (36 USD => 3600).
 * All amount columns are integer minor/operational units. Never use float.
 *
 * Security convention:
 * - Every tenant-owned table has `organization_id NOT NULL`, composite UNIQUE
 *   constraints (not bare indexes) for tenant-scoped composite foreign keys,
 *   and PostgreSQL Row-Level Security (ENABLED + FORCED) applied via migration.
 * - Platform administration lives exclusively in `platform_admins` /
 *   `platform_sessions` / `platform_audit_logs` and never shares rows with
 *   transport-company `users`.
 */

export const currencyEnum = pgEnum("currency", ["CDF", "USD"]);
export const organizationStatusEnum = pgEnum("organization_status", ["active", "suspended"]);
export const userRoleEnum = pgEnum("user_role", [
  "owner",
  "agency_manager",
  "ticket_agent",
  "parcel_agent",
  "cashier",
  "viewer",
]);
export const userStatusEnum = pgEnum("user_status", ["invited", "active", "disabled"]);
export const platformRoleEnum = pgEnum("platform_role", [
  "super_admin",
  "support",
  "billing_admin",
]);
export const platformAdminStatusEnum = pgEnum("platform_admin_status", ["active", "disabled"]);
export const devicePlatformEnum = pgEnum("device_platform", ["android", "web"]);
export const deviceStatusEnum = pgEnum("device_status", ["active", "disabled", "retired"]);
export const vehicleStatusEnum = pgEnum("vehicle_status", ["active", "maintenance", "inactive"]);
export const departureStatusEnum = pgEnum("departure_status", [
  "planned",
  "loading",
  "ready_to_depart",
  "departed",
  "arrived",
  "cancelled",
  "closed",
]);
export const departureReadyReasonEnum = pgEnum("departure_ready_reason", [
  "capacity_reached",
  "scheduled_time_reached",
]);
export const saleStatusEnum = pgEnum("sale_status", ["paid", "cancelled", "refunded"]);
export const reviewStatusEnum = pgEnum("review_status", ["clear", "requires_review", "reviewed"]);
export const ticketStatusEnum = pgEnum("ticket_status", ["valid", "cancelled", "refunded"]);
export const paymentMethodEnum = pgEnum("payment_method", [
  "cash",
  "mobile_money",
  "bank_transfer",
  "other",
]);
export const parcelStatusEnum = pgEnum("parcel_status", [
  "registered",
  "waiting_for_loading",
  "loaded",
  "in_transit",
  "arrived",
  "handed_over",
  "exception",
  "cancelled",
]);
export const cashDirectionEnum = pgEnum("cash_direction", ["in", "out"]);
export const cashMovementKindEnum = pgEnum("cash_movement_kind", [
  "opening",
  "ticket_payment",
  "parcel_payment",
  "refund",
  "cash_in",
  "cash_out",
  "adjustment",
]);
export const syncInboxStatusEnum = pgEnum("sync_inbox_status", [
  "accepted",
  "requires_review",
  "quarantined",
  "rejected",
]);
export const syncChangeOperationEnum = pgEnum("sync_change_operation", ["upsert", "delete"]);
export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "cancel",
  "refund",
  "status_change",
  "close",
  "login",
  "logout",
  "reprint",
  "confirm_departure",
  "approve",
  "permission_change",
  "sync",
  "device_register",
  "device_revoke",
  "platform_access",
  "export",
]);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();

/* -------------------------------------------------------------------------- */
/*  Platform Administration (Strictly separated from tenant company accounts) */
/* -------------------------------------------------------------------------- */

export const platformAdmins = pgTable(
  "platform_admins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 180 }).notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    role: platformRoleEnum("role").notNull(),
    status: platformAdminStatusEnum("status").notNull().default("active"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("platform_admins_email_uq").on(sql`lower(${t.email})`),
    index("platform_admins_status_idx").on(t.status),
    check("platform_admins_email_nonempty_ck", sql`btrim(${t.email}) <> ''`),
    check("platform_admins_name_nonempty_ck", sql`btrim(${t.fullName}) <> ''`),
    check("platform_admins_password_nonempty_ck", sql`btrim(${t.passwordHash}) <> ''`),
  ],
);

export const platformSessions = pgTable(
  "platform_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    platformAdminId: uuid("platform_admin_id")
      .notNull()
      .references(() => platformAdmins.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 300 }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("platform_sessions_token_hash_uq").on(t.tokenHash),
    index("platform_sessions_admin_idx").on(t.platformAdminId, t.expiresAt),
    check("platform_sessions_token_nonempty_ck", sql`btrim(${t.tokenHash}) <> ''`),
  ],
);

export const platformAuditLogs = pgTable(
  "platform_audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    platformAdminId: uuid("platform_admin_id")
      .notNull()
      .references(() => platformAdmins.id, { onDelete: "restrict" }),
    targetOrganizationId: uuid("target_organization_id"),
    action: auditActionEnum("action").notNull(),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: uuid("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    occurredAt: timestamp("occurred_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("platform_audit_logs_admin_occurred_idx").on(t.platformAdminId, t.occurredAt),
    index("platform_audit_logs_target_org_idx").on(t.targetOrganizationId, t.occurredAt),
    check("platform_audit_logs_entity_type_nonempty_ck", sql`btrim(${t.entityType}) <> ''`),
  ],
);

/* -------------------------------------------------------------------------- */
/*  Organizations & Tenant Identity / Auth / Devices                          */
/* -------------------------------------------------------------------------- */

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 80 }).notNull(),
    legalName: varchar("legal_name", { length: 180 }).notNull(),
    displayName: varchar("display_name", { length: 120 }).notNull(),
    tagline: varchar("tagline", { length: 160 }),
    rccm: varchar("rccm", { length: 80 }),
    taxId: varchar("tax_id", { length: 80 }),
    address: varchar("address", { length: 240 }),
    city: varchar("city", { length: 100 }),
    logoUrl: varchar("logo_url", { length: 500 }),
    planCode: varchar("plan_code", { length: 48 }).notNull().default("starter"),
    phone: varchar("phone", { length: 32 }),
    email: varchar("email", { length: 180 }),
    timezone: varchar("timezone", { length: 64 }).notNull().default("Africa/Lubumbashi"),
    status: organizationStatusEnum("status").notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("organizations_slug_uq").on(sql`lower(${t.slug})`),
    index("organizations_status_idx").on(t.status),
    check("organizations_slug_nonempty_ck", sql`btrim(${t.slug}) <> ''`),
    check("organizations_slug_format_ck", sql`${t.slug} = lower(${t.slug})`),
    check("organizations_legal_name_nonempty_ck", sql`btrim(${t.legalName}) <> ''`),
    check("organizations_display_name_nonempty_ck", sql`btrim(${t.displayName}) <> ''`),
    check("organizations_plan_code_nonempty_ck", sql`btrim(${t.planCode}) <> ''`),
  ],
);

export const agencies = pgTable(
  "agencies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 16 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    city: varchar("city", { length: 100 }).notNull(),
    address: varchar("address", { length: 240 }),
    phone: varchar("phone", { length: 32 }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("agencies_id_org_uq").on(t.id, t.organizationId),
    unique("agencies_org_code_uq").on(t.organizationId, t.code),
    index("agencies_org_city_idx").on(t.organizationId, t.city),
    index("agencies_org_active_idx").on(t.organizationId, t.isActive),
    check("agencies_code_nonempty_ck", sql`btrim(${t.code}) <> ''`),
    check("agencies_name_nonempty_ck", sql`btrim(${t.name}) <> ''`),
    check("agencies_city_nonempty_ck", sql`btrim(${t.city}) <> ''`),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    email: varchar("email", { length: 180 }).notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    passwordHash: text("password_hash"),
    role: userRoleEnum("role").notNull(),
    status: userStatusEnum("status").notNull().default("invited"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("users_id_org_uq").on(t.id, t.organizationId),
    uniqueIndex("users_org_email_uq").on(t.organizationId, sql`lower(${t.email})`),
    index("users_org_status_idx").on(t.organizationId, t.status),
    index("users_org_role_idx").on(t.organizationId, t.role),
    index("users_lower_email_idx").on(sql`lower(${t.email})`),
    check("users_email_nonempty_ck", sql`btrim(${t.email}) <> ''`),
    check("users_name_nonempty_ck", sql`btrim(${t.fullName}) <> ''`),
  ],
);

export const userAgencies = pgTable(
  "user_agencies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    userId: uuid("user_id").notNull(),
    agencyId: uuid("agency_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("user_agencies_user_agency_uq").on(t.userId, t.agencyId),
    foreignKey({
      name: "user_agencies_user_org_fk",
      columns: [t.userId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("cascade"),
    foreignKey({
      name: "user_agencies_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("cascade"),
    index("user_agencies_org_user_idx").on(t.organizationId, t.userId),
    index("user_agencies_org_agency_idx").on(t.organizationId, t.agencyId),
  ],
);

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    userId: uuid("user_id").notNull(),
    activeAgencyId: uuid("active_agency_id"),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 300 }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("auth_sessions_token_hash_uq").on(t.tokenHash),
    foreignKey({
      name: "auth_sessions_user_org_fk",
      columns: [t.userId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("cascade"),
    foreignKey({
      name: "auth_sessions_agency_org_fk",
      columns: [t.activeAgencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    index("auth_sessions_org_user_idx").on(t.organizationId, t.userId, t.expiresAt),
    check("auth_sessions_token_nonempty_ck", sql`btrim(${t.tokenHash}) <> ''`),
  ],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    userId: uuid("user_id").notNull(),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("password_reset_tokens_hash_uq").on(t.tokenHash),
    foreignKey({
      name: "password_reset_tokens_user_org_fk",
      columns: [t.userId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("cascade"),
    index("password_reset_tokens_org_user_idx").on(t.organizationId, t.userId),
    check("password_reset_tokens_hash_nonempty_ck", sql`btrim(${t.tokenHash}) <> ''`),
  ],
);

export const devices = pgTable(
  "devices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    terminalCode: varchar("terminal_code", { length: 24 }).notNull(),
    installationId: uuid("installation_id").notNull(),
    label: varchar("label", { length: 100 }).notNull(),
    platform: devicePlatformEnum("platform").notNull().default("android"),
    status: deviceStatusEnum("status").notNull().default("active"),
    appVersion: varchar("app_version", { length: 32 }),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    enrolledByUserId: uuid("enrolled_by_user_id"),
    revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "date" }),
    revokedByUserId: uuid("revoked_by_user_id"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true, mode: "date" }),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("devices_id_org_uq").on(t.id, t.organizationId),
    unique("devices_org_terminal_code_uq").on(t.organizationId, t.terminalCode),
    unique("devices_org_installation_uq").on(t.organizationId, t.installationId),
    foreignKey({
      name: "devices_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "devices_enrolled_by_org_fk",
      columns: [t.enrolledByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "devices_revoked_by_org_fk",
      columns: [t.revokedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("devices_org_agency_status_idx").on(t.organizationId, t.agencyId, t.status),
    check("devices_terminal_code_nonempty_ck", sql`btrim(${t.terminalCode}) <> ''`),
    check("devices_label_nonempty_ck", sql`btrim(${t.label}) <> ''`),
  ],
);

export const deviceTokens = pgTable(
  "device_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    deviceId: uuid("device_id").notNull(),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    issuedByUserId: uuid("issued_by_user_id"),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
    revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "date" }),
    revokedByUserId: uuid("revoked_by_user_id"),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("device_tokens_hash_uq").on(t.tokenHash),
    foreignKey({
      name: "device_tokens_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("cascade"),
    foreignKey({
      name: "device_tokens_issued_by_org_fk",
      columns: [t.issuedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "device_tokens_revoked_by_org_fk",
      columns: [t.revokedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("device_tokens_org_device_idx").on(t.organizationId, t.deviceId),
    check("device_tokens_hash_nonempty_ck", sql`btrim(${t.tokenHash}) <> ''`),
  ],
);

/* -------------------------------------------------------------------------- */
/*  Reference Data: Locations, Routes, Fares, Vehicles, Drivers               */
/* -------------------------------------------------------------------------- */

export const locations = pgTable(
  "locations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 16 }),
    name: varchar("name", { length: 120 }).notNull(),
    city: varchar("city", { length: 100 }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("locations_id_org_uq").on(t.id, t.organizationId),
    uniqueIndex("locations_org_code_uq").on(t.organizationId, t.code),
    index("locations_org_city_idx").on(t.organizationId, t.city),
    index("locations_org_active_idx").on(t.organizationId, t.isActive),
    check("locations_name_nonempty_ck", sql`btrim(${t.name}) <> ''`),
    check("locations_city_nonempty_ck", sql`btrim(${t.city}) <> ''`),
    check("locations_code_nonempty_ck", sql`${t.code} is null or btrim(${t.code}) <> ''`),
  ],
);

export const routes = pgTable(
  "routes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 24 }).notNull(),
    originLocationId: uuid("origin_location_id").notNull(),
    destinationLocationId: uuid("destination_location_id").notNull(),
    estimatedMinutes: integer("estimated_minutes"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("routes_id_org_uq").on(t.id, t.organizationId),
    unique("routes_org_code_uq").on(t.organizationId, t.code),
    unique("routes_org_origin_destination_uq").on(
      t.organizationId,
      t.originLocationId,
      t.destinationLocationId,
    ),
    foreignKey({
      name: "routes_origin_location_org_fk",
      columns: [t.originLocationId, t.organizationId],
      foreignColumns: [locations.id, locations.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "routes_destination_location_org_fk",
      columns: [t.destinationLocationId, t.organizationId],
      foreignColumns: [locations.id, locations.organizationId],
    }).onDelete("restrict"),
    index("routes_org_active_idx").on(t.organizationId, t.isActive),
    check("routes_code_nonempty_ck", sql`btrim(${t.code}) <> ''`),
    check("routes_different_locations_ck", sql`${t.originLocationId} <> ${t.destinationLocationId}`),
    check("routes_duration_positive_ck", sql`${t.estimatedMinutes} is null or ${t.estimatedMinutes} > 0`),
  ],
);

export const routeFares = pgTable(
  "route_fares",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    routeId: uuid("route_id").notNull(),
    currency: currencyEnum("currency").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    effectiveFrom: timestamp("effective_from", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    effectiveTo: timestamp("effective_to", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      name: "route_fares_route_org_fk",
      columns: [t.routeId, t.organizationId],
      foreignColumns: [routes.id, routes.organizationId],
    }).onDelete("restrict"),
    index("route_fares_lookup_idx").on(t.organizationId, t.routeId, t.currency, t.effectiveFrom),
    check("route_fares_amount_positive_ck", sql`${t.amount} > 0`),
    check("route_fares_dates_ck", sql`${t.effectiveTo} is null or ${t.effectiveTo} > ${t.effectiveFrom}`),
  ],
);

export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    homeAgencyId: uuid("home_agency_id"),
    code: varchar("code", { length: 24 }).notNull(),
    plateNumber: varchar("plate_number", { length: 24 }).notNull(),
    make: varchar("make", { length: 60 }),
    model: varchar("model", { length: 60 }),
    capacity: integer("capacity").notNull(),
    status: vehicleStatusEnum("status").notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("vehicles_id_org_uq").on(t.id, t.organizationId),
    unique("vehicles_org_code_uq").on(t.organizationId, t.code),
    unique("vehicles_org_plate_uq").on(t.organizationId, t.plateNumber),
    foreignKey({
      name: "vehicles_home_agency_org_fk",
      columns: [t.homeAgencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    index("vehicles_org_status_idx").on(t.organizationId, t.status),
    check("vehicles_code_nonempty_ck", sql`btrim(${t.code}) <> ''`),
    check("vehicles_plate_nonempty_ck", sql`btrim(${t.plateNumber}) <> ''`),
    check("vehicles_capacity_positive_ck", sql`${t.capacity} > 0`),
  ],
);

export const drivers = pgTable(
  "drivers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    licenseNumber: varchar("license_number", { length: 64 }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("drivers_id_org_uq").on(t.id, t.organizationId),
    index("drivers_org_name_idx").on(t.organizationId, t.fullName),
    index("drivers_org_active_idx").on(t.organizationId, t.isActive),
    check("drivers_name_nonempty_ck", sql`btrim(${t.fullName}) <> ''`),
  ],
);

/* -------------------------------------------------------------------------- */
/*  Operations: Departures, Sales, Tickets, Parcels, Cash, Payments           */
/* -------------------------------------------------------------------------- */

export const departures = pgTable(
  "departures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    routeId: uuid("route_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    driverId: uuid("driver_id"),
    reference: varchar("reference", { length: 48 }).notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true, mode: "date" }).notNull(),
    readyAt: timestamp("ready_at", { withTimezone: true, mode: "date" }),
    departedAt: timestamp("departed_at", { withTimezone: true, mode: "date" }),
    confirmedByUserId: uuid("confirmed_by_user_id"),
    arrivedAt: timestamp("arrived_at", { withTimezone: true, mode: "date" }),
    arrivedByUserId: uuid("arrived_by_user_id"),
    closedAt: timestamp("closed_at", { withTimezone: true, mode: "date" }),
    closedByUserId: uuid("closed_by_user_id"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "date" }),
    cancelledByUserId: uuid("cancelled_by_user_id"),
    cancellationReason: varchar("cancellation_reason", { length: 500 }),
    status: departureStatusEnum("status").notNull().default("planned"),
    readyReason: departureReadyReasonEnum("ready_reason"),
    capacitySnapshot: integer("capacity_snapshot").notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("departures_id_org_uq").on(t.id, t.organizationId),
    unique("departures_org_reference_uq").on(t.organizationId, t.reference),
    foreignKey({
      name: "departures_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "departures_route_org_fk",
      columns: [t.routeId, t.organizationId],
      foreignColumns: [routes.id, routes.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "departures_vehicle_org_fk",
      columns: [t.vehicleId, t.organizationId],
      foreignColumns: [vehicles.id, vehicles.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "departures_driver_org_fk",
      columns: [t.driverId, t.organizationId],
      foreignColumns: [drivers.id, drivers.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "departures_confirmed_by_org_fk",
      columns: [t.confirmedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "departures_arrived_by_org_fk",
      columns: [t.arrivedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "departures_closed_by_org_fk",
      columns: [t.closedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "departures_cancelled_by_org_fk",
      columns: [t.cancelledByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("departures_org_scheduled_idx").on(t.organizationId, t.scheduledAt),
    index("departures_org_agency_status_idx").on(t.organizationId, t.agencyId, t.status),
    index("departures_org_route_scheduled_idx").on(t.organizationId, t.routeId, t.scheduledAt),
    check("departures_reference_nonempty_ck", sql`btrim(${t.reference}) <> ''`),
    check("departures_capacity_positive_ck", sql`${t.capacitySnapshot} > 0`),
    check(
      "departures_human_confirm_ck",
      sql`${t.departedAt} is null or ${t.confirmedByUserId} is not null`,
    ),
    check(
      "departures_arrival_after_departure_ck",
      sql`${t.arrivedAt} is null or (${t.departedAt} is not null and ${t.arrivedAt} >= ${t.departedAt})`,
    ),
    check(
      "departures_closed_after_arrival_ck",
      sql`${t.closedAt} is null or (${t.arrivedAt} is not null and ${t.closedAt} >= ${t.arrivedAt})`,
    ),
    check(
      "departures_cancel_fields_ck",
      sql`${t.status} <> 'cancelled' or (${t.cancelledAt} is not null and ${t.cancellationReason} is not null and btrim(${t.cancellationReason}) <> '')`,
    ),
  ],
);

export const departureCapacityAllocations = pgTable(
  "departure_capacity_allocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    departureId: uuid("departure_id").notNull(),
    deviceId: uuid("device_id").notNull(),
    rangeStart: integer("range_start").notNull(),
    rangeEnd: integer("range_end").notNull(),
    consumedCount: integer("consumed_count").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("departure_allocations_departure_device_uq").on(t.departureId, t.deviceId),
    foreignKey({
      name: "departure_allocations_departure_org_fk",
      columns: [t.departureId, t.organizationId],
      foreignColumns: [departures.id, departures.organizationId],
    }).onDelete("cascade"),
    foreignKey({
      name: "departure_allocations_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    index("departure_allocations_org_departure_idx").on(t.organizationId, t.departureId),
    check("departure_allocations_range_ck", sql`${t.rangeStart} > 0 and ${t.rangeEnd} >= ${t.rangeStart}`),
    check(
      "departure_allocations_consumed_ck",
      sql`${t.consumedCount} >= 0 and ${t.consumedCount} <= (${t.rangeEnd} - ${t.rangeStart} + 1)`,
    ),
  ],
);

export const sales = pgTable(
  "sales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    departureId: uuid("departure_id").notNull(),
    deviceId: uuid("device_id").notNull(),
    agentUserId: uuid("agent_user_id").notNull(),
    clientSaleId: uuid("client_sale_id").notNull(),
    reference: varchar("reference", { length: 48 }).notNull(),
    localSequence: bigint("local_sequence", { mode: "number" }).notNull(),
    status: saleStatusEnum("status").notNull().default("paid"),
    reviewStatus: reviewStatusEnum("review_status").notNull().default("clear"),
    reviewReasons: jsonb("review_reasons").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: "date" }),
    reviewedByUserId: uuid("reviewed_by_user_id"),
    reviewNote: varchar("review_note", { length: 500 }),
    currency: currencyEnum("currency").notNull(),
    totalAmount: bigint("total_amount", { mode: "number" }).notNull(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "date" }),
    cancelledByUserId: uuid("cancelled_by_user_id"),
    cancellationReason: varchar("cancellation_reason", { length: 500 }),
    refundedAt: timestamp("refunded_at", { withTimezone: true, mode: "date" }),
    refundedByUserId: uuid("refunded_by_user_id"),
    refundReason: varchar("refund_reason", { length: 500 }),
    clientOccurredAt: timestamp("client_occurred_at", { withTimezone: true, mode: "date" }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("sales_id_org_uq").on(t.id, t.organizationId),
    unique("sales_id_org_dep_curr_uq").on(t.id, t.organizationId, t.departureId, t.currency),
    unique("sales_id_org_agency_curr_uq").on(t.id, t.organizationId, t.agencyId, t.currency),
    unique("sales_org_reference_uq").on(t.organizationId, t.reference),
    unique("sales_device_client_sale_uq").on(t.deviceId, t.clientSaleId),
    unique("sales_device_sequence_uq").on(t.deviceId, t.localSequence),
    foreignKey({
      name: "sales_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "sales_departure_org_fk",
      columns: [t.departureId, t.organizationId],
      foreignColumns: [departures.id, departures.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "sales_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "sales_agent_org_fk",
      columns: [t.agentUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "sales_reviewed_by_org_fk",
      columns: [t.reviewedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "sales_cancelled_by_org_fk",
      columns: [t.cancelledByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "sales_refunded_by_org_fk",
      columns: [t.refundedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("sales_org_agency_occurred_idx").on(t.organizationId, t.agencyId, t.clientOccurredAt),
    index("sales_org_departure_idx").on(t.organizationId, t.departureId),
    index("sales_org_review_idx").on(t.organizationId, t.reviewStatus),
    check("sales_reference_nonempty_ck", sql`btrim(${t.reference}) <> ''`),
    check("sales_total_nonnegative_ck", sql`${t.totalAmount} >= 0`),
    check("sales_local_sequence_positive_ck", sql`${t.localSequence} > 0`),
    check(
      "sales_cancel_fields_ck",
      sql`${t.status} <> 'cancelled' or (${t.cancelledAt} is not null and ${t.cancellationReason} is not null and btrim(${t.cancellationReason}) <> '')`,
    ),
    check(
      "sales_refund_fields_ck",
      sql`${t.status} <> 'refunded' or (${t.refundedAt} is not null and ${t.refundReason} is not null and btrim(${t.refundReason}) <> '')`,
    ),
  ],
);

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    saleId: uuid("sale_id").notNull(),
    departureId: uuid("departure_id").notNull(),
    issuedByDeviceId: uuid("issued_by_device_id").notNull(),
    reference: varchar("reference", { length: 48 }).notNull(),
    passengerName: varchar("passenger_name", { length: 160 }).notNull(),
    passengerPhone: varchar("passenger_phone", { length: 32 }),
    boardingOrder: integer("boarding_order").notNull(),
    fareAmount: bigint("fare_amount", { mode: "number" }).notNull(),
    currency: currencyEnum("currency").notNull(),
    status: ticketStatusEnum("status").notNull().default("valid"),
    reprintCount: integer("reprint_count").notNull().default(0),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "date" }),
    cancelledByUserId: uuid("cancelled_by_user_id"),
    cancellationReason: varchar("cancellation_reason", { length: 500 }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("tickets_id_org_uq").on(t.id, t.organizationId),
    unique("tickets_org_reference_uq").on(t.organizationId, t.reference),
    unique("tickets_departure_boarding_order_uq").on(t.departureId, t.boardingOrder),
    foreignKey({
      name: "tickets_sale_org_dep_curr_fk",
      columns: [t.saleId, t.organizationId, t.departureId, t.currency],
      foreignColumns: [sales.id, sales.organizationId, sales.departureId, sales.currency],
    }).onDelete("restrict"),
    foreignKey({
      name: "tickets_departure_org_fk",
      columns: [t.departureId, t.organizationId],
      foreignColumns: [departures.id, departures.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "tickets_device_org_fk",
      columns: [t.issuedByDeviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "tickets_cancelled_by_org_fk",
      columns: [t.cancelledByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("tickets_org_sale_idx").on(t.organizationId, t.saleId),
    index("tickets_org_departure_status_idx").on(t.organizationId, t.departureId, t.status),
    check("tickets_reference_nonempty_ck", sql`btrim(${t.reference}) <> ''`),
    check("tickets_boarding_order_positive_ck", sql`${t.boardingOrder} > 0`),
    check("tickets_fare_nonnegative_ck", sql`${t.fareAmount} >= 0`),
    check("tickets_passenger_name_nonempty_ck", sql`btrim(${t.passengerName}) <> ''`),
    check("tickets_reprint_count_nonnegative_ck", sql`${t.reprintCount} >= 0`),
  ],
);

export const ticketReprints = pgTable(
  "ticket_reprints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    ticketId: uuid("ticket_id").notNull(),
    deviceId: uuid("device_id").notNull(),
    printedByUserId: uuid("printed_by_user_id").notNull(),
    reprintNumber: integer("reprint_number").notNull(),
    reason: varchar("reason", { length: 300 }),
    printedAt: timestamp("printed_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    unique("ticket_reprints_ticket_num_uq").on(t.ticketId, t.reprintNumber),
    foreignKey({
      name: "ticket_reprints_ticket_org_fk",
      columns: [t.ticketId, t.organizationId],
      foreignColumns: [tickets.id, tickets.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "ticket_reprints_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "ticket_reprints_user_org_fk",
      columns: [t.printedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("ticket_reprints_org_ticket_idx").on(t.organizationId, t.ticketId),
    check("ticket_reprints_num_positive_ck", sql`${t.reprintNumber} > 0`),
  ],
);

export const parcels = pgTable(
  "parcels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    departureId: uuid("departure_id"),
    deviceId: uuid("device_id").notNull(),
    recordedByUserId: uuid("recorded_by_user_id").notNull(),
    destinationLocationId: uuid("destination_location_id").notNull(),
    clientParcelId: uuid("client_parcel_id").notNull(),
    reference: varchar("reference", { length: 48 }).notNull(),
    localSequence: bigint("local_sequence", { mode: "number" }).notNull(),
    senderName: varchar("sender_name", { length: 160 }).notNull(),
    senderPhone: varchar("sender_phone", { length: 32 }).notNull(),
    recipientName: varchar("recipient_name", { length: 160 }).notNull(),
    recipientPhone: varchar("recipient_phone", { length: 32 }).notNull(),
    description: varchar("description", { length: 400 }).notNull(),
    weightGrams: integer("weight_grams"),
    feeAmount: bigint("fee_amount", { mode: "number" }).notNull(),
    feeCurrency: currencyEnum("fee_currency").notNull(),
    status: parcelStatusEnum("status").notNull().default("registered"),
    clientOccurredAt: timestamp("client_occurred_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    receivedAt: timestamp("received_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    loadedAt: timestamp("loaded_at", { withTimezone: true, mode: "date" }),
    arrivedAt: timestamp("arrived_at", { withTimezone: true, mode: "date" }),
    handedOverAt: timestamp("handed_over_at", { withTimezone: true, mode: "date" }),
    handedOverToName: varchar("handed_over_to_name", { length: 160 }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "date" }),
    cancelledByUserId: uuid("cancelled_by_user_id"),
    cancellationReason: varchar("cancellation_reason", { length: 500 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("parcels_id_org_uq").on(t.id, t.organizationId),
    unique("parcels_id_org_agency_curr_uq").on(t.id, t.organizationId, t.agencyId, t.feeCurrency),
    unique("parcels_org_reference_uq").on(t.organizationId, t.reference),
    unique("parcels_device_client_parcel_uq").on(t.deviceId, t.clientParcelId),
    unique("parcels_device_sequence_uq").on(t.deviceId, t.localSequence),
    foreignKey({
      name: "parcels_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "parcels_departure_org_fk",
      columns: [t.departureId, t.organizationId],
      foreignColumns: [departures.id, departures.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "parcels_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "parcels_recorder_org_fk",
      columns: [t.recordedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "parcels_destination_org_fk",
      columns: [t.destinationLocationId, t.organizationId],
      foreignColumns: [locations.id, locations.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "parcels_cancelled_by_org_fk",
      columns: [t.cancelledByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("parcels_org_agency_status_idx").on(t.organizationId, t.agencyId, t.status),
    index("parcels_org_departure_idx").on(t.organizationId, t.departureId),
    index("parcels_org_destination_idx").on(t.organizationId, t.destinationLocationId),
    check("parcels_reference_nonempty_ck", sql`btrim(${t.reference}) <> ''`),
    check("parcels_sender_name_nonempty_ck", sql`btrim(${t.senderName}) <> ''`),
    check("parcels_recipient_name_nonempty_ck", sql`btrim(${t.recipientName}) <> ''`),
    check("parcels_description_nonempty_ck", sql`btrim(${t.description}) <> ''`),
    check("parcels_fee_nonnegative_ck", sql`${t.feeAmount} >= 0`),
    check("parcels_local_sequence_positive_ck", sql`${t.localSequence} > 0`),
    check("parcels_weight_positive_ck", sql`${t.weightGrams} is null or ${t.weightGrams} > 0`),
    check(
      "parcels_loaded_requires_departure_ck",
      sql`${t.status} not in ('loaded', 'in_transit') or ${t.departureId} is not null`,
    ),
    check(
      "parcels_handed_over_timestamp_ck",
      sql`${t.handedOverAt} is null or ${t.status} = 'handed_over'`,
    ),
    check(
      "parcels_cancel_fields_ck",
      sql`${t.status} <> 'cancelled' or (${t.cancelledAt} is not null and ${t.cancellationReason} is not null and btrim(${t.cancellationReason}) <> '')`,
    ),
  ],
);

export const parcelEvents = pgTable(
  "parcel_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    parcelId: uuid("parcel_id").notNull(),
    deviceId: uuid("device_id").notNull(),
    actorUserId: uuid("actor_user_id").notNull(),
    clientEventId: uuid("client_event_id").notNull(),
    status: parcelStatusEnum("status").notNull(),
    locationLabel: varchar("location_label", { length: 160 }).notNull(),
    note: varchar("note", { length: 500 }),
    clientOccurredAt: timestamp("client_occurred_at", { withTimezone: true, mode: "date" }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    unique("parcel_events_device_client_event_uq").on(t.deviceId, t.clientEventId),
    foreignKey({
      name: "parcel_events_parcel_org_fk",
      columns: [t.parcelId, t.organizationId],
      foreignColumns: [parcels.id, parcels.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "parcel_events_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "parcel_events_actor_org_fk",
      columns: [t.actorUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("parcel_events_history_idx").on(t.organizationId, t.parcelId, t.clientOccurredAt),
    check("parcel_events_location_nonempty_ck", sql`btrim(${t.locationLabel}) <> ''`),
  ],
);

export const cashSessions = pgTable(
  "cash_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionGroupId: uuid("session_group_id").notNull(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    deviceId: uuid("device_id").notNull(),
    openedByUserId: uuid("opened_by_user_id").notNull(),
    closedByUserId: uuid("closed_by_user_id"),
    currency: currencyEnum("currency").notNull(),
    openingAmount: bigint("opening_amount", { mode: "number" }).notNull().default(0),
    expectedAmount: bigint("expected_amount", { mode: "number" }),
    countedAmount: bigint("counted_amount", { mode: "number" }),
    varianceAmount: bigint("variance_amount", { mode: "number" }),
    openedAt: timestamp("opened_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true, mode: "date" }),
    closingNote: varchar("closing_note", { length: 500 }),
    createdAt: createdAt(),
  },
  (t) => [
    unique("cash_sessions_id_org_uq").on(t.id, t.organizationId),
    unique("cash_sessions_id_org_agency_curr_uq").on(
      t.id,
      t.organizationId,
      t.agencyId,
      t.currency,
    ),
    unique("cash_sessions_group_currency_uq").on(t.organizationId, t.sessionGroupId, t.currency),
    uniqueIndex("cash_sessions_one_open_currency_uq")
      .on(t.organizationId, t.agencyId, t.deviceId, t.openedByUserId, t.currency)
      .where(sql`${t.closedAt} is null`),
    foreignKey({
      name: "cash_sessions_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "cash_sessions_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "cash_sessions_opened_by_org_fk",
      columns: [t.openedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "cash_sessions_closed_by_org_fk",
      columns: [t.closedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("cash_sessions_org_agency_opened_idx").on(t.organizationId, t.agencyId, t.openedAt),
    check("cash_sessions_opening_nonnegative_ck", sql`${t.openingAmount} >= 0`),
    check(
      "cash_sessions_close_fields_ck",
      sql`${t.closedAt} is null or (${t.expectedAmount} is not null and ${t.countedAmount} is not null and ${t.varianceAmount} is not null and ${t.closedByUserId} is not null and ${t.closedAt} >= ${t.openedAt})`,
    ),
    check(
      "cash_sessions_variance_ck",
      sql`${t.varianceAmount} is null or ${t.varianceAmount} = ${t.countedAmount} - ${t.expectedAmount}`,
    ),
    check(
      "cash_sessions_variance_note_required_ck",
      sql`${t.varianceAmount} is null or ${t.varianceAmount} = 0 or (${t.closingNote} is not null and btrim(${t.closingNote}) <> '')`,
    ),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    saleId: uuid("sale_id"),
    parcelId: uuid("parcel_id"),
    cashSessionId: uuid("cash_session_id"),
    deviceId: uuid("device_id").notNull(),
    recordedByUserId: uuid("recorded_by_user_id").notNull(),
    clientPaymentId: uuid("client_payment_id").notNull(),
    method: paymentMethodEnum("method").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    currency: currencyEnum("currency").notNull(),
    externalReference: varchar("external_reference", { length: 120 }),
    paidAt: timestamp("paid_at", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("payments_id_org_uq").on(t.id, t.organizationId),
    unique("payments_device_client_payment_uq").on(t.deviceId, t.clientPaymentId),
    uniqueIndex("payments_org_method_external_ref_uq")
      .on(t.organizationId, t.method, t.externalReference)
      .where(sql`${t.externalReference} is not null`),
    foreignKey({
      name: "payments_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_sale_org_agency_curr_fk",
      columns: [t.saleId, t.organizationId, t.agencyId, t.currency],
      foreignColumns: [sales.id, sales.organizationId, sales.agencyId, sales.currency],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_parcel_org_agency_curr_fk",
      columns: [t.parcelId, t.organizationId, t.agencyId, t.currency],
      foreignColumns: [parcels.id, parcels.organizationId, parcels.agencyId, parcels.feeCurrency],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_cash_session_org_agency_curr_fk",
      columns: [t.cashSessionId, t.organizationId, t.agencyId, t.currency],
      foreignColumns: [
        cashSessions.id,
        cashSessions.organizationId,
        cashSessions.agencyId,
        cashSessions.currency,
      ],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_recorder_org_fk",
      columns: [t.recordedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("payments_org_paid_at_idx").on(t.organizationId, t.paidAt),
    index("payments_org_agency_paid_at_idx").on(t.organizationId, t.agencyId, t.paidAt),
    index("payments_org_sale_idx").on(t.organizationId, t.saleId),
    index("payments_org_parcel_idx").on(t.organizationId, t.parcelId),
    check("payments_single_parent_ck", sql`(${t.saleId} is not null) <> (${t.parcelId} is not null)`),
    check("payments_amount_positive_ck", sql`${t.amount} > 0`),
  ],
);

export const cashMovements = pgTable(
  "cash_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    cashSessionId: uuid("cash_session_id").notNull(),
    paymentId: uuid("payment_id"),
    recordedByUserId: uuid("recorded_by_user_id").notNull(),
    kind: cashMovementKindEnum("kind").notNull(),
    direction: cashDirectionEnum("direction").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    note: varchar("note", { length: 500 }),
    occurredAt: timestamp("occurred_at", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("cash_movements_org_payment_uq")
      .on(t.organizationId, t.paymentId)
      .where(sql`${t.paymentId} is not null`),
    foreignKey({
      name: "cash_movements_session_org_fk",
      columns: [t.cashSessionId, t.organizationId],
      foreignColumns: [cashSessions.id, cashSessions.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "cash_movements_payment_org_fk",
      columns: [t.paymentId, t.organizationId],
      foreignColumns: [payments.id, payments.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "cash_movements_user_org_fk",
      columns: [t.recordedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    index("cash_movements_session_date_idx").on(t.cashSessionId, t.occurredAt),
    index("cash_movements_org_occurred_idx").on(t.organizationId, t.occurredAt),
    check("cash_movements_amount_positive_ck", sql`${t.amount} > 0`),
  ],
);

/* -------------------------------------------------------------------------- */
/*  Sync & Tenant Audit                                                       */
/* -------------------------------------------------------------------------- */

export const syncInbox = pgTable(
  "sync_inbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    deviceId: uuid("device_id").notNull(),
    eventId: uuid("event_id").notNull(),
    localSequence: bigint("local_sequence", { mode: "number" }).notNull(),
    eventType: varchar("event_type", { length: 80 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: syncInboxStatusEnum("status").notNull().default("accepted"),
    reasons: jsonb("reasons").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    occurredAt: timestamp("occurred_at", { withTimezone: true, mode: "date" }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true, mode: "date" }),
  },
  (t) => [
    unique("sync_inbox_device_event_uq").on(t.deviceId, t.eventId),
    unique("sync_inbox_device_sequence_uq").on(t.deviceId, t.localSequence),
    foreignKey({
      name: "sync_inbox_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    index("sync_inbox_org_status_received_idx").on(t.organizationId, t.status, t.receivedAt),
    check("sync_inbox_sequence_positive_ck", sql`${t.localSequence} > 0`),
    check("sync_inbox_event_type_nonempty_ck", sql`btrim(${t.eventType}) <> ''`),
  ],
);

export const syncChanges = pgTable(
  "sync_changes",
  {
    cursor: bigint("cursor", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id"),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: uuid("entity_id").notNull(),
    operation: syncChangeOperationEnum("operation").notNull().default("upsert"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "sync_changes_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    index("sync_changes_org_cursor_idx").on(t.organizationId, t.cursor),
    index("sync_changes_org_agency_cursor_idx").on(t.organizationId, t.agencyId, t.cursor),
    check("sync_changes_entity_type_nonempty_ck", sql`btrim(${t.entityType}) <> ''`),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id"),
    actorUserId: uuid("actor_user_id"),
    deviceId: uuid("device_id"),
    platformAdminId: uuid("platform_admin_id").references(() => platformAdmins.id, {
      onDelete: "restrict",
    }),
    action: auditActionEnum("action").notNull(),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: uuid("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    occurredAt: timestamp("occurred_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "audit_logs_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "audit_logs_actor_org_fk",
      columns: [t.actorUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "audit_logs_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    index("audit_logs_org_entity_idx").on(t.organizationId, t.entityType, t.entityId),
    index("audit_logs_org_occurred_idx").on(t.organizationId, t.occurredAt),
    index("audit_logs_org_agency_occurred_idx").on(t.organizationId, t.agencyId, t.occurredAt),
    check("audit_logs_entity_type_nonempty_ck", sql`btrim(${t.entityType}) <> ''`),
  ],
);
