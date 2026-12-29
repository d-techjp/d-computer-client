import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Unit tests cover logic that needs no browser: URL/query helpers, stores, error mapping,
// and the zod schemas against the backend's OpenAPI contract.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
  },
});
