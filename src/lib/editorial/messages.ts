/**
 * Textos de la interfaz del contenido editorial, por idioma (spec § 6.3).
 * Ninguna plantilla escribe estos textos a mano: los pide con `getMessages(locale)`.
 */
import type { NavLabels } from "./site";

export interface Messages {
  nav: NavLabels;
  blog: { title: string; description: string; heading: string; intro: string };
  releases: { title: string; description: string; heading: string; intro: string };
  stories: { title: string; description: string; heading: string; intro: string };
  home: string;
  category: string;
  categories: string;
  topics: string;
  author: string;
  authorPosts: (name: string) => string;
  authorTitle: (name: string) => string;
  authorDescription: (name: string) => string;
  page: (n: number) => string;
  pageOf: (n: number, total: number) => string;
  pagination: string;
  previous: string;
  next: string;
  readMore: string;
  readingMinutes: (n: number) => string;
  publishedOn: string;
  updatedOn: string;
  by: string;
  tableOfContents: string;
  relatedPosts: string;
  reviews: { heading: string; viewOriginal: string; ratingOf: (rating: string, scale: number) => string; source: string };
  story: {
    challenge: string;
    solution: string;
    results: string;
    metrics: string;
    video: string;
    customerSince: (year: string) => string;
    employees: string;
    industry: string;
    visitSite: string;
    reviewsAbout: string;
    relatedUseCases: string;
    seeAllStories: string;
    fromUseCases: string;
  };
  breadcrumbs: string;
  rss: { blog: string; releases: string };
  cta: { title: string; body: string; action: string };
  empty: string;
}

const es: Messages = {
  nav: {
    blog: "Blog",
    releases: "Novedades",
    stories: "Casos de éxito",
    resources: "Recursos",
    hints: {
      blog: "Guías e ideas para atender mejor",
      releases: "Lo último que sumamos a la plataforma",
      stories: "Cómo equipos reales usan Axtroos",
    },
  },
  blog: {
    title: "Blog",
    description: "Guías, ideas y buenas prácticas para atender mejor a tus clientes y ordenar la operación de tu equipo.",
    heading: "Blog de Axtroos",
    intro: "Guías, ideas y buenas prácticas para atender mejor a tus clientes y ordenar la operación de tu equipo.",
  },
  releases: {
    title: "Novedades",
    description: "Lo último que sumamos a Axtroos: funciones nuevas, mejoras y cambios de la plataforma.",
    heading: "Novedades de Axtroos",
    intro: "Lo último que sumamos a la plataforma: funciones nuevas, mejoras y cambios.",
  },
  stories: {
    title: "Casos de éxito",
    description: "Cómo equipos reales usan Axtroos para centralizar sus canales y responder más rápido.",
    heading: "Casos de éxito",
    intro: "Cómo equipos reales usan Axtroos para centralizar sus canales y responder más rápido.",
  },
  home: "Inicio",
  category: "Categoría",
  categories: "Categorías",
  topics: "Temas",
  author: "Autor",
  authorPosts: (name) => `Artículos de ${name}`,
  authorTitle: (name) => `${name}, autor en el blog`,
  authorDescription: (name) => `Artículos de ${name} en el blog de Axtroos.`,
  page: (n) => `Página ${n}`,
  pageOf: (n, total) => `Página ${n} de ${total}`,
  pagination: "Paginación",
  previous: "Anterior",
  next: "Siguiente",
  readMore: "Leer más",
  readingMinutes: (n) => `${n} min de lectura`,
  publishedOn: "Publicado el",
  updatedOn: "Actualizado el",
  by: "Por",
  tableOfContents: "En este artículo",
  relatedPosts: "Te puede interesar",
  reviews: {
    heading: "Lo que dicen quienes usan Axtroos",
    viewOriginal: "Ver la reseña original",
    ratingOf: (rating, scale) => `${rating} de ${scale}`,
    source: "Fuente",
  },
  story: {
    challenge: "El desafío",
    solution: "La solución",
    results: "Los resultados",
    metrics: "Resultados en números",
    video: "Video",
    customerSince: (year) => `Cliente desde ${year}`,
    employees: "Empleados",
    industry: "Rubro",
    visitSite: "Sitio web",
    reviewsAbout: "Reseñas sobre este caso",
    relatedUseCases: "¿Tu rubro es otro? Mirá los casos de uso por industria",
    seeAllStories: "Ver todos los casos de éxito",
    fromUseCases: "Mirá cómo equipos reales usan Axtroos: casos de éxito",
  },
  breadcrumbs: "Migas de pan",
  rss: { blog: "Blog de Axtroos", releases: "Novedades de Axtroos" },
  cta: {
    title: "Probá Axtroos con tu equipo",
    body: "Conectá tus canales y empezá a atender desde una sola bandeja.",
    action: "Crear cuenta",
  },
  empty: "Todavía no hay publicaciones.",
};

const CATALOG: Record<string, Messages> = { es };

/** Textos del idioma pedido; si no hay catálogo para él, los del idioma por defecto. */
export function getMessages(locale: string): Messages {
  return CATALOG[locale] ?? es;
}

/** Fecha larga en el idioma del contenido (`15 de diciembre de 2026`). */
export function formatDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(date);
}
