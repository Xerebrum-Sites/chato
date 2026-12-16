import { EditorialImage } from "@/components/atoms/EditorialImage";
import type { Story } from "@/lib/editorial/types";

/** Tarjeta de un caso de éxito: logo o portada si existen, empresa, título, resumen y la primera cifra. */
export function StoryCard({ story }: { story: Story }) {
  const image = story.cover ?? story.company?.logo;
  const metric = story.metrics?.[0];
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:border-violet-200 hover:shadow-md">
      {image && (
        <EditorialImage
          image={image}
          sizes="(min-width: 1024px) 380px, 100vw"
          className={story.cover ? "-mx-6 -mt-6 mb-5 aspect-[1200/630] max-w-none object-cover" : "mb-5 h-12 w-auto self-start object-contain"}
        />
      )}
      {story.company?.name && <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-violet-700">{story.company.name}</p>}
      <h2 className="text-xl font-bold leading-snug text-gray-900">
        <a href={story.path} className="after:absolute after:inset-0 hover:text-violet-700">
          {story.title}
        </a>
      </h2>
      {story.summary && <p className="mt-3 line-clamp-3 text-gray-600">{story.summary}</p>}
      {metric && (
        <p className="mt-auto pt-5">
          <span className="text-2xl font-black gradient-text">{metric.value}</span>{" "}
          <span className="text-sm text-gray-600">{metric.label}</span>
        </p>
      )}
    </article>
  );
}
