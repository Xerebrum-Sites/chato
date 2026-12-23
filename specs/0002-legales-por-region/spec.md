---
id: 0002
slug: legales-por-region
title: Términos y privacidad según el país del visitante, en español e inglés
status: in-progress
owner: Xerebrum
branch: feature/legales-por-region
created: 2026-12-23
related: ["0001-contenido-editorial", "Xerebrum-Products/chato specs/0521-legales-landing"]
---

# Términos y privacidad según el país del visitante, en español e inglés

## 1. Problema

El titular del servicio es distinto en Argentina y en el resto del mundo, pero el sitio mostraba una
sola versión, la argentina, en español y escrita en el código.

## 2. Comportamiento

- El texto sale del snapshot (`legal`), que se edita en el backoffice. El sitio no guarda copia.
- `/terminos/` y `/privacidad/` muestran la versión argentina a quien navega desde Argentina y la
  internacional al resto. Si no se puede saber el país, la internacional, igual que los precios en USD.
- La página ofrece un selector para leer la otra versión y aclara que se aplica la del país de la
  contratación.
- Mientras una región no esté publicada no hay selector: se muestra la que existe.
- `/en/terms/` y `/en/privacy/` se generan solo si su traducción está publicada. En ese caso las páginas
  se enlazan entre sí, declaran `hreflang` y entran al sitemap.
- El país sale de `/cdn-cgi/trace` de Cloudflare. Lo comparten los precios y los textos legales
  (`useVisitorRegion`).

## 3. Contrato

`fetch-content.mjs` corta el build si falta `legal`, si no están publicados los dos documentos
argentinos en español, o si un texto tiene una ruta distinta de la esperada, HTML o le falta la fecha.
Un idioma sin páginas en el sitio se avisa y se ignora.

## 4. Rollout

La API de cada entorno tiene que entregar `legal` **antes** de publicar esta versión del sitio. Si no,
el build falla y queda en línea la versión anterior.

## 5. No-objetivos

Traducir el resto del sitio (incluida `/eliminar-datos/`) y registrar qué versión aceptó cada cliente.
