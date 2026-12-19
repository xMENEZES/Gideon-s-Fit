import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Testes de segurança (gb-revisor): falham enquanto a falha existir. Rodam contra o app LOCAL e o
// Supabase de HOMOLOGAÇÃO (ver tests/security/_env.mjs), com as contas criadas por
// tests/security/setup-contas.mjs. Não fazem parte do `npm test` do CI.
// Uso: npx vitest run -c vitest.security.config.mts tests/security/<arquivo>.test.ts
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/security/**/*.test.ts"],
    environment: "node",
    testTimeout: 120_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});
