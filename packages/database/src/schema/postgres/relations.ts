import { relations } from "drizzle-orm";
import {
  organizations, agencies, users, userAgencies, devices, locations, routes,
  routeFares, vehicles, drivers, departures, departureCapacityAllocations,
  sales, tickets, parcels, parcelEvents, payments, cashSessions, cashMovements,
  syncInbox, syncChanges, auditLogs,
} from "./index";

export const organizationsRelations = relations(organizations, ({ many }) => ({
  agencies: many(agencies),
  users: many(users),
  devices: many(devices),
  routes: many(routes),
  vehicles: many(vehicles),
  departures: many(departures),
  sales: many(sales),
  parcels: many(parcels),
}));

export const agenciesRelations = relations(agencies, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [agencies.organizationId],
    references: [organizations.id],
  }),
  userAssignments: many(userAgencies),
  devices: many(devices),
  departures: many(departures),
  sales: many(sales),
  parcels: many(parcels),
  cashSessions: many(cashSessions),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [users.organizationId],
    references: [organizations.id],
  }),
  agencyAssignments: many(userAgencies),
  sales: many(sales),
  parcelEvents: many(parcelEvents),
  cashSessions: many(cashSessions),
}));

export const userAgenciesRelations = relations(userAgencies, ({ one }) => ({
  user: one(users, { fields: [userAgencies.userId], references: [users.id] }),
  agency: one(agencies, { fields: [userAgencies.agencyId], references: [agencies.id] }),
}));

export const devicesRelations = relations(devices, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [devices.organizationId],
    references: [organizations.id],
  }),
  agency: one(agencies, { fields: [devices.agencyId], references: [agencies.id] }),
  departuresAllocations: many(departureCapacityAllocations),
  sales: many(sales),
  parcels: many(parcels),
  syncEvents: many(syncInbox),
}));

export const routesRelations = relations(routes, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [routes.organizationId],
    references: [organizations.id],
  }),
  origin: one(locations, {
    fields: [routes.originLocationId],
    references: [locations.id],
    relationName: "routeOrigin",
  }),
  destination: one(locations, {
    fields: [routes.destinationLocationId],
    references: [locations.id],
    relationName: "routeDestination",
  }),
  fares: many(routeFares),
  departures: many(departures),
}));

export const locationsRelations = relations(locations, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [locations.organizationId],
    references: [organizations.id],
  }),
  originRoutes: many(routes, { relationName: "routeOrigin" }),
  destinationRoutes: many(routes, { relationName: "routeDestination" }),
}));

export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [vehicles.organizationId],
    references: [organizations.id],
  }),
  departures: many(departures),
}));

export const driversRelations = relations(drivers, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [drivers.organizationId],
    references: [organizations.id],
  }),
  departures: many(departures),
}));

export const departuresRelations = relations(departures, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [departures.organizationId],
    references: [organizations.id],
  }),
  agency: one(agencies, { fields: [departures.agencyId], references: [agencies.id] }),
  route: one(routes, { fields: [departures.routeId], references: [routes.id] }),
  vehicle: one(vehicles, { fields: [departures.vehicleId], references: [vehicles.id] }),
  driver: one(drivers, { fields: [departures.driverId], references: [drivers.id] }),
  allocations: many(departureCapacityAllocations),
  sales: many(sales),
  tickets: many(tickets),
  parcels: many(parcels),
}));

export const departureCapacityAllocationsRelations = relations(
  departureCapacityAllocations,
  ({ one }) => ({
    departure: one(departures, {
      fields: [departureCapacityAllocations.departureId],
      references: [departures.id],
    }),
    device: one(devices, {
      fields: [departureCapacityAllocations.deviceId],
      references: [devices.id],
    }),
  }),
);

export const salesRelations = relations(sales, ({ one, many }) => ({
  agency: one(agencies, { fields: [sales.agencyId], references: [agencies.id] }),
  departure: one(departures, { fields: [sales.departureId], references: [departures.id] }),
  device: one(devices, { fields: [sales.deviceId], references: [devices.id] }),
  agent: one(users, { fields: [sales.agentUserId], references: [users.id] }),
  tickets: many(tickets),
  payments: many(payments),
}));

export const ticketsRelations = relations(tickets, ({ one }) => ({
  sale: one(sales, { fields: [tickets.saleId], references: [sales.id] }),
  departure: one(departures, { fields: [tickets.departureId], references: [departures.id] }),
  device: one(devices, { fields: [tickets.issuedByDeviceId], references: [devices.id] }),
}));

export const parcelsRelations = relations(parcels, ({ one, many }) => ({
  agency: one(agencies, { fields: [parcels.agencyId], references: [agencies.id] }),
  departure: one(departures, { fields: [parcels.departureId], references: [departures.id] }),
  destination: one(locations, {
    fields: [parcels.destinationLocationId],
    references: [locations.id],
  }),
  events: many(parcelEvents),
  payments: many(payments),
}));

export const parcelEventsRelations = relations(parcelEvents, ({ one }) => ({
  parcel: one(parcels, { fields: [parcelEvents.parcelId], references: [parcels.id] }),
  device: one(devices, { fields: [parcelEvents.deviceId], references: [devices.id] }),
  actor: one(users, { fields: [parcelEvents.actorUserId], references: [users.id] }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  sale: one(sales, { fields: [payments.saleId], references: [sales.id] }),
  parcel: one(parcels, { fields: [payments.parcelId], references: [parcels.id] }),
  cashSession: one(cashSessions, {
    fields: [payments.cashSessionId],
    references: [cashSessions.id],
  }),
}));

export const cashSessionsRelations = relations(cashSessions, ({ one, many }) => ({
  agency: one(agencies, { fields: [cashSessions.agencyId], references: [agencies.id] }),
  device: one(devices, { fields: [cashSessions.deviceId], references: [devices.id] }),
  openedBy: one(users, { fields: [cashSessions.openedByUserId], references: [users.id] }),
  movements: many(cashMovements),
}));

export const cashMovementsRelations = relations(cashMovements, ({ one }) => ({
  session: one(cashSessions, {
    fields: [cashMovements.cashSessionId],
    references: [cashSessions.id],
  }),
  payment: one(payments, { fields: [cashMovements.paymentId], references: [payments.id] }),
  recorder: one(users, { fields: [cashMovements.recordedByUserId], references: [users.id] }),
}));

export const syncInboxRelations = relations(syncInbox, ({ one }) => ({
  device: one(devices, { fields: [syncInbox.deviceId], references: [devices.id] }),
}));

export const syncChangesRelations = relations(syncChanges, ({ one }) => ({
  organization: one(organizations, {
    fields: [syncChanges.organizationId],
    references: [organizations.id],
  }),
  agency: one(agencies, { fields: [syncChanges.agencyId], references: [agencies.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  organization: one(organizations, {
    fields: [auditLogs.organizationId],
    references: [organizations.id],
  }),
  actor: one(users, { fields: [auditLogs.actorUserId], references: [users.id] }),
}));
