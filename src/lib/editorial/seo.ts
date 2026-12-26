/**
 * SEO derivado de los datos (spec § 7): título, descripción, canonical, `hreflang`, Open Graph,
 * Twitter, JSON-LD y migas. Nada se escribe a mano por página: si cambia un título o un resumen
 * en el backoffice, el próximo build lo refleja.
 */
import type { Metadata } from "next";
import { getMessages, type Messages } from "./messages";
import { generatedOgImage } from "./og.mjs";
import {
  SECTION_PATHS,
  authorPath,
  categoryChain,
  plainText,
  trailCategory,
  type PageRef,
  type Site,
} from "./site";
import type { Alternate, ImageAsset, LocaleInfo, Seo } from "./types";

export const DESCRIPTION_MAX = 155;

export interface SeoContext {
  /** Origen público de la landing, sin barra final (`https://axtroos.com`). */
  siteUrl: string;
  locale: LocaleInfo;
  siteName: string;
  /** Imagen social de las páginas que no son una publicación (inicio, índices, categorías, autores). */
  defaultImage: ImageAsset;
}

export const RSS_PATHS = { blog: "/rss.xml", releases: "/novedades/rss.xml" } as const;

/** Descripción de a lo sumo `max` caracteres, cortada en una palabra completa. */
export function truncateDescription(text: string | undefined, max = DESCRIPTION_MAX): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.\-–—]+$/, "");
  return `${base}…`;
}

/** Primer párrafo de un Markdown, como texto plano (último respaldo de la descripción). */
export function firstParagraph(markdown: string | undefined): string {
  for (const block of (markdown ?? "").split(/\n\s*\n/)) {
    const text = block.trim();
    if (!text || /^(#{1,6}\s|```|~~~|>|[-*+]\s|\d+\.\s|\|)/.test(text)) continue;
    return plainText(text);
  }
  return "";
}

export function absoluteUrl(ctx: Pick<SeoContext, "siteUrl">, pathOrUrl: string): string {
  return /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : `${ctx.siteUrl}${pathOrUrl}`;
}

/** Canonical absoluta con barra final; la del snapshot manda si existe. */
export function canonicalFor(ctx: Pick<SeoContext, "siteUrl">, path: string, seo?: Seo): string {
  return seo?.canonical_url ? seo.canonical_url : absoluteUrl(ctx, path);
}

/** `alternates.languages` de Next: cada idioma más `x-default` hacia el por defecto. */
export function languageAlternates(
  ctx: SeoContext,
  alternates: Alternate[] | undefined,
  ownPath: string,
): Record<string, string> | undefined {
  if (!alternates?.length) return undefined;
  const languages: Record<string, string> = { [ctx.locale.hreflang]: absoluteUrl(ctx, ownPath) };
  for (const alt of alternates) languages[alt.hreflang] = absoluteUrl(ctx, alt.path);
  languages["x-default"] = languages[ctx.locale.hreflang];
  return languages;
}

function imageFor(ctx: SeoContext, ...candidates: (ImageAsset | null | undefined)[]): ImageAsset {
  return candidates.find((c) => c?.url) ?? ctx.defaultImage;
}

function ogImages(ctx: SeoContext, image: ImageAsset) {
  return [
    {
      url: absoluteUrl(ctx, image.url),
      ...(image.width ? { width: image.width } : {}),
      ...(image.height ? { height: image.height } : {}),
      ...(image.alt ? { alt: image.alt } : {}),
    },
  ];
}

interface PageSeo {
  title: string;
  description: string;
  path: string;
  seo?: Seo;
  image: ImageAsset;
  type: "article" | "website";
  alternates?: Alternate[];
  publishedTime?: string;
  modifiedTime?: string;
  section?: string;
  authors?: string[];
  rss?: string;
}

/** Los datos de SEO de una página, ya con sus respaldos aplicados. */
export function seoFor(site: Site, page: PageRef, ctx: SeoContext, messages: Messages): PageSeo {
  const suffix = (base: string, n: number) => (n > 1 ? `${base} – ${messages.page(n)}` : base);
  switch (page.kind) {
    case "blog-index":
      return {
        title: suffix(messages.blog.title, page.page),
        description: truncateDescription(messages.blog.description),
        path: page.path,
        image: ctx.defaultImage,
        type: "website",
        rss: RSS_PATHS.blog,
      };
    case "category": {
      const { category } = page;
      return {
        title: suffix(category.seo_title || `${category.name} – ${messages.blog.title}`, page.page),
        description: truncateDescription(
          category.meta_description || category.description || `${messages.blog.description}`,
        ),
        path: page.path,
        image: ctx.defaultImage,
        type: "website",
        rss: RSS_PATHS.blog,
      };
    }
    case "author":
      return {
        title: suffix(messages.authorTitle(page.author.name), page.page),
        description: truncateDescription(page.author.bio || messages.authorDescription(page.author.name)),
        path: page.path,
        image: imageFor(ctx, page.author.photo),
        type: "website",
        rss: RSS_PATHS.blog,
      };
    case "releases-index":
      return {
        title: messages.releases.title,
        description: truncateDescription(messages.releases.description),
        path: page.path,
        image: ctx.defaultImage,
        type: "website",
        rss: RSS_PATHS.releases,
      };
    case "stories-index":
      return {
        title: messages.stories.title,
        description: truncateDescription(messages.stories.description),
        path: page.path,
        image: ctx.defaultImage,
        type: "website",
      };
    case "post":
    case "release": {
      const { post } = page;
      const section = trailCategory(site, post)?.name;
      return {
        title: post.seo?.title || post.title,
        description: truncateDescription(post.seo?.description || post.excerpt || firstParagraph(post.body_md)),
        path: post.path,
        seo: post.seo,
        image: imageFor(ctx, post.seo?.og_image, post.cover, generatedOgImage(post.kind, post.title, ctx.locale.code)),
        type: "article",
        alternates: post.alternates,
        publishedTime: post.published_at,
        modifiedTime: post.modified_at ?? post.published_at,
        section,
        authors: post.author ? [post.author.name] : undefined,
        rss: page.kind === "post" ? RSS_PATHS.blog : RSS_PATHS.releases,
      };
    }
    case "story": {
      const { story } = page;
      return {
        title: story.seo?.title || story.title,
        description: truncateDescription(story.seo?.description || story.summary || firstParagraph(story.body_md)),
        path: story.path,
        seo: story.seo,
        image: imageFor(ctx, story.seo?.og_image, story.cover, generatedOgImage("story", story.title, ctx.locale.code)),
        type: "article",
        alternates: story.alternates,
        publishedTime: story.published_at,
        modifiedTime: story.modified_at ?? story.published_at,
      };
    }
  }
}

/** `Metadata` de Next para una página editorial. */
export function pageMetadata(site: Site, page: PageRef, ctx: SeoContext): Metadata {
  const messages = getMessages(ctx.locale.code);
  const s = seoFor(site, page, ctx, messages);
  const url = canonicalFor(ctx, s.path, s.seo);
  const images = ogImages(ctx, s.image);
  const languages = languageAlternates(ctx, s.alternates, s.path);

  return {
    title: s.title,
    description: s.description,
    alternates: {
      canonical: url,
      ...(languages ? { languages } : {}),
      ...(s.rss ? { types: { "application/rss+xml": absoluteUrl(ctx, s.rss) } } : {}),
    },
    ...(s.seo?.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: s.type,
      url,
      siteName: ctx.siteName,
      locale: ctx.locale.og_locale,
      title: s.title,
      description: s.description,
      images,
      ...(s.type === "article"
        ? {
            publishedTime: s.publishedTime,
            modifiedTime: s.modifiedTime,
            ...(s.section ? { section: s.section } : {}),
            ...(s.authors ? { authors: s.authors } : {}),
          }
        : {}),
    },
    twitter: { card: "summary_large_image", title: s.title, description: s.description, images: images.map((i) => i.url) },
  };
}

/** Si la página no debe aparecer en el sitemap (marcada `noindex` en el backoffice). */
export function isNoindex(page: PageRef): boolean {
  if (page.kind === "post" || page.kind === "release") return !!page.post.seo?.noindex;
  if (page.kind === "story") return !!page.story.seo?.noindex;
  return false;
}

/** `lastModified` real de una página: la fecha de modificación del contenido; índices, la más reciente de sus contenidos. */
export function lastModifiedOf(site: Site, page: PageRef): string | undefined {
  const latest = (dates: (string | undefined)[]) =>
    dates.filter((d): d is string => !!d && !Number.isNaN(Date.parse(d))).sort().at(-1);
  switch (page.kind) {
    case "post":
    case "release":
      return latest([page.post.modified_at, page.post.published_at]);
    case "story":
      return latest([page.story.modified_at, page.story.published_at]);
    case "blog-index":
      return latest(site.articles.flatMap((p) => [p.modified_at, p.published_at]));
    case "releases-index":
      return latest(site.releases.flatMap((p) => [p.modified_at, p.published_at]));
    case "stories-index":
      return latest(site.stories.flatMap((s) => [s.modified_at, s.published_at]));
    case "category":
    case "author":
      return undefined;
  }
}

// ---------------------------------------------------------------------------
// Migas y JSON-LD
// ---------------------------------------------------------------------------

export interface Crumb {
  name: string;
  /** `undefined` en la página actual. */
  path?: string;
}

export function breadcrumbsFor(site: Site, page: PageRef, messages: Messages): Crumb[] {
  const home: Crumb = { name: messages.home, path: "/" };
  const blog: Crumb = { name: messages.blog.title, path: SECTION_PATHS.blog };
  const categoryCrumbs = (categoryId?: string) => {
    const category = categoryId ? site.categoryById.get(categoryId) : undefined;
    return category ? categoryChain(site, category).map((c) => ({ name: c.name, path: c.path })) : [];
  };
  switch (page.kind) {
    case "blog-index":
      return [home, { name: messages.blog.title }];
    case "category": {
      const chain: Crumb[] = categoryChain(site, page.category).map((c) => ({ name: c.name, path: c.path }));
      chain[chain.length - 1] = { name: page.category.name };
      return [home, blog, ...chain];
    }
    case "author":
      return [home, blog, { name: page.author.name }];
    case "post": {
      const trail = trailCategory(site, page.post);
      return [home, blog, ...categoryCrumbs(trail?.id), { name: page.post.title }];
    }
    case "releases-index":
      return [home, { name: messages.releases.title }];
    case "release":
      return [home, { name: messages.releases.title, path: SECTION_PATHS.releases }, { name: page.post.title }];
    case "stories-index":
      return [home, { name: messages.stories.title }];
    case "story":
      return [home, { name: messages.stories.title, path: SECTION_PATHS.stories }, { name: page.story.title }];
  }
}

function breadcrumbLd(ctx: SeoContext, crumbs: Crumb[], currentPath: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(ctx, crumb.path ?? currentPath),
    })),
  };
}

/**
 * JSON-LD de la página (spec § 7.4). Las reseñas y los testimonios no se marcan como `Review` ni
 * `AggregateRating`: Google no muestra estrellas por reseñas que una empresa publica sobre sí misma.
 */
export function pageJsonLd(site: Site, page: PageRef, ctx: SeoContext): Record<string, unknown>[] {
  const messages = getMessages(ctx.locale.code);
  const s = seoFor(site, page, ctx, messages);
  const url = canonicalFor(ctx, s.path, s.seo);
  const inLanguage = ctx.locale.hreflang;
  const publisher = { "@type": "Organization", name: ctx.siteName, url: ctx.siteUrl };
  const breadcrumbs = breadcrumbLd(ctx, breadcrumbsFor(site, page, messages), page.path);
  const imageUrl = absoluteUrl(ctx, s.image.url);

  if (page.kind === "post" || page.kind === "release") {
    const { post } = page;
    const author = post.author
      ? {
          "@type": "Person",
          name: post.author.name,
          ...(post.author.role_title ? { jobTitle: post.author.role_title } : {}),
          ...(site.authors.has(post.author.slug) ? { url: absoluteUrl(ctx, authorPath(post.author.slug)) } : {}),
          ...sameAs(post.author.links ?? undefined),
        }
      : publisher;
    return [
      {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: post.title,
        description: s.description,
        datePublished: post.published_at,
        dateModified: post.modified_at ?? post.published_at,
        author,
        publisher,
        image: [imageUrl],
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        inLanguage,
      },
      breadcrumbs,
    ];
  }

  if (page.kind === "story") {
    const { story } = page;
    return [
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: story.title,
        description: s.description,
        datePublished: story.published_at,
        dateModified: story.modified_at ?? story.published_at,
        author: publisher,
        publisher,
        image: [imageUrl],
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        inLanguage,
      },
      breadcrumbs,
    ];
  }

  const name = s.title;
  return [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name,
      description: s.description,
      url,
      inLanguage,
      isPartOf: { "@type": "WebSite", name: ctx.siteName, url: ctx.siteUrl },
    },
    breadcrumbs,
  ];
}

function sameAs(links: Record<string, string> | undefined) {
  const urls = Object.values(links ?? {}).filter((u) => /^https?:\/\//i.test(u));
  return urls.length ? { sameAs: urls } : {};
}

/** JSON-LD listo para un `<script>`: escapa `<` como recomienda la guía de Next. */
export function jsonLdString(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** URL pública de cada página con su `lastModified`, sin las `noindex` (para el sitemap). */
export function sitemapEntries(
  site: Site,
  ctx: Pick<SeoContext, "siteUrl">,
): { url: string; lastModified?: string }[] {
  return site.pages
    .filter((page) => !isNoindex(page))
    .map((page) => {
      const seo =
        page.kind === "post" || page.kind === "release"
          ? page.post.seo
          : page.kind === "story"
            ? page.story.seo
            : undefined;
      const lastModified = lastModifiedOf(site, page);
      return { url: canonicalFor(ctx, page.path, seo), ...(lastModified ? { lastModified } : {}) };
    });
}
