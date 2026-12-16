import { StoryCard } from "@/components/molecules/StoryCard";
import type { Story } from "@/lib/editorial/types";

export function StoryGrid({ stories }: { stories: Story[] }) {
  return (
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {stories.map((story) => (
        <li key={story.id}>
          <StoryCard story={story} />
        </li>
      ))}
    </ul>
  );
}
