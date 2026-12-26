import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  APP_URL: z.string().url().optional(),
  TRUSTED_ORIGINS: z.string().optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

let cachedEnv: z.infer<typeof serverEnvSchema> | null = null;

export function getServerEnv() {
  if (cachedEnv) return cachedEnv;
  const parsed = serverEnvSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    APP_URL: process.env.APP_URL || undefined,
    TRUSTED_ORIGINS: process.env.TRUSTED_ORIGINS || undefined,
    NODE_ENV: process.env.NODE_ENV,
  });
  if (!parsed.success) {
    throw new Error("Configuration serveur invalide.");
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

export function getRequiredRuntimeDatabaseUrl(): string {
  const url = getServerEnv().DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL est requis pour les routes API backend (role PostgreSQL NOBYPASSRLS poole).",
    );
  }
  return url;
}

/**
 * Returns normalized exact origins (e.g. `https://app.bisika.cd`) allowed for
 * cookie-authenticated state-changing requests.
 */
export function getTrustedOrigins(): string[] {
  const env = getServerEnv();
  const candidates: string[] = [];

  if (env.APP_URL) {
    candidates.push(env.APP_URL);
  }
  if (env.TRUSTED_ORIGINS) {
    for (const part of env.TRUSTED_ORIGINS.split(",")) {
      const trimmed = part.trim();
      if (trimmed) candidates.push(trimmed);
    }
  }

  const normalized = new Set<string>();
  for (const raw of candidates) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        normalized.add(parsed.origin);
      }
    } catch {
      // Ignore invalid origin entries safely.
    }
  }

  return [...normalized];
}
