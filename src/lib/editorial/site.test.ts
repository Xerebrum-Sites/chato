import { describe, expect, it } from "vitest";
import { fullSnapshot, minimalSnapshot } from "./__fixtures__/snapshots.mjs";
import {
  PAGE_SIZE,
  buildSite,
  extractHeadings,
  featuredReviews,
  featuredStories,
  navSections,
  pagePath,
  pageCount,
  relatedPosts,
  renderedLevel,
  reviewsForStory,
  sectionLinks,
  segmentsToPath,
  pathToSegments,
  tableOfContents,
  trailCategory,
} from "./site";
import type { Post, Snapshot, Story } from "./types";

const full = () => fullSnapshot() as unknown as Snapshot;

function article(n: number, extra: Partial<Post> = {}): Post {
  const day = String((n % 28) + 1).padStart(2, "0");
  return {
    id: `p-${n}`,
    kind: "article",
    slug: `articulo-${n}`,
    path: `/blog/articulo-${n}/`,
    title: `Artículo ${n}`,
    body_md: "Texto.",
    published_at: `2026-11-${day}T10:00:00+00:00`,
    category_ids: [],
    tag_ids: [],
    ...extra,
  };
}

describe("buildSite", () => {
  it("sin contenido no hay ninguna página ni sección", () => {
    const site = buildSite(minimalSnapshot() as unknown as Snapshot);
    expect(site.pages).toEqual([]);
    expect(site.has).toEqual({ blog: false, releases: false, stories: false });
  });

  it("arma índices, contenidos, categoría y autor a partir del snapshot completo", () => {
    const site = buildSite(full());
    expect([...site.byPath.keys()].sort()).toEqual([
      "/autor/ana/",
      "/blog/",
      "/blog/atender-por-whatsapp/",
      "/blog/categoria/guias/",
      "/casos-de-exito/",
      "/casos-de-exito/clinica-sur/",
      "/novedades/",
      "/novedades/bandeja-unificada/",
    ]);
    expect(site.has).toEqual({ blog: true, releases: true, stories: true });
  });

  it("solo hay /novedades/ si hay novedades, y solo /casos-de-exito/ si hay casos", () => {
    const snapshot = full();
    snapshot.posts = snapshot.posts.filter((p) => p.kind === "article");
    snapshot.stories = [];
    const site = buildSite(snapshot);
    expect(site.byPath.has("/novedades/")).toBe(false);
    expect(site.byPath.has("/casos-de-exito/")).toBe(false);
    expect(site.byPath.has("/blog/")).toBe(true);
  });

  it("una categoría sin artículos no tiene página", () => {
    const snapshot = full();
    snapshot.posts[0].category_ids = [];
    const site = buildSite(snapshot);
    expect(site.byPath.has("/blog/categoria/guias/")).toBe(false);
  });

  it("la categoría padre incluye los artículos de sus subcategorías", () => {
    const snapshot = full();
    snapshot.categories.push({
      id: "cat-2",
      parent_id: "cat-1",
      scope: "posts",
      slug: "whatsapp",
      name: "WhatsApp",
      path: "/blog/categoria/guias/whatsapp/",
    });
    snapshot.posts[0].category_ids = ["cat-2"];
    snapshot.posts[0].primary_category_id = "cat-2";
    const site = buildSite(snapshot);
    expect(site.byPath.has("/blog/categoria/guias/")).toBe(true);
    expect(site.byPath.has("/blog/categoria/guias/whatsapp/")).toBe(true);
  });

  it("las categorías de casos de éxito no generan página de blog", () => {
    const snapshot = full();
    snapshot.categories[0].scope = "stories";
    expect(buildSite(snapshot).byPath.has("/blog/categoria/guias/")).toBe(false);
  });

  it("el autor solo tiene página si tiene artículos (no basta una novedad)", () => {
    const snapshot = full();
    snapshot.posts[0].author = undefined;
    snapshot.posts[1].author = { id: "a-2", slug: "luis", name: "Luis" };
    const site = buildSite(snapshot);
    expect(site.byPath.has("/autor/luis/")).toBe(false);
    expect(site.byPath.has("/autor/ana/")).toBe(false);
  });

  it("pagina de a 12 y la primera página conserva la ruta base", () => {
    const snapshot = full();
    snapshot.posts = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => article(i + 1));
    const site = buildSite(snapshot);
    expect(site.byPath.get("/blog/")).toMatchObject({ kind: "blog-index", page: 1, pages: 2 });
    expect(site.byPath.get("/blog/pagina/2/")).toMatchObject({ kind: "blog-index", page: 2, pages: 2 });
    expect(site.byPath.has("/blog/pagina/3/")).toBe(false);
  });

  it("falla si dos páginas generan la misma ruta", () => {
    const snapshot = full();
    snapshot.posts.push(article(1, { path: "/blog/atender-por-whatsapp/" }));
    expect(() => buildSite(snapshot)).toThrow(/misma ruta/);
  });

  it("ordena del más nuevo al más viejo", () => {
    const snapshot = full();
    snapshot.posts = [article(3), article(20), article(10)];
    expect(buildSite(snapshot).articles.map((p) => p.slug)).toEqual(["articulo-20", "articulo-10", "articulo-3"]);
  });
});

describe("rutas y paginación", () => {
  it("pagePath y pageCount", () => {
    expect(pagePath("/blog/", 1)).toBe("/blog/");
    expect(pagePath("/blog/", 3)).toBe("/blog/pagina/3/");
    expect(pageCount(0)).toBe(1);
    expect(pageCount(12)).toBe(1);
    expect(pageCount(13)).toBe(2);
  });

  it("convierte entre ruta y segmentos", () => {
    expect(pathToSegments("/blog/categoria/guias/")).toEqual(["blog", "categoria", "guias"]);
    expect(segmentsToPath(["blog", "a"])).toBe("/blog/a/");
    expect(segmentsToPath(undefined)).toBe("/");
  });
});

describe("relacionados y migas", () => {
  it("prioriza la misma categoría, luego etiquetas en común y luego lo más nuevo", () => {
    const snapshot = full();
    snapshot.posts = [
      article(1, { primary_category_id: "cat-1", tag_ids: ["tag-1"], published_at: "2026-10-01T00:00:00Z" }),
      article(2, { primary_category_id: "cat-1", published_at: "2026-10-02T00:00:00Z" }),
      article(3, { tag_ids: ["tag-1"], published_at: "2026-10-03T00:00:00Z" }),
      article(4, { published_at: "2026-10-04T00:00:00Z" }),
      article(5, { published_at: "2026-10-05T00:00:00Z" }),
    ];
    const site = buildSite(snapshot);
    const base = site.articles.find((p) => p.id === "p-1")!;
    base.primary_category_id = "cat-1";
    expect(relatedPosts(site, base).map((p) => p.id)).toEqual(["p-2", "p-3", "p-5"]);
  });

  it("no se relaciona consigo mismo ni devuelve más de lo pedido", () => {
    const snapshot = full();
    snapshot.posts = [article(1), article(2)];
    const site = buildSite(snapshot);
    expect(relatedPosts(site, site.articles[0]).map((p) => p.id)).not.toContain(site.articles[0].id);
    expect(relatedPosts(site, site.articles[0], 0)).toEqual([]);
  });

  it("la categoría de las migas es la principal si tiene página", () => {
    const site = buildSite(full());
    expect(trailCategory(site, site.articles[0])?.slug).toBe("guias");
  });
});

describe("reseñas y enlaces", () => {
  it("las destacadas tienen tope de 6 y van de la más reciente a la más vieja", () => {
    const snapshot = full();
    snapshot.reviews = Array.from({ length: 8 }, (_, i) => ({
      ...snapshot.reviews[0],
      id: `r-${i}`,
      reviewed_at: `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
    }));
    const shown = featuredReviews(snapshot);
    expect(shown).toHaveLength(6);
    expect(shown[0].id).toBe("r-7");
  });

  it("no cuenta las no destacadas y filtra por caso", () => {
    const snapshot = full();
    snapshot.reviews[0].is_featured = false;
    expect(featuredReviews(snapshot)).toEqual([]);
    expect(reviewsForStory(snapshot, "story-1")).toHaveLength(1);
    expect(reviewsForStory(snapshot, "otra")).toEqual([]);
  });

  it("solo enlaza las secciones que tienen contenido", () => {
    const labels = { blog: "Blog", releases: "Novedades", stories: "Casos de éxito" };
    expect(sectionLinks({ has: { blog: false, releases: false, stories: false } }, labels)).toEqual([]);
    expect(sectionLinks({ has: { blog: true, releases: false, stories: true } }, labels)).toEqual([
      { label: "Blog", href: "/blog/" },
      { label: "Casos de éxito", href: "/casos-de-exito/" },
    ]);
  });
});

const navLabels = {
  blog: "Blog",
  releases: "Novedades",
  stories: "Casos de éxito",
  resources: "Recursos",
  hints: { blog: "Guías", releases: "Lo nuevo", stories: "Clientes" },
};

describe("agrupación del menú", () => {
  it("sin contenido no hay grupo ni casos", () => {
    expect(navSections({ has: { blog: false, releases: false, stories: false } }, navLabels)).toEqual({
      stories: null,
      resources: null,
    });
  });

  it("los casos van aparte y blog y novedades dentro de Recursos", () => {
    const nav = navSections({ has: { blog: true, releases: true, stories: true } }, navLabels);
    expect(nav.stories).toEqual({ label: "Casos de éxito", href: "/casos-de-exito/", description: "Clientes" });
    expect(nav.resources?.label).toBe("Recursos");
    expect(nav.resources?.links.map((l) => l.href)).toEqual(["/blog/", "/novedades/"]);
  });

  it("el grupo solo lista las secciones con contenido y no existe si no queda ninguna", () => {
    const soloNovedades = navSections({ has: { blog: false, releases: true, stories: false } }, navLabels);
    expect(soloNovedades.resources?.links.map((l) => l.href)).toEqual(["/novedades/"]);
    const soloCasos = navSections({ has: { blog: false, releases: false, stories: true } }, navLabels);
    expect(soloCasos.resources).toBeNull();
    expect(soloCasos.stories?.href).toBe("/casos-de-exito/");
  });
});

describe("casos en la home", () => {
  const story = (n: number, extra: Partial<Story> = {}): Story => ({
    id: `s-${n}`,
    slug: `caso-${n}`,
    path: `/casos-de-exito/caso-${n}/`,
    title: `Caso ${n}`,
    published_at: `2026-11-${String(n).padStart(2, "0")}T10:00:00+00:00`,
    ...extra,
  });
  const site = (stories: Story[]) => buildSite({ ...(minimalSnapshot() as unknown as Snapshot), stories });

  it("sin casos no devuelve nada", () => {
    expect(featuredStories(site([]))).toEqual([]);
  });

  it("pone primero los destacados y luego los más nuevos", () => {
    const shown = featuredStories(site([story(1), story(2, { is_featured: true }), story(3), story(4)]));
    expect(shown.map((s) => s.slug)).toEqual(["caso-2", "caso-4", "caso-3"]);
  });

  it("respeta el límite", () => {
    expect(featuredStories(site([story(1), story(2), story(3)]), 2)).toHaveLength(2);
  });
});

describe("títulos del Markdown", () => {
  const md = "# Uno\n\nTexto\n\n## Dos\n\n```\n## no es título\n```\n\n## Dos\n\n### Tres **negrita**\n";

  it("ignora los bloques de código y desambigua ids repetidos", () => {
    const headings = extractHeadings(md);
    expect(headings.map((h) => h.id)).toEqual(["uno", "dos", "dos-2", "tres-negrita"]);
    expect(headings.map((h) => h.level)).toEqual([1, 2, 2, 3]);
  });

  it("los ids no llevan tildes ni signos", () => {
    expect(extractHeadings("## ¿Qué es un CRM? Guía rápida").map((h) => h.id)).toEqual(["que-es-un-crm-guia-rapida"]);
  });

  it("el título más alto del cuerpo pasa a h2 y no se salta ningún nivel", () => {
    expect(renderedLevel(1, 1)).toBe(2);
    expect(renderedLevel(2, 1)).toBe(3);
    expect(renderedLevel(2, 2)).toBe(2);
    expect(renderedLevel(3, 2)).toBe(3);
    expect(renderedLevel(6, 1)).toBe(6);
  });

  it("la tabla de contenido pide 3 o más títulos del nivel más alto", () => {
    expect(tableOfContents(extractHeadings("## A\n\n## B\n"))).toEqual([]);
    expect(tableOfContents(extractHeadings("## A\n\n### x\n\n## B\n\n## C\n")).map((h) => h.text)).toEqual(["A", "B", "C"]);
  });
});
