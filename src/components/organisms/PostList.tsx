import { PostCard } from "@/components/molecules/PostCard";
import type { Messages } from "@/lib/editorial/messages";
import type { Site } from "@/lib/editorial/site";
import type { Post } from "@/lib/editorial/types";

interface PostListProps {
  site: Site;
  posts: Post[];
  messages: Messages;
  locale: string;
}

export function PostList({ site, posts, messages, locale }: PostListProps) {
  return (
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => {
        const category = post.primary_category_id ? site.categoryById.get(post.primary_category_id) : undefined;
        return (
          <li key={post.id} className="relative">
            <PostCard post={post} category={category} messages={messages} locale={locale} />
          </li>
        );
      })}
    </ul>
  );
}
