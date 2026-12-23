import { describe, expect, it } from "vitest";

import { IMMUTABLE_CACHE, withContentHeaders } from "./headers.mjs";

const MAIN = "/*\n  X-Frame-Options: DENY\n\n/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n";

describe("withContentHeaders", () => {
  it("agrega las carpetas pedidas sin tocar lo que ya había", () => {
    const out = withContentHeaders(MAIN, ["/media", "/og"]);
    expect(out.startsWith(MAIN)).toBe(true);
    expect(out).toContain(`/media/*\n  Cache-Control: ${IMMUTABLE_CACHE}`);
    expect(out).toContain(`/og/*\n  Cache-Control: ${IMMUTABLE_CACHE}`);
  });

  it("es idempotente", () => {
    const once = withContentHeaders(MAIN, ["/media", "/og"]);
    expect(withContentHeaders(once, ["/media", "/og"])).toBe(once);
  });

  it("solo agrega las carpetas que existen", () => {
    const out = withContentHeaders(MAIN, ["/og"]);
    expect(out).toContain("/og/*");
    expect(out).not.toContain("/media/*");
  });

  it("parte de un archivo vacío o inexistente y respeta un archivo sin salto final", () => {
    expect(withContentHeaders(undefined, ["/media"])).toBe(`/media/*\n  Cache-Control: ${IMMUTABLE_CACHE}\n`);
    expect(withContentHeaders("/*\n  A: b", ["/media"])).toBe(`/*\n  A: b\n\n/media/*\n  Cache-Control: ${IMMUTABLE_CACHE}\n`);
  });

  it("sin carpetas devuelve el archivo igual", () => {
    expect(withContentHeaders(MAIN, [])).toBe(MAIN);
  });
});
