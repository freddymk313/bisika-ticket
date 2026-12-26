import { relations } from "drizzle-orm";
import {
  platformAdmins,
  platformSessions,
  platformAuditLogs,
  organizations,
  agencies,
  users,
  userAgencies,
  authSessions,
  passwordResetTokens,
  devices,
  deviceTokens,
  locations,
  routes,
  routeFares,
  vehicles,
  drivers,
  departures,
  departureCapacityAllocations,
  sales,
  tickets,
  ticketReprints,
  parcels,
  parcelEvents,
  payments,
  cashSessions,
  cashMovements,
  syncInbox,
  syncChanges,
  auditLogs,
} from "./index";

export const platformAdminsRelations = relations(platformAdmins, ({ many }) => ({
  sessions: many(platformSessions),
  auditLogs: many(platformAuditLogs),
  tenantAuditActions: many(auditLogs),
}));

export const platformSessionsRelations = relations(platformSessions, ({ one }) => ({
  admin: one(platformAdmins, {
    fields: [platformSessions.platformAdminId],
    references: [platformAdmins.id],
  }),
}));

export const platformAuditLogsRelations = relations(platformAuditLogs, ({ one }) => ({
  admin: one(platformAdmins, {
    fields: [platformAuditLogs.platformAdminId],
    references: [platformAdmins.id],
  }),
}));

export const organizationsRelations = relations(organizations, ({ many }) => ({
  agencies: many(agencies),
  users: many(users),
  devices: many(devices),
  locations: many(locations),
  routes: many(routes),
  vehicles: many(vehicles),
  drivers: many(drivers),
  departures: many(departures),
  sales: many(sales),
  parcels: many(parcels),
  cashSessions: many(cashSessions),
  auditLogs: many(auditLogs),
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
  auditLogs: many(auditLogs),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [users.organizationId],
    references: [organizations.id],
  }),
  agencyAssignments: many(userAgencies),
  authSessions: many(authSessions),
  passwordResetTokens: many(passwordResetTokens),
  sales: many(sales, { relationName: "saleAgent" }),
  parcelEvents: many(parcelEvents),
  cashSessions: many(cashSessions, { relationName: "cashSessionOpenedBy" }),
  ticketReprints: many(ticketReprints),
}));

export const userAgenciesRelations = relations(userAgencies, ({ one }) => ({
  organization: one(organizations, {
    fields: [userAgencies.organizationId],
    references: [organizations.id],
  }),
  user: one(users, { fields: [userAgencies.userId], references: [users.id] }),
  agency: one(agencies, { fields: [userAgencies.agencyId], references: [agencies.id] }),
}));

export const authSessionsRelations = relations(authSessions, ({ one }) => ({
  organization: one(organizations, {
    fields: [authSessions.organizationId],
    references: [organizations.id],
  }),
  user: one(users, { fields: [authSessions.userId], references: [users.id] }),
  activeAgency: one(agencies, {
    fields: [authSessions.activeAgencyId],
    references: [agencies.id],
  }),
}));

export const passwordResetTokensRelations = relations(passwordResetTokens, ({ one }) => ({
  organization: one(organizations, {
    fields: [passwordResetTokens.organizationId],
    references: [organizations.id],
  }),
  user: one(users, { fields: [passwordResetTokens.userId], references: [users.id] }),
}));

export const devicesRelations = relations(devices, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [devices.organizationId],
    references: [organizations.id],
  }),
  agency: one(agencies, { fields: [devices.agencyId], references: [agencies.id] }),
  tokens: many(deviceTokens),
  departuresAllocations: many(departureCapacityAllocations),
  sales: many(sales),
  parcels: many(parcels),
  syncEvents: many(syncInbox),
  ticketReprints: many(ticketReprints),
}));

export const deviceTokensRelations = relations(deviceTokens, ({ one }) => ({
  organization: one(organizations, {
    fields: [deviceTokens.organizationId],
    references: [organizations.id],
  }),
  device: one(devices, { fields: [deviceTokens.deviceId], references: [devices.id] }),
  issuedBy: one(users, { fields: [deviceTokens.issuedByUserId], references: [users.id] }),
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

export const routeFaresRelations = relations(routeFares, ({ one }) => ({
  organization: one(organizations, {
    fields: [routeFares.organizationId],
    references: [organizations.id],
  }),
  route: one(routes, { fields: [routeFares.routeId], references: [routes.id] }),
}));

export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [vehicles.organizationId],
    references: [organizations.id],
  }),
  homeAgency: one(agencies, { fields: [vehicles.homeAgencyId], references: [agencies.id] }),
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
  confirmedBy: one(users, {
    fields: [departures.confirmedByUserId],
    references: [users.id],
    relationName: "departureConfirmedBy",
  }),
  arrivedBy: one(users, {
    fields: [departures.arrivedByUserId],
    references: [users.id],
    relationName: "departureArrivedBy",
  }),
  closedBy: one(users, {
    fields: [departures.closedByUserId],
    references: [users.id],
    relationName: "departureClosedBy",
  }),
  cancelledBy: one(users, {
    fields: [departures.cancelledByUserId],
    references: [users.id],
    relationName: "departureCancelledBy",
  }),
  allocations: many(departureCapacityAllocations),
  sales: many(sales),
  tickets: many(tickets),
  parcels: many(parcels),
}));

export const departureCapacityAllocationsRelations = relations(
  departureCapacityAllocations,
  ({ one }) => ({
    organization: one(organizations, {
      fields: [departureCapacityAllocations.organizationId],
      references: [organizations.id],
    }),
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
  organization: one(organizations, {
    fields: [sales.organizationId],
    references: [organizations.id],
  }),
  agency: one(agencies, { fields: [sales.agencyId], references: [agencies.id] }),
  departure: one(departures, { fields: [sales.departureId], references: [departures.id] }),
  device: one(devices, { fields: [sales.deviceId], references: [devices.id] }),
  agent: one(users, {
    fields: [sales.agentUserId],
    references: [users.id],
    relationName: "saleAgent",
  }),
  reviewedBy: one(users, {
    fields: [sales.reviewedByUserId],
    references: [users.id],
    relationName: "saleReviewedBy",
  }),
  cancelledBy: one(users, {
    fields: [sales.cancelledByUserId],
    references: [users.id],
    relationName: "saleCancelledBy",
  }),
  refundedBy: one(users, {
    fields: [sales.refundedByUserId],
    references: [users.id],
    relationName: "saleRefundedBy",
  }),
  tickets: many(tickets),
  payments: many(payments),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [tickets.organizationId],
    references: [organizations.id],
  }),
  sale: one(sales, { fields: [tickets.saleId], references: [sales.id] }),
  departure: one(departures, { fields: [tickets.departureId], references: [departures.id] }),
  device: one(devices, { fields: [tickets.issuedByDeviceId], references: [devices.id] }),
  cancelledBy: one(users, { fields: [tickets.cancelledByUserId], references: [users.id] }),
  reprints: many(ticketReprints),
}));

export const ticketReprintsRelations = relations(ticketReprints, ({ one }) => ({
  organization: one(organizations, {
    fields: [ticketReprints.organizationId],
    references: [organizations.id],
  }),
  ticket: one(tickets, { fields: [ticketReprints.ticketId], references: [tickets.id] }),
  device: one(devices, { fields: [ticketReprints.deviceId], references: [devices.id] }),
  printedBy: one(users, { fields: [ticketReprints.printedByUserId], references: [users.id] }),
}));

export const parcelsRelations = relations(parcels, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [parcels.organizationId],
    references: [organizations.id],
  }),
  agency: one(agencies, { fields: [parcels.agencyId], references: [agencies.id] }),
  departure: one(departures, { fields: [parcels.departureId], references: [departures.id] }),
  device: one(devices, { fields: [parcels.deviceId], references: [devices.id] }),
  recordedBy: one(users, { fields: [parcels.recordedByUserId], references: [users.id] }),
  destination: one(locations, {
    fields: [parcels.destinationLocationId],
    references: [locations.id],
  }),
  events: many(parcelEvents),
  payments: many(payments),
}));

export const parcelEventsRelations = relations(parcelEvents, ({ one }) => ({
  organization: one(organizations, {
    fields: [parcelEvents.organizationId],
    references: [organizations.id],
  }),
  parcel: one(parcels, { fields: [parcelEvents.parcelId], references: [parcels.id] }),
  device: one(devices, { fields: [parcelEvents.deviceId], references: [devices.id] }),
  actor: one(users, { fields: [parcelEvents.actorUserId], references: [users.id] }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  organization: one(organizations, {
    fields: [payments.organizationId],
    references: [organizations.id],
  }),
  agency: one(agencies, { fields: [payments.agencyId], references: [agencies.id] }),
  sale: one(sales, { fields: [payments.saleId], references: [sales.id] }),
  parcel: one(parcels, { fields: [payments.parcelId], references: [parcels.id] }),
  cashSession: one(cashSessions, {
    fields: [payments.cashSessionId],
    references: [cashSessions.id],
  }),
  device: one(devices, { fields: [payments.deviceId], references: [devices.id] }),
  recordedBy: one(users, { fields: [payments.recordedByUserId], references: [users.id] }),
}));

export const cashSessionsRelations = relations(cashSessions, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [cashSessions.organizationId],
    references: [organizations.id],
  }),
  agency: one(agencies, { fields: [cashSessions.agencyId], references: [agencies.id] }),
  device: one(devices, { fields: [cashSessions.deviceId], references: [devices.id] }),
  openedBy: one(users, {
    fields: [cashSessions.openedByUserId],
    references: [users.id],
    relationName: "cashSessionOpenedBy",
  }),
  closedBy: one(users, {
    fields: [cashSessions.closedByUserId],
    references: [users.id],
    relationName: "cashSessionClosedBy",
  }),
  movements: many(cashMovements),
  payments: many(payments),
}));

export const cashMovementsRelations = relations(cashMovements, ({ one }) => ({
  organization: one(organizations, {
    fields: [cashMovements.organizationId],
    references: [organizations.id],
  }),
  session: one(cashSessions, {
    fields: [cashMovements.cashSessionId],
    references: [cashSessions.id],
  }),
  payment: one(payments, { fields: [cashMovements.paymentId], references: [payments.id] }),
  recorder: one(users, { fields: [cashMovements.recordedByUserId], references: [users.id] }),
}));

export const syncInboxRelations = relations(syncInbox, ({ one }) => ({
  organization: one(organizations, {
    fields: [syncInbox.organizationId],
    references: [organizations.id],
  }),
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
  agency: one(agencies, { fields: [auditLogs.agencyId], references: [agencies.id] }),
  actor: one(users, { fields: [auditLogs.actorUserId], references: [users.id] }),
  device: one(devices, { fields: [auditLogs.deviceId], references: [devices.id] }),
  platformAdmin: one(platformAdmins, {
    fields: [auditLogs.platformAdminId],
    references: [platformAdmins.id],
  }),
}));
