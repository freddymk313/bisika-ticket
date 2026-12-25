import "dotenv/config";
import { defineConfig } from "drizzle-kit";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL manquant. Définissez-le dans packages/database/.env avant de générer/appliquer les migrations PostgreSQL."
  );
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/postgres/index.ts",
  out: "./migrations/postgres",
  dbCredentials: {
    // Neon unpooled/direct URL is preferred for migration execution.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  },
  strict: true,
  verbose: true,
});
