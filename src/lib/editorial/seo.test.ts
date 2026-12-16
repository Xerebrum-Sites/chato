import { describe, expect, it } from "vitest";
import { fullSnapshot } from "./__fixtures__/snapshots.mjs";
import { ogFileName } from "./og.mjs";
import { buildRss } from "./rss";
import {
  canonicalFor,
  firstParagraph,
  jsonLdString,
  languageAlternates,
  pageJsonLd,
  pageMetadata,
  sitemapEntries,
  truncateDescription,
  type SeoContext,
} from "./seo";
import { buildSite, type PageRef } from "./site";
import type { Snapshot } from "./types";

const ctx: SeoContext = {
  siteUrl: "https://axtroos.com",
  locale: { code: "es", hreflang: "es", og_locale: "es_419", is_default: true },
  siteName: "Axtroos",
  defaultImage: { url: "/og-axtroos-v3.png", width: 1200, height: 630, alt: "Axtroos" },
};

const snapshot = () => fullSnapshot() as unknown as Snapshot;
const page = (site: ReturnType<typeof buildSite>, path: string): PageRef => site.byPath.get(path)!;

describe("descripciones", () => {
  it("no toca un texto corto y colapsa espacios", () => {
    expect(truncateDescription("  Hola \n  mundo ")).toBe("Hola mundo");
  });

  it("corta en una palabra completa, con tope de 155 caracteres", () => {
    const text = "palabra ".repeat(40);
    const out = truncateDescription(text);
    expect(out.length).toBeLessThanOrEqual(155);
    expect(out.endsWith("…")).toBe(true);
    expect(out.slice(0, -1).endsWith("palabra")).toBe(true);
  });

  it("corta una palabra muy larga sin dejar la descripción vacía", () => {
    expect(truncateDescription("x".repeat(400)).length).toBeLessThanOrEqual(155);
  });

  it("el primer párrafo salta títulos, listas y código", () => {
    expect(firstParagraph("## Título\n\n- uno\n\nEl **texto** real con [enlace](https://a.b).\n\nOtro")).toBe(
      "El texto real con enlace.",
    );
    expect(firstParagraph("")).toBe("");
  });
});

describe("canonical y alternates", () => {
  it("es absoluta, con barra final, y manda la del snapshot si existe", () => {
    expect(canonicalFor(ctx, "/blog/a/")).toBe("https://axtroos.com/blog/a/");
    expect(canonicalFor(ctx, "/blog/a/", { canonical_url: "https://axtroos.com/otra/" })).toBe("https://axtroos.com/otra/");
  });

  it("sin otros idiomas no emite alternates; con ellos agrega x-default", () => {
    expect(languageAlternates(ctx, [], "/blog/a/")).toBeUndefined();
    expect(languageAlternates(ctx, [{ hreflang: "en", path: "/en/blog/a/" }], "/blog/a/")).toEqual({
      es: "https://axtroos.com/blog/a/",
      en: "https://axtroos.com/en/blog/a/",
      "x-default": "https://axtroos.com/blog/a/",
    });
  });
});

describe("metadatos de página", () => {
  const site = buildSite(snapshot());

  it("un artículo usa su SEO, su portada y fechas de publicación", () => {
    const meta = pageMetadata(site, page(site, "/blog/atender-por-whatsapp/"), ctx);
    expect(meta.title).toBe("Atender por WhatsApp");
    expect(meta.description).toBe("Cómo atender clientes por WhatsApp.");
    expect(meta.alternates?.canonical).toBe("https://axtroos.com/blog/atender-por-whatsapp/");
    expect(meta.openGraph).toMatchObject({
      type: "article",
      locale: "es_419",
      section: "Guías",
      publishedTime: "2026-12-01T10:00:00+00:00",
      modifiedTime: "2026-12-02T10:00:00+00:00",
    });
    expect((meta.openGraph as { images: { url: string }[] }).images[0].url).toBe(
      `https://axtroos.com/api/landing/public/assets/${"c".repeat(32)}.webp`,
    );
  });

  it("sin título SEO ni resumen usa el título y el primer párrafo", () => {
    const meta = pageMetadata(site, page(site, "/novedades/bandeja-unificada/"), ctx);
    expect(meta.title).toBe("Bandeja unificada");
    expect(meta.description).toBe("Ahora todo en un solo lugar.");
  });

  it("sin imagen propia usa la imagen social generada en el build", () => {
    const meta = pageMetadata(site, page(site, "/novedades/bandeja-unificada/"), ctx);
    const image = (meta.openGraph as { images: { url: string; width: number; height: number }[] }).images[0];
    expect(image.url).toBe(`https://axtroos.com/og/${ogFileName("Bandeja unificada", "Novedades")}`);
    expect(image).toMatchObject({ width: 1200, height: 630 });
  });

  it("un caso sin portada usa la imagen generada y no el logo de la empresa", () => {
    const meta = pageMetadata(site, page(site, "/casos-de-exito/clinica-sur/"), ctx);
    expect((meta.openGraph as { images: { url: string }[] }).images[0].url).toBe(
      `https://axtroos.com/og/${ogFileName("Clínica Sur ordena su agenda", "Caso de éxito")}`,
    );
  });

  it("un índice usa la imagen social del sitio", () => {
    const meta = pageMetadata(site, page(site, "/blog/"), ctx);
    expect((meta.openGraph as { images: { url: string }[] }).images[0].url).toBe("https://axtroos.com/og-axtroos-v3.png");
  });

  it("un índice es 'website' y la segunda página tiene su propio título y canonical", () => {
    const many = snapshot();
    many.posts = Array.from({ length: 13 }, (_, i) => ({ ...many.posts[0], id: `p${i}`, slug: `a${i}`, path: `/blog/a${i}/` }));
    const big = buildSite(many);
    const second = pageMetadata(big, page(big, "/blog/pagina/2/"), ctx);
    expect(second.title).toBe("Blog – Página 2");
    expect(second.alternates?.canonical).toBe("https://axtroos.com/blog/pagina/2/");
    expect((second.openGraph as { type: string }).type).toBe("website");
  });

  it("noindex del backoffice llega a la etiqueta robots", () => {
    const hidden = snapshot();
    hidden.posts[0].seo = { ...hidden.posts[0].seo, noindex: true };
    const s = buildSite(hidden);
    expect(pageMetadata(s, page(s, "/blog/atender-por-whatsapp/"), ctx).robots).toEqual({ index: false, follow: true });
  });

  it("enlaza el feed RSS que corresponde", () => {
    expect(pageMetadata(site, page(site, "/blog/"), ctx).alternates?.types).toEqual({
      "application/rss+xml": "https://axtroos.com/rss.xml",
    });
    expect(pageMetadata(site, page(site, "/novedades/"), ctx).alternates?.types).toEqual({
      "application/rss+xml": "https://axtroos.com/novedades/rss.xml",
    });
    expect(pageMetadata(site, page(site, "/casos-de-exito/"), ctx).alternates?.types).toBeUndefined();
  });
});

describe("JSON-LD", () => {
  const site = buildSite(snapshot());

  it("un artículo emite BlogPosting y BreadcrumbList con la categoría", () => {
    const [post, crumbs] = pageJsonLd(site, page(site, "/blog/atender-por-whatsapp/"), ctx);
    expect(post).toMatchObject({
      "@type": "BlogPosting",
      headline: "Cómo atender por WhatsApp",
      datePublished: "2026-12-01T10:00:00+00:00",
      dateModified: "2026-12-02T10:00:00+00:00",
      inLanguage: "es",
      mainEntityOfPage: { "@id": "https://axtroos.com/blog/atender-por-whatsapp/" },
      author: { "@type": "Person", name: "Ana", url: "https://axtroos.com/autor/ana/" },
    });
    const names = (crumbs as { itemListElement: { name: string }[] }).itemListElement.map((i) => i.name);
    expect(names).toEqual(["Inicio", "Blog", "Guías", "Cómo atender por WhatsApp"]);
  });

  it("un caso emite Article y los índices CollectionPage", () => {
    expect(pageJsonLd(site, page(site, "/casos-de-exito/clinica-sur/"), ctx)[0]["@type"]).toBe("Article");
    expect(pageJsonLd(site, page(site, "/blog/"), ctx)[0]["@type"]).toBe("CollectionPage");
    expect(pageJsonLd(site, page(site, "/blog/categoria/guias/"), ctx)[0]["@type"]).toBe("CollectionPage");
  });

  it("nunca emite Review ni AggregateRating, ni siquiera en un caso con reseñas", () => {
    const all = site.pages.flatMap((p) => pageJsonLd(site, p, ctx));
    expect(JSON.stringify(all)).not.toMatch(/"Review"|AggregateRating|"Rating"/);
  });

  it("escapa < para poder ir dentro de un script", () => {
    expect(jsonLdString({ a: "</script>" })).not.toContain("<");
  });
});

describe("sitemap y RSS", () => {
  it("lista todas las páginas con fecha real, y deja afuera las noindex", () => {
    const hidden = snapshot();
    hidden.posts[1].seo = { noindex: true };
    const entries = sitemapEntries(buildSite(hidden), ctx);
    const urls = entries.map((e) => e.url);
    expect(urls).toContain("https://axtroos.com/blog/atender-por-whatsapp/");
    expect(urls).not.toContain("https://axtroos.com/novedades/bandeja-unificada/");
    expect(entries.find((e) => e.url.endsWith("/blog/atender-por-whatsapp/"))?.lastModified).toBe("2026-12-02T10:00:00+00:00");
  });

  it("el índice del blog toma la fecha de su artículo más reciente", () => {
    const entries = sitemapEntries(buildSite(snapshot()), ctx);
    expect(entries.find((e) => e.url === "https://axtroos.com/blog/")?.lastModified).toBe("2026-12-02T10:00:00+00:00");
  });

  it("el feed escapa XML, usa canonical absoluta y no pasa de 20 ítems", () => {
    const base = snapshot();
    base.posts = Array.from({ length: 25 }, (_, i) => ({
      ...base.posts[0],
      id: `p${i}`,
      slug: `a${i}`,
      path: `/blog/a${i}/`,
      title: i === 0 ? "Uno & <dos>" : `Título ${i}`,
      published_at: `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
    }));
    const site = buildSite(base);
    const xml = buildRss(
      { title: "Blog", description: "Descripción", selfPath: "/rss.xml", homePath: "/blog/", posts: site.articles },
      ctx,
    );
    expect(xml.match(/<item>/g)).toHaveLength(20);
    expect(xml).toContain("<link>https://axtroos.com/blog/a24/</link>");
    expect(xml).toContain('<atom:link href="https://axtroos.com/rss.xml"');
    expect(xml).not.toMatch(/heychato/i);
    const withSpecial = buildRss(
      { title: "Blog", description: "D", selfPath: "/rss.xml", homePath: "/blog/", posts: [{ ...base.posts[0], title: "Uno & <dos>" }] },
      ctx,
    );
    expect(withSpecial).toContain("<title>Uno &amp; &lt;dos&gt;</title>");
  });
});
