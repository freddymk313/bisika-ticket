import "dotenv/config";
import { defineConfig } from "drizzle-kit";

const migrationUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/postgres/index.ts",
  out: "./migrations/postgres",
  ...(migrationUrl
    ? {
        dbCredentials: {
          // Prefer Neon direct/unpooled connection with migration-owner privileges.
          url: migrationUrl,
        },
      }
    : {}),
  strict: true,
  verbose: true,
});
