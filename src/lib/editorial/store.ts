import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { URLS } from "@/lib/config";
import { getMessages } from "./messages";
import type { SeoContext } from "./seo";
import { buildSite, navSections, sectionLinks, type Site } from "./site";
import type { Snapshot } from "./types";

/**
 * Acceso al snapshot que dejó `scripts/fetch-content.mjs`. Solo se usa en componentes de
 * servidor durante el build: lee `.content/snapshot.json` con `fs`.
 */

const EMPTY: Snapshot = {
  schema_version: 1,
  locale: { code: "es", hreflang: "es", og_locale: "es_419", is_default: true },
  locales: [{ code: "es", hreflang: "es", is_default: true }],
  categories: [],
  tags: [],
  posts: [],
  stories: [],
  reviews: [],
  legal: [],
  redirects: [],
  redirect_problems: [],
};

let cached: Site | undefined;

/** El sitio editorial del build. Sin snapshot (o sin contenido) devuelve uno vacío. */
export function getSite(): Site {
  if (!cached) {
    const file = join(process.cwd(), ".content", "snapshot.json");
    const snapshot: Snapshot = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : EMPTY;
    cached = buildSite(snapshot);
  }
  return cached;
}

export function getSeoContext(): SeoContext {
  const { locale } = getSite().snapshot;
  return {
    siteUrl: URLS.landing,
    locale,
    siteName: "Axtroos",
    defaultImage: {
      url: "/og-axtroos-v3.png",
      width: 1200,
      height: 630,
      alt: "Axtroos – Plataforma B2B omnicanal para equipos",
    },
  };
}

/** Enlaces a las secciones editoriales que tienen contenido (vacío si no hay ninguna). */
export function getSectionLinks() {
  const site = getSite();
  return sectionLinks(site, getMessages(site.snapshot.locale.code).nav);
}

/** Secciones agrupadas como las muestra el menú: casos con Producto, el resto bajo "Recursos". */
export function getNavSections() {
  const site = getSite();
  return navSections(site, getMessages(site.snapshot.locale.code).nav);
}
