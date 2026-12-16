import { describe, expect, it } from "vitest";

import { fullSnapshot } from "./__fixtures__/snapshots.mjs";
import {
  OG_HEIGHT,
  OG_WIDTH,
  buildOgSvg,
  generatedOgImage,
  ogFileName,
  ogLabel,
  ogTargets,
  wrapTitle,
} from "./og.mjs";

describe("nombre de la imagen social", () => {
  it("es estable y cambia con el título, la etiqueta o la versión", () => {
    expect(ogFileName("Hola", "Blog")).toBe(ogFileName("Hola", "Blog"));
    expect(ogFileName("Hola", "Blog")).not.toBe(ogFileName("Hola!", "Blog"));
    expect(ogFileName("Hola", "Blog")).not.toBe(ogFileName("Hola", "Novedades"));
    expect(ogFileName("Hola", "Blog")).toMatch(/^[0-9a-f]{16}\.png$/);
  });

  it("la imagen que usa seo.ts apunta a /og/ con las medidas de las redes", () => {
    const image = generatedOgImage("release_note", "Bandeja unificada");
    expect(image).toMatchObject({ width: OG_WIDTH, height: OG_HEIGHT, alt: "Bandeja unificada" });
    expect(image.url).toBe(`/og/${ogFileName("Bandeja unificada", "Novedades")}`);
  });

  it("la etiqueta depende del tipo y cae a español en un idioma sin catálogo", () => {
    expect(ogLabel("article")).toBe("Blog");
    expect(ogLabel("story", "es-AR")).toBe("Caso de éxito");
    expect(ogLabel("story", "fr")).toBe("Caso de éxito");
  });
});

describe("ogTargets", () => {
  it("incluye lo que no trae portada ni og_image, aunque tenga logo, y nada más", () => {
    const targets = ogTargets(fullSnapshot());
    expect(targets.map((t) => t.title).sort()).toEqual(["Bandeja unificada", "Clínica Sur ordena su agenda"]);
    for (const target of targets) expect(target.file).toBe(ogFileName(target.title, target.label));
  });

  it("no repite el archivo de dos contenidos con el mismo título y etiqueta", () => {
    const snapshot = fullSnapshot();
    snapshot.posts.push({ ...snapshot.posts[1], id: "otro", slug: "otro", path: "/novedades/otro/" });
    expect(ogTargets(snapshot)).toHaveLength(2);
  });

  it("un og_image propio evita la generación", () => {
    const snapshot = fullSnapshot();
    snapshot.posts[1].seo = { og_image: { url: "/api/landing/public/assets/x.webp", width: 1200, height: 630, alt: "x" } };
    expect(ogTargets(snapshot).map((t) => t.title)).toEqual(["Clínica Sur ordena su agenda"]);
  });

  it("sin contenido no hay nada que generar", () => {
    expect(ogTargets({ locale: { code: "es" } })).toEqual([]);
  });
});

describe("wrapTitle", () => {
  it("parte por palabras sin pasar del ancho", () => {
    const lines = wrapTitle("Cómo atender por WhatsApp a cientos de clientes a la vez", { maxChars: 20, maxLines: 5 });
    expect(lines.every((line) => line.length <= 20)).toBe(true);
    expect(lines.join(" ")).toBe("Cómo atender por WhatsApp a cientos de clientes a la vez");
  });

  it("corta una palabra que no entra y agrega puntos suspensivos al pasar el máximo de líneas", () => {
    expect(wrapTitle("x".repeat(40), { maxChars: 10, maxLines: 5 })).toHaveLength(4);
    const lines = wrapTitle("uno dos tres cuatro cinco seis siete ocho nueve diez", { maxChars: 8, maxLines: 3 });
    expect(lines).toHaveLength(3);
    expect(lines[2].endsWith("…")).toBe(true);
  });
});

describe("buildOgSvg", () => {
  it("escapa el título para que no rompa el XML", () => {
    const svg = buildOgSvg({ title: 'A & B <script> "x"', label: "Blog" });
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("A &amp; B &lt;script&gt;");
    expect(svg).toContain(`width="${OG_WIDTH}" height="${OG_HEIGHT}"`);
  });
});
