import { EditorialImage } from "@/components/atoms/EditorialImage";
import { formatDate, type Messages } from "@/lib/editorial/messages";
import { authorPath } from "@/lib/editorial/site";
import type { Post } from "@/lib/editorial/types";

interface AuthorBylineProps {
  post: Post;
  /** Si el autor tiene página propia (tiene artículos) se enlaza. */
  linkAuthor: boolean;
  messages: Messages;
  locale: string;
}

/** Autor, fecha de publicación, actualización y tiempo de lectura; cada dato solo si existe. */
export function AuthorByline({ post, linkAuthor, messages, locale }: AuthorBylineProps) {
  const { author } = post;
  const updated = post.modified_at && post.modified_at.slice(0, 10) !== post.published_at.slice(0, 10);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 text-sm text-gray-600">
      {author && (
        <div className="flex items-center gap-3">
          {author.photo && <EditorialImage image={author.photo} sizes="40px" className="h-10 w-10 rounded-full object-cover" />}
          <div className="leading-tight">
            <span className="text-gray-500">{messages.by} </span>
            {linkAuthor ? (
              <a href={authorPath(author.slug)} className="font-semibold text-gray-900 hover:underline">
                {author.name}
              </a>
            ) : (
              <span className="font-semibold text-gray-900">{author.name}</span>
            )}
            {author.role_title && <div className="text-xs text-gray-500">{author.role_title}</div>}
          </div>
        </div>
      )}
      <span>
        <span className="sr-only">{messages.publishedOn} </span>
        <time dateTime={post.published_at}>{formatDate(post.published_at, locale)}</time>
      </span>
      {updated && post.modified_at && (
        <span>
          {messages.updatedOn} <time dateTime={post.modified_at}>{formatDate(post.modified_at, locale)}</time>
        </span>
      )}
      {post.reading_minutes ? <span>{messages.readingMinutes(post.reading_minutes)}</span> : null}
    </div>
  );
}
