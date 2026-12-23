---
id: 0001
slug: contenido-editorial
title: Contenido editorial de la landing (blog, novedades, casos de éxito y reseñas) generado desde la API
status: approved
owner: Xerebrum
branch: claude/landing-blog-structure-fef69a
created: 2026-12-14
related: ["Xerebrum-Products/chato specs/0474-contenido-landing"]
---

# Contenido editorial de la landing

## 1. Problema y contexto

`axtroos.com` tiene solo páginas de marketing. Para posicionarla mejor hace falta contenido que
responda a lo que la gente busca (artículos), que muestre el producto avanzando (novedades) y que
dé confianza (casos de éxito y reseñas de plataformas externas).

La plataforma ya administra ese contenido: la spec 0474 de `Xerebrum-Products/chato` está completa
(fases 1 a 3 mergeadas y cierre en revisión). El contenido vive en un schema propio, `landing`, y se
publica desde el backoffice. La API pública entrega **un snapshot** con todo lo publicado en un
idioma. **Falta el lado de esta landing:** leer ese snapshot durante el build, generar las páginas
estáticas y derivar todo el SEO de los datos. Esta spec define eso. El contrato de la plataforma es
el de la § 6.1 de su spec 0474 y no se redefine acá.

## 2. Objetivos y no-objetivos

**Objetivos**

- Generar en el build, como HTML estático, las secciones `/blog/`, `/novedades/` y
  `/casos-de-exito/`, con sus categorías, y mostrar las reseñas.
- Derivar el SEO de los datos: título, descripción, canonical, `hreflang`, Open Graph, JSON-LD,
  `sitemap.xml`, `robots.txt` y RSS. Si cambia un título o una descripción en el backoffice, el
  próximo build lo refleja sin tocar código.
- Servir las redirecciones de slugs cambiados como 301.
- Servir las imágenes desde `axtroos.com`.
- Dejar listo el multidioma: ninguna ruta, texto de plantilla ni etiqueta de SEO queda atado a `es`
  de forma que obligue a reescribir.
- **Fallar el build entero** ante cualquier dato inconsistente, de modo que la versión anterior
  siga en línea y nunca se publique una landing a medias.

**No-objetivos**

- No se agrega servidor, base de datos ni función edge: la landing sigue siendo `output: "export"`.
- No se pide contenido editorial desde el navegador.
- No se tocan las páginas de marketing existentes, salvo lo que la § 3 marca como defecto previo.
- No se cambia la infraestructura (DNS, Workers Builds, Deploy Hook). Eso lo hace el equipo según el
  runbook de la plataforma (`docs/operations/contenido-landing.md`).
- No se copia a esta landing ningún dato de la plataforma que no venga en el snapshot.

## 3. Estado actual del repositorio

Relevado en `Xerebrum-Sites/chato`, rama `main`:

| Hallazgo | Consecuencia para esta spec |
|---|---|
| Next.js **16.2.6** con `output: "export"`, `trailingSlash: true`, `images.unoptimized`. | Las rutas dinámicas necesitan `generateStaticParams` y `dynamicParams` en `false`. No hay Route Handlers con `Request`. Next advierte que su versión tiene cambios incompatibles: antes de escribir código se leen las guías de `node_modules/next/dist/docs/`. |
| `next.config.ts` define `headers()`. | Con export, `headers`, `redirects` y `rewrites` **no se aplican** (lista de funciones no soportadas de la guía de exports estáticos). Lo que sí rige son `public/_headers` y, para redirecciones, `_redirects`. No se agrega nada nuevo a `headers()`. |
| No existen `sitemap.xml` ni `robots.txt`. | Se crean (§ 7.5). |
| `layout.tsx` fija `alternates.canonical = SITE_URL` en la raíz. Las páginas de marketing lo pisan, pero `/privacidad/`, `/eliminar-datos/`, `/terminos/` y la home **heredan** una canonical que apunta a la home. | **Defecto previo.** Todas las páginas nuevas declaran su canonical, y se corrige la herencia (§ 7.2). |
| `<html lang="es">` está fijo en el layout raíz. | Alcanza para un solo idioma; el multidioma exige otra estructura (§ 6.3). |
| `scripts/generate-og.mjs` usa `sharp`, que **no está declarado** en `package.json` (llega como dependencia opcional de Next). | Si la spec lo usa para las imágenes sociales, se declara como `devDependency`. |
| `/casos-de-uso/` ya existe y trata sobre **industrias**. | No es `/casos-de-exito/`. La navegación debe distinguirlos para no confundir al lector ni a los buscadores (§ 7.6). |
| Producción se publica con Workers Builds desde `main`; el origen anterior queda para rollback. `staging` se prueba en Dokploy. | Ver § 9 sobre qué API lee cada entorno. |

## 4. Arquitectura

```text
Plataforma (API)                    Build de la landing                       Cloudflare
GET /api/landing/public/snapshot ─► scripts/fetch-content.mjs ─► .content/snapshot.json
GET /api/landing/public/assets/*  ─►   (valida y descarga)    ─► public/media/<nombre>      ─► next build ─► out/ ─► Worker
                                                               ─► public/_redirects (generado)
```

**Un paso previo al build.** `scripts/fetch-content.mjs` llama **una vez** al snapshot, valida el
resultado, descarga las imágenes y escribe los archivos que `next build` consume. Las páginas leen
`.content/snapshot.json` con `fs` en componentes de servidor. Se elige esto en vez de llamar a la API
desde cada página porque:

- una sola llamada da datos coherentes entre sí y un único punto donde fallar;
- el script puede validar todo antes de que Next empiece, con mensajes claros;
- el patrón ya existe en el repo (`npm run og` corre antes de `next build`).

`package.json` pasa a: `"build": "node scripts/fetch-content.mjs && node scripts/generate-og.mjs && next build"`.
`.content/` y `public/media/` y `public/_redirects` se ignoran en Git (son generados). La landing
**no guarda copia** del contenido en el repositorio.

**Variables de entorno (solo de build, sin `NEXT_PUBLIC_`):**

| Variable | Uso | Por defecto |
|---|---|---|
| `LANDING_CONTENT_API_URL` | Origen de la API que se lee | `NEXT_PUBLIC_API_URL` y, si tampoco está, `https://api.axtroos.com` (el valor de `URLS.api` en `src/lib/config.ts`) |
| `LANDING_CONTENT_REQUIRED` | `1` hace fallar el build si la API no responde; `0` genera el sitio sin contenido editorial. Los datos inválidos fallan siempre, con cualquiera de los dos | `1` (falla cerrado). `0` es para trabajar en local sin la API |

No hay secretos: el snapshot es público. El Deploy Hook que dispara el build lo guarda la plataforma,
no esta landing.

## 5. Contrato consumido

Se usa solo lo definido en la spec 0474 § 6.1. Lo que importa para esta landing:

- `GET /api/landing/public/snapshot?locale=<código>` devuelve `schema_version`, `locale`, `locales`,
  `categories`, `tags`, `posts`, `stories`, `reviews`, `redirects` y `redirect_problems`.
- **Omite las claves sin dato** en casos de éxito y reseñas. La landing trata «clave ausente» y `null`
  como equivalentes y **no muestra un bloque vacío ni su título**.
- Las rutas (`path`) vienen resueltas por la API. La landing **no las reconstruye**: usa el `path` de
  cada recurso. Las secciones son `/blog/`, `/novedades/`, `/casos-de-exito/` y las categorías en
  `/blog/categoria/<slug>/…`.
- El cuerpo (`body_md`, `challenge_md`, `solution_md`, `results_md`) es **Markdown sin HTML crudo**.
- Las imágenes llegan como `/api/landing/public/assets/<nombre>` con `width`, `height`, `alt` y
  `caption`.
- `posts[].alternates` trae las rutas del mismo contenido en otros idiomas, para `hreflang`.
- `redirect_problems` debe venir vacío; si no, el build falla.
- El snapshot **nunca** trae `focus_keyword`, `source_note`, evidencia de consentimiento ni autores
  internos. Si alguno apareciera, es un defecto de la plataforma y el build lo rechaza (§ 8).

## 6. Rutas y generación

### 6.1 Rutas (idioma por defecto, sin prefijo)

| Ruta | Contenido |
|---|---|
| `/blog/` y `/blog/pagina/<n>/` | Índice de artículos, 12 por página |
| `/blog/<slug>/` | Artículo |
| `/blog/categoria/<slug…>/` | Categoría (hasta 3 niveles) con sus artículos, paginada igual |
| `/novedades/` y `/novedades/<slug>/` | Índice y novedad de producto |
| `/casos-de-exito/` y `/casos-de-exito/<slug>/` | Índice y caso |
| `/autor/<slug>/` | Página del autor, solo si tiene artículos. Es la única ruta que define la landing: el snapshot trae a los autores dentro de cada publicación y no calcula su ruta |
| `/rss.xml`, `/novedades/rss.xml` | Feeds |
| `/sitemap.xml`, `/robots.txt` | SEO técnico |

Cada ruta se genera con `generateStaticParams` a partir del snapshot y `dynamicParams = false`.
Si el snapshot trae un recurso sin `path` o dos recursos con la misma ruta, **el build falla**.

### 6.2 Reseñas

Las reseñas no tienen página propia: son un bloque reutilizable.

- En la **home** y en `/casos-de-exito/`: las destacadas (`is_featured`), hasta 6.
- En un caso de éxito: las que traen `story_id` de ese caso.
- Cada reseña muestra **fuente** (`source_label`), **puntaje en su escala** (`rating` / `rating_scale`),
  autor, cargo y empresa si existen, fecha y un **enlace al original** (`source_url`, con
  `rel="noopener noreferrer nofollow"`). El texto se muestra tal cual vino, sin recortes que alteren
  el sentido.
- Si no hay reseñas visibles, **el bloque no existe**: ni título ni contenedor vacío.
- No se muestra un promedio propio ni un total de estrellas calculado por la landing. Se evita presentar
  como valoración global algo que no lo es.

### 6.3 Multidioma

La plataforma ya entrega cada idioma por separado y marca el default. Para esta landing:

- **Primera entrega: solo el idioma por defecto (`es`).** El script lee `locales` del snapshot y, si hay
  más de un idioma habilitado, lo registra como aviso y **no genera** los otros (no falla: habilitar un
  idioma en el backoffice no debe romper la publicación).
- La estructura queda lista: ninguna plantilla incluye texto del idioma fijo en el código del blog
  (los textos de la interfaz, como «Leer más» o «Reseñas», salen de un diccionario por idioma
  `src/lib/editorial/messages.ts`), y todo cálculo de rutas usa el `path` de la API.
- **Activar un segundo idioma** (otra spec) implica pasar a **un layout raíz por idioma** mediante
  grupos de rutas para que `<html lang>` sea correcto sin un segmento `[locale]` que mueva todo el
  sitio. Esa reestructuración no se hace ahora porque afecta a las páginas de marketing.

## 7. SEO derivado de los datos

Todo sale del snapshot, con respaldo cuando falta un campo. Nada se escribe a mano por página.

### 7.1 Título y descripción

| Campo | Origen → respaldo |
|---|---|
| `<title>` | `seo.title` → `title`, con la plantilla `%s – Axtroos` del layout |
| `description` | `seo.description` → `excerpt` (artículos) o `summary` (casos), recortado a ~155 caracteres en una palabra completa |
| `robots` | `noindex` si `seo.noindex`; en caso contrario, el valor global |

### 7.2 Canonical y alternates

- Canonical **absoluta** y con barra final: `URLS.landing + path`, o `seo.canonical_url` si existe.
- `alternates.languages` con las entradas de `alternates` y `x-default` hacia el idioma por defecto.
  Con un solo idioma, se emite solo el canonical.
- **Corrección previa:** se quita `alternates.canonical` del layout raíz y cada página declara la suya
  (home, privacidad, eliminar-datos, términos). Se agrega una prueba que recorre `out/` y falla si
  una página indexable no tiene canonical propia.

### 7.3 Open Graph y Twitter

- `og:title`, `og:description` y `og:type` (`article` para artículos, novedades y casos; `website` para
  índices), `og:url`, `og:locale` (el `og_locale` del snapshot), `article:published_time` y
  `article:modified_time` (`published_at` y `modified_at`), y `article:section`.
- Imagen: `seo.og_image` → portada → **imagen generada** en el build. La generada usa el patrón de
  `scripts/generate-og.mjs` (1200×630, logo y título), una por publicación sin imagen, en
  `public/og/<slug>.png`.
- El nombre de archivo de la imagen social lleva un hash del contenido: las redes cachean estas
  imágenes de forma agresiva (el repo ya versiona `og-axtroos-v3.png` por eso).

### 7.4 Datos estructurados (JSON-LD)

Se emite con `<script type="application/ld+json">` y se escapa `<` como `<` (recomendación de
la guía de JSON-LD de Next).

| Página | Tipos |
|---|---|
| Artículo y novedad | `BlogPosting` (`headline`, `datePublished`, `dateModified`, `author`, `image`, `mainEntityOfPage`, `inLanguage`) y `BreadcrumbList` |
| Caso de éxito | `Article` y `BreadcrumbList` |
| Categoría e índices | `CollectionPage` y `BreadcrumbList` |
| Toda página | La `Organization` y el `SoftwareApplication` que ya emite el layout, sin duplicarlos |

**Las reseñas y los testimonios no se marcan como `Review` ni `AggregateRating`.** Google no muestra
estrellas para reseñas que una empresa publica sobre sí misma en su propio sitio, y marcarlas
arriesga una acción manual. Se muestran como contenido normal con su fuente y enlace.

### 7.5 `sitemap.xml`, `robots.txt` y RSS

- `src/app/sitemap.ts`: todas las URLs indexables nuevas **más** las de marketing, con `lastModified`
  real (`modified_at`; para las de marketing, la fecha del último cambio del archivo no es fiable en
  un build limpio, así que se omite en esas). Un solo sitemap mientras haya menos de 50.000 URLs.
- Quedan fuera las páginas con `noindex` y las rutas que solo redirigen. Las páginas de paginación
  entran, cada una con su canonical.
- `src/app/robots.ts`: permite todo (no bloquea `/_next/`, que Google necesita para renderizar) y
  declara el sitemap. El `X-Robots-Tag: noindex` de `*.workers.dev` ya existe en `public/_headers` y
  se mantiene.
- RSS 2.0 estático con los últimos 20 artículos y, por separado, las novedades. Enlazado con
  `<link rel="alternate" type="application/rss+xml">`.

### 7.6 Enlazado interno

- Nav y footer: se agrega «Blog», «Novedades» y «Casos de éxito». Para distinguirlo de
  `/casos-de-uso/` (industrias), la entrada existente conserva su nombre y se enlazan entre sí en
  la página de cada una.
- Cada artículo enlaza a su categoría, a las etiquetas, al autor y a hasta 3 artículos relacionados
  (misma categoría principal, luego etiquetas en común, luego los más recientes).
- Las migas de pan se generan de la ruta de la categoría completa.

## 8. Validaciones del build

`fetch-content.mjs` termina con error y mensaje explícito si ocurre cualquiera de estas cosas. Es el
mecanismo que impide publicar una landing a medias.

1. La API no responde, tarda más de 20 s o devuelve un estado distinto de 200 (hasta 3 reintentos con
   espera creciente; con `LANDING_CONTENT_REQUIRED=0` solo se avisa).
2. `schema_version` no es el que la landing soporta.
3. `redirect_problems` no está vacío, o una redirección apunta a una ruta que no existe, o forma una
   cadena o un ciclo.
4. Dos recursos generan la misma ruta, o una ruta choca con una página de marketing.
5. Falta `title`, `path` o `published_at` en un recurso publicado.
6. Un artículo, novedad o caso trae HTML crudo en el Markdown (la plataforma lo rechaza, pero se
   comprueba de nuevo: es la última barrera antes de publicar).
7. El snapshot incluye alguna clave interna: `focus_keyword`, `source_note`, `external_id`,
   `import_method`.
8. Una imagen referenciada no se puede descargar o no es `jpg`, `png`, `webp` o `avif`.
9. Más de 2.000 redirecciones (límite de `_redirects` en Workers).

## 9. Redirecciones, cabeceras e imágenes

- **Redirecciones.** El script genera `public/_redirects` con una línea `old_path new_path 301` por
  cada `redirects` del snapshot, **más** las redirecciones fijas del repo (hoy ninguna). Cloudflare
  admite hasta 2.000 reglas estáticas y 100 dinámicas por archivo, con 1.000 caracteres por regla;
  alcanzar 1.500 genera un aviso en el build, y pasar de 2.000 lo hace fallar (se pasaría a
  Bulk Redirects, fuera de esta spec). Las redirecciones se aplican aunque exista un archivo con esa
  ruta, y `_redirects` **no** actúa sobre respuestas de código de Worker (no hay).
- **Cabeceras.** `public/_headers` agrega `/media/*` y `/og/*` con
  `Cache-Control: public, max-age=31536000, immutable`: los nombres llevan hash y no se reutilizan.
  El archivo admite 100 reglas; hoy usa 3.
- **Imágenes.** Se copian a `public/media/<nombre>` conservando el nombre aleatorio de la API. Las
  páginas usan `<img>` con `width`, `height`, `alt` y `loading="lazy"` (salvo la imagen principal,
  que lleva `fetchpriority="high"`). Una imagen sin `alt` en un contenido publicado hace fallar el
  build: la plataforma ya lo marca como aviso en su checklist, pero acá es obligatorio para
  accesibilidad y SEO.
- **Entornos.** Hay dos formas de construir la landing y la spec debe cubrir las dos:

  | | Producción (`main`) | Staging (`staging`) |
  |---|---|---|
  | Build | Workers Builds, Node 22, `npm run build` | `Dockerfile` en Dokploy (`node:20-alpine`) |
  | Servidor | Worker con Static Assets | `nginx` con `nginx.conf` |
  | API del contenido | API de producción (`https://api.axtroos.com` por defecto) | API de staging: `https://staging-api.axtroos.com` |
  | `_redirects` y `_headers` | Los interpreta Cloudflare | **No los interpreta nginx** |

  Consecuencias:
  1. El `Dockerfile` hoy fija `NEXT_PUBLIC_API_URL=https://api.axtroos.com` por defecto: un build de
     staging sin sobrescribirlo leería **producción**. Se agregan `ARG`/`ENV` para
     `LANDING_CONTENT_API_URL` y `LANDING_CONTENT_REQUIRED` (sin valor por defecto), y el build de staging los fija a la API de
     staging. Si `LANDING_CONTENT_API_URL` falta, el script usa `NEXT_PUBLIC_API_URL`, que en staging
     también apunta a la API de staging; solo si ninguna está definida cae en la de producción.
  2. Si la API de staging no responde, el build de staging falla (comportamiento deseado de
     `LANDING_CONTENT_REQUIRED=1`). Se documenta en `DEPLOY.md`.
  3. Para poder probar las redirecciones y las cabeceras antes de producción, el script genera
     también un `redirects.nginx.conf` (un `map` de ruta vieja a ruta nueva con `return 301`) que
     `nginx.conf` incluye, y las cabeceras de caché de `/media/*` y `/og/*` se replican en
     `nginx.conf`. En producción rige solo `_redirects`.

## 10. UI

Sigue la identidad visual existente (componentes en `src/components/{atoms,molecules,organisms}`,
Tailwind 4, fuente Inter). Piezas nuevas:

- **Atoms/molecules:** `Prose` (render de Markdown con estilos), `PostCard`, `StoryCard`,
  `ReviewCard`, `CategoryChips`, `Breadcrumbs`, `Pagination`, `AuthorByline`.
- **Organisms:** `PostList`, `StoryGrid`, `ReviewsBand`, `RelatedPosts`.
- **Markdown:** se renderiza con una librería de Markdown a React con HTML deshabilitado y sin
  `dangerouslySetInnerHTML`. Los enlaces externos llevan `rel="noopener noreferrer"`. Los títulos del
  cuerpo se desplazan un nivel para que cada página tenga un único `h1`.
- **Mostrar solo lo que tiene datos:** cada bloque de un caso (empresa, persona, cita, problema,
  solución, resultados, métricas, video) y cada dato de una reseña se renderiza únicamente si viene
  en el snapshot. Sin empleados, sin rango; sin foto, sin recuadro de foto.
- **Accesibilidad:** contraste AA, foco visible, `alt` obligatorio, tabla de contenido solo en
  artículos con 3 o más títulos de nivel 2.

## 11. Plan de pruebas

La landing no tiene suite de pruebas hoy. Se agrega lo mínimo que protege el contrato:

- **Unitarias** (`vitest` 4, que acepta Node 20 del `Dockerfile` de staging; la 5 exige Node 22; solo
  para `src/lib/editorial/`; `npm test`): normalización del snapshot, recorte de
  descripciones, armado de canonical y `hreflang`, generación de `_redirects`, detección de cadenas,
  ciclos y rutas duplicadas, y rechazo de claves internas.
- **Fixtures:** un snapshot de ejemplo mínimo y uno con todos los datos opcionales presentes y
  ausentes (para comprobar que no se renderiza un bloque vacío).
- **Verificación del build:** un script que recorre `out/` y comprueba, por cada página indexable,
  un único `<title>`, una única canonical absoluta, un único `h1`, JSON-LD que parsea, y que ninguna
  reseña lleva `Review` ni `AggregateRating`. Debe fallar con la canonical heredada de la home.
- **Humo:** `npm run build` con el snapshot de fixtures y con la API apagada
  (`LANDING_CONTENT_REQUIRED=1` debe fallar; `=0` debe generar el sitio sin contenido editorial).
- **A mano:** Rich Results Test sobre un artículo y un caso; validar `sitemap.xml` y el RSS.

## 12. Rollout y riesgos

**Orden:**

1. Esta spec aprobada.
2. Corrección de la canonical heredada y alta de `robots.txt` y `sitemap.xml` para las páginas de
   marketing (valen por sí solas y no dependen del contenido nuevo).
3. Script, validaciones y páginas, probados contra la API de staging con contenido de prueba.
4. Activar `LANDING_CONTENT_API_URL` en producción **después** de publicar contenido real.
5. Pedir el rebuild desde el backoffice y revisar el resultado antes de enlazar las secciones nuevas
   desde la navegación.

**Rollback:** el Worker anterior sigue disponible; volver a la versión previa en Workers Builds.
Sin contenido publicado, el sitio es idéntico al actual.

| Riesgo | Mitigación |
|---|---|
| La API cae durante un build | El build falla y queda en línea la versión anterior |
| Un slug de artículo coincide con un segmento reservado (`categoria`, `pagina`) | El build falla por ruta duplicada o ambigua; la plataforma no reserva esos slugs, conviene reservarlos allá |
| Contenido enlazado a una imagen que falla | El build falla; no se publica con imagen rota |
| Más de 2.000 redirecciones | Aviso a las 1.500 y falla a las 2.000; se pasa a Bulk Redirects |
| Un cambio de plantilla altera la canonical | La verificación del build recorre `out/` |

## 13. Decisiones para aprobar

1. **Un solo idioma en la primera entrega**, con la estructura lista (§ 6.3). Alternativa: reestructurar
   ya la landing en grupos de rutas por idioma, con más alcance y riesgo para el marketing existente.
2. **Prebuild con un script** en vez de llamar a la API desde cada página (§ 4).
3. **Sin página propia de reseñas** y sin promedio calculado (§ 6.2).
4. **Reseñas sin `Review` ni `AggregateRating`** (§ 7.4).
5. **Reservar `categoria` y `pagina` como slugs en la plataforma.** Hecho en la plataforma
   (`slug_reserved` al guardar y al publicar; en casos de éxito, `pagina`).
6. **Corregir la canonical heredada y crear `robots.txt` y `sitemap.xml` primero** (§ 12, paso 2).
7. **API de cada entorno:** producción usa `https://api.axtroos.com`; staging,
   `https://staging-api.axtroos.com`. Falta cargar `LANDING_CONTENT_API_URL` con esos valores en
   Dokploy (staging) y en Workers Builds (producción) al activar (§ 9).

## 14. Criterios de aceptación

- [ ] `npm run build` genera `/blog/`, `/novedades/`, `/casos-de-exito/` y las páginas de cada
      contenido publicado en el snapshot, y ninguna de contenido no publicado.
- [ ] Con la API apagada y `LANDING_CONTENT_REQUIRED=1`, el build falla y no escribe `out/`.
- [ ] Cada página indexable tiene un `<title>`, una canonical absoluta propia, un `h1` y JSON-LD válido.
- [ ] Las páginas de marketing existentes ya no heredan la canonical de la home.
- [ ] `sitemap.xml` y `robots.txt` existen; el sitemap lista las URLs nuevas con `lastmod` real.
- [ ] Cambiar el slug de un contenido en el backoffice y reconstruir deja la ruta vieja como 301 en
      `_redirects`.
- [ ] Un caso sin cantidad de empleados, cita o video no muestra ese bloque ni su título.
- [ ] Las reseñas muestran fuente, puntaje en su escala y enlace al original, y no llevan `Review`
      ni `AggregateRating`.
- [ ] Sin reseñas visibles, no aparece ningún bloque de reseñas.
- [ ] Ninguna clave interna del § 8 llega al HTML.
- [ ] Las imágenes se sirven desde `axtroos.com/media/…` con caché inmutable.
- [ ] No aparece `heychato.com` en ninguna página, canonical, sitemap, RSS ni enlace.

## 15. Notas de implementación (páginas, entrega 2)

Decisiones que se tomaron al implementar las páginas y que matizan lo anterior:

- **Una sola ruta para todo el contenido.** Las páginas editoriales salen de `src/app/(marketing)/[...path]/page.editorial.tsx`, que resuelve cada página por su `path` del snapshot. Con `output: "export"`, una ruta dinámica con `generateStaticParams` vacío **es un error de build**, y sin contenido publicado no habría parámetros. Por eso los archivos de rutas editoriales llevan una extensión propia (`page.editorial.tsx`, `route.feed-blog.ts`, `route.feed-novedades.ts`) que `next.config.ts` registra en `pageExtensions` **solo si el snapshot trae contenido que generar**. Sin contenido, esas rutas no existen y el sitio queda idéntico al anterior (probado). `/blog/`, `/novedades/` y `/casos-de-exito/` existen cada una solo si tiene contenido.
- **Títulos del cuerpo.** En vez de «bajar un nivel» fijo, el título más alto que use el cuerpo pasa a `h2` y los demás conservan su jerarquía relativa (sin saltos de nivel). Las secciones de un caso arrancan en `h3`. La tabla de contenido usa los títulos de ese nivel más alto y aparece con 3 o más.
- **Etiquetas.** Se muestran como texto: la § 6.1 no define rutas de etiquetas, así que no se enlazan.
- **Imágenes dentro del Markdown.** No se renderizan: las imágenes de una publicación son las del snapshot (portada, logo, foto), que el build valida con `alt` y dimensiones.
- **Paginación.** Blog, categorías y autores se paginan de a 12; el índice de novedades y el de casos de éxito muestran todo en una página.
- **Navegación.** Los enlaces a las secciones aparecen solo si la sección tiene contenido. En la barra superior se ven desde el ancho `xl`; en pantallas menores están en el menú móvil y en el pie.
- **Video de un caso.** Solo se incrusta YouTube (dominio sin cookies) y Vimeo; cualquier otra URL es un enlace.
- **Entrega 3** (imagen social, caché, redirecciones de staging): ver la sección 16.

## 16. Notas de implementación (imagen social, caché y redirecciones, entrega 3)

- **Imagen social generada.** `scripts/generate-content-og.mjs` dibuja con `sharp` (ahora declarado como `devDependency`) un PNG de 1200×630 con logo, etiqueta (Blog, Novedades o Caso de éxito) y título, para cada publicación o caso sin `seo.og_image` ni portada. Salen en `public/og/<hash>.png` (ignorado por Git). El nombre sale de `src/lib/editorial/og.mjs`, el mismo módulo que usa `seo.ts` para el `og:image`: los dos calculan el hash del título, la etiqueta y la versión del estilo, así que no pueden desencontrarse, y cambiar un título cambia la URL (las redes cachean estas imágenes). Para rediseñarlas se sube `OG_STYLE_VERSION`. Un caso sin portada usa esta imagen y ya no el logo de la empresa. Las páginas que no son una publicación (inicio, índices, categorías, autores) siguen con `og-axtroos-v3.png`. Si `sharp` no puede dibujar una imagen, el build se detiene.
- **Orden del build.** `fetch-content` → `generate-og` → `generate-content-og` → `next build` → `finalize-build`.
- **Cabeceras de caché (`/media/*` y `/og/*`).** Ya no se editan en `public/_headers`: ese archivo se versiona en `main` y no en `staging`, y tocarlo en una rama daría conflicto al promover. En su lugar `scripts/finalize-build.mjs` agrega las reglas (`Cache-Control: public, max-age=31536000, immutable`) a `out/_headers`, solo para las carpetas que tienen archivos, sin repetir las que ya estén y sin tocar el resto del archivo. Sin imágenes, `out/` no cambia.
- **Redirecciones en staging.** `fetch-content` escribe siempre `.content/redirects.nginx.conf` (un `map $uri $axtroos_redirect`, vacío si no hay redirecciones). El `Dockerfile` lo copia a `/etc/nginx/conf.d/00-redirects.conf` (antes que `default.conf`, para que la variable exista cuando el `server` la usa) y `nginx.conf` responde `301` si la variable tiene valor. Solo se aceptan en el `map` rutas con los caracteres que ya admite el contrato; cualquier otra cosa hace fallar el build en vez de escribir un archivo de nginx roto. En producción rige solo `public/_redirects`.
- **Caché en nginx.** `location ^~ /media/` y `/og/` con la misma cabecera inmutable y `try_files $uri =404`: un archivo que falta es 404 y nunca el `index.html` de respaldo, que quedaría cacheado como inmutable.
- **Probado** con un contenedor `nginx:alpine`: la redirección responde 301 al destino, las imágenes llevan la cabecera de caché y un `/media/` inexistente da 404.
- **`DEPLOY.md`.** Tiene una sección "Contenido editorial" con los valores por entorno (producción en Workers Builds y staging en Dokploy), el efecto de `LANDING_CONTENT_REQUIRED` y quién interpreta las redirecciones y las cabeceras en cada uno. Quedó ahí porque `staging` ya recibió el archivo de `main`.
