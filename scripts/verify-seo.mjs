#!/usr/bin/env node
/**
 * Verifica el SEO técnico de lo que dejó `next build` en `out/`.
 *
 * Por cada página HTML indexable exige: un único <title>, una única canonical absoluta y
 * propia (la ruta de la página, con barra final), un único <h1> y JSON-LD que parsea. Además
 * comprueba que robots.txt y sitemap.xml existan y que el sitemap liste exactamente las
 * páginas indexables. Termina con código 1 ante cualquier problema.
 *
 * Uso: node scripts/verify-seo.mjs [carpeta]   (por defecto `out`)
 */
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const OUT = process.argv[2] ?? "out";
const problems = [];
const fail = (where, message) => problems.push(`${where}: ${message}`);

if (!existsSync(OUT)) {
  console.error(`No existe ${OUT}/. Corré \`npm run build\` primero.`);
  process.exit(1);
}

function htmlFiles(dir) {
  const found = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === "_next") continue;
      found.push(...htmlFiles(full));
    } else if (name === "index.html") {
      found.push(full);
    }
  }
  return found;
}

const count = (html, re) => (html.match(re) ?? []).length;
const urlPath = (file) => {
  const rel = relative(OUT, file).split(sep).join("/").replace(/index\.html$/, "");
  return "/" + rel;
};

const indexable = [];
let origin = null;

// `heychato.com` ya no existe para Axtroos: no puede aparecer en ninguna página ni feed.
function scanForRetiredDomain(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== "_next" && name !== "media") scanForRetiredDomain(full);
    } else if (/\.(html|xml|txt)$/.test(name) && /heychato/i.test(readFileSync(full, "utf8"))) {
      fail(relative(OUT, full).split(sep).join("/"), "menciona heychato");
    }
  }
}
scanForRetiredDomain(OUT);

for (const file of htmlFiles(OUT)) {
  const path = urlPath(file);
  const html = readFileSync(file, "utf8");
  const noindex = /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html);
  if (noindex) continue;
  indexable.push(path);

  if (count(html, /<title[ >]/g) !== 1) fail(path, "debe tener un único <title>");
  if (count(html, /<h1[ >]/g) !== 1) fail(path, `debe tener un único <h1> (tiene ${count(html, /<h1[ >]/g)})`);

  const canonicals = [...html.matchAll(/<link[^>]+rel="canonical"[^>]*>/g)].map((m) => m[0]);
  if (canonicals.length !== 1) {
    fail(path, `debe tener una única canonical (tiene ${canonicals.length})`);
  } else {
    const href = canonicals[0].match(/href="([^"]+)"/)?.[1] ?? "";
    let url;
    try {
      url = new URL(href);
    } catch {
      fail(path, `canonical no es una URL absoluta: ${href}`);
    }
    if (url) {
      origin ??= url.origin;
      if (url.origin !== origin) fail(path, `canonical con otro origen: ${href}`);
      if (url.pathname !== path) fail(path, `la canonical apunta a otra página: ${href}`);
    }
  }

  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(m[1]);
    } catch {
      fail(path, "JSON-LD inválido");
    }
    // Spec 0001 § 7.4: las reseñas y testimonios no se marcan; Google no muestra estrellas por
    // reseñas que una empresa publica sobre sí misma y marcarlas arriesga una acción manual.
    if (/"@type":\s*"(Review|AggregateRating|Rating)"/.test(m[1])) {
      fail(path, "el JSON-LD no puede incluir Review ni AggregateRating");
    }
  }
}

const robotsPath = join(OUT, "robots.txt");
const sitemapPath = join(OUT, "sitemap.xml");
if (!existsSync(robotsPath)) fail("robots.txt", "no existe");
else if (!/^Sitemap: https?:\/\/\S+\/sitemap\.xml$/m.test(readFileSync(robotsPath, "utf8"))) {
  fail("robots.txt", "no declara el sitemap");
}

if (!existsSync(sitemapPath)) {
  fail("sitemap.xml", "no existe");
} else {
  const xml = readFileSync(sitemapPath, "utf8");
  const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const dup = listed.filter((p, i) => listed.indexOf(p) !== i);
  if (dup.length) fail("sitemap.xml", `URLs repetidas: ${[...new Set(dup)].join(", ")}`);
  for (const p of indexable) if (!listed.includes(p)) fail("sitemap.xml", `falta ${p}`);
  for (const p of listed) if (!indexable.includes(p)) fail("sitemap.xml", `lista ${p}, que no es una página indexable del build`);
  if (/heychato/i.test(xml)) fail("sitemap.xml", "contiene heychato");
}

if (problems.length) {
  console.error(`SEO: ${problems.length} problema(s)\n` + problems.map((p) => `  - ${p}`).join("\n"));
  process.exit(1);
}
console.log(`SEO OK: ${indexable.length} páginas indexables, canonical propia y sitemap coherente.`);
