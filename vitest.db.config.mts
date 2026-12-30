import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

/** Pruebas contra un Supabase local (npx supabase start). Borran y crean usuarios de prueba. */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/server-only.ts", import.meta.url)),
    },
  },
  test: { include: ["tests/db/**/*.test.ts"], env: loadEnv("", process.cwd(), ""), fileParallelism: false, testTimeout: 30_000, hookTimeout: 30_000 },
});
