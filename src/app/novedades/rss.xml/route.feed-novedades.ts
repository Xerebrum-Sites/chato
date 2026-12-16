import { buildRss } from "@/lib/editorial/rss";
import { getMessages } from "@/lib/editorial/messages";
import { RSS_PATHS } from "@/lib/editorial/seo";
import { SECTION_PATHS } from "@/lib/editorial/site";
import { getSeoContext, getSite } from "@/lib/editorial/store";

// Requerido por `output: "export"`: el feed se escribe en el build.
export const dynamic = "force-static";

/** Últimas novedades. La extensión `.feed-novedades.ts` solo se registra si hay novedades (ver next.config.ts). */
export function GET() {
  const ctx = getSeoContext();
  const messages = getMessages(ctx.locale.code);
  const xml = buildRss(
    {
      title: messages.rss.releases,
      description: messages.releases.description,
      selfPath: RSS_PATHS.releases,
      homePath: SECTION_PATHS.releases,
      posts: getSite().releases,
    },
    ctx,
  );
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
