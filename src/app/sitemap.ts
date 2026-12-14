import type { MetadataRoute } from "next";
import { URLS } from "@/lib/config";
import { INDEXABLE_PATHS } from "@/lib/seo";

// Requerido por `output: "export"`: el archivo se genera en el build.
export const dynamic = "force-static";

/**
 * Sin `lastModified`: en un build limpio la fecha de los archivos no dice cuándo cambió
 * la página, y una fecha inventada es peor que ninguna.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return INDEXABLE_PATHS.map((path) => ({ url: `${URLS.landing}${path}` }));
}
