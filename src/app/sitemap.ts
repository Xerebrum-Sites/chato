import type { MetadataRoute } from "next";
import { URLS } from "@/lib/config";
import { INDEXABLE_PATHS } from "@/lib/seo";
import { sitemapEntries } from "@/lib/editorial/seo";
import { translatedLegalPaths } from "@/lib/legal";
import { getSeoContext, getSite } from "@/lib/editorial/store";

// Requerido por `output: "export"`: el archivo se genera en el build.
export const dynamic = "force-static";

/**
 * Las páginas de marketing van sin `lastModified`: en un build limpio la fecha de los archivos no
 * dice cuándo cambió la página, y una fecha inventada es peor que ninguna. Las editoriales traen
 * la fecha real de modificación del snapshot, y las marcadas `noindex` no figuran.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const marketing = INDEXABLE_PATHS.map((path) => ({ url: `${URLS.landing}${path}` }));
  const legal = translatedLegalPaths().map((path) => ({ url: `${URLS.landing}${path}` }));
  return [...marketing, ...legal, ...sitemapEntries(getSite(), getSeoContext())];
}
