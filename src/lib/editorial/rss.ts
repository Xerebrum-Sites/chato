/**
 * RSS 2.0 estático (spec § 7.5): los últimos artículos y, por separado, las novedades.
 */
import { absoluteUrl, canonicalFor, firstParagraph, truncateDescription, type SeoContext } from "./seo";
import type { Post } from "./types";

export const FEED_LIMIT = 20;

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Caracteres de control que XML 1.0 no admite.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

const rfc822 = (iso: string): string => new Date(iso).toUTCString();

export interface FeedInput {
  title: string;
  description: string;
  /** Ruta del feed, por ejemplo `/rss.xml`. */
  selfPath: string;
  /** Ruta de la sección que resume, por ejemplo `/blog/`. */
  homePath: string;
  /** Publicaciones, de la más nueva a la más vieja. */
  posts: Post[];
}

export function buildRss(input: FeedInput, ctx: SeoContext): string {
  const items = input.posts.slice(0, FEED_LIMIT);
  const lastBuild = items
    .map((p) => p.modified_at ?? p.published_at)
    .sort()
    .at(-1);

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml(input.title)}</title>`,
    `    <link>${escapeXml(absoluteUrl(ctx, input.homePath))}</link>`,
    `    <description>${escapeXml(input.description)}</description>`,
    `    <language>${escapeXml(ctx.locale.hreflang)}</language>`,
    ...(lastBuild ? [`    <lastBuildDate>${rfc822(lastBuild)}</lastBuildDate>`] : []),
    `    <atom:link href="${escapeXml(absoluteUrl(ctx, input.selfPath))}" rel="self" type="application/rss+xml" />`,
  ];

  for (const post of items) {
    const link = canonicalFor(ctx, post.path, post.seo);
    const summary = truncateDescription(post.excerpt || firstParagraph(post.body_md), 300);
    lines.push(
      "    <item>",
      `      <title>${escapeXml(post.title)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <pubDate>${rfc822(post.published_at)}</pubDate>`,
      ...(summary ? [`      <description>${escapeXml(summary)}</description>`] : []),
      "    </item>",
    );
  }

  lines.push("  </channel>", "</rss>", "");
  return lines.join("\n");
}
