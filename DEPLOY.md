# Publicación de la landing

La rama `main` es producción; `staging` se prueba en la instalación local de Dokploy. La landing se exporta a `out/` y se sirve desde el Worker `axtroos-landing`. El centro de ayuda es un Worker independiente.

En Workers Builds, conectar `Xerebrum-Sites/chato`, seleccionar `main` como rama de producción y desactivar builds de otras ramas. Usar Node 22, `npm ci && npm run build` como comando de build y `npx --yes wrangler@4.151.3 deploy` como comando de deploy. Las variables `NEXT_PUBLIC_*` se incorporan durante el build; verificar las URLs de producción antes de publicar.

La configuración no modifica dominios: validar primero el Worker en su URL temporal y trasladar los hostnames de la landing por separado, manteniendo disponible el origen anterior para rollback. No tocar el dominio ni el Worker del centro de ayuda. Las respuestas de la URL temporal llevan `X-Robots-Tag: noindex`.

## Dominio de la landing

El único dominio de la landing es `axtroos.com` (y `www.axtroos.com`).

`heychato.com` dejó de existir para Axtroos (dic 2026): es un dominio sin uso y sin relación con el producto. La landing ya no tiene rutas en esa zona. No usarlo en configuración, canonical, Open Graph, sitemap, enlaces, correos ni contenido; si aparece alguna referencia, se elimina.

Para probar localmente: `npm ci && npm run build`, seguido de `npx --yes wrangler@4.151.3 dev`. Para desarrollo habitual, `npm run dev`. Las APIs usadas por la landing deben apuntar al entorno adecuado y permitir el origen correspondiente.

## Contenido editorial (blog, novedades, casos de éxito y reseñas)

Antes de `next build`, `npm run build` baja el snapshot desde `LANDING_CONTENT_API_URL` (`scripts/fetch-content.mjs`), genera las imágenes sociales de lo que no trae portada (`scripts/generate-content-og.mjs`) y, al terminar, agrega a `out/_headers` la caché inmutable de `/media/*` y `/og/*` (`scripts/finalize-build.mjs`). Sin contenido publicado, el sitio sale igual que antes. El detalle está en `specs/0001-contenido-editorial/spec.md` (secciones 15 y 16).

- **Producción (Workers Builds).** `LANDING_CONTENT_API_URL=https://api.axtroos.com`. Mientras esa API no sirva `GET /api/landing/public/snapshot`, definir también `LANDING_CONTENT_REQUIRED=0`: con `1` el build falla si no puede bajar el snapshot. Cloudflare lee `public/_redirects` (generado en cada build) y `out/_headers`.
- **Staging (Dokploy).** Se cargan como *build args* del servicio: `LANDING_CONTENT_API_URL=https://staging-api.axtroos.com` y `LANDING_CONTENT_REQUIRED=1`. El `Dockerfile` no trae un valor por defecto a propósito. nginx no lee `_redirects` ni `_headers`: las redirecciones salen de `.content/redirects.nginx.conf` (copiado a `conf.d/00-redirects.conf`) y la caché está en `nginx.conf`. En cada despliegue Docker consulta el snapshot y vuelve a compilar solo si cambió; si la API no responde, el despliegue falla y queda la versión anterior.
- **Un cambio en el contenido requiere un build nuevo** (el sitio es estático). Para publicar uno sin tocar código, disparar un deploy del servicio.
