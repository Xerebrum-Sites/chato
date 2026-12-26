/**
 * Forma del snapshot que deja `scripts/fetch-content.mjs` en `.content/snapshot.json`
 * (contrato de la spec 0474 § 6.1 de la plataforma). Las claves sin dato pueden faltar.
 */

export interface ImageAsset {
  /** Ya reescrita por el build a `/media/<nombre>`. */
  url: string;
  mime_type?: string;
  width?: number;
  height?: number;
  alt?: string | null;
  caption?: string | null;
}

export interface LocaleInfo {
  code: string;
  hreflang: string;
  og_locale?: string;
  is_default: boolean;
}

export interface Category {
  id: string;
  parent_id?: string | null;
  scope?: string;
  slug: string;
  name: string;
  description?: string;
  seo_title?: string;
  meta_description?: string;
  path: string;
}

export interface Tag {
  id: string;
  kind?: string;
  key?: string;
  external_ref?: string;
  slug?: string;
  name: string;
}

export interface Author {
  id: string;
  slug: string;
  name: string;
  role_title?: string | null;
  bio?: string | null;
  links?: Record<string, string> | null;
  photo?: ImageAsset | null;
}

export interface Seo {
  // La plataforma manda `null` en lo que no se completó en el backoffice.
  title?: string | null;
  description?: string | null;
  canonical_url?: string | null;
  noindex?: boolean;
  og_image?: ImageAsset | null;
}

export interface Alternate {
  hreflang: string;
  path: string;
}

export type PostKind = "article" | "release_note";

export interface Post {
  id: string;
  kind: PostKind;
  slug: string;
  path: string;
  title: string;
  excerpt?: string;
  body_md: string;
  published_at: string;
  modified_at?: string;
  reading_minutes?: number;
  primary_category_id?: string | null;
  category_ids?: string[];
  tag_ids?: string[];
  author?: Author | null;
  cover?: ImageAsset | null;
  /** Página pilar a la que apunta la publicación (clave de la plataforma), o `null`. */
  pillar_page?: string | null;
  is_featured?: boolean;
  seo?: Seo;
  alternates?: Alternate[];
}

export interface Metric {
  value: string;
  label: string;
  measured_at?: string;
}

export interface Story {
  id: string;
  slug: string;
  path: string;
  title: string;
  summary?: string;
  challenge_md?: string;
  solution_md?: string;
  results_md?: string;
  body_md?: string;
  published_at: string;
  modified_at?: string;
  company?: {
    name?: string;
    logo?: ImageAsset;
    website_url?: string;
    customer_since?: string;
  };
  /** Opción del catálogo, ya traducida. */
  customer_type?: { key: string; label: string; description?: string } | null;
  /** Opción del catálogo, ya traducida; `max` falta si el rango no tiene tope. */
  employee_range?: { key: string; label: string; min?: number; max?: number | null } | null;
  industry_tag_id?: string;
  primary_category_id?: string | null;
  category_ids?: string[];
  tag_ids?: string[];
  person?: { name?: string; role?: string; photo?: ImageAsset };
  quote?: string;
  metrics?: Metric[];
  video_url?: string;
  cover?: ImageAsset;
  is_featured?: boolean;
  seo?: Seo;
  alternates?: Alternate[];
}

export interface Review {
  id: string;
  source: string;
  source_label: string;
  source_url: string;
  rating: number;
  rating_scale: number;
  author_display_name?: string;
  author_role?: string;
  author_company?: string;
  title?: string;
  body?: string;
  locale?: string;
  reviewed_at?: string;
  is_featured?: boolean;
  story_id?: string | null;
}

export type LegalDocument = "terms" | "privacy";
export type LegalAudience = "ar" | "intl";

export interface LegalText {
  document: LegalDocument;
  /** Contrataciones en Argentina o en el resto del mundo: el titular del servicio es otro. */
  audience: LegalAudience;
  locale: string;
  path: string;
  title: string;
  body_md: string;
  /** `AAAA-MM-DD`. */
  updated_on: string;
  version: number;
}

export interface Redirect {
  from: string;
  to: string;
}

export interface Snapshot {
  schema_version: number;
  locale: LocaleInfo;
  locales: Omit<LocaleInfo, "og_locale">[];
  categories: Category[];
  tags: Tag[];
  posts: Post[];
  stories: Story[];
  reviews: Review[];
  legal: LegalText[];
  redirects: Redirect[];
  redirect_problems: unknown[];
}
