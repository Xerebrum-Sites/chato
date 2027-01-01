/**
 * Contrato del snapshot de contenido editorial y sus validaciones (spec 0001 § 5 y § 8).
 *
 * Son funciones puras, sin red ni disco: las usan `scripts/fetch-content.mjs` y las pruebas.
 * Es JavaScript (no TypeScript) a propósito: lo ejecuta `node` antes de `next build`, y Node 20
 * (Dockerfile de staging) no entiende TypeScript.
 *
 * Cada validación existe para que el build falle entero en vez de publicar una landing a medias.
 */

/** Versión del snapshot que esta landing sabe leer (`SCHEMA_VERSION` de la plataforma). */
export const SUPPORTED_SCHEMA_VERSION = 1;

/** Claves que la plataforma nunca debe enviar; si llegan, es un defecto de la plataforma. */
export const FORBIDDEN_KEYS = ["focus_keyword", "source_note", "external_id", "import_method"];

/** Prefijo con el que la API entrega las imágenes. */
export const ASSET_PREFIX = "/api/landing/public/assets/";

/** Tipos de imagen aceptados y el `Content-Type` que debe traer cada extensión. */
export const IMAGE_TYPES = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

/** `_redirects` de Cloudflare admite 2.000 reglas estáticas; se avisa antes de llegar. */
export const MAX_REDIRECTS = 2000;
export const WARN_REDIRECTS = 1500;

const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";
const ASSET_NAME = new RegExp(`^[a-f0-9]{32}\\.(${Object.keys(IMAGE_TYPES).join("|")})$`);
const POST_PATH = {
  article: new RegExp(`^/blog/(${SLUG})/$`),
  release_note: new RegExp(`^/novedades/(${SLUG})/$`),
};
const CATEGORY_PATH = new RegExp(`^/blog/categoria/(?:${SLUG}/){1,3}$`);
const STORY_PATH = new RegExp(`^/casos-de-exito/(${SLUG})/$`);
/** Segmentos que la landing usa para sus propias páginas (la plataforma ya los reserva). */
const RESERVED_POST_SLUGS = new Set(["categoria", "pagina"]);
const RESERVED_STORY_SLUGS = new Set(["pagina"]);
/** Una ruta de redirección vieja: solo caracteres que `_redirects` no interpreta como patrón. */
const REDIRECT_PATH = /^\/[A-Za-z0-9\-_./~%]*$/;

/**
 * Textos legales (spec 0002): la página de cada documento por idioma. Las direcciones están
 * registradas en Meta y en el pie del sitio, así que se comprueban y no se aceptan otras.
 */
export const LEGAL_PATHS = {
  terms: { es: "/terminos/", en: "/en/terms/" },
  privacy: { es: "/privacidad/", en: "/en/privacy/" },
};
const LEGAL_AUDIENCES = ["ar", "intl"];

/** Snapshot vacío: lo que se usa cuando el contenido es opcional y la API no respondió. */
export function emptySnapshot() {
  return {
    schema_version: SUPPORTED_SCHEMA_VERSION,
    empty: true,
    locale: { code: "es", hreflang: "es", og_locale: "es_AR", is_default: true },
    locales: [],
    categories: [],
    tags: [],
    posts: [],
    stories: [],
    reviews: [],
    legal: [],
    redirects: [],
    redirect_problems: [],
  };
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value.trim().length > 0;

/**
 * Devuelve el primer fragmento de HTML crudo de un Markdown, o `null`.
 *
 * El código (bloques y en línea) no cuenta, y tampoco los enlaces automáticos `<https://…>` ni
 * `<correo@dominio>`, que son Markdown válido: un nombre de etiqueta va seguido de espacio, `/` o
 * `>`, nunca de `:` ni `@`.
 */
export function findRawHtml(markdown) {
  if (typeof markdown !== "string") return null;
  const withoutCode = markdown
    .replace(/(```|~~~)[\s\S]*?(\1|$)/g, "")
    .replace(/`[^`\n]*`/g, "");
  const match = withoutCode.match(/<!--|<\/?[A-Za-z][A-Za-z0-9-]*(?:[\s/>])/);
  return match ? match[0].trim() : null;
}

/** Recorre el snapshot y devuelve las rutas de todas las claves cuyo nombre está en `keys`. */
export function findKeys(value, keys, path = "") {
  const found = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => found.push(...findKeys(item, keys, `${path}[${index}]`)));
  } else if (isObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      const here = path ? `${path}.${key}` : key;
      if (keys.includes(key)) found.push(here);
      found.push(...findKeys(child, keys, here));
    }
  }
  return found;
}

/** Un objeto con `url` dentro del prefijo de imágenes de la API es una imagen. */
const isAsset = (value) =>
  isObject(value) && typeof value.url === "string" && value.url.startsWith(ASSET_PREFIX);

/**
 * Lista las imágenes del snapshot con el rol que cumplen:
 * - `content`: se muestran en la página; exigen `alt`, `width` y `height`;
 * - `author`: foto junto al nombre del autor, que ya la describe;
 * - `og`: imagen social, no se muestra en la página.
 */
export function collectAssets(snapshot) {
  const found = [];
  const add = (asset, where, role) => {
    if (asset !== undefined && asset !== null) found.push({ asset, where, role });
  };
  (snapshot.posts ?? []).forEach((post, i) => {
    add(post.cover, `posts[${i}].cover`, "content");
    add(post.author?.photo, `posts[${i}].author.photo`, "author");
    add(post.seo?.og_image, `posts[${i}].seo.og_image`, "og");
  });
  (snapshot.stories ?? []).forEach((story, i) => {
    add(story.cover, `stories[${i}].cover`, "content");
    add(story.company?.logo, `stories[${i}].company.logo`, "content");
    add(story.person?.photo, `stories[${i}].person.photo`, "content");
    add(story.seo?.og_image, `stories[${i}].seo.og_image`, "og");
  });
  return found;
}

/** Nombre de archivo de una imagen de la API (`<32 hex>.<ext>`), o `null` si no es válido. */
export function assetName(url) {
  if (typeof url !== "string" || !url.startsWith(ASSET_PREFIX)) return null;
  const name = url.slice(ASSET_PREFIX.length);
  return ASSET_NAME.test(name) ? name : null;
}

/** Copia del snapshot con cada `url` de imagen de la API cambiada por `/media/<nombre>`. */
export function rewriteAssetUrls(value) {
  if (Array.isArray(value)) return value.map(rewriteAssetUrls);
  if (!isObject(value)) return value;
  const copy = {};
  for (const [key, child] of Object.entries(value)) copy[key] = rewriteAssetUrls(child);
  if (isAsset(value)) {
    const name = assetName(value.url);
    if (name) copy.url = `/media/${name}`;
  }
  return copy;
}

/**
 * Valida el snapshot. Devuelve `{ problems, warnings }`; el build falla si hay `problems`.
 * Cada mensaje dice qué recurso falla para poder corregirlo en el backoffice.
 */
export function validateSnapshot(snapshot) {
  const problems = [];
  const warnings = [];
  const problem = (message) => problems.push(message);

  if (!isObject(snapshot)) {
    return { problems: ["El snapshot no es un objeto JSON."], warnings };
  }

  // 2. Versión del contrato.
  if (snapshot.schema_version !== SUPPORTED_SCHEMA_VERSION) {
    problem(
      `schema_version ${JSON.stringify(snapshot.schema_version)} no soportada; ` +
        `esta landing lee la ${SUPPORTED_SCHEMA_VERSION}.`,
    );
    return { problems, warnings }; // con otro contrato el resto no se puede interpretar
  }

  for (const key of ["categories", "tags", "posts", "stories", "reviews", "redirects"]) {
    if (!Array.isArray(snapshot[key])) problem(`"${key}" falta o no es una lista.`);
  }
  if (problems.length) return { problems, warnings };

  // Idioma: solo se genera el idioma por defecto (§ 6.3).
  if (!isObject(snapshot.locale) || !isText(snapshot.locale.code)) {
    problem('Falta "locale.code".');
  } else if (snapshot.locale.is_default !== true) {
    problem(
      `El idioma pedido (${snapshot.locale.code}) no es el idioma por defecto de la plataforma.`,
    );
  }
  if (Array.isArray(snapshot.locales) && snapshot.locales.length > 1) {
    const others = snapshot.locales
      .filter((locale) => locale.code !== snapshot.locale?.code)
      .map((locale) => locale.code);
    warnings.push(
      `Hay más de un idioma habilitado; solo se genera "${snapshot.locale?.code}". ` +
        `Se ignoran: ${others.join(", ")}.`,
    );
  }

  // 3. La plataforma debe haber reportado cero problemas de redirección.
  if (Array.isArray(snapshot.redirect_problems) && snapshot.redirect_problems.length > 0) {
    for (const item of snapshot.redirect_problems) {
      problem(`La plataforma reporta un problema de redirección: ${JSON.stringify(item)}.`);
    }
  }

  // 7. Claves internas.
  for (const path of findKeys(snapshot, FORBIDDEN_KEYS)) {
    problem(`El snapshot incluye una clave interna (${path}). Es un defecto de la plataforma.`);
  }

  // Dominio retirado: no debe aparecer en ningún dato.
  if (/heychato/i.test(JSON.stringify(snapshot))) {
    problem('El snapshot menciona "heychato", un dominio retirado.');
  }

  const livePaths = new Map(); // ruta -> descripción del recurso, para detectar duplicados
  const claimPath = (path, label) => {
    if (livePaths.has(path)) {
      problem(`Dos recursos generan la ruta ${path}: ${livePaths.get(path)} y ${label}.`);
    } else {
      livePaths.set(path, label);
    }
  };

  const categoryIds = new Set();
  snapshot.categories.forEach((category, i) => {
    const label = `categories[${i}] (${category?.name ?? category?.id ?? "?"})`;
    if (!isText(category?.id)) problem(`${label}: falta id.`);
    else categoryIds.add(category.id);
    if (!isText(category?.name)) problem(`${label}: falta name.`);
    if (!isText(category?.path) || !CATEGORY_PATH.test(category.path)) {
      problem(`${label}: ruta inválida ${JSON.stringify(category?.path)}.`);
    } else {
      claimPath(category.path, label);
    }
  });

  const tagIds = new Set(snapshot.tags.map((tag) => tag?.id));

  const checkMarkdown = (label, item, fields) => {
    for (const field of fields) {
      const html = findRawHtml(item[field]);
      if (html) {
        problem(`${label}: ${field} trae HTML crudo (${JSON.stringify(html)}).`);
      }
    }
  };
  const checkRefs = (label, item) => {
    for (const id of item.category_ids ?? []) {
      if (!categoryIds.has(id)) problem(`${label}: referencia una categoría inexistente (${id}).`);
    }
    for (const id of item.tag_ids ?? []) {
      if (!tagIds.has(id)) problem(`${label}: referencia una etiqueta inexistente (${id}).`);
    }
    if (item.primary_category_id && !categoryIds.has(item.primary_category_id)) {
      problem(`${label}: la categoría principal no existe (${item.primary_category_id}).`);
    }
  };
  const checkCommon = (label, item) => {
    // 5. Campos sin los cuales no se puede publicar.
    if (!isText(item.title)) problem(`${label}: falta title.`);
    if (!isText(item.path)) problem(`${label}: falta path.`);
    if (!isText(item.published_at) || Number.isNaN(Date.parse(item.published_at))) {
      problem(`${label}: falta published_at o no es una fecha válida.`);
    }
    if (item.modified_at && Number.isNaN(Date.parse(item.modified_at))) {
      problem(`${label}: modified_at no es una fecha válida.`);
    }
    // La plataforma manda `null` cuando no hay canonical propia: es lo mismo que no mandarla.
    const canonical = item.seo?.canonical_url;
    if (canonical != null && !/^https:\/\/[^\s]+$/.test(canonical)) {
      problem(`${label}: seo.canonical_url debe ser una URL https absoluta.`);
    }
  };

  const postIds = new Set();
  snapshot.posts.forEach((post, i) => {
    const label = `posts[${i}] (${post?.slug ?? post?.id ?? "?"})`;
    if (!isObject(post)) return problem(`${label}: no es un objeto.`);
    if (!isText(post.id)) problem(`${label}: falta id.`);
    postIds.add(post.id);
    checkCommon(label, post);
    const pattern = POST_PATH[post.kind];
    if (!pattern) {
      problem(`${label}: kind desconocido ${JSON.stringify(post.kind)}.`);
    } else if (isText(post.path)) {
      const match = post.path.match(pattern);
      if (!match) problem(`${label}: la ruta ${post.path} no corresponde a un ${post.kind}.`);
      else if (RESERVED_POST_SLUGS.has(match[1])) {
        problem(`${label}: el slug "${match[1]}" está reservado para páginas de la landing.`);
      } else claimPath(post.path, label);
    }
    if (!isText(post.body_md)) problem(`${label}: falta body_md.`);
    // 6. Markdown sin HTML crudo.
    checkMarkdown(label, post, ["body_md"]);
    checkRefs(label, post);
  });

  const storyIds = new Set();
  snapshot.stories.forEach((story, i) => {
    const label = `stories[${i}] (${story?.slug ?? story?.id ?? "?"})`;
    if (!isObject(story)) return problem(`${label}: no es un objeto.`);
    if (!isText(story.id)) problem(`${label}: falta id.`);
    storyIds.add(story.id);
    checkCommon(label, story);
    if (isText(story.path)) {
      const match = story.path.match(STORY_PATH);
      if (!match) problem(`${label}: la ruta ${story.path} no corresponde a un caso de éxito.`);
      else if (RESERVED_STORY_SLUGS.has(match[1])) {
        problem(`${label}: el slug "${match[1]}" está reservado para páginas de la landing.`);
      } else claimPath(story.path, label);
    }
    if (!isText(story.company?.name)) problem(`${label}: falta company.name.`);
    // Los catálogos llegan como objetos ya traducidos; un texto suelto rompería la página.
    for (const field of ["customer_type", "employee_range"]) {
      const option = story[field];
      if (option != null && !(isObject(option) && isText(option.label))) {
        problem(`${label}: ${field} debe ser un objeto con label.`);
      }
    }
    checkMarkdown(label, story, ["challenge_md", "solution_md", "results_md", "body_md"]);
    checkRefs(label, story);
  });

  snapshot.reviews.forEach((review, i) => {
    const label = `reviews[${i}] (${review?.id ?? "?"})`;
    if (!isObject(review)) return problem(`${label}: no es un objeto.`);
    if (!isText(review.source_label)) problem(`${label}: falta source_label.`);
    if (!/^https?:\/\/[^\s]+$/.test(review.source_url ?? "")) {
      problem(`${label}: source_url debe ser una URL absoluta.`);
    }
    if (typeof review.rating !== "number" || typeof review.rating_scale !== "number") {
      problem(`${label}: faltan rating o rating_scale.`);
    } else if (review.rating < 0 || review.rating > review.rating_scale) {
      problem(`${label}: rating ${review.rating} fuera de la escala 0-${review.rating_scale}.`);
    }
    if (review.story_id && !storyIds.has(review.story_id)) {
      problem(`${label}: referencia un caso de éxito que no está publicado (${review.story_id}).`);
    }
  });

  checkLegal(snapshot.legal, checkMarkdown, problem, warnings);

  // 8. Imágenes: nombre válido y, si se muestran, con alt y dimensiones.
  for (const { asset, where, role } of collectAssets(snapshot)) {
    if (!assetName(asset.url)) {
      problem(`${where}: la imagen ${JSON.stringify(asset.url)} no tiene un nombre válido.`);
      continue;
    }
    if (role !== "content") continue;
    if (!isText(asset.alt)) problem(`${where}: la imagen no tiene texto alternativo (alt).`);
    if (!Number.isInteger(asset.width) || !Number.isInteger(asset.height)) {
      problem(`${where}: la imagen no informa width y height.`);
    }
  }

  // 3 y 9. Redirecciones.
  checkRedirects(snapshot.redirects, livePaths, problem, warnings);

  return { problems, warnings };
}

/**
 * Textos legales: el sitio nunca se publica sin términos ni privacidad en español para Argentina.
 * Un idioma que la landing todavía no tiene se avisa y se ignora.
 */
function checkLegal(legal, checkMarkdown, problem, warnings) {
  if (!Array.isArray(legal)) {
    return problem('"legal" falta o no es una lista: la plataforma no entrega los textos legales.');
  }
  const seen = new Set();
  legal.forEach((item, i) => {
    const key = `${item?.document}/${item?.audience}/${item?.locale}`;
    const label = `legal[${i}] (${key})`;
    const paths = LEGAL_PATHS[item?.document];
    if (!paths) return problem(`${label}: documento desconocido.`);
    if (!LEGAL_AUDIENCES.includes(item.audience)) return problem(`${label}: audiencia desconocida.`);
    if (!paths[item.locale]) {
      warnings.push(`${label}: la landing no tiene páginas en ese idioma; se ignora.`);
      return;
    }
    if (seen.has(key)) problem(`${label}: está duplicado.`);
    seen.add(key);
    if (item.path !== paths[item.locale]) {
      problem(`${label}: la ruta ${JSON.stringify(item.path)} debería ser ${paths[item.locale]}.`);
    }
    if (!isText(item.title)) problem(`${label}: falta title.`);
    if (!isText(item.body_md)) problem(`${label}: falta body_md.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.updated_on ?? "")) {
      problem(`${label}: falta updated_on o no es una fecha.`);
    }
    checkMarkdown(label, item, ["body_md"]);
  });
  for (const document of Object.keys(LEGAL_PATHS)) {
    if (!seen.has(`${document}/ar/es`)) {
      problem(`Falta publicar el texto legal ${document}/ar/es.`);
    }
  }
}

/** Redirecciones: forma válida, destino vivo, sin cadenas ni ciclos y dentro del límite. */
function checkRedirects(redirects, livePaths, problem, warnings) {
  if (redirects.length > MAX_REDIRECTS) {
    problem(
      `Hay ${redirects.length} redirecciones; el máximo de Workers es ${MAX_REDIRECTS}. ` +
        "Hay que pasar a Bulk Redirects.",
    );
  } else if (redirects.length >= WARN_REDIRECTS) {
    warnings.push(`Hay ${redirects.length} redirecciones; el límite de Workers es ${MAX_REDIRECTS}.`);
  }
  const sources = new Set();
  for (const redirect of redirects) {
    const from = redirect?.from;
    const to = redirect?.to;
    const label = `redirección ${JSON.stringify(from)} → ${JSON.stringify(to)}`;
    if (typeof from !== "string" || !REDIRECT_PATH.test(from)) {
      problem(`${label}: la ruta de origen no es válida.`);
      continue;
    }
    if (typeof to !== "string" || !livePaths.has(to)) {
      problem(`${label}: el destino no es una página publicada.`);
    }
    if (from === to) problem(`${label}: es un ciclo.`);
    if (livePaths.has(from)) {
      problem(`${label}: el origen es una página publicada; la redirección la taparía.`);
    }
    if (sources.has(from)) problem(`${label}: el origen está duplicado.`);
    sources.add(from);
  }
  for (const redirect of redirects) {
    if (sources.has(redirect?.to) && redirect.to !== redirect.from) {
      problem(`redirección ${JSON.stringify(redirect.from)}: forma una cadena (el destino también redirige).`);
    }
  }
}
