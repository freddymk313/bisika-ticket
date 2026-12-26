import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

/**
 * Device-local operational schema. IDs and foreign-key values are UUID strings.
 * Timestamp columns are Unix milliseconds. Money uses integer operational units:
 * CDF = whole FC, USD = cents (36 USD => 3600).
 *
 * This schema deliberately stores only data required for the assigned agency/device
 * to operate offline. Do not store password hashes or long-lived auth secrets here.
 * Runtime must enable:
 *   PRAGMA foreign_keys = ON;
 *   PRAGMA journal_mode = WAL;
 *   PRAGMA busy_timeout = 5000;
 */

export const localMeta = sqliteTable("local_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const localOrganizations = sqliteTable(
  "local_organizations",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    displayName: text("display_name").notNull(),
    tagline: text("tagline"),
    timezone: text("timezone").notNull().default("Africa/Lubumbashi"),
    status: text("status", { enum: ["active", "suspended"] }).notNull().default("active"),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [uniqueIndex("local_organizations_slug_uq").on(t.slug)],
);

export const localAgencies = sqliteTable(
  "local_agencies",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    city: text("city").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [uniqueIndex("local_agencies_org_code_uq").on(t.organizationId, t.code)],
);

export const localUsers = sqliteTable("local_users", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull(),
  fullName: text("full_name").notNull(),
  role: text("role", {
    enum: ["owner", "agency_manager", "ticket_agent", "parcel_agent", "cashier", "viewer"],
  }).notNull(),
  status: text("status", { enum: ["active", "disabled"] }).notNull(),
  lastValidatedAt: integer("last_validated_at", { mode: "timestamp_ms" }).notNull(),
});

export const localDevices = sqliteTable(
  "local_devices",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    agencyId: text("agency_id")
      .notNull()
      .references(() => localAgencies.id, { onDelete: "restrict" }),
    terminalCode: text("terminal_code").notNull(),
    installationId: text("installation_id").notNull(),
    status: text("status", { enum: ["active", "disabled", "retired"] }).notNull(),
    lastSyncAt: integer("last_sync_at", { mode: "timestamp_ms" }),
  },
  (t) => [
    uniqueIndex("local_devices_terminal_code_uq").on(t.organizationId, t.terminalCode),
    uniqueIndex("local_devices_installation_uq").on(t.organizationId, t.installationId),
  ],
);

export const localLocations = sqliteTable(
  "local_locations",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    code: text("code"),
    name: text("name").notNull(),
    city: text("city").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [uniqueIndex("local_locations_org_code_uq").on(t.organizationId, t.code)],
);

export const localRoutes = sqliteTable(
  "local_routes",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    code: text("code").notNull(),
    originLocationId: text("origin_location_id")
      .notNull()
      .references(() => localLocations.id),
    destinationLocationId: text("destination_location_id")
      .notNull()
      .references(() => localLocations.id),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [
    uniqueIndex("local_routes_org_code_uq").on(t.organizationId, t.code),
    check("local_routes_distinct_locations_ck", sql`${t.originLocationId} <> ${t.destinationLocationId}`),
  ],
);

export const localRouteFares = sqliteTable(
  "local_route_fares",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    routeId: text("route_id")
      .notNull()
      .references(() => localRoutes.id),
    currency: text("currency", { enum: ["CDF", "USD"] }).notNull(),
    amount: integer("amount").notNull(),
    effectiveFrom: integer("effective_from", { mode: "timestamp_ms" }).notNull(),
    effectiveTo: integer("effective_to", { mode: "timestamp_ms" }),
  },
  (t) => [
    index("local_route_fares_lookup_idx").on(t.organizationId, t.routeId, t.currency, t.effectiveFrom),
    check("local_route_fares_amount_positive_ck", sql`${t.amount} > 0`),
    check(
      "local_route_fares_dates_ck",
      sql`${t.effectiveTo} is null or ${t.effectiveTo} > ${t.effectiveFrom}`,
    ),
  ],
);

export const localVehicles = sqliteTable(
  "local_vehicles",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    code: text("code").notNull(),
    plateNumber: text("plate_number").notNull(),
    capacity: integer("capacity").notNull(),
    status: text("status", { enum: ["active", "maintenance", "inactive"] }).notNull(),
  },
  (t) => [
    uniqueIndex("local_vehicles_org_code_uq").on(t.organizationId, t.code),
    uniqueIndex("local_vehicles_org_plate_uq").on(t.organizationId, t.plateNumber),
    check("local_vehicles_capacity_positive_ck", sql`${t.capacity} > 0`),
  ],
);

export const localDrivers = sqliteTable(
  "local_drivers",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    licenseNumber: text("license_number"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [index("local_drivers_org_name_idx").on(t.organizationId, t.fullName)],
);

export const localDepartures = sqliteTable(
  "local_departures",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    agencyId: text("agency_id")
      .notNull()
      .references(() => localAgencies.id),
    routeId: text("route_id")
      .notNull()
      .references(() => localRoutes.id),
    vehicleId: text("vehicle_id")
      .notNull()
      .references(() => localVehicles.id),
    driverId: text("driver_id").references(() => localDrivers.id),
    reference: text("reference").notNull(),
    scheduledAt: integer("scheduled_at", { mode: "timestamp_ms" }).notNull(),
    readyAt: integer("ready_at", { mode: "timestamp_ms" }),
    departedAt: integer("departed_at", { mode: "timestamp_ms" }),
    confirmedByUserId: text("confirmed_by_user_id").references(() => localUsers.id),
    arrivedAt: integer("arrived_at", { mode: "timestamp_ms" }),
    closedAt: integer("closed_at", { mode: "timestamp_ms" }),
    status: text("status", {
      enum: ["planned", "loading", "ready_to_depart", "departed", "arrived", "cancelled", "closed"],
    }).notNull(),
    readyReason: text("ready_reason", { enum: ["capacity_reached", "scheduled_time_reached"] }),
    capacitySnapshot: integer("capacity_snapshot").notNull(),
    serverUpdatedAt: integer("server_updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("local_departures_org_reference_uq").on(t.organizationId, t.reference),
    check("local_departures_capacity_positive_ck", sql`${t.capacitySnapshot} > 0`),
    check(
      "local_departures_human_confirm_ck",
      sql`${t.departedAt} is null or ${t.confirmedByUserId} is not null`,
    ),
    index("local_departures_agency_time_idx").on(t.agencyId, t.scheduledAt),
  ],
);

export const localCapacityAllocations = sqliteTable(
  "local_capacity_allocations",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    departureId: text("departure_id")
      .notNull()
      .references(() => localDepartures.id),
    deviceId: text("device_id")
      .notNull()
      .references(() => localDevices.id),
    rangeStart: integer("range_start").notNull(),
    rangeEnd: integer("range_end").notNull(),
    consumedCount: integer("consumed_count").notNull().default(0),
  },
  (t) => [
    uniqueIndex("local_capacity_allocations_departure_device_uq").on(t.departureId, t.deviceId),
    check("local_capacity_allocations_range_ck", sql`${t.rangeStart} > 0 and ${t.rangeEnd} >= ${t.rangeStart}`),
    check(
      "local_capacity_allocations_consumed_ck",
      sql`${t.consumedCount} >= 0 and ${t.consumedCount} <= (${t.rangeEnd} - ${t.rangeStart} + 1)`,
    ),
  ],
);

export const localSales = sqliteTable(
  "local_sales",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    agencyId: text("agency_id")
      .notNull()
      .references(() => localAgencies.id),
    departureId: text("departure_id")
      .notNull()
      .references(() => localDepartures.id),
    deviceId: text("device_id")
      .notNull()
      .references(() => localDevices.id),
    agentUserId: text("agent_user_id")
      .notNull()
      .references(() => localUsers.id),
    clientSaleId: text("client_sale_id").notNull(),
    reference: text("reference").notNull(),
    localSequence: integer("local_sequence").notNull(),
    currency: text("currency", { enum: ["CDF", "USD"] }).notNull(),
    totalAmount: integer("total_amount").notNull(),
    status: text("status", { enum: ["paid", "cancelled", "refunded"] }).notNull().default("paid"),
    reviewStatus: text("review_status", { enum: ["clear", "requires_review", "reviewed"] })
      .notNull()
      .default("clear"),
    reviewReasons: text("review_reasons", { mode: "json" }).$type<string[]>().notNull().default([]),
    clientOccurredAt: integer("client_occurred_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("local_sales_device_client_sale_uq").on(t.deviceId, t.clientSaleId),
    uniqueIndex("local_sales_device_sequence_uq").on(t.deviceId, t.localSequence),
    uniqueIndex("local_sales_org_reference_uq").on(t.organizationId, t.reference),
    check("local_sales_total_nonnegative_ck", sql`${t.totalAmount} >= 0`),
    check("local_sales_sequence_positive_ck", sql`${t.localSequence} > 0`),
  ],
);

export const localTickets = sqliteTable(
  "local_tickets",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    saleId: text("sale_id")
      .notNull()
      .references(() => localSales.id),
    departureId: text("departure_id")
      .notNull()
      .references(() => localDepartures.id),
    issuedByDeviceId: text("issued_by_device_id")
      .notNull()
      .references(() => localDevices.id),
    reference: text("reference").notNull(),
    passengerName: text("passenger_name").notNull(),
    passengerPhone: text("passenger_phone"),
    boardingOrder: integer("boarding_order").notNull(),
    fareAmount: integer("fare_amount").notNull(),
    currency: text("currency", { enum: ["CDF", "USD"] }).notNull(),
    status: text("status", { enum: ["valid", "cancelled", "refunded"] }).notNull().default("valid"),
    reprintCount: integer("reprint_count").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("local_tickets_departure_order_uq").on(t.departureId, t.boardingOrder),
    uniqueIndex("local_tickets_reference_uq").on(t.organizationId, t.reference),
    check("local_tickets_order_positive_ck", sql`${t.boardingOrder} > 0`),
    check("local_tickets_fare_nonnegative_ck", sql`${t.fareAmount} >= 0`),
    check("local_tickets_reprint_nonnegative_ck", sql`${t.reprintCount} >= 0`),
  ],
);

export const localParcels = sqliteTable(
  "local_parcels",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    agencyId: text("agency_id")
      .notNull()
      .references(() => localAgencies.id),
    departureId: text("departure_id").references(() => localDepartures.id),
    deviceId: text("device_id")
      .notNull()
      .references(() => localDevices.id),
    recordedByUserId: text("recorded_by_user_id")
      .notNull()
      .references(() => localUsers.id),
    destinationLocationId: text("destination_location_id")
      .notNull()
      .references(() => localLocations.id),
    clientParcelId: text("client_parcel_id").notNull(),
    reference: text("reference").notNull(),
    localSequence: integer("local_sequence").notNull(),
    senderName: text("sender_name").notNull(),
    senderPhone: text("sender_phone").notNull(),
    recipientName: text("recipient_name").notNull(),
    recipientPhone: text("recipient_phone").notNull(),
    description: text("description").notNull(),
    weightGrams: integer("weight_grams"),
    feeAmount: integer("fee_amount").notNull(),
    feeCurrency: text("fee_currency", { enum: ["CDF", "USD"] }).notNull(),
    status: text("status", {
      enum: [
        "registered",
        "waiting_for_loading",
        "loaded",
        "in_transit",
        "arrived",
        "handed_over",
        "exception",
        "cancelled",
      ],
    }).notNull(),
    clientOccurredAt: integer("client_occurred_at", { mode: "timestamp_ms" }).notNull(),
    handedOverAt: integer("handed_over_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("local_parcels_device_client_id_uq").on(t.deviceId, t.clientParcelId),
    uniqueIndex("local_parcels_device_sequence_uq").on(t.deviceId, t.localSequence),
    uniqueIndex("local_parcels_reference_uq").on(t.organizationId, t.reference),
    check("local_parcels_fee_nonnegative_ck", sql`${t.feeAmount} >= 0`),
    check("local_parcels_sequence_positive_ck", sql`${t.localSequence} > 0`),
    check("local_parcels_weight_positive_ck", sql`${t.weightGrams} is null or ${t.weightGrams} > 0`),
    check(
      "local_parcels_loaded_requires_departure_ck",
      sql`${t.status} not in ('loaded', 'in_transit') or ${t.departureId} is not null`,
    ),
    check(
      "local_parcels_handed_over_timestamp_ck",
      sql`${t.handedOverAt} is null or ${t.status} = 'handed_over'`,
    ),
  ],
);

export const localParcelEvents = sqliteTable(
  "local_parcel_events",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    parcelId: text("parcel_id")
      .notNull()
      .references(() => localParcels.id),
    deviceId: text("device_id")
      .notNull()
      .references(() => localDevices.id),
    actorUserId: text("actor_user_id")
      .notNull()
      .references(() => localUsers.id),
    clientEventId: text("client_event_id").notNull(),
    status: text("status", {
      enum: [
        "registered",
        "waiting_for_loading",
        "loaded",
        "in_transit",
        "arrived",
        "handed_over",
        "exception",
        "cancelled",
      ],
    }).notNull(),
    locationLabel: text("location_label").notNull(),
    note: text("note"),
    clientOccurredAt: integer("client_occurred_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("local_parcel_events_device_client_event_uq").on(t.deviceId, t.clientEventId),
    index("local_parcel_events_parcel_time_idx").on(t.parcelId, t.clientOccurredAt),
  ],
);

export const localPayments = sqliteTable(
  "local_payments",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    agencyId: text("agency_id")
      .notNull()
      .references(() => localAgencies.id),
    saleId: text("sale_id").references(() => localSales.id),
    parcelId: text("parcel_id").references(() => localParcels.id),
    cashSessionId: text("cash_session_id").references(() => localCashSessions.id),
    deviceId: text("device_id")
      .notNull()
      .references(() => localDevices.id),
    recordedByUserId: text("recorded_by_user_id")
      .notNull()
      .references(() => localUsers.id),
    clientPaymentId: text("client_payment_id").notNull(),
    method: text("method", { enum: ["cash", "mobile_money", "bank_transfer", "other"] }).notNull(),
    amount: integer("amount").notNull(),
    currency: text("currency", { enum: ["CDF", "USD"] }).notNull(),
    externalReference: text("external_reference"),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("local_payments_device_client_payment_uq").on(t.deviceId, t.clientPaymentId),
    check("local_payments_single_parent_ck", sql`(${t.saleId} is not null) <> (${t.parcelId} is not null)`),
    check("local_payments_amount_positive_ck", sql`${t.amount} > 0`),
  ],
);

export const localCashSessions = sqliteTable(
  "local_cash_sessions",
  {
    id: text("id").primaryKey(),
    sessionGroupId: text("session_group_id").notNull(),
    organizationId: text("organization_id").notNull(),
    agencyId: text("agency_id")
      .notNull()
      .references(() => localAgencies.id),
    deviceId: text("device_id")
      .notNull()
      .references(() => localDevices.id),
    openedByUserId: text("opened_by_user_id")
      .notNull()
      .references(() => localUsers.id),
    closedByUserId: text("closed_by_user_id").references(() => localUsers.id),
    currency: text("currency", { enum: ["CDF", "USD"] }).notNull(),
    openingAmount: integer("opening_amount").notNull().default(0),
    expectedAmount: integer("expected_amount"),
    countedAmount: integer("counted_amount"),
    varianceAmount: integer("variance_amount"),
    closingNote: text("closing_note"),
    openedAt: integer("opened_at", { mode: "timestamp_ms" }).notNull(),
    closedAt: integer("closed_at", { mode: "timestamp_ms" }),
  },
  (t) => [
    uniqueIndex("local_cash_sessions_group_currency_uq").on(
      t.organizationId,
      t.sessionGroupId,
      t.currency,
    ),
    uniqueIndex("local_cash_sessions_one_open_uq")
      .on(t.organizationId, t.agencyId, t.deviceId, t.openedByUserId, t.currency)
      .where(sql`${t.closedAt} is null`),
    check("local_cash_sessions_opening_ck", sql`${t.openingAmount} >= 0`),
    check(
      "local_cash_sessions_close_fields_ck",
      sql`${t.closedAt} is null or (${t.expectedAmount} is not null and ${t.countedAmount} is not null and ${t.varianceAmount} is not null and ${t.closedByUserId} is not null)`,
    ),
    check(
      "local_cash_sessions_variance_ck",
      sql`${t.varianceAmount} is null or ${t.varianceAmount} = ${t.countedAmount} - ${t.expectedAmount}`,
    ),
    check(
      "local_cash_sessions_variance_note_ck",
      sql`${t.varianceAmount} is null or ${t.varianceAmount} = 0 or (${t.closingNote} is not null and trim(${t.closingNote}) <> '')`,
    ),
  ],
);

export const localCashMovements = sqliteTable(
  "local_cash_movements",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    cashSessionId: text("cash_session_id")
      .notNull()
      .references(() => localCashSessions.id),
    paymentId: text("payment_id").references(() => localPayments.id),
    recordedByUserId: text("recorded_by_user_id")
      .notNull()
      .references(() => localUsers.id),
    kind: text("kind", {
      enum: [
        "opening",
        "ticket_payment",
        "parcel_payment",
        "refund",
        "cash_in",
        "cash_out",
        "adjustment",
      ],
    }).notNull(),
    direction: text("direction", { enum: ["in", "out"] }).notNull(),
    amount: integer("amount").notNull(),
    note: text("note"),
    occurredAt: integer("occurred_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("local_cash_movements_payment_uq")
      .on(t.organizationId, t.paymentId)
      .where(sql`${t.paymentId} is not null`),
    check("local_cash_movements_amount_positive_ck", sql`${t.amount} > 0`),
    index("local_cash_movements_session_date_idx").on(t.cashSessionId, t.occurredAt),
  ],
);

export const syncOutbox = sqliteTable(
  "sync_outbox",
  {
    eventId: text("event_id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    deviceId: text("device_id")
      .notNull()
      .references(() => localDevices.id),
    localSequence: integer("local_sequence").notNull(),
    eventType: text("event_type").notNull(),
    payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    status: text("status", {
      enum: ["pending", "sending", "synced", "requires_review", "quarantined", "rejected"],
    })
      .notNull()
      .default("pending"),
    attemptCount: integer("attempt_count").notNull().default(0),
    nextAttemptAt: integer("next_attempt_at", { mode: "timestamp_ms" }),
    lastError: text("last_error"),
    occurredAt: integer("occurred_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    syncedAt: integer("synced_at", { mode: "timestamp_ms" }),
  },
  (t) => [
    uniqueIndex("sync_outbox_device_sequence_uq").on(t.deviceId, t.localSequence),
    index("sync_outbox_pending_idx").on(t.status, t.nextAttemptAt),
    check("sync_outbox_sequence_positive_ck", sql`${t.localSequence} > 0`),
  ],
);

export const syncState = sqliteTable("sync_state", {
  key: text("key").primaryKey(),
  cursor: text("cursor"),
  lastSuccessfulPullAt: integer("last_successful_pull_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});
