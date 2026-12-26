FROM node:20-alpine AS builder
WORKDIR /app
RUN apk add --no-cache fontconfig ttf-dejavu
COPY package*.json ./
RUN --mount=type=cache,id=axtroos-landing-npm,target=/root/.npm npm ci --prefer-offline --no-audit --no-fund --fetch-retries=4
COPY . .
ARG NEXT_PUBLIC_API_URL=https://api.axtroos.com
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_LANDING_URL
ENV NEXT_PUBLIC_LANDING_URL=${NEXT_PUBLIC_LANDING_URL}
# API de la que el build baja el contenido editorial (spec 0001). Sin valor por defecto a propósito:
# un build de staging sin esta variable no debe caer en la API de producción.
ARG LANDING_CONTENT_API_URL
ENV LANDING_CONTENT_API_URL=${LANDING_CONTENT_API_URL}
ARG LANDING_CONTENT_REQUIRED
ENV LANDING_CONTENT_REQUIRED=${LANDING_CONTENT_REQUIRED}
# Publicar contenido no cambia el código ni los build args: sin esto Docker reutiliza el build
# anterior. ADD consulta la API en cada despliegue e invalida la caché solo si la respuesta cambió.
ADD ["${LANDING_CONTENT_API_URL:-${NEXT_PUBLIC_API_URL}}/api/landing/public/snapshot?locale=es", "/tmp/landing-content.json"]
RUN npm run build

FROM nginx:alpine AS runner
COPY --from=builder /app/out /usr/share/nginx/html
# El `map` de redirecciones va antes (orden alfabético) que el server que lo consulta.
COPY --from=builder /app/.content/redirects.nginx.conf /etc/nginx/conf.d/00-redirects.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
