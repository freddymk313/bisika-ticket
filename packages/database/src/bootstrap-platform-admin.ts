/**
 * Controlled CLI bootstrap script for creating the initial Bisika platform administrator.
 *
 * Security rules:
 * - Never expose this logic via a public HTTP endpoint.
 * - Reads all credentials strictly from environment variables (never hardcoded).
 * - Uses the migration/owner connection (DATABASE_URL_UNPOOLED) or explicit DATABASE_URL.
 * - Refuses weak passwords (< 12 chars) and refuses to overwrite an existing admin account.
 * - Never prints passwords, salts, or hashes to stdout/stderr.
 *
 * Usage:
 *   PLATFORM_ADMIN_EMAIL=ops@bisika.cd \
 *   PLATFORM_ADMIN_NAME="Admin Bisika" \
 *   PLATFORM_ADMIN_PASSWORD="<strong-secret>" \
 *   PLATFORM_ADMIN_ROLE=super_admin \
 *   DATABASE_URL_UNPOOLED="postgresql://..." \
 *   npx tsx packages/database/src/bootstrap-platform-admin.ts
 */
import { randomBytes, scrypt, type ScryptOptions } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { z } from "zod";
import { platformRoleSchema } from "./authorization";
import * as schema from "./schema/postgres/index";

const SCRYPT_PARAMS = Object.freeze({
  N: 65_536,
  r: 8,
  p: 2,
  dkLen: 64,
  saltBytes: 16,
  maxMemoryBytes: 128 * 1024 * 1024,
});

const envSchema = z.object({
  DATABASE_URL_UNPOOLED: z.string().min(1).optional(),
  DATABASE_URL: z.string().min(1).optional(),
  PLATFORM_ADMIN_EMAIL: z.string().trim().email().max(180),
  PLATFORM_ADMIN_NAME: z.string().trim().min(2).max(160),
  PLATFORM_ADMIN_PASSWORD: z.string().min(12).max(1024),
  PLATFORM_ADMIN_ROLE: platformRoleSchema.default("super_admin"),
});

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

async function hashPasswordV1(plainPassword: string): Promise<string> {
  if (plainPassword.includes("\0") || Buffer.byteLength(plainPassword, "utf8") > 1024) {
    throw new Error("Mot de passe invalide.");
  }
  const { N, r, p, dkLen, saltBytes, maxMemoryBytes } = SCRYPT_PARAMS;
  const salt = randomBytes(saltBytes);
  const derived = await scryptAsync(plainPassword, salt, dkLen, {
    N,
    r,
    p,
    maxmem: maxMemoryBytes,
  });
  return `v1$scrypt$N=${N},r=${r},p=${p},dk=${dkLen}$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

async function main() {
  const parsed = envSchema.safeParse({
    DATABASE_URL_UNPOOLED: process.env.DATABASE_URL_UNPOOLED || undefined,
    DATABASE_URL: process.env.DATABASE_URL || undefined,
    PLATFORM_ADMIN_EMAIL: process.env.PLATFORM_ADMIN_EMAIL,
    PLATFORM_ADMIN_NAME: process.env.PLATFORM_ADMIN_NAME,
    PLATFORM_ADMIN_PASSWORD: process.env.PLATFORM_ADMIN_PASSWORD,
    PLATFORM_ADMIN_ROLE: process.env.PLATFORM_ADMIN_ROLE || undefined,
  });

  if (!parsed.success) {
    console.error(
      "Parametres invalides. Verifiez PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_NAME, PLATFORM_ADMIN_PASSWORD (min 12 caracteres) et PLATFORM_ADMIN_ROLE.",
    );
    process.exitCode = 1;
    return;
  }

  const connectionString = parsed.data.DATABASE_URL_UNPOOLED ?? parsed.data.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL_UNPOOLED (recommande) ou DATABASE_URL est requis.");
    process.exitCode = 1;
    return;
  }

  const emailNormalized = parsed.data.PLATFORM_ADMIN_EMAIL.toLowerCase();
  const requiresSsl =
    connectionString.includes("sslmode=require") || connectionString.includes(".neon.tech");

  const pool = new Pool({
    connectionString,
    max: 1,
    ssl: requiresSsl ? { rejectUnauthorized: true } : undefined,
  });

  try {
    const db = drizzle(pool, { schema });
    const existing = await db
      .select({ id: schema.platformAdmins.id })
      .from(schema.platformAdmins)
      .where(eq(sql`lower(${schema.platformAdmins.email})`, emailNormalized))
      .limit(1);

    if (existing.length > 0) {
      console.error("Un administrateur plateforme existe deja avec cette adresse e-mail.");
      process.exitCode = 1;
      return;
    }

    const passwordHash = await hashPasswordV1(parsed.data.PLATFORM_ADMIN_PASSWORD);

    const [created] = await db
      .insert(schema.platformAdmins)
      .values({
        email: emailNormalized,
        fullName: parsed.data.PLATFORM_ADMIN_NAME,
        passwordHash,
        role: parsed.data.PLATFORM_ADMIN_ROLE,
        status: "active",
      })
      .returning({
        id: schema.platformAdmins.id,
        email: schema.platformAdmins.email,
        role: schema.platformAdmins.role,
      });

    if (created) {
      await db.insert(schema.platformAuditLogs).values({
        platformAdminId: created.id,
        action: "create",
        entityType: "platform_admin",
        entityId: created.id,
        metadata: { source: "cli_bootstrap", role: created.role },
      });
      console.log(`Administrateur plateforme cree (${created.role}): ${created.email}`);
    }
  } finally {
    await pool.end();
  }
}

void main().catch((error) => {
  console.error("Echec du bootstrap administrateur plateforme:", error instanceof Error ? error.message : "erreur");
  process.exitCode = 1;
});
