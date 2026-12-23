import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

/**
 * Rutas editoriales condicionadas al contenido (spec 0001 § 6.1).
 *
 * Con `output: "export"`, una ruta dinámica sin parámetros es un error de build ("missing
 * generateStaticParams"). Como el contenido sale de `.content/snapshot.json`, las rutas editoriales
 * viven en archivos con extensión propia y solo se registran si hay con qué generarlas:
 *   - `page.editorial.tsx`: blog, novedades, casos, categorías y autores (si hay algo publicado)
 *   - `route.feed-blog.ts`: `/rss.xml` (si hay artículos)
 *   - `route.feed-novedades.ts`: `/novedades/rss.xml` (si hay novedades)
 *   - `page.legal-terms-en.tsx` y `page.legal-privacy-en.tsx`: textos legales en inglés (cada uno si
 *     está publicado; spec 0002)
 * Sin contenido, ninguna existe y el sitio es idéntico al de siempre.
 */
function editorialExtensions(): string[] {
  const file = join(process.cwd(), ".content", "snapshot.json");
  if (!existsSync(file)) return [];
  const snapshot = JSON.parse(readFileSync(file, "utf8")) as {
    posts?: { kind: string }[];
    stories?: unknown[];
    legal?: { document: string; locale: string }[];
  };
  const posts = snapshot.posts ?? [];
  const articles = posts.some((p) => p.kind === "article");
  const releases = posts.some((p) => p.kind === "release_note");
  const stories = (snapshot.stories ?? []).length > 0;
  const legalEn = (snapshot.legal ?? []).filter((text) => text.locale === "en");
  return [
    ...new Set(legalEn.map((text) => `legal-${text.document}-en.tsx`)),
    ...(articles || releases || stories ? ["editorial.tsx"] : []),
    ...(articles ? ["feed-blog.ts"] : []),
    ...(releases ? ["feed-novedades.ts"] : []),
  ];
}

const nextConfig: NextConfig = {
  output: "export",
  pageExtensions: ["tsx", "ts", "jsx", "js", ...editorialExtensions()],
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
    {
      source: "/(.*)\\.(js|css|woff2|png|jpg|svg|ico)",
      headers: [
        { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
      ],
    },
  ],
};

export default nextConfig;
