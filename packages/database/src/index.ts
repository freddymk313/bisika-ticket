/**
 * Export central Postgres schema and local SQLite schema from explicit entrypoints.
 * Import the driver-specific entrypoint only in the corresponding runtime.
 */
export * as postgresSchema from "./schema/postgres/index";
export * as postgresRelations from "./schema/postgres/relations";
export * as sqliteSchema from "./schema/sqlite/index";
