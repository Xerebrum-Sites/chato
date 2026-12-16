import { defineConfig } from "vitest/config";

// Solo se prueba la lógica de src/lib/editorial/ (spec 0001 § 11); las páginas se verifican
// sobre el build con scripts/verify-seo.mjs.
export default defineConfig({
  test: {
    include: ["src/lib/editorial/**/*.test.{mjs,ts}"],
    environment: "node",
  },
});
