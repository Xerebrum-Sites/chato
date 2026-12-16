import { PostList } from "@/components/organisms/PostList";
import type { Messages } from "@/lib/editorial/messages";
import { relatedPosts, type Site } from "@/lib/editorial/site";
import type { Post } from "@/lib/editorial/types";

/** Hasta 3 artículos relacionados; sin ninguno, no hay bloque. */
export function RelatedPosts({ site, post, messages, locale }: { site: Site; post: Post; messages: Messages; locale: string }) {
  const related = relatedPosts(site, post, 3);
  if (!related.length) return null;
  return (
    <section aria-labelledby="relacionados" className="mt-16 border-t border-gray-200 pt-12">
      <h2 id="relacionados" className="mb-6 text-2xl font-black text-gray-900">
        {messages.relatedPosts}
      </h2>
      <PostList site={site} posts={related} messages={messages} locale={locale} />
    </section>
  );
}
