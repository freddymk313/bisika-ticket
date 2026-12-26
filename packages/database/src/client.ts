import { Pool, type PoolConfig } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema/postgres/index";
import * as relations from "./schema/postgres/relations";

export * from "./auth-repository";
export const fullPostgresSchema = { ...schema, ...relations };
export { schema as postgresSchema };
export type BisikaPgDatabase = NodePgDatabase<typeof fullPostgresSchema>;
export type BisikaPgTransaction = Parameters<Parameters<BisikaPgDatabase["transaction"]>[0]>[0];

export interface CreateRuntimeDbOptions {
  /** Pooled runtime connection string (DATABASE_URL). Must use a NOBYPASSRLS role. */
  connectionString: string;
  maxConnections?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
  ssl?: PoolConfig["ssl"];
}

export interface BisikaRuntimeDb {
  pool: Pool;
  db: BisikaPgDatabase;
  close(): Promise<void>;
}

/**
 * Creates a pooled PostgreSQL runtime client compatible with Neon transaction pooling.
 * Never pass DATABASE_URL_UNPOOLED (migration owner credentials) to the web/API runtime.
 */
export function createRuntimeDatabase(options: CreateRuntimeDbOptions): BisikaRuntimeDb {
  if (!options.connectionString || options.connectionString.trim() === "") {
    throw new Error(
      "DATABASE_URL manquant. Configurez une connexion poolee avec un role NOBYPASSRLS.",
    );
  }

  const requiresSsl =
    options.connectionString.includes("sslmode=require") ||
    options.connectionString.includes(".neon.tech");

  const pool = new Pool({
    connectionString: options.connectionString,
    max: options.maxConnections ?? 10,
    idleTimeoutMillis: options.idleTimeoutMillis ?? 30_000,
    connectionTimeoutMillis: options.connectionTimeoutMillis ?? 10_000,
    ssl: options.ssl ?? (requiresSsl ? { rejectUnauthorized: true } : undefined),
  });

  const db = drizzle(pool, { schema: fullPostgresSchema });

  return {
    pool,
    db,
    async close() {
      await pool.end();
    },
  };
}
