#!/usr/bin/env node
/**
 * Paso previo a `next build`: baja el contenido editorial de la API de la plataforma, lo valida
 * y deja listos `.content/snapshot.json`, `public/media/*` y `public/_redirects` (spec 0001 § 4).
 *
 * Variables de entorno, solo de build (no llevan NEXT_PUBLIC_):
 *   LANDING_CONTENT_API_URL    Origen de la API. Por defecto NEXT_PUBLIC_API_URL y, si no, la de
 *                              producción. En staging se fija a la API de staging.
 *   LANDING_CONTENT_REQUIRED   Por defecto 1: si la API no responde, el build falla y queda en
 *                              línea la versión anterior. 0 genera el sitio sin contenido editorial
 *                              (útil en local). Los datos inválidos fallan siempre.
 */
import { fileURLToPath } from "node:url";

import { ContentError, runPipeline } from "../src/lib/editorial/pipeline.mjs";

const DEFAULT_API_URL = "https://api.axtroos.com";

const apiUrl = (
  process.env.LANDING_CONTENT_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  DEFAULT_API_URL
).replace(/\/+$/, "");
const required = !["0", "false"].includes((process.env.LANDING_CONTENT_REQUIRED ?? "1").trim());
const root = fileURLToPath(new URL("..", import.meta.url));

console.log(`[contenido] API: ${apiUrl} (${required ? "obligatoria" : "opcional"})`);

try {
  const result = await runPipeline({ apiUrl, required, root });
  for (const warning of result.warnings) console.warn(`[contenido] aviso: ${warning}`);
  if (result.skipped) {
    console.log("[contenido] Sitio sin contenido editorial ni textos legales: no publicar este build.");
  } else {
    console.log(
      `[contenido] OK: ${result.posts} publicaciones, ${result.stories} casos, ` +
        `${result.reviews} reseñas, ${result.redirects} redirecciones, ${result.images} imágenes.`,
    );
  }
} catch (error) {
  if (!(error instanceof ContentError)) throw error;
  console.error("[contenido] El build se detiene: el contenido no es publicable.");
  for (const problem of error.problems) console.error(`  - ${problem}`);
  process.exit(1);
}
