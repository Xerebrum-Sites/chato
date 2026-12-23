#!/usr/bin/env node
/**
 * Paso posterior a `next build`: agrega a `out/_headers` la caché de larga duración de `/media/*`
 * y `/og/*` (spec 0001 § 9), solo para las carpetas que el build llenó de archivos. Sin contenido
 * editorial no toca nada, y `out/` queda idéntico al de antes.
 *
 * Se hace sobre `out/_headers` y no sobre `public/_headers` porque ese archivo se versiona en
 * `main` pero no en `staging`: editarlo en una rama daría un conflicto al promover.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { withContentHeaders } from "../src/lib/editorial/headers.mjs";

const out = join(fileURLToPath(new URL("..", import.meta.url)), "out");
if (!existsSync(out)) {
  console.error("[headers] No existe out/: ¿falló `next build`?");
  process.exit(1);
}

// Una carpeta vacía (snapshot sin imágenes) no cuenta: sin contenido, `out/` no cambia.
const hasFiles = (folder) => existsSync(join(out, folder)) && readdirSync(join(out, folder)).length > 0;
const folders = ["/media", "/og"].filter(hasFiles);
if (folders.length === 0) {
  console.log("[headers] Sin /media ni /og: out/_headers queda como está.");
  process.exit(0);
}

const file = join(out, "_headers");
const before = existsSync(file) ? readFileSync(file, "utf8") : "";
const after = withContentHeaders(before, folders);
if (after !== before) writeFileSync(file, after);
console.log(`[headers] Caché inmutable para ${folders.map((f) => `${f}/*`).join(" y ")} en out/_headers.`);
