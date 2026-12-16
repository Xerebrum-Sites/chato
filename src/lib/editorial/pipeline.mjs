/**
 * Paso previo al build (spec 0001 § 4): baja el snapshot, lo valida, descarga las imágenes y deja
 * escritos los archivos que `next build` consume. Si algo falla, lanza `ContentError` y el build
 * se detiene: la versión anterior sigue en línea y nunca se publica una landing a medias.
 *
 * Salidas, relativas a `root`:
 *   .content/snapshot.json   snapshot validado, con las imágenes apuntando a /media/<nombre>
 *   public/media/<nombre>    imágenes descargadas
 *   public/_redirects        301 de los slugs cambiados (solo si hay)
 *   .content/redirects.nginx.conf  lo mismo para el nginx de staging (siempre; sin reglas si no hay)
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import {
  ASSET_PREFIX,
  IMAGE_TYPES,
  assetName,
  collectAssets,
  emptySnapshot,
  rewriteAssetUrls,
  validateSnapshot,
} from "./contract.mjs";
import { FetchError, fetchOk } from "./http.mjs";
import { buildNginxRedirectsFile, buildRedirectsFile } from "./redirects.mjs";

/** Tamaño máximo de una imagen (el mismo tope de subida de la plataforma). */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Error de contenido: `problems` lista lo que hay que corregir. */
export class ContentError extends Error {
  constructor(problems) {
    super(problems.join("\n"));
    this.problems = problems;
  }
}

/** Rutas de salida bajo `root`. */
export function outputPaths(root) {
  return {
    content: join(root, ".content"),
    snapshot: join(root, ".content", "snapshot.json"),
    media: join(root, "public", "media"),
    redirects: join(root, "public", "_redirects"),
    nginxRedirects: join(root, ".content", "redirects.nginx.conf"),
  };
}

/** Borra lo generado antes, para que un build nunca herede archivos de otro. */
async function cleanOutputs(paths) {
  await rm(paths.content, { recursive: true, force: true });
  await rm(paths.media, { recursive: true, force: true });
  await rm(paths.redirects, { force: true });
}

async function downloadImages(snapshot, { apiUrl, media, http }) {
  const names = new Set();
  for (const { asset } of collectAssets(snapshot)) {
    const name = assetName(asset.url);
    if (name) names.add(name);
  }
  const problems = [];
  await mkdir(media, { recursive: true });
  for (const name of [...names].sort()) {
    const url = `${apiUrl}${ASSET_PREFIX}${name}`;
    try {
      const response = await fetchOk(url, http);
      const extension = name.split(".").pop();
      const type = (response.headers.get("content-type") ?? "").split(";")[0].trim();
      if (type !== IMAGE_TYPES[extension]) {
        problems.push(`Imagen ${name}: el tipo ${JSON.stringify(type)} no es ${IMAGE_TYPES[extension]}.`);
        continue;
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
        problems.push(`Imagen ${name}: tamaño inválido (${bytes.length} bytes).`);
        continue;
      }
      await writeFile(join(media, name), bytes);
    } catch (error) {
      problems.push(`Imagen ${name}: no se pudo descargar (${error.message}).`);
    }
  }
  return { count: names.size, problems };
}

/**
 * Ejecuta el paso previo. Devuelve un resumen `{ posts, stories, reviews, redirects, images,
 * warnings, skipped }`; `skipped` es `true` si la API no respondió y el contenido era opcional.
 *
 * @param {object} options
 * @param {string} options.apiUrl     Origen de la API, sin barra final.
 * @param {boolean} options.required  `true`: si la API no responde, falla. `false`: sitio sin contenido.
 * @param {string} options.root       Carpeta del proyecto.
 * @param {string} [options.locale]   Idioma a pedir (por defecto el de la landing: `es`).
 * @param {object} [options.http]     Opciones de `fetchOk` (fetchImpl, sleep, timeoutMs…).
 */
export async function runPipeline({ apiUrl, required, root, locale = "es", http = {} }) {
  const paths = outputPaths(root);
  await cleanOutputs(paths);
  await mkdir(paths.content, { recursive: true });

  let raw;
  try {
    const response = await fetchOk(`${apiUrl}/api/landing/public/snapshot?locale=${locale}`, http);
    raw = await response.text();
  } catch (error) {
    if (!(error instanceof FetchError)) throw error;
    if (required) throw new ContentError([`La API de contenido no responde: ${error.message}`]);
    await writeFile(paths.snapshot, JSON.stringify(emptySnapshot()));
    await writeFile(paths.nginxRedirects, buildNginxRedirectsFile([]));
    return {
      posts: 0, stories: 0, reviews: 0, redirects: 0, images: 0, skipped: true,
      warnings: [`La API de contenido no responde y el contenido es opcional: ${error.message}`],
    };
  }

  let snapshot;
  try {
    snapshot = JSON.parse(raw);
  } catch {
    throw new ContentError(["La respuesta de la API no es JSON."]);
  }

  const { problems, warnings } = validateSnapshot(snapshot);
  if (problems.length) throw new ContentError(problems);

  const images = await downloadImages(snapshot, { apiUrl, media: paths.media, http });
  if (images.problems.length) throw new ContentError(images.problems);

  await writeFile(paths.snapshot, JSON.stringify(rewriteAssetUrls(snapshot)));
  const redirects = buildRedirectsFile(snapshot.redirects);
  if (redirects) await writeFile(paths.redirects, redirects);
  await writeFile(paths.nginxRedirects, buildNginxRedirectsFile(snapshot.redirects));

  return {
    posts: snapshot.posts.length,
    stories: snapshot.stories.length,
    reviews: snapshot.reviews.length,
    redirects: snapshot.redirects.length,
    images: images.count,
    skipped: false,
    warnings,
  };
}
