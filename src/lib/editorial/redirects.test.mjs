import { describe, expect, it } from "vitest";

import { buildRedirectsFile } from "./redirects.mjs";

describe("buildRedirectsFile", () => {
  it("no genera archivo si no hay redirecciones", () => {
    expect(buildRedirectsFile([])).toBe("");
  });

  it("escribe una línea 301 por redirección, ordenadas por origen", () => {
    const file = buildRedirectsFile([
      { from: "/blog/b/", to: "/blog/nuevo-b/" },
      { from: "/blog/a/", to: "/blog/nuevo-a/" },
    ]);
    const lines = file.split("\n").filter((line) => line && !line.startsWith("#"));
    expect(lines).toEqual(["/blog/a/ /blog/nuevo-a/ 301", "/blog/b/ /blog/nuevo-b/ 301"]);
  });

  it("termina con salto de línea y no usa el código por defecto (302)", () => {
    const file = buildRedirectsFile([{ from: "/blog/a/", to: "/blog/b/" }]);
    expect(file.endsWith("\n")).toBe(true);
    expect(file).not.toMatch(/ 302\b/);
  });
});
