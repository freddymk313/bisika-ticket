import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  driver: "expo",
  schema: "./src/schema/sqlite/index.ts",
  out: "./migrations/sqlite",
  strict: true,
  verbose: true,
});
