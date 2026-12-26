import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

let cachedEnv: z.infer<typeof serverEnvSchema> | null = null;

export function getServerEnv() {
  if (cachedEnv) return cachedEnv;
  const parsed = serverEnvSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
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
