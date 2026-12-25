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
]);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 80 }).notNull(),
    legalName: varchar("legal_name", { length: 180 }).notNull(),
    displayName: varchar("display_name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    email: varchar("email", { length: 180 }),
    timezone: varchar("timezone", { length: 64 }).notNull().default("Africa/Lubumbashi"),
    status: organizationStatusEnum("status").notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("organizations_slug_uq").on(t.slug),
    uniqueIndex("organizations_id_uq").on(t.id),
    check("organizations_slug_nonempty_ck", sql`${t.slug} <> ''`),
  ],
);

export const agencies = pgTable(
  "agencies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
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
    uniqueIndex("agencies_org_code_uq").on(t.organizationId, t.code),
    uniqueIndex("agencies_id_org_uq").on(t.id, t.organizationId),
    index("agencies_org_city_idx").on(t.organizationId, t.city),
    check("agencies_code_nonempty_ck", sql`${t.code} <> ''`),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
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
    uniqueIndex("users_org_email_uq").on(t.organizationId, sql`lower(${t.email})`),
    uniqueIndex("users_id_org_uq").on(t.id, t.organizationId),
    index("users_org_status_idx").on(t.organizationId, t.status),
  ],
);

export const userAgencies = pgTable(
  "user_agencies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    userId: uuid("user_id").notNull(),
    agencyId: uuid("agency_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("user_agencies_user_agency_uq").on(t.userId, t.agencyId),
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
    index("user_agencies_org_agency_idx").on(t.organizationId, t.agencyId),
  ],
);

export const devices = pgTable(
  "devices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    terminalCode: varchar("terminal_code", { length: 24 }).notNull(),
    installationId: uuid("installation_id").notNull(),
    label: varchar("label", { length: 100 }).notNull(),
    platform: devicePlatformEnum("platform").notNull().default("android"),
    status: deviceStatusEnum("status").notNull().default("active"),
    appVersion: varchar("app_version", { length: 32 }),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true, mode: "date" }),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("devices_org_terminal_code_uq").on(t.organizationId, t.terminalCode),
    uniqueIndex("devices_org_installation_uq").on(t.organizationId, t.installationId),
    uniqueIndex("devices_id_org_uq").on(t.id, t.organizationId),
    foreignKey({
      name: "devices_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
  ],
);

export const locations = pgTable(
  "locations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 16 }),
    name: varchar("name", { length: 120 }).notNull(),
    city: varchar("city", { length: 100 }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("locations_id_org_uq").on(t.id, t.organizationId),
    uniqueIndex("locations_org_code_uq").on(t.organizationId, t.code),
    index("locations_org_city_idx").on(t.organizationId, t.city),
  ],
);

export const routes = pgTable(
  "routes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 24 }).notNull(),
    originLocationId: uuid("origin_location_id").notNull(),
    destinationLocationId: uuid("destination_location_id").notNull(),
    estimatedMinutes: integer("estimated_minutes"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("routes_org_code_uq").on(t.organizationId, t.code),
    uniqueIndex("routes_id_org_uq").on(t.id, t.organizationId),
    uniqueIndex("routes_org_origin_destination_uq").on(t.organizationId, t.originLocationId, t.destinationLocationId),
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
    check("routes_different_locations_ck", sql`${t.originLocationId} <> ${t.destinationLocationId}`),
    check("routes_duration_positive_ck", sql`${t.estimatedMinutes} is null or ${t.estimatedMinutes} > 0`),
  ],
);

export const routeFares = pgTable(
  "route_fares",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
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
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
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
    uniqueIndex("vehicles_org_code_uq").on(t.organizationId, t.code),
    uniqueIndex("vehicles_org_plate_uq").on(t.organizationId, t.plateNumber),
    uniqueIndex("vehicles_id_org_uq").on(t.id, t.organizationId),
    foreignKey({
      name: "vehicles_home_agency_org_fk",
      columns: [t.homeAgencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    check("vehicles_capacity_positive_ck", sql`${t.capacity} > 0`),
  ],
);

export const drivers = pgTable(
  "drivers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    licenseNumber: varchar("license_number", { length: 64 }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("drivers_id_org_uq").on(t.id, t.organizationId),
    index("drivers_org_name_idx").on(t.organizationId, t.fullName),
  ],
);

export const departures = pgTable(
  "departures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    routeId: uuid("route_id").notNull(),
    vehicleId: uuid("vehicle_id").notNull(),
    driverId: uuid("driver_id"),
    reference: varchar("reference", { length: 48 }).notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true, mode: "date" }).notNull(),
    readyAt: timestamp("ready_at", { withTimezone: true, mode: "date" }),
    departedAt: timestamp("departed_at", { withTimezone: true, mode: "date" }),
    arrivedAt: timestamp("arrived_at", { withTimezone: true, mode: "date" }),
    closedAt: timestamp("closed_at", { withTimezone: true, mode: "date" }),
    status: departureStatusEnum("status").notNull().default("planned"),
    readyReason: departureReadyReasonEnum("ready_reason"),
    capacitySnapshot: integer("capacity_snapshot").notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("departures_org_reference_uq").on(t.organizationId, t.reference),
    uniqueIndex("departures_id_org_uq").on(t.id, t.organizationId),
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
    index("departures_org_scheduled_idx").on(t.organizationId, t.scheduledAt),
    index("departures_org_agency_status_idx").on(t.organizationId, t.agencyId, t.status),
    check("departures_capacity_positive_ck", sql`${t.capacitySnapshot} > 0`),
    check("departures_arrival_after_departure_ck", sql`${t.arrivedAt} is null or ${t.departedAt} is not null and ${t.arrivedAt} >= ${t.departedAt}`),
  ],
);

export const departureCapacityAllocations = pgTable(
  "departure_capacity_allocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    departureId: uuid("departure_id").notNull(),
    deviceId: uuid("device_id").notNull(),
    rangeStart: integer("range_start").notNull(),
    rangeEnd: integer("range_end").notNull(),
    consumedCount: integer("consumed_count").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("departure_allocations_departure_device_uq").on(t.departureId, t.deviceId),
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
    check("departure_allocations_range_ck", sql`${t.rangeStart} > 0 and ${t.rangeEnd} >= ${t.rangeStart}`),
    check("departure_allocations_consumed_ck", sql`${t.consumedCount} >= 0 and ${t.consumedCount} <= (${t.rangeEnd} - ${t.rangeStart} + 1)`),
  ],
);

export const sales = pgTable(
  "sales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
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
    currency: currencyEnum("currency").notNull(),
    totalAmount: bigint("total_amount", { mode: "number" }).notNull(),
    clientOccurredAt: timestamp("client_occurred_at", { withTimezone: true, mode: "date" }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("sales_org_reference_uq").on(t.organizationId, t.reference),
    uniqueIndex("sales_device_client_sale_uq").on(t.deviceId, t.clientSaleId),
    uniqueIndex("sales_device_sequence_uq").on(t.deviceId, t.localSequence),
    uniqueIndex("sales_id_org_uq").on(t.id, t.organizationId),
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
    check("sales_total_nonnegative_ck", sql`${t.totalAmount} >= 0`),
    check("sales_local_sequence_positive_ck", sql`${t.localSequence} > 0`),
  ],
);

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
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
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("tickets_org_reference_uq").on(t.organizationId, t.reference),
    uniqueIndex("tickets_departure_boarding_order_uq").on(t.departureId, t.boardingOrder),
    foreignKey({
      name: "tickets_sale_org_fk",
      columns: [t.saleId, t.organizationId],
      foreignColumns: [sales.id, sales.organizationId],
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
    check("tickets_boarding_order_positive_ck", sql`${t.boardingOrder} > 0`),
    check("tickets_fare_nonnegative_ck", sql`${t.fareAmount} >= 0`),
    check("tickets_passenger_name_nonempty_ck", sql`${t.passengerName} <> ''`),
  ],
);

export const parcels = pgTable(
  "parcels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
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
    receivedAt: timestamp("received_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
    handedOverAt: timestamp("handed_over_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("parcels_org_reference_uq").on(t.organizationId, t.reference),
    uniqueIndex("parcels_device_client_parcel_uq").on(t.deviceId, t.clientParcelId),
    uniqueIndex("parcels_device_sequence_uq").on(t.deviceId, t.localSequence),
    uniqueIndex("parcels_id_org_uq").on(t.id, t.organizationId),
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
    check("parcels_fee_nonnegative_ck", sql`${t.feeAmount} >= 0`),
    check("parcels_weight_positive_ck", sql`${t.weightGrams} is null or ${t.weightGrams} > 0`),
    check("parcels_handed_over_timestamp_ck", sql`${t.handedOverAt} is null or ${t.status} = 'handed_over'`),
  ],
);

export const parcelEvents = pgTable(
  "parcel_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    parcelId: uuid("parcel_id").notNull(),
    deviceId: uuid("device_id").notNull(),
    actorUserId: uuid("actor_user_id").notNull(),
    status: parcelStatusEnum("status").notNull(),
    locationLabel: varchar("location_label", { length: 160 }).notNull(),
    note: varchar("note", { length: 500 }),
    clientOccurredAt: timestamp("client_occurred_at", { withTimezone: true, mode: "date" }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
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
  ],
);

export const cashSessions = pgTable(
  "cash_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionGroupId: uuid("session_group_id").notNull(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    deviceId: uuid("device_id").notNull(),
    openedByUserId: uuid("opened_by_user_id").notNull(),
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
    uniqueIndex("cash_sessions_group_currency_uq").on(t.organizationId, t.sessionGroupId, t.currency),
    uniqueIndex("cash_sessions_id_org_uq").on(t.id, t.organizationId),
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
      name: "cash_sessions_user_org_fk",
      columns: [t.openedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    uniqueIndex("cash_sessions_one_open_currency_uq")
      .on(t.organizationId, t.agencyId, t.deviceId, t.openedByUserId, t.currency)
      .where(sql`${t.closedAt} is null`),
    check("cash_sessions_opening_nonnegative_ck", sql`${t.openingAmount} >= 0`),
    check("cash_sessions_close_fields_ck", sql`${t.closedAt} is null or (${t.expectedAmount} is not null and ${t.countedAmount} is not null and ${t.varianceAmount} is not null)`),
    check("cash_sessions_variance_ck", sql`${t.varianceAmount} is null or ${t.varianceAmount} = ${t.countedAmount} - ${t.expectedAmount}`),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id").notNull(),
    saleId: uuid("sale_id"),
    parcelId: uuid("parcel_id"),
    cashSessionId: uuid("cash_session_id"),
    deviceId: uuid("device_id").notNull(),
    recordedByUserId: uuid("recorded_by_user_id").notNull(),
    method: paymentMethodEnum("method").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    currency: currencyEnum("currency").notNull(),
    externalReference: varchar("external_reference", { length: 120 }),
    paidAt: timestamp("paid_at", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      name: "payments_agency_org_fk",
      columns: [t.agencyId, t.organizationId],
      foreignColumns: [agencies.id, agencies.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_sale_org_fk",
      columns: [t.saleId, t.organizationId],
      foreignColumns: [sales.id, sales.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_parcel_org_fk",
      columns: [t.parcelId, t.organizationId],
      foreignColumns: [parcels.id, parcels.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_cash_session_org_fk",
      columns: [t.cashSessionId, t.organizationId],
      foreignColumns: [cashSessions.id, cashSessions.organizationId],
    }).onDelete("restrict"),
    foreignKey({
      name: "payments_recorder_org_fk",
      columns: [t.recordedByUserId, t.organizationId],
      foreignColumns: [users.id, users.organizationId],
    }).onDelete("restrict"),
    check("payments_single_parent_ck", sql`(${t.saleId} is not null) <> (${t.parcelId} is not null)`),
    check("payments_amount_positive_ck", sql`${t.amount} > 0`),
    uniqueIndex("payments_org_method_external_ref_uq")
      .on(t.organizationId, t.method, t.externalReference)
      .where(sql`${t.externalReference} is not null`),
    index("payments_org_paid_at_idx").on(t.organizationId, t.paidAt),
  ],
);



export const cashMovements = pgTable(
  "cash_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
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
    check("cash_movements_amount_positive_ck", sql`${t.amount} > 0`),
    index("cash_movements_session_date_idx").on(t.cashSessionId, t.occurredAt),
  ],
);

export const syncInbox = pgTable(
  "sync_inbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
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
    uniqueIndex("sync_inbox_device_event_uq").on(t.deviceId, t.eventId),
    uniqueIndex("sync_inbox_device_sequence_uq").on(t.deviceId, t.localSequence),
    foreignKey({
      name: "sync_inbox_device_org_fk",
      columns: [t.deviceId, t.organizationId],
      foreignColumns: [devices.id, devices.organizationId],
    }).onDelete("restrict"),
    index("sync_inbox_org_received_idx").on(t.organizationId, t.receivedAt),
  ],
);

export const syncChanges = pgTable(
  "sync_changes",
  {
    cursor: bigint("cursor", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id"),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: uuid("entity_id").notNull(),
    operation: syncChangeOperationEnum("operation").notNull().default("upsert"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("sync_changes_org_cursor_idx").on(t.organizationId, t.cursor),
    index("sync_changes_org_agency_cursor_idx").on(t.organizationId, t.agencyId, t.cursor),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "restrict" }),
    agencyId: uuid("agency_id"),
    actorUserId: uuid("actor_user_id"),
    deviceId: uuid("device_id"),
    action: auditActionEnum("action").notNull(),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: uuid("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    occurredAt: timestamp("occurred_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_org_entity_idx").on(t.organizationId, t.entityType, t.entityId),
    index("audit_logs_org_occurred_idx").on(t.organizationId, t.occurredAt),
  ],
);
