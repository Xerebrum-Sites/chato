/**
 * Archivo `_redirects` de Workers Static Assets a partir de las redirecciones del snapshot
 * (spec 0001 § 9). Una línea por redirección, siempre 301: sin código, Cloudflare usa 302.
 */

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
