#!/usr/bin/env node
/**
 * Carga contenido de PRUEBA en el backoffice de la landing de STAGING, para ver las secciones
 * editoriales (menú, blog, novedades, casos de éxito, reseñas) funcionando antes de promover a main.
 *
 * Escribe en la base de la plataforma a través de su API de administración
 * (`/api/landing/admin/*`, solo superadmin). Por eso:
 *   - Por defecto NO escribe: muestra el plan. Hay que pasar `--apply`.
 *   - Solo corre contra staging o localhost. Se niega a apuntar a la API de producción.
 *   - El token de superadmin se lee de la variable de entorno LANDING_ADMIN_TOKEN. Nunca se imprime,
 *     no se guarda y no se acepta como argumento (quedaría en el historial de la terminal).
 *   - Todo lo que crea lleva el prefijo "prueba-" en el slug y "(prueba)" en el texto visible, y
 *     guarda los ids en un archivo de estado para poder deshacerlo con `--clean`.
 *   - No inventa reseñas ni opiniones de clientes: una reseña es una declaración de una persona real
 *     en una plataforma real. Si querés probar reseñas, pasá `--reviews archivo.json` con reseñas
 *     reales que ya verificaste (ver el formato abajo).
 *
 * Uso (Node 18 o superior, sin dependencias):
 *
 *   node scripts/seed-staging-content.mjs                 # muestra qué haría
 *   LANDING_ADMIN_TOKEN=... node scripts/seed-staging-content.mjs --apply
 *   LANDING_ADMIN_TOKEN=... node scripts/seed-staging-content.mjs --apply --reviews reseñas.json
 *   LANDING_ADMIN_TOKEN=... node scripts/seed-staging-content.mjs --clean --apply
 *
 * Opciones:
 *   --api <url>       Origen de la API. Por defecto https://staging-api.axtroos.com
 *   --apply           Ejecuta de verdad (sin esto, solo muestra el plan).
 *   --clean           Borra lo que cargó este script (según el archivo de estado).
 *   --reviews <file>  JSON con una lista de reseñas reales (campos del formulario de reseñas, más
 *                     "authorized": true, que declara que verificaste los términos de la plataforma).
 *   --state <file>    Archivo de estado. Por defecto scripts/.seed-staging-content.state.json
 *
 * Lo que no se puede deshacer por API: las etiquetas (tags) y el autor no tienen endpoint de
 * borrado. Quedan con el prefijo "prueba-" y se pueden desactivar desde el backoffice.
 */
import { deflateSync } from "node:zlib";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// ── argumentos ──────────────────────────────────────────────────────────────

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name, fallback) => {
  const at = argv.indexOf(name);
  return at >= 0 && argv[at + 1] && !argv[at + 1].startsWith("--") ? argv[at + 1] : fallback;
};

const API = option("--api", "https://staging-api.axtroos.com").replace(/\/+$/, "");
const APPLY = flag("--apply");
const CLEAN = flag("--clean");
const REVIEWS_FILE = option("--reviews", null);
const STATE_FILE = option(
  "--state",
  fileURLToPath(new URL("./.seed-staging-content.state.json", import.meta.url)),
);
const ADMIN = `${API}/api/landing/admin`;

// ── guardas ─────────────────────────────────────────────────────────────────

function fail(message) {
  console.error(`\nERROR: ${message}`);
  process.exit(1);
}

const apiHost = (() => {
  try {
    return new URL(API).hostname;
  } catch {
    return fail(`--api no es una URL válida: ${API}`);
  }
})();
const ALLOWED_HOSTS = new Set(["staging-api.axtroos.com", "localhost", "127.0.0.1", "[::1]"]);
if (!ALLOWED_HOSTS.has(apiHost) && !apiHost.endsWith(".localhost")) {
  fail(
    `Este script solo corre contra staging o localhost, y recibió "${apiHost}". ` +
      "No se puede usar contra producción.",
  );
}

const TOKEN = process.env.LANDING_ADMIN_TOKEN?.trim();
if (APPLY && !TOKEN) {
  fail(
    "Falta la variable de entorno LANDING_ADMIN_TOKEN (token Bearer de un superadmin de staging).",
  );
}

// ── estado (ids creados, para poder repetir sin duplicar y para --clean) ─────

const state = existsSync(STATE_FILE)
  ? JSON.parse(readFileSync(STATE_FILE, "utf8"))
  : { api: API, created: {} };
if (state.api && state.api !== API) {
  fail(`El archivo de estado es de ${state.api}, no de ${API}. Usá --state con otra ruta.`);
}
state.api = API;
const saveState = () => writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");

// ── HTTP ────────────────────────────────────────────────────────────────────

class ApiError extends Error {
  constructor(method, path, status, body) {
    const problems = body?.details?.problems?.map((p) => `${p.code} (${p.field})`).join(", ");
    super(
      `${method} ${path} → ${status}` +
        (body?.code ? ` ${body.code}` : "") +
        (body?.detail ? `: ${typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail)}` : "") +
        (problems ? ` — falta: ${problems}` : ""),
    );
    this.status = status;
    this.body = body;
  }
}

async function call(method, path, { json, form } = {}) {
  const headers = { Authorization: `Bearer ${TOKEN}`, Accept: "application/json" };
  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const response = await fetch(`${ADMIN}${path}`, { method, headers, body });
  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { detail: text.slice(0, 300) };
  }
  if (response.status === 401 || response.status === 403) {
    fail(
      `La API rechazó el token (${response.status}) en ${method} ${path}. ` +
        "Debe ser el token de un superadmin de staging y no estar vencido.",
    );
  }
  if (!response.ok) throw new ApiError(method, path, response.status, parsed);
  return parsed;
}

// ── un PNG sin dependencias (degradé), para las portadas ────────────────────

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buffer) => {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, tail]);
}
function gradientPng(from, to, width = 1200, height = 630) {
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    rows[rowStart] = 0; // filtro "ninguno"
    for (let x = 0; x < width; x++) {
      const t = (x / (width - 1) + y / (height - 1)) / 2;
      for (let c = 0; c < 3; c++) {
        rows[rowStart + 1 + x * 3 + c] = Math.round(from[c] + (to[c] - from[c]) * t);
      }
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8 bits por canal
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ── contenido de prueba ─────────────────────────────────────────────────────

const AVISO = "Este contenido es de prueba y existe solo para revisar el sitio en staging.";

const POSTS = [
  {
    key: "post-omnicanal",
    kind: "article",
    slug: "prueba-por-que-importa-la-omnicanalidad",
    title: "Por qué importa atender todos los canales desde un solo lugar (prueba)",
    excerpt: "Qué cambia cuando WhatsApp, Instagram y el correo llegan a una única bandeja.",
    seo_title: "Atender todos los canales desde un solo lugar (prueba)",
    meta_description:
      "Contenido de prueba: qué cambia cuando los mensajes de todos tus canales llegan a una única bandeja.",
    colors: [[26, 54, 93], [56, 178, 172]],
    body_md: [
      "## El problema de los canales separados",
      "",
      "Cuando cada canal vive en una herramienta distinta, cada mensaje depende de que alguien lo vea a tiempo.",
      "",
      "## Qué cambia con una bandeja compartida",
      "",
      "- Cada conversación tiene responsable.",
      "- Nadie pisa la respuesta de otro.",
      "- El historial acompaña al cliente en todos los canales.",
      "",
      `Más sobre el producto en [axtroos.com](https://axtroos.com). *${AVISO}*`,
    ].join("\n"),
  },
  {
    key: "post-agentes",
    kind: "article",
    slug: "prueba-agentes-de-ia-en-la-atencion",
    title: "Cuándo conviene sumar un agente de IA a la atención (prueba)",
    excerpt: "Tres señales de que un agente de IA puede liberar tiempo de tu equipo.",
    seo_title: "Agentes de IA en la atención al cliente (prueba)",
    meta_description:
      "Contenido de prueba: tres señales de que un agente de IA puede liberar tiempo de tu equipo de atención.",
    colors: [[91, 33, 182], [236, 72, 153]],
    body_md: [
      "## Tres señales",
      "",
      "1. Las mismas preguntas se repiten todos los días.",
      "2. Los mensajes fuera de horario esperan hasta la mañana.",
      "3. El equipo pasa más tiempo copiando respuestas que resolviendo casos.",
      "",
      `*${AVISO}*`,
    ].join("\n"),
  },
  {
    key: "post-novedad",
    kind: "release_note",
    slug: "prueba-nueva-bandeja-compartida",
    title: "Nueva bandeja compartida con roles (prueba)",
    excerpt: "La bandeja ahora permite asignar conversaciones y definir quién ve qué.",
    seo_title: "Novedad: bandeja compartida con roles (prueba)",
    meta_description:
      "Contenido de prueba: la bandeja permite asignar conversaciones y definir quién ve qué.",
    colors: [[20, 83, 45], [234, 179, 8]],
    body_md: [
      "## Qué hay de nuevo",
      "",
      "- Asignación de conversaciones a una persona o a un equipo.",
      "- Roles para decidir quién ve cada canal.",
      "",
      `*${AVISO}*`,
    ].join("\n"),
  },
];

const STORY = {
  key: "story-ejemplo",
  slug: "prueba-empresa-de-ejemplo",
  company_name: "Empresa de Ejemplo (prueba)",
  person_name: "Persona de Ejemplo",
  person_role: "Responsable de atención",
  title: "Cómo una empresa de ejemplo unificó su atención (caso de prueba)",
  summary: "Caso ficticio para revisar cómo se ve un caso de éxito en el sitio.",
  challenge_md: "Respondían desde varios teléfonos y nadie sabía quién había contestado cada mensaje.",
  solution_md: "Pasaron a una bandeja compartida con roles y respuestas asignadas.",
  results_md: `Ahora cada conversación tiene responsable. *${AVISO}*`,
  quote: "Ahora nadie pisa la respuesta de otro. (cita de prueba)",
  seo_title: "Caso de éxito de ejemplo (prueba)",
  meta_description: "Caso ficticio de prueba para revisar la sección de casos de éxito en staging.",
  colors: [[15, 23, 42], [14, 165, 233]],
};

// ── pasos ───────────────────────────────────────────────────────────────────

const log = (line) => console.log(line);
const plan = [];
let rebuildNeeded = false;

/** Ejecuta `fn` una sola vez por `key`: si ya está en el estado, lo reutiliza. */
async function ensure(key, label, fn) {
  if (state.created[key]) {
    log(`  = ${label} (ya cargado)`);
    return state.created[key].id;
  }
  if (!APPLY) {
    log(`  + ${label}`);
    plan.push(label);
    return `<${key}>`;
  }
  const id = await fn();
  state.created[key] = { id, label };
  saveState();
  rebuildNeeded = true;
  log(`  + ${label}`);
  return id;
}

/**
 * Si un paso posterior a la creación falla (por ejemplo el publicar), borra lo recién creado para
 * que la próxima corrida no choque con un borrador a medias ni con su slug.
 */
async function withRollback(path, steps) {
  try {
    await steps();
  } catch (error) {
    try {
      await call("DELETE", path);
    } catch {
      console.error(`  (no pude borrar ${path}; hacelo desde el backoffice)`);
    }
    throw error;
  }
}

async function uploadCover(key, alt, colors) {
  return ensure(`asset-${key}`, `Imagen de portada: ${alt}`, async () => {
    const form = new FormData();
    form.append("file", new Blob([gradientPng(colors[0], colors[1])], { type: "image/png" }), `${key}.png`);
    form.append("alt_text", JSON.stringify({ es: alt }));
    return (await call("POST", "/assets", { form })).id;
  });
}

async function seed() {
  log(`\nAPI: ${API}`);
  log(APPLY ? "Modo: APLICAR (escribe en staging)\n" : "Modo: simulación (no escribe nada; usá --apply)\n");

  if (APPLY) {
    const locales = await call("GET", "/locales");
    const es = locales.find((l) => l.code === "es");
    if (!es) fail('No existe el idioma "es" en el backoffice.');
    if (es.is_enabled === false) fail('El idioma "es" está desactivado en el backoffice.');
  }

  log("Taxonomía y autor");
  const categoryPosts = await ensure("category-posts", "Categoría de publicaciones: Omnicanalidad (prueba)", async () =>
    (
      await call("POST", "/categories", {
        json: {
          scope: "posts",
          translations: {
            es: {
              slug: "prueba-omnicanalidad",
              name: "Omnicanalidad (prueba)",
              description: AVISO,
            },
          },
        },
      })
    ).id,
  );
  const categoryStories = await ensure("category-stories", "Categoría de casos: Atención al cliente (prueba)", async () =>
    (
      await call("POST", "/categories", {
        json: {
          scope: "stories",
          translations: {
            es: { slug: "prueba-atencion-al-cliente", name: "Atención al cliente (prueba)", description: AVISO },
          },
        },
      })
    ).id,
  );
  const industry = await ensure("tag-industry", "Etiqueta de rubro: Comercio (prueba)", async () =>
    (
      await call("POST", "/tags", {
        json: {
          kind: "industry",
          key: "prueba-comercio",
          translations: { es: { slug: "prueba-comercio", name: "Comercio (prueba)" } },
        },
      })
    ).id,
  );
  const author = await ensure("author", "Autor: Equipo Axtroos (prueba)", async () =>
    (
      await call("POST", "/authors", {
        json: {
          slug: "prueba-equipo-axtroos",
          name: "Equipo Axtroos (prueba)",
          translations: { es: { role_title: "Autor de prueba" } },
        },
      })
    ).id,
  );

  log("\nPublicaciones (blog y novedades)");
  for (const post of POSTS) {
    const cover = await uploadCover(post.key, `Portada de prueba: ${post.title}`, post.colors);
    const postId = await ensure(post.key, `${post.kind === "article" ? "Artículo" : "Novedad"}: ${post.title}`, async () => {
      const created = await call("POST", "/posts", {
        json: {
          kind: post.kind,
          primary_category_id: categoryPosts,
          category_ids: [categoryPosts],
          author_id: author,
          cover_asset_id: cover,
        },
      });
      await withRollback(`/posts/${created.id}`, async () => {
        await call("PUT", `/posts/${created.id}/translations/es`, {
          json: {
            title: post.title,
            slug: post.slug,
            excerpt: post.excerpt,
            body_md: post.body_md,
            seo_title: post.seo_title,
            meta_description: post.meta_description,
          },
        });
        await call("POST", `/posts/${created.id}/translations/es/publish`);
      });
      return created.id;
    });
    void postId;
  }

  log("\nCaso de éxito");
  const storyCover = await uploadCover(STORY.key, "Portada de prueba del caso de éxito", STORY.colors);
  await ensure(STORY.key, `Caso: ${STORY.title}`, async () => {
    const types = await call("GET", "/customer-types");
    const ranges = await call("GET", "/employee-ranges");
    const created = await call("POST", "/stories", {
      json: {
        company_name: STORY.company_name,
        person_name: STORY.person_name,
        primary_category_id: categoryStories,
        industry_tag_id: industry,
        customer_type_id: types.find((t) => t.key === "pyme")?.id ?? null,
        employee_range_id: ranges.find((r) => r.key === "6-20")?.id ?? null,
      },
    });
    await withRollback(`/stories/${created.id}`, async () => {
      await call("PUT", `/stories/${created.id}/translations/es`, {
        json: {
          title: STORY.title,
          slug: STORY.slug,
          summary: STORY.summary,
          challenge_md: STORY.challenge_md,
          solution_md: STORY.solution_md,
          results_md: STORY.results_md,
          quote: STORY.quote,
          person_role: STORY.person_role,
          seo_title: STORY.seo_title,
          meta_description: STORY.meta_description,
        },
      });
      // Un caso solo sale con el permiso del cliente. Acá es una empresa ficticia: el permiso también.
      await call("POST", `/stories/${created.id}/consents`, {
        json: {
          granted_by_name: STORY.person_name,
          granted_by_role: STORY.person_role,
          scope: ["company_name", "person_name", "quote"],
        },
      });
      await call("POST", `/stories/${created.id}/translations/es/publish`);
    });
    return created.id;
  });
  void storyCover;

  if (REVIEWS_FILE) {
    log("\nReseñas (de tu archivo)");
    let reviews;
    try {
      reviews = JSON.parse(readFileSync(REVIEWS_FILE, "utf8"));
    } catch (error) {
      fail(`No pude leer ${REVIEWS_FILE}: ${error.message}`);
    }
    if (!Array.isArray(reviews) || reviews.length === 0) fail("El archivo de reseñas debe ser una lista no vacía.");
    for (const [index, review] of reviews.entries()) {
      if (review.authorized !== true) {
        fail(
          `La reseña ${index + 1} no trae "authorized": true. Ese campo declara que verificaste los ` +
            "términos de la plataforma de origen; este script no lo completa por vos.",
        );
      }
      await ensure(`review-${index}`, `Reseña ${review.source}: ${review.author_display_name}`, async () => {
        const created = await call("POST", "/reviews", { json: review });
        await call("PATCH", `/reviews/${created.id}`, { json: { is_visible: true } });
        return created.id;
      });
    }
  } else {
    log("\nReseñas: no se cargan (no se inventan). Pasá --reviews archivo.json con reseñas reales.");
  }

  if (APPLY && rebuildNeeded) {
    log("\nPidiendo reconstrucción del sitio");
    try {
      const build = await call("POST", "/builds", { json: { reason: "contenido de prueba en staging" } });
      log(`  estado del pedido: ${build.status}`);
    } catch (error) {
      log(`  no se pudo pedir el rebuild (${error.message}); hacelo a mano desde Dokploy.`);
    }
  }
}

async function clean() {
  log(`\nAPI: ${API}`);
  log(APPLY ? "Modo: APLICAR (borra lo cargado por este script)\n" : "Modo: simulación (usá --apply para borrar)\n");
  const entries = Object.entries(state.created);
  if (entries.length === 0) {
    log("No hay nada registrado en el archivo de estado.");
    return;
  }
  // Primero lo que depende de otras cosas: casos y publicaciones antes que categorías e imágenes.
  const order = (key) =>
    key.startsWith("story-") ? 0 : key.startsWith("post-") ? 1 : key.startsWith("review-") ? 2 : key.startsWith("category-") ? 3 : key.startsWith("asset-") ? 4 : 9;
  const route = (key, id) =>
    key.startsWith("story-") ? `/stories/${id}`
      : key.startsWith("post-") ? `/posts/${id}`
      : key.startsWith("review-") ? `/reviews/${id}`
      : key.startsWith("category-") ? `/categories/${id}`
      : key.startsWith("asset-") ? `/assets/${id}`
      : null;
  for (const [key, { id, label }] of entries.sort((a, b) => order(a[0]) - order(b[0]))) {
    const path = route(key, id);
    if (!path) {
      log(`  · ${label}: sin endpoint de borrado, queda (desactivalo desde el backoffice)`);
      continue;
    }
    if (!APPLY) {
      log(`  - ${label}`);
      continue;
    }
    try {
      await call("DELETE", path);
      delete state.created[key];
      saveState();
      log(`  - ${label}`);
    } catch (error) {
      log(`  ! ${label}: ${error.message}`);
    }
  }
}

try {
  await (CLEAN ? clean() : seed());
  if (!APPLY) log("\nNo se escribió nada. Para ejecutar: agregá --apply.");
  else log("\nListo. El sitio de staging muestra el contenido después del próximo build.");
} catch (error) {
  if (error instanceof ApiError) {
    console.error(`\nERROR de la API: ${error.message}`);
    process.exit(1);
  }
  throw error;
}
