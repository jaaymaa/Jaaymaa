import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "@db": path.resolve(import.meta.dirname, "./db"),
      "server-only": path.resolve(import.meta.dirname, "./src/lib/__mocks__/empty.ts"),
    },
  },
});
