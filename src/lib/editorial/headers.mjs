/**
 * Cabeceras de caché de los archivos generados del contenido (spec 0001 § 9).
 *
 * `/media/*` y `/og/*` llevan un nombre con hash y no se reutilizan, así que pueden cachearse un año
 * como inmutables. Workers Static Assets lee `_headers`; ese archivo se versiona en `main` y no en
 * `staging`, de modo que las reglas se agregan al `out/_headers` ya construido en vez de editar el
 * del repositorio (no hay conflicto al promover). nginx replica lo mismo en `nginx.conf`.
 */

export const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";

/**
 * Devuelve `existing` con las reglas de las carpetas pedidas (`["/media", "/og"]`) que todavía no
 * tenga. Es idempotente y no toca lo que ya hay.
 */
export function withContentHeaders(existing, folders) {
  let result = existing ?? "";
  for (const folder of folders) {
    const pattern = `${folder}/*`;
    const present = result.split(/\r?\n/).some((line) => line.trim() === pattern);
    if (present) continue;
    if (result && !result.endsWith("\n")) result += "\n";
    if (result) result += "\n";
    result += `${pattern}\n  Cache-Control: ${IMMUTABLE_CACHE}\n`;
  }
  return result;
}
