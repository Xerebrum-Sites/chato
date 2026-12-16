import { EditorialImage } from "@/components/atoms/EditorialImage";
import { formatDate, type Messages } from "@/lib/editorial/messages";
import type { Category, Post } from "@/lib/editorial/types";

interface PostCardProps {
  post: Post;
  category?: Category;
  messages: Messages;
  locale: string;
}

/** Tarjeta de un artículo o novedad. Sin portada, sin recuadro de imagen. */
export function PostCard({ post, category, messages, locale }: PostCardProps) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:border-violet-200 hover:shadow-md">
      {post.cover && (
        <EditorialImage
          image={post.cover}
          sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
          className="aspect-[1200/630] w-full object-cover"
        />
      )}
      <div className="flex flex-1 flex-col p-6">
        {category && <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-violet-700">{category.name}</p>}
        <h2 className="text-xl font-bold leading-snug text-gray-900">
          <a href={post.path} className="after:absolute after:inset-0 hover:text-violet-700">
            {post.title}
          </a>
        </h2>
        {post.excerpt && <p className="mt-3 line-clamp-3 text-gray-600">{post.excerpt}</p>}
        <p className="mt-auto flex flex-wrap gap-x-3 pt-5 text-sm text-gray-500">
          <time dateTime={post.published_at}>{formatDate(post.published_at, locale)}</time>
          {post.reading_minutes ? <span>{messages.readingMinutes(post.reading_minutes)}</span> : null}
        </p>
      </div>
    </article>
  );
}
