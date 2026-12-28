import { describe, expect, it } from "vitest";

import { fullSnapshot, legalText, minimalSnapshot } from "./__fixtures__/snapshots.mjs";
import {
  assetName,
  collectAssets,
  findKeys,
  findRawHtml,
  rewriteAssetUrls,
  validateSnapshot,
} from "./contract.mjs";

const problemsOf = (snapshot) => validateSnapshot(snapshot).problems;

describe("validateSnapshot: lo válido", () => {
  it("acepta un snapshot sin contenido", () => {
    expect(validateSnapshot(minimalSnapshot())).toEqual({ problems: [], warnings: [] });
  });

  it("acepta un snapshot con todos los datos opcionales", () => {
    expect(problemsOf(fullSnapshot())).toEqual([]);
  });

  it("acepta contenido sin los datos opcionales (claves ausentes)", () => {
    const snapshot = fullSnapshot();
    const story = snapshot.stories[0];
    delete story.person;
    delete story.quote;
    delete story.metrics;
    delete story.company.logo;
    delete snapshot.posts[0].author;
    delete snapshot.posts[0].cover;
    expect(problemsOf(snapshot)).toEqual([]);
  });

  it("avisa, sin fallar, si hay más de un idioma habilitado", () => {
    const snapshot = minimalSnapshot();
    snapshot.locales.push({ code: "en", hreflang: "en", is_default: false });
    const { problems, warnings } = validateSnapshot(snapshot);
    expect(problems).toEqual([]);
    expect(warnings[0]).toContain("en");
  });
});

describe("validateSnapshot: lo que debe frenar el build", () => {
  it("rechaza una versión de contrato desconocida", () => {
    const snapshot = minimalSnapshot();
    snapshot.schema_version = 2;
    expect(problemsOf(snapshot)[0]).toContain("schema_version");
  });

  it("rechaza si la plataforma reporta problemas de redirección", () => {
    const snapshot = minimalSnapshot();
    snapshot.redirect_problems = [{ from: "/a/", reason: "ciclo" }];
    expect(problemsOf(snapshot).join()).toContain("problema de redirección");
  });

  it.each(["focus_keyword", "source_note", "external_id", "import_method"])(
    "rechaza la clave interna %s en cualquier profundidad",
    (key) => {
      const snapshot = fullSnapshot();
      snapshot.stories[0].company[key] = "x";
      expect(problemsOf(snapshot).join()).toContain(key);
    },
  );

  it("rechaza si falta title, path o published_at", () => {
    for (const field of ["title", "path", "published_at"]) {
      const snapshot = fullSnapshot();
      delete snapshot.posts[0][field];
      expect(problemsOf(snapshot).length, field).toBeGreaterThan(0);
    }
  });

  it("rechaza fechas inválidas", () => {
    const snapshot = fullSnapshot();
    snapshot.posts[0].published_at = "ayer";
    expect(problemsOf(snapshot).join()).toContain("published_at");
  });

  it("rechaza dos recursos con la misma ruta", () => {
    const snapshot = fullSnapshot();
    snapshot.posts[1] = { ...snapshot.posts[1], kind: "article", path: snapshot.posts[0].path };
    expect(problemsOf(snapshot).join()).toContain("Dos recursos generan la ruta");
  });

  it("rechaza rutas que no corresponden a su tipo o chocan con las páginas de la landing", () => {
    for (const path of ["/precios/", "/blog/", "/blog/pagina/", "/blog/categoria/", "/novedades/x/"]) {
      const snapshot = fullSnapshot();
      snapshot.posts[0].path = path;
      expect(problemsOf(snapshot).length, path).toBeGreaterThan(0);
    }
    const story = fullSnapshot();
    story.stories[0].path = "/casos-de-uso/clinica-sur/";
    expect(problemsOf(story).length).toBeGreaterThan(0);
  });

  it("rechaza los slugs reservados aunque la plataforma ya los bloquee", () => {
    const snapshot = fullSnapshot();
    snapshot.posts[0].path = "/blog/categoria/";
    snapshot.posts[1].path = "/novedades/pagina/";
    snapshot.stories[0].path = "/casos-de-exito/pagina/";
    const text = problemsOf(snapshot).join("\n");
    expect(text).toContain("reservado");
  });

  it("rechaza HTML crudo en el Markdown de artículos y casos", () => {
    const post = fullSnapshot();
    post.posts[0].body_md = "Hola <script>alert(1)</script>";
    expect(problemsOf(post).join()).toContain("HTML crudo");

    for (const field of ["challenge_md", "solution_md", "results_md"]) {
      const story = fullSnapshot();
      story.stories[0][field] = "<div>x</div>";
      expect(problemsOf(story).join(), field).toContain(field);
    }
  });

  it("rechaza referencias a categorías, etiquetas o casos que no existen", () => {
    const post = fullSnapshot();
    post.posts[0].category_ids = ["nada"];
    post.posts[0].tag_ids = ["nada"];
    const review = fullSnapshot();
    review.reviews[0].story_id = "nada";
    expect(problemsOf(post).join()).toContain("categoría inexistente");
    expect(problemsOf(post).join()).toContain("etiqueta inexistente");
    expect(problemsOf(review).join()).toContain("no está publicado");
  });

  it("rechaza una imagen de contenido sin alt o sin dimensiones", () => {
    const noAlt = fullSnapshot();
    delete noAlt.posts[0].cover.alt;
    const noSize = fullSnapshot();
    delete noSize.stories[0].company.logo.width;
    expect(problemsOf(noAlt).join()).toContain("texto alternativo");
    expect(problemsOf(noSize).join()).toContain("width y height");
  });

  it("no exige alt a la foto del autor ni a la imagen social", () => {
    const snapshot = fullSnapshot();
    delete snapshot.posts[0].author.photo.alt;
    delete snapshot.posts[0].seo.og_image.alt;
    expect(problemsOf(snapshot)).toEqual([]);
  });

  it("rechaza imágenes con nombre o extensión no permitidos", () => {
    const snapshot = fullSnapshot();
    snapshot.posts[0].cover.url = "/api/landing/public/assets/logo.svg";
    expect(problemsOf(snapshot).join()).toContain("nombre válido");
  });

  it("rechaza reseñas mal formadas", () => {
    const snapshot = fullSnapshot();
    snapshot.reviews[0].rating = 9;
    snapshot.reviews[0].source_url = "javascript:alert(1)";
    const text = problemsOf(snapshot).join("\n");
    expect(text).toContain("fuera de la escala");
    expect(text).toContain("source_url");
  });

  it("rechaza menciones a heychato y canonical no https", () => {
    const snapshot = fullSnapshot();
    snapshot.posts[0].seo.canonical_url = "http://heychato.com/blog/x/";
    const text = problemsOf(snapshot).join("\n");
    expect(text).toContain("heychato");
    expect(text).toContain("canonical_url");
  });

  it("acepta `null` en los campos opcionales de seo, como los manda la plataforma", () => {
    const snapshot = fullSnapshot();
    for (const post of snapshot.posts) {
      post.seo = { ...post.seo, canonical_url: null, og_image: null, title: null, description: null };
    }
    expect(problemsOf(snapshot)).toEqual([]);
  });

  it("exige que los catálogos del caso lleguen como objetos con label", () => {
    const snapshot = fullSnapshot();
    snapshot.stories[0].employee_range = "6 a 20 personas";
    const text = problemsOf(snapshot).join("\n");
    expect(text).toContain("employee_range debe ser un objeto con label");

    const ok = fullSnapshot();
    ok.stories[0].customer_type = null;
    expect(problemsOf(ok)).toEqual([]);
  });
});

describe("validateSnapshot: redirecciones", () => {
  const withRedirects = (redirects) => ({ ...fullSnapshot(), redirects });

  it("rechaza un destino que no está publicado", () => {
    const text = problemsOf(withRedirects([{ from: "/blog/viejo/", to: "/blog/no-existe/" }]));
    expect(text.join()).toContain("destino no es una página publicada");
  });

  it("rechaza un origen que es una página publicada", () => {
    const live = "/blog/atender-por-whatsapp/";
    expect(problemsOf(withRedirects([{ from: live, to: "/novedades/bandeja-unificada/" }])).join()).toContain(
      "la taparía",
    );
  });

  it("rechaza cadenas, ciclos y orígenes duplicados", () => {
    const chain = problemsOf(
      withRedirects([
        { from: "/blog/a/", to: "/blog/b/" },
        { from: "/blog/b/", to: "/blog/atender-por-whatsapp/" },
      ]),
    ).join();
    expect(chain).toContain("cadena");

    const cycle = problemsOf(withRedirects([{ from: "/blog/a/", to: "/blog/a/" }])).join();
    expect(cycle).toContain("ciclo");

    const duplicate = problemsOf(
      withRedirects([
        { from: "/blog/a/", to: "/blog/atender-por-whatsapp/" },
        { from: "/blog/a/", to: "/novedades/bandeja-unificada/" },
      ]),
    ).join();
    expect(duplicate).toContain("duplicado");
  });

  it("rechaza orígenes con comodines o parámetros que _redirects interpretaría", () => {
    for (const from of ["/blog/*", "/blog/:slug/", "relativo/"]) {
      expect(problemsOf(withRedirects([{ from, to: "/blog/atender-por-whatsapp/" }])).length, from).toBeGreaterThan(0);
    }
  });

  it("avisa a las 1.500 y falla pasadas las 2.000", () => {
    const many = (count) =>
      Array.from({ length: count }, (_, i) => ({ from: `/blog/viejo-${i}/`, to: "/blog/atender-por-whatsapp/" }));
    expect(validateSnapshot(withRedirects(many(1500))).warnings.join()).toContain("1500");
    expect(problemsOf(withRedirects(many(2001))).join()).toContain("2000");
  });
});

describe("findRawHtml", () => {
  it.each([
    ["<div>x</div>", "<div>"],
    ["texto <script>", "<script>"],
    ["<!-- comentario -->", "<!--"],
    ["<img src=x onerror=1>", "<img"],
    ["cierre </p> suelto", "</p>"],
  ])("detecta %s", (markdown, expected) => {
    expect(findRawHtml(markdown)).toBe(expected);
  });

  it.each([
    "Texto normal con **negrita** y [enlace](https://axtroos.com).",
    "Enlace automático <https://axtroos.com/ruta> y correo <hola@axtroos.com>.",
    "Comparación 3 < 5 y 7 > 2.",
    "Código `<div>` en línea.",
    "```html\n<div>bloque de código</div>\n```",
  ])("ignora Markdown válido: %s", (markdown) => {
    expect(findRawHtml(markdown)).toBeNull();
  });
});

describe("imágenes", () => {
  it("valida el nombre de archivo", () => {
    const ok = `${"a".repeat(32)}.png`;
    expect(assetName(`/api/landing/public/assets/${ok}`)).toBe(ok);
    for (const bad of ["x.png", `${"A".repeat(32)}.png`, `${"a".repeat(32)}.svg`, `${"a".repeat(32)}.png/../x`]) {
      expect(assetName(`/api/landing/public/assets/${bad}`), bad).toBeNull();
    }
    expect(assetName("https://otro.com/x.png")).toBeNull();
  });

  it("lista las imágenes con su rol", () => {
    const roles = collectAssets(fullSnapshot()).map(({ where, role }) => `${where}:${role}`);
    expect(roles).toEqual([
      "posts[0].cover:content",
      "posts[0].author.photo:author",
      "posts[0].seo.og_image:og",
      "stories[0].company.logo:content",
      "stories[0].person.photo:content",
    ]);
  });

  it("incluye la portada del caso, que se descarga y exige alt y dimensiones como cualquier imagen de contenido", () => {
    const snapshot = fullSnapshot();
    snapshot.stories[0].cover = {
      url: `/api/landing/public/assets/${"f".repeat(32)}.png`,
      mime_type: "image/png",
      width: 1600,
      height: 900,
      alt: "Equipo de Clínica Sur",
    };
    const roles = collectAssets(snapshot).map(({ where, role }) => `${where}:${role}`);
    expect(roles).toContain("stories[0].cover:content");
    expect(problemsOf(snapshot)).toEqual([]);
    expect(rewriteAssetUrls(snapshot).stories[0].cover.url).toBe(`/media/${"f".repeat(32)}.png`);

    delete snapshot.stories[0].cover.alt;
    expect(problemsOf(snapshot).join()).toContain("texto alternativo");
  });

  it("reescribe las URLs a /media/ sin tocar el original ni otros campos", () => {
    const original = fullSnapshot();
    const copy = rewriteAssetUrls(original);
    expect(copy.posts[0].cover.url).toBe(`/media/${"b".repeat(32)}.webp`);
    expect(copy.stories[0].person.photo.url).toBe(`/media/${"e".repeat(32)}.webp`);
    expect(original.posts[0].cover.url).toContain("/api/landing/public/assets/");
    expect(copy.reviews[0].source_url).toBe(original.reviews[0].source_url);
  });
});

describe("findKeys", () => {
  it("devuelve la ruta de cada clave encontrada", () => {
    expect(findKeys({ a: [{ focus_keyword: 1 }], b: { source_note: 2 } }, ["focus_keyword", "source_note"])).toEqual([
      "a[0].focus_keyword",
      "b.source_note",
    ]);
  });
});

describe("textos legales", () => {
  const withLegal = (legal) => validateSnapshot({ ...minimalSnapshot(), legal });
  const base = [legalText("terms", "ar", "es"), legalText("privacy", "ar", "es")];

  it("acepta las dos versiones en los dos idiomas", () => {
    const all = ["terms", "privacy"].flatMap((document) =>
      ["ar", "intl"].flatMap((audience) =>
        ["es", "en"].map((locale) => legalText(document, audience, locale)),
      ),
    );
    expect(withLegal(all)).toEqual({ problems: [], warnings: [] });
  });

  it("no publica un sitio sin términos o sin privacidad", () => {
    expect(withLegal(undefined).problems[0]).toContain('"legal" falta');
    expect(withLegal([]).problems).toHaveLength(2);
    expect(withLegal([base[0]]).problems).toEqual(["Falta publicar el texto legal privacy/ar/es."]);
  });

  it("avisa y sigue con un idioma que la landing no tiene", () => {
    const { problems, warnings } = withLegal([...base, legalText("terms", "intl", "pt")]);
    expect(problems).toEqual([]);
    expect(warnings).toHaveLength(1);
  });

  it.each([
    [{ path: "/otra/" }, "debería ser /terminos/"],
    [{ body_md: "" }, "falta body_md"],
    [{ body_md: "<script>x</script>" }, "HTML crudo"],
    [{ updated_on: null }, "falta updated_on"],
    [{ document: "cookies" }, "documento desconocido"],
    [{ audience: "br" }, "audiencia desconocida"],
  ])("rechaza %j", (override, message) => {
    const { problems } = withLegal([...base, { ...legalText("terms", "intl", "es"), ...override }]);
    expect(problems.join()).toContain(message);
  });
});

describe("canonical opcional", () => {
  it("acepta el null que manda la API cuando no se cargó ninguna", () => {
    const snapshot = fullSnapshot();
    snapshot.posts[0].seo.canonical_url = null;
    expect(problemsOf(snapshot)).toEqual([]);
  });
});
