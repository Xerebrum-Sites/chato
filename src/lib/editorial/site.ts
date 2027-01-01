/**
 * Del snapshot a la lista de páginas del sitio editorial: qué rutas existen, cuáles son sus
 * datos y cómo se relacionan (categorías, relacionados, migas, paginación).
 *
 * Es lógica pura, sin `fs` ni Next, para poder probarla. Las rutas salen del `path` de la API:
 * solo se arman acá las que el snapshot no trae (paginación y `/autor/<slug>/`).
 */
import type { Author, Category, Post, Review, Snapshot, Story, Tag } from "./types";

export const PAGE_SIZE = 12;
export const HOME_REVIEWS_LIMIT = 6;
export const HOME_STORIES_LIMIT = 3;

export const SECTION_PATHS = {
  blog: "/blog/",
  releases: "/novedades/",
  stories: "/casos-de-exito/",
} as const;

export type PageRef =
  | { kind: "blog-index"; path: string; page: number; pages: number }
  | { kind: "category"; path: string; category: Category; page: number; pages: number }
  | { kind: "post"; path: string; post: Post }
  | { kind: "releases-index"; path: string }
  | { kind: "release"; path: string; post: Post }
  | { kind: "stories-index"; path: string }
  | { kind: "story"; path: string; story: Story }
  | { kind: "author"; path: string; author: Author; page: number; pages: number };

export interface Site {
  snapshot: Snapshot;
  /** Todas las páginas, en un orden estable (índices, categorías, autores, contenidos). */
  pages: PageRef[];
  byPath: Map<string, PageRef>;
  /** Artículos, del más nuevo al más viejo. */
  articles: Post[];
  releases: Post[];
  stories: Story[];
  categoryById: Map<string, Category>;
  tagById: Map<string, Tag>;
  /** Autores con página propia (tienen al menos un artículo), por `slug`. */
  authors: Map<string, Author>;
  has: { blog: boolean; releases: boolean; stories: boolean };
}

export function authorPath(slug: string): string {
  return `/autor/${slug}/`;
}

/** `/blog/` para la página 1 y `/blog/pagina/2/` para el resto. */
export function pagePath(basePath: string, page: number): string {
  return page <= 1 ? basePath : `${basePath}pagina/${page}/`;
}

export function pageCount(total: number, size = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}

export function paginate<T>(items: T[], page: number, size = PAGE_SIZE): T[] {
  return items.slice((page - 1) * size, page * size);
}

const byDateDesc = <T extends { published_at: string; slug: string }>(a: T, b: T): number =>
  Date.parse(b.published_at) - Date.parse(a.published_at) || a.slug.localeCompare(b.slug);

/** Ids de la categoría y de todas sus descendientes. */
function withDescendants(id: string, categories: Category[]): Set<string> {
  const ids = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const category of categories) {
      if (category.parent_id && ids.has(category.parent_id) && !ids.has(category.id)) {
        ids.add(category.id);
        grew = true;
      }
    }
  }
  return ids;
}

export function buildSite(snapshot: Snapshot): Site {
  const posts = snapshot.posts ?? [];
  const articles = posts.filter((p) => p.kind === "article").sort(byDateDesc);
  const releases = posts.filter((p) => p.kind === "release_note").sort(byDateDesc);
  const stories = [...(snapshot.stories ?? [])].sort(byDateDesc);
  const categories = snapshot.categories ?? [];

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const tagById = new Map((snapshot.tags ?? []).map((t) => [t.id, t]));

  const authors = new Map<string, Author>();
  for (const article of articles) {
    if (article.author && !authors.has(article.author.slug)) authors.set(article.author.slug, article.author);
  }

  const pages: PageRef[] = [];
  const addPaginated = (
    kind: "blog-index" | "category" | "author",
    basePath: string,
    items: Post[],
    extra: { category?: Category; author?: Author },
  ) => {
    const total = pageCount(items.length);
    for (let page = 1; page <= total; page += 1) {
      const path = pagePath(basePath, page);
      if (kind === "blog-index") pages.push({ kind, path, page, pages: total });
      else if (kind === "category") pages.push({ kind, path, category: extra.category!, page, pages: total });
      else pages.push({ kind, path, author: extra.author!, page, pages: total });
    }
  };

  if (articles.length) {
    addPaginated("blog-index", SECTION_PATHS.blog, articles, {});
    for (const category of categories) {
      if (category.scope === "stories") continue;
      const ids = withDescendants(category.id, categories);
      const inCategory = articles.filter((a) => (a.category_ids ?? []).some((id) => ids.has(id)));
      if (inCategory.length) addPaginated("category", category.path, inCategory, { category });
    }
    for (const author of authors.values()) {
      const own = articles.filter((a) => a.author?.slug === author.slug);
      addPaginated("author", authorPath(author.slug), own, { author });
    }
    for (const post of articles) pages.push({ kind: "post", path: post.path, post });
  }
  if (releases.length) {
    pages.push({ kind: "releases-index", path: SECTION_PATHS.releases });
    for (const post of releases) pages.push({ kind: "release", path: post.path, post });
  }
  if (stories.length) {
    pages.push({ kind: "stories-index", path: SECTION_PATHS.stories });
    for (const story of stories) pages.push({ kind: "story", path: story.path, story });
  }

  const byPath = new Map<string, PageRef>();
  for (const page of pages) {
    if (byPath.has(page.path)) throw new Error(`Dos páginas editoriales generan la misma ruta: ${page.path}`);
    byPath.set(page.path, page);
  }

  return {
    snapshot,
    pages,
    byPath,
    articles,
    releases,
    stories,
    categoryById,
    tagById,
    authors,
    has: { blog: articles.length > 0, releases: releases.length > 0, stories: stories.length > 0 },
  };
}

/** Segmentos de un `path` para `generateStaticParams`: `/blog/a/` → `["blog", "a"]`. */
export function pathToSegments(path: string): string[] {
  return path.split("/").filter(Boolean);
}

/** Inversa de `pathToSegments`, siempre con barra final. */
export function segmentsToPath(segments: string[] | undefined): string {
  return `/${(segments ?? []).join("/")}${segments?.length ? "/" : ""}`;
}

/** Artículos de una categoría, contando los de sus subcategorías. */
export function articlesInCategory(site: Site, category: Category): Post[] {
  const ids = withDescendants(category.id, site.snapshot.categories ?? []);
  return site.articles.filter((a) => (a.category_ids ?? []).some((id) => ids.has(id)));
}

/** Categoría de la raíz hasta la indicada. */
export function categoryChain(site: Site, category: Category): Category[] {
  const chain: Category[] = [];
  const seen = new Set<string>();
  let current: Category | undefined = category;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.unshift(current);
    current = current.parent_id ? site.categoryById.get(current.parent_id) : undefined;
  }
  return chain;
}

/** Categorías de una publicación que tienen página propia (las que muestran artículos). */
export function linkableCategories(site: Site, ids: string[] | undefined): Category[] {
  return (ids ?? [])
    .map((id) => site.categoryById.get(id))
    .filter((c): c is Category => !!c && site.byPath.has(c.path));
}

/** Categoría que ordena las migas: la principal si tiene página; si no, la primera con página. */
export function trailCategory(site: Site, post: Post | Story): Category | undefined {
  const primary = post.primary_category_id ? site.categoryById.get(post.primary_category_id) : undefined;
  if (primary && site.byPath.has(primary.path)) return primary;
  return linkableCategories(site, post.category_ids)[0];
}

export function tagsOf(site: Site, ids: string[] | undefined): Tag[] {
  return (ids ?? []).map((id) => site.tagById.get(id)).filter((t): t is Tag => !!t);
}

/** Hasta `limit` artículos: misma categoría principal, luego etiquetas en común, luego los más nuevos. */
export function relatedPosts(site: Site, post: Post, limit = 3): Post[] {
  const tags = new Set(post.tag_ids ?? []);
  const scored = site.articles
    .filter((other) => other.id !== post.id)
    .map((other) => ({
      other,
      sameCategory: !!post.primary_category_id && other.primary_category_id === post.primary_category_id,
      shared: (other.tag_ids ?? []).filter((id) => tags.has(id)).length,
    }));
  scored.sort(
    (a, b) =>
      Number(b.sameCategory) - Number(a.sameCategory) ||
      b.shared - a.shared ||
      byDateDesc(a.other, b.other),
  );
  return scored.slice(0, limit).map((s) => s.other);
}

export function featuredReviews(snapshot: Snapshot, limit = HOME_REVIEWS_LIMIT): Review[] {
  return sortReviews((snapshot.reviews ?? []).filter((r) => r.is_featured)).slice(0, limit);
}

export function reviewsForStory(snapshot: Snapshot, storyId: string): Review[] {
  return sortReviews((snapshot.reviews ?? []).filter((r) => r.story_id === storyId));
}

function sortReviews(reviews: Review[]): Review[] {
  return [...reviews].sort(
    (a, b) => Date.parse(b.reviewed_at ?? "") - Date.parse(a.reviewed_at ?? "") || a.id.localeCompare(b.id) || 0,
  );
}

/** Enlaces de las secciones que existen, para la navegación y el pie. */
export function sectionLinks(
  site: Pick<Site, "has">,
  labels: { blog: string; releases: string; stories: string },
): { label: string; href: string }[] {
  const links: { label: string; href: string }[] = [];
  if (site.has.blog) links.push({ label: labels.blog, href: SECTION_PATHS.blog });
  if (site.has.releases) links.push({ label: labels.releases, href: SECTION_PATHS.releases });
  if (site.has.stories) links.push({ label: labels.stories, href: SECTION_PATHS.stories });
  return links;
}

export interface NavItem {
  label: string;
  href: string;
  description?: string;
}

/** Textos de la navegación editorial: nombres de las secciones, del grupo y una línea de apoyo de cada una. */
export interface NavLabels {
  blog: string;
  releases: string;
  stories: string;
  /** Nombre del grupo del menú que reúne el contenido de lectura (blog, novedades y lo que se sume). */
  resources: string;
  hints: { blog: string; releases: string; stories: string };
}

export interface NavSections {
  /** Casos de éxito: cuelga del menú Producto. `null` si no hay casos publicados. */
  stories: NavItem | null;
  /** Grupo de contenido de lectura. `null` si ninguna de sus secciones tiene contenido. */
  resources: { label: string; links: NavItem[] } | null;
}

/**
 * Cómo se agrupan las secciones en el menú: los casos de éxito van con Producto y el resto del
 * contenido, en un grupo propio. Sumar una sección al grupo es agregar una línea acá.
 */
export function navSections(site: Pick<Site, "has">, labels: NavLabels): NavSections {
  const links: NavItem[] = [];
  if (site.has.blog) links.push({ label: labels.blog, href: SECTION_PATHS.blog, description: labels.hints.blog });
  if (site.has.releases) links.push({ label: labels.releases, href: SECTION_PATHS.releases, description: labels.hints.releases });
  return {
    stories: site.has.stories
      ? { label: labels.stories, href: SECTION_PATHS.stories, description: labels.hints.stories }
      : null,
    resources: links.length ? { label: labels.resources, links } : null,
  };
}

/** Casos para la home: primero los destacados y, dentro de cada grupo, del más nuevo al más viejo. */
export function featuredStories(site: Pick<Site, "stories">, limit = HOME_STORIES_LIMIT): Story[] {
  return site.stories
    .map((story, index) => ({ story, index }))
    .sort((a, b) => Number(!!b.story.is_featured) - Number(!!a.story.is_featured) || a.index - b.index)
    .slice(0, limit)
    .map(({ story }) => story);
}

// ---------------------------------------------------------------------------
// Markdown: títulos y tabla de contenido
// ---------------------------------------------------------------------------

export interface Heading {
  level: number;
  text: string;
  id: string;
}

/** Texto plano de una línea de Markdown: sin énfasis, código ni destinos de enlaces. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<(https?:[^>]+)>/g, "$1")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "seccion"
  );
}

/** Títulos del Markdown (ATX, fuera de bloques de código), con ids únicos y estables. */
export function extractHeadings(markdown: string): Heading[] {
  const headings: Heading[] = [];
  const used = new Map<string, number>();
  let fence: string | null = null;
  for (const line of markdown.split(/\r?\n/)) {
    const fenceMatch = line.match(/^\s{0,3}(```|~~~)/);
    if (fenceMatch) {
      fence = fence === null ? fenceMatch[1] : fence === fenceMatch[1] ? null : fence;
      continue;
    }
    if (fence) continue;
    const match = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!match) continue;
    const text = plainText(match[2]);
    if (!text) continue;
    const base = slugifyHeading(text);
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    headings.push({ level: match[1].length, text, id: count ? `${base}-${count + 1}` : base });
  }
  return headings;
}

/** Nivel del título más alto del cuerpo (1 a 6), o `null` si no tiene títulos. */
export function shallowestLevel(headings: Heading[]): number | null {
  return headings.length ? Math.min(...headings.map((h) => h.level)) : null;
}

/**
 * Nivel HTML de un título del cuerpo. El título más alto del cuerpo pasa a ser un `h{base}`
 * (por defecto `h2`) para que la página conserve un único `h1` y no se salteen niveles.
 */
export function renderedLevel(level: number, shallowest: number, base = 2): number {
  return Math.min(6, Math.max(base, level - shallowest + base));
}

/** La tabla de contenido va solo con 3 o más títulos del nivel más alto. */
export const TOC_MIN_ITEMS = 3;

export function tableOfContents(headings: Heading[]): Heading[] {
  const top = shallowestLevel(headings);
  if (top === null) return [];
  const items = headings.filter((h) => h.level === top);
  return items.length >= TOC_MIN_ITEMS ? items : [];
}
