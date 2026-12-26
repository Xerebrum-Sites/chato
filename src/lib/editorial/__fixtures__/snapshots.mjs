/** Snapshots de ejemplo con la forma real de la API (spec 0474 § 6.1). Solo para pruebas. */

const hex = (char) => char.repeat(32);

/** Un texto legal como lo entrega la API. */
export function legalText(document, audience, locale) {
  const slug = { terms: { es: "terminos", en: "en/terms" }, privacy: { es: "privacidad", en: "en/privacy" } };
  return {
    document,
    audience,
    locale,
    path: `/${slug[document][locale] ?? `${locale}/${document}`}/`,
    title: `${document} ${audience} ${locale}`,
    body_md: "Introducción.\n\n## 1. Uno\n\nTexto.",
    updated_on: "2026-11-16",
    version: 1,
  };
}

/** Sin contenido publicado: lo que devuelve la API antes de cargar nada. */
export function minimalSnapshot() {
  return {
    schema_version: 1,
    locale: { code: "es", hreflang: "es", og_locale: "es_AR", is_default: true },
    locales: [{ code: "es", hreflang: "es", is_default: true }],
    categories: [],
    tags: [],
    posts: [],
    stories: [],
    reviews: [],
    legal: [legalText("terms", "ar", "es"), legalText("privacy", "ar", "es")],
    redirects: [],
    redirect_problems: [],
  };
}

/** Con todo lo opcional presente: artículo, novedad, caso de éxito, reseña y redirección. */
export function fullSnapshot() {
  const snapshot = minimalSnapshot();
  snapshot.categories = [
    {
      id: "cat-1",
      parent_id: null,
      scope: "post",
      slug: "guias",
      name: "Guías",
      description: "Guías prácticas",
      path: "/blog/categoria/guias/",
    },
  ];
  snapshot.tags = [{ id: "tag-1", kind: "topic", key: "whatsapp", slug: "whatsapp", name: "WhatsApp" }];
  snapshot.posts = [
    {
      id: "post-1",
      kind: "article",
      slug: "atender-por-whatsapp",
      path: "/blog/atender-por-whatsapp/",
      title: "Cómo atender por WhatsApp",
      excerpt: "Una guía corta.",
      body_md: "## Paso 1\n\nTexto con **negrita** y un enlace <https://axtroos.com>.",
      published_at: "2026-12-01T10:00:00+00:00",
      modified_at: "2026-12-02T10:00:00+00:00",
      reading_minutes: 4,
      primary_category_id: "cat-1",
      category_ids: ["cat-1"],
      tag_ids: ["tag-1"],
      author: { id: "a-1", slug: "ana", name: "Ana", photo: image("a", "Ana") },
      cover: image("b", "Portada del artículo"),
      is_featured: true,
      seo: {
        title: "Atender por WhatsApp",
        description: "Cómo atender clientes por WhatsApp.",
        og_image: image("c", "Imagen social"),
      },
      alternates: [],
    },
    {
      id: "post-2",
      kind: "release_note",
      slug: "bandeja-unificada",
      path: "/novedades/bandeja-unificada/",
      title: "Bandeja unificada",
      body_md: "Ahora todo en un solo lugar.",
      published_at: "2026-12-05T10:00:00+00:00",
      modified_at: "2026-12-05T10:00:00+00:00",
      category_ids: [],
      tag_ids: [],
      seo: {},
      alternates: [],
    },
  ];
  snapshot.stories = [
    {
      id: "story-1",
      slug: "clinica-sur",
      path: "/casos-de-exito/clinica-sur/",
      title: "Clínica Sur ordena su agenda",
      summary: "De cuatro herramientas a una.",
      challenge_md: "Atendían por **cuatro** canales.",
      solution_md: "Centralizaron todo.",
      results_md: "Menos tiempo de respuesta.",
      published_at: "2026-12-03T10:00:00+00:00",
      modified_at: "2026-12-03T10:00:00+00:00",
      company: { name: "Clínica Sur", logo: image("d", "Logo de Clínica Sur") },
      customer_type: { key: "pyme", label: "Pyme" },
      employee_range: { key: "6-20", label: "6 a 20 personas", min: 6, max: 20 },
      person: { name: "Lucía", role: "Directora", photo: image("e", "Lucía") },
      quote: "Cambió nuestro día a día.",
      metrics: [{ value: "-40%", label: "tiempo de respuesta" }],
      category_ids: [],
      tag_ids: [],
      seo: {},
      alternates: [],
    },
  ];
  snapshot.reviews = [
    {
      id: "rev-1",
      source: "capterra",
      source_label: "Capterra",
      source_url: "https://www.capterra.com/reviews/1",
      rating: 4.5,
      rating_scale: 5,
      author_display_name: "Marcos",
      body: "Muy buena herramienta.",
      locale: "es",
      reviewed_at: "2026-11-20T00:00:00+00:00",
      is_featured: true,
      story_id: "story-1",
    },
  ];
  snapshot.redirects = [{ from: "/blog/atender-whatsapp/", to: "/blog/atender-por-whatsapp/" }];
  return snapshot;
}

function image(char, alt) {
  return {
    url: `/api/landing/public/assets/${hex(char)}.webp`,
    mime_type: "image/webp",
    width: 1200,
    height: 630,
    alt,
  };
}

export const IMAGE_NAMES = ["a", "b", "c", "d", "e"].map((char) => `${hex(char)}.webp`);
