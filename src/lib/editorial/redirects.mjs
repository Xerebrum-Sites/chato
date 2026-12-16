/**
 * Archivo `_redirects` de Workers Static Assets a partir de las redirecciones del snapshot
 * (spec 0001 § 9). Una línea por redirección, siempre 301: sin código, Cloudflare usa 302.
 */

/** Lo único que puede ir en una ruta del `map` de nginx sin escapes (coincide con el contrato). */
const NGINX_SAFE_PATH = /^\/[A-Za-z0-9\-_./~%]*$/;

/** Devuelve el contenido de `public/_redirects`, o `""` si no hay redirecciones. */
export function buildRedirectsFile(redirects) {
  if (!redirects.length) return "";
  const lines = [...redirects]
    .sort((a, b) => a.from.localeCompare(b.from))
    .map(({ from, to }) => `${from} ${to} 301`);
  return [
    "# Generado por scripts/fetch-content.mjs a partir del snapshot. No editar a mano.",
    ...lines,
    "",
  ].join("\n");
}

/**
 * Lo mismo para nginx (staging no interpreta `_redirects`): un `map` de ruta vieja a ruta nueva que
 * `nginx.conf` consulta con `return 301`. Siempre devuelve un archivo válido, también sin
 * redirecciones, para que el `COPY` del Dockerfile y el `map` nunca falten.
 */
export function buildNginxRedirectsFile(redirects) {
  const entries = [...redirects].sort((a, b) => a.from.localeCompare(b.from));
  for (const { from, to } of entries) {
    if (!NGINX_SAFE_PATH.test(from) || !NGINX_SAFE_PATH.test(to)) {
      throw new Error(`Redirección con caracteres no admitidos para nginx: ${from} -> ${to}`);
    }
  }
  return [
    "# Generado por scripts/fetch-content.mjs a partir del snapshot. No editar a mano.",
    "# Solo staging (nginx); en producción rige public/_redirects.",
    "map_hash_max_size 4096;",
    "map_hash_bucket_size 256;",
    "map $uri $axtroos_redirect {",
    '    default "";',
    ...entries.map(({ from, to }) => `    "${from}" "${to}";`),
    "}",
    "",
  ].join("\n");
}
