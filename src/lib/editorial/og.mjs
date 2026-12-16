/**
 * Imagen social generada para las publicaciones y casos sin portada ni `og_image` (spec 0001 § 7.3).
 *
 * Este módulo es puro: lo usan `scripts/generate-content-og.mjs` (que dibuja el PNG con `sharp`) y
 * `seo.ts` (que solo necesita saber cómo se llama el archivo). Las dos partes calculan el nombre
 * con la misma función a partir del mismo snapshot, así que nunca se desencuentran.
 *
 * El nombre lleva un hash del contenido (título, etiqueta y versión del estilo): las redes cachean
 * estas imágenes de forma agresiva, y un título nuevo tiene que producir una URL nueva.
 */
import { createHash } from "node:crypto";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const OG_DIR = "/og";

/** Subir al cambiar el diseño: invalida las URLs ya cacheadas por las redes. */
export const OG_STYLE_VERSION = 1;

/** Etiqueta que acompaña al título, por tipo de contenido e idioma (cae a español). */
const LABELS = {
  es: { article: "Blog", release_note: "Novedades", story: "Caso de éxito" },
};

export function ogLabel(kind, locale = "es") {
  const language = String(locale).split("-")[0];
  return (LABELS[language] ?? LABELS.es)[kind] ?? LABELS.es.article;
}

/** Nombre de archivo estable para un título y una etiqueta. */
export function ogFileName(title, label) {
  const hash = createHash("sha256").update(`${OG_STYLE_VERSION}\n${label}\n${title}`).digest("hex");
  return `${hash.slice(0, 16)}.png`;
}

/** Imagen (con la forma de `ImageAsset`) que usa `seo.ts` como último recurso. */
export function generatedOgImage(kind, title, locale = "es") {
  const label = ogLabel(kind, locale);
  return {
    url: `${OG_DIR}/${ogFileName(title, label)}`,
    width: OG_WIDTH,
    height: OG_HEIGHT,
    alt: title,
  };
}

const hasUrl = (image) => Boolean(image && image.url);

/**
 * Contenidos que necesitan imagen generada: los que no traen `seo.og_image` ni portada.
 * Devuelve `{ title, label, file }` sin repetidos (dos títulos iguales comparten archivo).
 */
export function ogTargets(snapshot, locale = snapshot.locale?.code ?? "es") {
  const items = [
    ...(snapshot.posts ?? []).map((post) => ({ kind: post.kind, item: post })),
    ...(snapshot.stories ?? []).map((story) => ({ kind: "story", item: story })),
  ];
  const targets = new Map();
  for (const { kind, item } of items) {
    if (hasUrl(item.seo?.og_image) || hasUrl(item.cover)) continue;
    const label = ogLabel(kind, locale);
    const file = ogFileName(item.title, label);
    if (!targets.has(file)) targets.set(file, { title: item.title, label, file });
  }
  return [...targets.values()];
}

/**
 * Parte el título en líneas de hasta `maxChars` caracteres, sin cortar palabras salvo que una sola
 * no entre. Si pasa de `maxLines`, la última termina en «…».
 */
export function wrapTitle(title, { maxChars = 26, maxLines = 4 } = {}) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  const push = () => {
    if (current) lines.push(current);
    current = "";
  };
  for (let word of words) {
    while (word.length > maxChars) {
      push();
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (!current) current = word;
    else if (current.length + 1 + word.length <= maxChars) current += ` ${word}`;
    else {
      push();
      current = word;
    }
  }
  push();
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1];
  kept[maxLines - 1] = `${last.length >= maxChars ? last.slice(0, maxChars - 1) : last}…`;
  return kept;
}

const escapeXml = (value) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const FONT = "DejaVu Sans, Arial, Helvetica, sans-serif";

/** Fondo, etiqueta y título. El logo se compone aparte, con `sharp`. */
export function buildOgSvg({ title, label }) {
  const lines = wrapTitle(title);
  const size = lines.length > 3 ? 50 : 58;
  const step = Math.round(size * 1.18);
  const startY = 300 - ((lines.length - 1) * step) / 2;
  const text = lines
    .map(
      (line, index) =>
        `<text x="76" y="${startY + index * step}" font-family="${FONT}" font-size="${size}" font-weight="800" letter-spacing="-1.4" fill="#ffffff">${escapeXml(line)}</text>`,
    )
    .join("\n  ");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#090a25"/>
      <stop offset="55%" stop-color="#211044"/>
      <stop offset="100%" stop-color="#3a164e"/>
    </linearGradient>
    <linearGradient id="trail" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff981d" stop-opacity="0"/>
      <stop offset="25%" stop-color="#ff9b1d"/>
      <stop offset="60%" stop-color="#ff317e"/>
      <stop offset="85%" stop-color="#cc2bea"/>
      <stop offset="100%" stop-color="#cc2bea" stop-opacity="0"/>
    </linearGradient>
    <filter id="soft" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="40"/></filter>
    <filter id="glow" x="-30%" y="-120%" width="160%" height="340%">
      <feGaussianBlur stdDeviation="9" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#bg)"/>
  <ellipse cx="980" cy="120" rx="330" ry="170" fill="#b12eeb" fill-opacity="0.28" filter="url(#soft)"/>
  <ellipse cx="260" cy="560" rx="360" ry="140" fill="#ef316f" fill-opacity="0.16" filter="url(#soft)"/>
  <path d="M -80 600 C 180 520, 420 640, 700 560 C 900 504, 1060 520, 1290 440" fill="none" stroke="url(#trail)" stroke-width="14" stroke-linecap="round" filter="url(#glow)" opacity="0.9"/>
  <text x="76" y="196" font-family="${FONT}" font-size="17" font-weight="700" letter-spacing="3" fill="#ffac1d">${escapeXml(label.toUpperCase())}</text>
  ${text}
  <text x="76" y="574" font-family="${FONT}" font-size="20" font-weight="700" fill="#ffffff" fill-opacity="0.9">axtroos.com</text>
</svg>`;
}
