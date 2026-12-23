#!/usr/bin/env node
/**
 * Imágenes sociales (Open Graph) de las publicaciones y casos que no traen portada ni `og_image`
 * (spec 0001 § 7.3): 1200×630, logo, etiqueta y título. Una por título distinto, en
 * `public/og/<hash>.png`; el nombre lo calcula `src/lib/editorial/og.mjs`, el mismo módulo que usa
 * `seo.ts` para el `og:image`, así que no pueden desencontrarse.
 *
 * Corre después de `fetch-content.mjs` (lee `.content/snapshot.json`) y antes de `next build`.
 * Sin contenido no genera nada. Si no puede dibujar una imagen, el build se detiene: un `og:image`
 * hacia un archivo que no existe es peor que no tenerlo.
 */
import { existsSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import { OG_HEIGHT, OG_WIDTH, buildOgSvg, ogTargets } from "../src/lib/editorial/og.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const snapshotFile = join(root, ".content", "snapshot.json");
const outDir = join(root, "public", "og");

const LOGO_W = 242;
const LOGO_H = Math.round(LOGO_W * (126.21 / 800)); // Proporción del logo horizontal de Axtroos.

await rm(outDir, { recursive: true, force: true });

if (!existsSync(snapshotFile)) {
  console.log("[og] Sin snapshot: no hay imágenes sociales que generar.");
  process.exit(0);
}

const snapshot = JSON.parse(readFileSync(snapshotFile, "utf8"));
const targets = ogTargets(snapshot);
if (targets.length === 0) {
  console.log("[og] Todas las publicaciones traen imagen propia (o no hay contenido).");
  process.exit(0);
}

const logo = await sharp(readFileSync(join(root, "public", "actros-logo-negative.svg")))
  .resize(LOGO_W, LOGO_H, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toBuffer();

await mkdir(outDir, { recursive: true });
for (const target of targets) {
  const png = await sharp(Buffer.from(buildOgSvg(target)))
    .resize(OG_WIDTH, OG_HEIGHT)
    .composite([{ input: logo, top: 62, left: 76 }])
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(join(outDir, target.file), png);
}
console.log(`[og] ${targets.length} imagen(es) social(es) generada(s) en public/og/.`);
