import "server-only";
import {
  createRuntimeDatabase,
  type BisikaRuntimeDb,
} from "@bisika/database/client";
import { verifyRuntimeRoleSafety } from "@bisika/database";
import { getRequiredRuntimeDatabaseUrl } from "./env";

declare global {
  var __bisikaRuntimeDb: BisikaRuntimeDb | undefined;
  var __bisikaRoleVerified: Promise<void> | undefined;
}

export function getRuntimeDatabase(): BisikaRuntimeDb {
  if (!globalThis.__bisikaRuntimeDb) {
    globalThis.__bisikaRuntimeDb = createRuntimeDatabase({
      connectionString: getRequiredRuntimeDatabaseUrl(),
    });
  }
  return globalThis.__bisikaRuntimeDb;
}

/**
 * Ensures the configured runtime PostgreSQL connection cannot bypass RLS.
 * Cached per process after first successful verification.
 */
export async function getVerifiedRuntimeDb() {
  const runtime = getRuntimeDatabase();
  if (!globalThis.__bisikaRoleVerified) {
    globalThis.__bisikaRoleVerified = verifyRuntimeRoleSafety(runtime.db).then(
      () => undefined,
      (error) => {
        globalThis.__bisikaRoleVerified = undefined;
        throw error;
      },
    );
  }
  await globalThis.__bisikaRoleVerified;
  return runtime.db;
}
