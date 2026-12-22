import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // «server-only» solo tiene sentido dentro de Next; en los tests se sustituye por un módulo vacío.
      "server-only": path.resolve(import.meta.dirname, "src/test/vacio.ts"),
    },
  },
  test: { include: ["src/**/*.test.ts"] },
});
