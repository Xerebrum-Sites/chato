import { ArrowRight } from "lucide-react";
import { EditorialImage } from "@/components/atoms/EditorialImage";
import { Reveal } from "@/components/atoms/Reveal";
import { StoryCard } from "@/components/molecules/StoryCard";
import { getMessages } from "@/lib/editorial/messages";
import { SECTION_PATHS } from "@/lib/editorial/site";
import type { Story } from "@/lib/editorial/types";

interface StoriesShowcaseProps {
  /** Casos ya elegidos y ordenados (`featuredStories`); el primero es el protagonista. */
  stories: Story[];
  locale: string;
}

/**
 * Casos de éxito en la home: uno grande, con su portada, y hasta dos más. Sin casos publicados
 * la sección no existe. Si un caso no tiene portada, el espacio visual lo ocupa un panel de
 * marca con el logo o el nombre de la empresa.
 */
export function StoriesShowcase({ stories, locale }: StoriesShowcaseProps) {
  if (!stories.length) return null;
  const messages = getMessages(locale);
  const [lead, ...rest] = stories;
  return (
    <section aria-labelledby="casos-de-exito" className="relative isolate overflow-hidden bg-white py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h2 id="casos-de-exito" className="text-3xl font-black leading-tight text-gray-900 text-balance sm:text-4xl">
                {messages.stories.heading}
              </h2>
              <p className="mt-3 text-lg text-gray-600">{messages.stories.intro}</p>
            </div>
            <a
              href={SECTION_PATHS.stories}
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-800"
            >
              {messages.story.seeAllStories}
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </a>
          </div>
        </Reveal>

        <Reveal delay={0.05}>
          <LeadStory story={lead} />
        </Reveal>

        {rest.length > 0 && (
          <ul className="mt-6 grid gap-6 md:grid-cols-2">
            {rest.map((story) => (
              <li key={story.id}>
                <StoryCard story={story} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function LeadStory({ story }: { story: Story }) {
  const metrics = (story.metrics ?? []).slice(0, 3);
  const person = story.person;
  return (
    <article className="relative grid overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm transition hover:border-violet-200 hover:shadow-lg lg:grid-cols-2">
      <div className="relative min-h-[240px] bg-[#fffaf8]">
        {story.cover ? (
          <EditorialImage
            image={story.cover}
            sizes="(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <BrandPanel story={story} />
        )}
      </div>
      <div className="flex flex-col justify-center p-8 lg:p-12">
        {story.company?.name && (
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-violet-700">{story.company.name}</p>
        )}
        <h3 className="text-2xl font-black leading-snug text-gray-900 text-balance sm:text-3xl">
          <a href={story.path} className="after:absolute after:inset-0 hover:text-violet-700">
            {story.title}
          </a>
        </h3>
        {story.quote ? (
          <blockquote className="mt-5 border-l-4 border-violet-200 pl-4 text-lg italic text-gray-700">
            “{story.quote}”
            {person?.name && (
              <footer className="mt-2 text-sm not-italic text-gray-500">
                {person.name}
                {person.role ? `, ${person.role}` : ""}
              </footer>
            )}
          </blockquote>
        ) : (
          story.summary && <p className="mt-4 text-lg text-gray-600">{story.summary}</p>
        )}
        {metrics.length > 0 && (
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            {metrics.map((metric) => (
              <div key={metric.label}>
                <dd className="text-3xl font-black gradient-text">{metric.value}</dd>
                <dt className="mt-1 text-sm text-gray-600">{metric.label}</dt>
              </div>
            ))}
          </dl>
        )}
      </div>
    </article>
  );
}

/** Reemplazo de la portada: fondo de marca con el logo (o el nombre) de la empresa. */
function BrandPanel({ story }: { story: Story }) {
  const logo = story.company?.logo;
  return (
    <div className="absolute inset-0 flex items-center justify-center gradient-bg p-10" aria-hidden={logo ? undefined : true}>
      {logo ? (
        <EditorialImage image={logo} sizes="240px" className="max-h-24 w-auto max-w-[60%] object-contain" />
      ) : (
        <span className="text-4xl font-black text-violet-700/80 text-balance text-center">{story.company?.name ?? story.title}</span>
      )}
    </div>
  );
}
