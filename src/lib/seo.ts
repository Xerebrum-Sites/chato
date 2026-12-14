/**
 * Páginas indexables de la landing. Es la fuente del sitemap.
 *
 * Cada ruta termina en barra (`trailingSlash: true`) y declara su propia canonical.
 * `npm run verify:seo` compara esta lista con las páginas que genera el build, así que una
 * página nueva que falte acá (o una que sobre) hace fallar la verificación.
 */
export const INDEXABLE_PATHS = [
  "/",
  "/caracteristicas/",
  "/herramientas/",
  "/casos-de-uso/",
  "/bandeja-omnicanal/",
  "/agentes-ia/",
  "/precios/",
  "/contacto/",
  "/privacidad/",
  "/terminos/",
  "/eliminar-datos/",
] as const;
