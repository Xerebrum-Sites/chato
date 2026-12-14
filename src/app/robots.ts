import type { MetadataRoute } from "next";
import { URLS } from "@/lib/config";

// Requerido por `output: "export"`: el archivo se genera en el build.
export const dynamic = "force-static";

/**
 * Permite todo y declara el sitemap. No bloquea `/_next/`: Google necesita esos archivos
 * para renderizar las páginas. Las URLs temporales de Workers (`*.workers.dev`) se mantienen
 * fuera del índice con `X-Robots-Tag: noindex` en `public/_headers`.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${URLS.landing}/sitemap.xml`,
  };
}
