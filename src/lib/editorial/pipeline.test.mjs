import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IMAGE_NAMES, fullSnapshot, minimalSnapshot } from "./__fixtures__/snapshots.mjs";
import { ContentError, outputPaths, runPipeline } from "./pipeline.mjs";

const API = "https://api.test";
const PNG = new Uint8Array([137, 80, 78, 71]);

/** API falsa: sirve el snapshot y las imágenes; `overrides` cambia la respuesta de una URL. */
function fakeApi(snapshot, overrides = {}) {
  return vi.fn(async (url) => {
    if (url in overrides) return overrides[url]();
    if (url.startsWith(`${API}/api/landing/public/snapshot`)) {
      return new Response(JSON.stringify(snapshot), { status: 200 });
    }
    if (url.startsWith(`${API}/api/landing/public/assets/`)) {
      return new Response(PNG, { status: 200, headers: { "content-type": "image/webp" } });
    }
    return new Response("no", { status: 404 });
  });
}

let root;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "editorial-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const run = (fetchImpl, options = {}) =>
  runPipeline({ apiUrl: API, required: true, root, http: { fetchImpl, sleep: async () => {}, retries: 1 }, ...options });

describe("runPipeline", () => {
  it("escribe snapshot, imágenes y _redirects", async () => {
    const result = await run(fakeApi(fullSnapshot()));
    const paths = outputPaths(root);

    expect(result).toMatchObject({ posts: 2, stories: 1, reviews: 1, redirects: 1, images: 5, skipped: false });
    const written = JSON.parse(readFileSync(paths.snapshot, "utf8"));
    expect(written.posts[0].cover.url).toBe(`/media/${IMAGE_NAMES[1]}`);
    expect(readdirSync(paths.media).sort()).toEqual([...IMAGE_NAMES].sort());
    expect(readFileSync(paths.redirects, "utf8")).toContain("/blog/atender-whatsapp/ /blog/atender-por-whatsapp/ 301");
    expect(readFileSync(paths.nginxRedirects, "utf8")).toContain('"/blog/atender-whatsapp/" "/blog/atender-por-whatsapp/";');
  });

  it("con un snapshot vacío escribe el snapshot y ningún _redirects ni imágenes", async () => {
    const result = await run(fakeApi(minimalSnapshot()));
    const paths = outputPaths(root);
    expect(result).toMatchObject({ posts: 0, images: 0, skipped: false });
    expect(existsSync(paths.snapshot)).toBe(true);
    expect(existsSync(paths.redirects)).toBe(false);
    // El map de nginx existe siempre: el COPY del Dockerfile y el `if` de nginx.conf lo necesitan.
    expect(readFileSync(paths.nginxRedirects, "utf8")).toContain("map $uri $axtroos_redirect");
  });

  it("borra lo generado por un build anterior", async () => {
    const paths = outputPaths(root);
    mkdirSync(paths.media, { recursive: true });
    writeFileSync(join(paths.media, "viejo.webp"), "x");
    mkdirSync(join(root, "public"), { recursive: true });
    writeFileSync(paths.redirects, "/a/ /b/ 301\n");

    await run(fakeApi(minimalSnapshot()));
    expect(existsSync(join(paths.media, "viejo.webp"))).toBe(false);
    expect(existsSync(paths.redirects)).toBe(false);
  });

  it("falla si la API no responde y el contenido es obligatorio", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    await expect(run(fetchImpl)).rejects.toBeInstanceOf(ContentError);
    expect(existsSync(outputPaths(root).snapshot)).toBe(false);
  });

  it("genera un sitio sin contenido si la API no responde y es opcional", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    const result = await run(fetchImpl, { required: false });
    expect(result).toMatchObject({ skipped: true, posts: 0 });
    expect(result.warnings[0]).toContain("opcional");
    expect(JSON.parse(readFileSync(outputPaths(root).snapshot, "utf8")).posts).toEqual([]);
  });

  it("falla aunque el contenido sea opcional si los datos son inválidos", async () => {
    const snapshot = fullSnapshot();
    snapshot.posts[0].body_md = "<script>x</script>";
    await expect(run(fakeApi(snapshot), { required: false })).rejects.toThrow("HTML crudo");
  });

  it("falla si la respuesta no es JSON", async () => {
    const fetchImpl = vi.fn(async () => new Response("<html>", { status: 200 }));
    await expect(run(fetchImpl)).rejects.toThrow("no es JSON");
  });

  it("falla si una imagen no se puede descargar", async () => {
    const missing = `${API}/api/landing/public/assets/${IMAGE_NAMES[0]}`;
    const fetchImpl = fakeApi(fullSnapshot(), { [missing]: async () => new Response("no", { status: 404 }) });
    await expect(run(fetchImpl)).rejects.toThrow(IMAGE_NAMES[0]);
  });

  it("falla si una imagen trae un tipo que no corresponde a su extensión", async () => {
    const wrong = `${API}/api/landing/public/assets/${IMAGE_NAMES[1]}`;
    const fetchImpl = fakeApi(fullSnapshot(), {
      [wrong]: async () => new Response(PNG, { status: 200, headers: { "content-type": "text/html" } }),
    });
    await expect(run(fetchImpl)).rejects.toThrow("no es image/webp");
  });

  it("falla si una imagen llega vacía", async () => {
    const empty = `${API}/api/landing/public/assets/${IMAGE_NAMES[2]}`;
    const fetchImpl = fakeApi(fullSnapshot(), {
      [empty]: async () => new Response(new Uint8Array(), { status: 200, headers: { "content-type": "image/webp" } }),
    });
    await expect(run(fetchImpl)).rejects.toThrow("tamaño inválido");
  });
});
