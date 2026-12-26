import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "."),
      "server-only": resolve(import.meta.dirname, "lib/server/__tests__/server-only-stub.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["lib/server/__tests__/**/*.test.ts"],
  },
});
