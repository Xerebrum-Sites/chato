import { CtaSection } from "@/components/organisms/CtaSection";
import { EditorialHeader } from "@/components/organisms/EditorialHeader";
import { PostList } from "@/components/organisms/PostList";
import { RelatedPosts } from "@/components/organisms/RelatedPosts";
import { ReviewsBand } from "@/components/organisms/ReviewsBand";
import { StoryGrid } from "@/components/organisms/StoryGrid";
import { EditorialImage } from "@/components/atoms/EditorialImage";
import { JsonLd } from "@/components/atoms/JsonLd";
import { Prose } from "@/components/atoms/Prose";
import { AuthorByline } from "@/components/molecules/AuthorByline";
import { Breadcrumbs } from "@/components/molecules/Breadcrumbs";
import { CategoryChips } from "@/components/molecules/CategoryChips";
import { Pagination } from "@/components/molecules/Pagination";
import { TableOfContents } from "@/components/molecules/TableOfContents";
import { formatDate, getMessages } from "@/lib/editorial/messages";
import { breadcrumbsFor, pageJsonLd, type SeoContext } from "@/lib/editorial/seo";
import {
  SECTION_PATHS,
  articlesInCategory,
  authorPath,
  extractHeadings,
  featuredReviews,
  linkableCategories,
  paginate,
  reviewsForStory,
  tableOfContents,
  tagsOf,
  type PageRef,
  type Site,
} from "@/lib/editorial/site";
import { videoEmbedUrl } from "@/lib/editorial/video";

interface ViewProps {
  site: Site;
  page: PageRef;
  ctx: SeoContext;
}

/** Despacha cada página del snapshot a su vista. */
export function EditorialView({ site, page, ctx }: ViewProps) {
  return (
    <>
      {pageJsonLd(site, page, ctx).map((data, index) => (
        <JsonLd key={index} data={data} />
      ))}
      <PageBody site={site} page={page} ctx={ctx} />
    </>
  );
}

function PageBody({ site, page, ctx }: ViewProps) {
  switch (page.kind) {
    case "blog-index":
    case "category":
    case "author":
      return <ListingView site={site} page={page} ctx={ctx} />;
    case "post":
    case "release":
      return <PostView site={site} page={page} ctx={ctx} />;
    case "releases-index":
      return <ReleasesIndexView site={site} page={page} ctx={ctx} />;
    case "stories-index":
      return <StoriesIndexView site={site} page={page} ctx={ctx} />;
    case "story":
      return <StoryView site={site} page={page} ctx={ctx} />;
  }
}

function ListingView({ site, page, ctx }: ViewProps) {
  if (page.kind !== "blog-index" && page.kind !== "category" && page.kind !== "author") return null;
  const locale = ctx.locale.code;
  const messages = getMessages(locale);
  const crumbs = breadcrumbsFor(site, page, messages);

  const base =
    page.kind === "blog-index" ? SECTION_PATHS.blog : page.kind === "category" ? page.category.path : authorPath(page.author.slug);
  const posts =
    page.kind === "blog-index"
      ? site.articles
      : page.kind === "category"
        ? articlesInCategory(site, page.category)
        : site.articles.filter((a) => a.author?.slug === page.author.slug);
  const title = page.kind === "blog-index" ? messages.blog.heading : page.kind === "category" ? page.category.name : page.author.name;
  const intro =
    page.kind === "blog-index"
      ? messages.blog.intro
      : page.kind === "category"
        ? page.category.description
        : (page.author.bio ?? undefined);

  // Categorías para seguir navegando: en el índice, las de primer nivel; en una categoría, sus hijas.
  const siblings = (site.snapshot.categories ?? []).filter(
    (c) =>
      c.scope !== "stories" &&
      site.byPath.has(c.path) &&
      (page.kind === "blog-index" ? !c.parent_id : page.kind === "category" && c.parent_id === page.category.id),
  );

  return (
    <>
      <EditorialHeader
        crumbs={crumbs}
        crumbsLabel={messages.breadcrumbs}
        title={page.page > 1 ? `${title} – ${messages.page(page.page)}` : title}
        intro={intro}
      >
        {page.kind === "author" && (page.author.role_title || page.author.photo) && (
          <div className="mt-6 flex items-center gap-4">
            {page.author.photo && <EditorialImage image={page.author.photo} sizes="64px" className="h-16 w-16 rounded-full object-cover" />}
            {page.author.role_title && <p className="font-semibold text-gray-700">{page.author.role_title}</p>}
          </div>
        )}
        <CategoryChips categories={siblings} className="mt-6" />
      </EditorialHeader>
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <PostList site={site} posts={paginate(posts, page.page)} messages={messages} locale={locale} />
        <Pagination basePath={base} page={page.page} pages={page.pages} messages={messages} />
      </section>
      <CtaSection />
    </>
  );
}

function ReleasesIndexView({ site, ctx }: ViewProps) {
  const locale = ctx.locale.code;
  const messages = getMessages(locale);
  return (
    <>
      <EditorialHeader
        crumbs={[{ name: messages.home, path: "/" }, { name: messages.releases.title }]}
        crumbsLabel={messages.breadcrumbs}
        title={messages.releases.heading}
        intro={messages.releases.intro}
      />
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <PostList site={site} posts={site.releases} messages={messages} locale={locale} />
      </section>
      <CtaSection />
    </>
  );
}

function StoriesIndexView({ site, ctx }: ViewProps) {
  const locale = ctx.locale.code;
  const messages = getMessages(locale);
  return (
    <>
      <EditorialHeader
        crumbs={[{ name: messages.home, path: "/" }, { name: messages.stories.title }]}
        crumbsLabel={messages.breadcrumbs}
        title={messages.stories.heading}
        intro={messages.stories.intro}
      />
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <StoryGrid stories={site.stories} />
      </section>
      <ReviewsBand reviews={featuredReviews(site.snapshot)} locale={locale} />
      <CtaSection />
    </>
  );
}

function PostView({ site, page, ctx }: ViewProps) {
  if (page.kind !== "post" && page.kind !== "release") return null;
  const { post } = page;
  const locale = ctx.locale.code;
  const messages = getMessages(locale);
  const isArticle = page.kind === "post";
  const categories = isArticle ? linkableCategories(site, post.category_ids) : [];
  const tags = tagsOf(site, post.tag_ids);
  const toc = isArticle ? tableOfContents(extractHeadings(post.body_md)) : [];
  const crumbs = breadcrumbsFor(site, page, messages);

  return (
    <>
      <article>
        <header className="relative isolate overflow-hidden bg-[#fffaf5] pb-10 pt-28 lg:pt-32">
          <div className="absolute inset-0 gradient-bg opacity-70" aria-hidden="true" />
          <div className="relative mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <Breadcrumbs crumbs={crumbs} label={messages.breadcrumbs} />
            <CategoryChips categories={categories} className="mb-4" />
            <h1 className="text-4xl font-black leading-tight text-gray-900 text-balance sm:text-5xl">{post.title}</h1>
            {post.excerpt && <p className="mt-4 text-xl text-gray-600">{post.excerpt}</p>}
            <div className="mt-6">
              <AuthorByline post={post} linkAuthor={!!post.author && site.authors.has(post.author.slug)} messages={messages} locale={locale} />
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
          {post.cover && (
            <figure className="mb-8">
              <EditorialImage image={post.cover} priority sizes="(min-width: 768px) 768px, 100vw" className="w-full rounded-2xl" />
              {post.cover.caption && <figcaption className="mt-2 text-sm text-gray-500">{post.cover.caption}</figcaption>}
            </figure>
          )}
          <TableOfContents items={toc} title={messages.tableOfContents} />
          <Prose markdown={post.body_md} />
          {tags.length > 0 && (
            <ul className="mt-10 flex flex-wrap gap-2" aria-label={messages.topics}>
              {tags.map((tag) => (
                <li key={tag.id} className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
                  {tag.name}
                </li>
              ))}
            </ul>
          )}
          {isArticle && <RelatedPosts site={site} post={post} messages={messages} locale={locale} />}
        </div>
      </article>
      <CtaSection />
    </>
  );
}

function StoryView({ site, page, ctx }: ViewProps) {
  if (page.kind !== "story") return null;
  const { story } = page;
  const locale = ctx.locale.code;
  const messages = getMessages(locale);
  const t = messages.story;
  const crumbs = breadcrumbsFor(site, page, messages);
  const industry = story.industry_tag_id ? site.tagById.get(story.industry_tag_id)?.name : undefined;
  const since = story.company?.customer_since?.slice(0, 4);
  const facts: { label: string; value: string }[] = [
    ...(industry ? [{ label: t.industry, value: industry }] : []),
    ...(story.employee_range ? [{ label: t.employees, value: story.employee_range.label }] : []),
    ...(since ? [{ label: "", value: t.customerSince(since) }] : []),
  ];
  const embed = videoEmbedUrl(story.video_url);
  const reviews = reviewsForStory(site.snapshot, story.id);
  const sections = [
    { id: "desafio", title: t.challenge, markdown: story.challenge_md },
    { id: "solucion", title: t.solution, markdown: story.solution_md },
    { id: "resultados", title: t.results, markdown: story.results_md },
  ].filter((s) => s.markdown?.trim());

  return (
    <>
      <article>
        <header className="relative isolate overflow-hidden bg-[#fffaf5] pb-10 pt-28 lg:pt-32">
          <div className="absolute inset-0 gradient-bg opacity-70" aria-hidden="true" />
          <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <Breadcrumbs crumbs={crumbs} label={messages.breadcrumbs} />
            {(story.company?.logo || story.company?.name) && (
              <div className="mb-5 flex items-center gap-4">
                {story.company.logo && <EditorialImage image={story.company.logo} sizes="160px" className="h-12 w-auto object-contain" />}
                {story.company.name &&
                  (story.company.website_url ? (
                    <a href={story.company.website_url} rel="noopener noreferrer nofollow" className="font-semibold text-gray-800 hover:underline">
                      {story.company.name}
                    </a>
                  ) : (
                    <span className="font-semibold text-gray-800">{story.company.name}</span>
                  ))}
              </div>
            )}
            <h1 className="text-4xl font-black leading-tight text-gray-900 text-balance sm:text-5xl">{story.title}</h1>
            {story.summary && <p className="mt-4 text-xl text-gray-600">{story.summary}</p>}
            {facts.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600">
                {facts.map((fact) => (
                  <li key={`${fact.label}${fact.value}`}>
                    {fact.label && <span className="text-gray-500">{fact.label}: </span>}
                    <span className="font-semibold text-gray-800">{fact.value}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-sm text-gray-500">
              <time dateTime={story.published_at}>{formatDate(story.published_at, locale)}</time>
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-4xl px-4 pb-8 pt-8 sm:px-6 lg:px-8">
          {story.cover && (
            <figure className="mb-8">
              <EditorialImage image={story.cover} priority sizes="(min-width: 896px) 896px, 100vw" className="w-full rounded-2xl" />
              {story.cover.caption && <figcaption className="mt-2 text-sm text-gray-500">{story.cover.caption}</figcaption>}
            </figure>
          )}

          {story.quote && (
            <figure className="my-8 rounded-2xl border border-violet-200 bg-violet-50 p-6">
              <blockquote className="text-xl font-semibold text-gray-900">“{story.quote}”</blockquote>
              {story.person?.name && (
                <figcaption className="mt-4 flex items-center gap-3 text-sm text-gray-700">
                  {story.person.photo && <EditorialImage image={story.person.photo} sizes="48px" className="h-12 w-12 rounded-full object-cover" />}
                  <span>
                    <span className="font-semibold">{story.person.name}</span>
                    {story.person.role && <span className="text-gray-500"> · {story.person.role}</span>}
                  </span>
                </figcaption>
              )}
            </figure>
          )}

          {story.metrics && story.metrics.length > 0 && (
            <section aria-labelledby="metricas" className="my-10">
              <h2 id="metricas" className="mb-4 text-2xl font-black text-gray-900">
                {t.metrics}
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {story.metrics.map((metric) => (
                  <li key={`${metric.value}-${metric.label}`} className="rounded-2xl border border-gray-200 bg-white p-5">
                    <p className="text-3xl font-black gradient-text">{metric.value}</p>
                    <p className="mt-1 text-gray-600">{metric.label}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {sections.map((section) => (
            <section key={section.id} aria-labelledby={section.id} className="my-10">
              <h2 id={section.id} className="mb-3 text-2xl font-black text-gray-900">
                {section.title}
              </h2>
              <Prose markdown={section.markdown!} baseLevel={3} />
            </section>
          ))}

          {story.body_md?.trim() && <Prose markdown={story.body_md} className="my-10" />}

          {story.video_url && (
            <section aria-labelledby="video" className="my-10">
              <h2 id="video" className="mb-3 text-2xl font-black text-gray-900">
                {t.video}
              </h2>
              {embed ? (
                <iframe
                  src={embed}
                  title={`${t.video}: ${story.title}`}
                  loading="lazy"
                  allow="encrypted-media; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  className="aspect-video w-full rounded-2xl border-0"
                />
              ) : (
                <a href={story.video_url} rel="noopener noreferrer nofollow" className="font-semibold text-violet-700 underline">
                  {story.video_url}
                </a>
              )}
            </section>
          )}

          <p className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
            <a href={SECTION_PATHS.stories} className="text-violet-700 hover:underline">
              {t.seeAllStories}
            </a>
            <a href="/casos-de-uso/" className="text-violet-700 hover:underline">
              {t.relatedUseCases}
            </a>
          </p>
        </div>
      </article>
      <ReviewsBand reviews={reviews} locale={locale} heading={t.reviewsAbout} />
      <CtaSection />
    </>
  );
}
